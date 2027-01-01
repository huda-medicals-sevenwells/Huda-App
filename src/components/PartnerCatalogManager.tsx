import { useCallback, useEffect, useState } from 'react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { Pencil, Plus, Power, Trash2, UtensilsCrossed } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  FIELD_LIMITS,
  type PartnerItem,
  type PartnerItemDietary,
  type PartnerItemSection,
} from '../types';
import {
  fetchPartnerItems,
  sanitizePartnerItemInput,
  slugifyItemId,
} from '../lib/partners';

interface PartnerCatalogManagerProps {
  partnerId: string;
  partnerName: string;
  allowedSections: PartnerItemSection[];
  onNotify: (msg: string) => void;
}

const FOOD_CATEGORY_SUGGESTIONS = [
  'Tiffin & Breakfast',
  'Meals & Biryani',
  'Tea & Snacks',
  'Bakery & Juices',
];

const GROCERY_CATEGORY_SUGGESTIONS = [
  'Staples & Grains',
  'Oils & Spices',
  'Dairy & Beverages',
  'Snacks & Home Care',
];

interface ItemFormState {
  section: PartnerItemSection;
  name: string;
  category: string;
  price: string;
  unit: string;
  description: string;
  dietary: PartnerItemDietary;
  inStock: boolean;
}

export function PartnerCatalogManager({
  partnerId,
  partnerName,
  allowedSections,
  onNotify,
}: PartnerCatalogManagerProps) {
  const defaultSection: PartnerItemSection = allowedSections.includes('food') ? 'food' : 'grocery';

  const [items, setItems] = useState<PartnerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [form, setForm] = useState<ItemFormState>({
    section: defaultSection,
    name: '',
    category: defaultSection === 'food' ? FOOD_CATEGORY_SUGGESTIONS[0] : GROCERY_CATEGORY_SUGGESTIONS[0],
    price: '',
    unit: defaultSection === 'food' ? '1 plate' : '1 pack',
    description: '',
    dietary: defaultSection === 'food' ? 'veg' : 'none',
    inStock: true,
  });

  const loadItems = useCallback(async () => {
    setLoading(true);
    const list = await fetchPartnerItems(partnerId, undefined, true);
    setItems(list);
    setLoading(false);
  }, [partnerId]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const resetForm = (sec: PartnerItemSection = defaultSection) => {
    setEditingId(null);
    setForm({
      section: sec,
      name: '',
      category: sec === 'food' ? FOOD_CATEGORY_SUGGESTIONS[0] : GROCERY_CATEGORY_SUGGESTIONS[0],
      price: '',
      unit: sec === 'food' ? '1 plate' : '1 pack',
      description: '',
      dietary: sec === 'food' ? 'veg' : 'none',
      inStock: true,
    });
    setErrorMsg('');
  };

  const handleEdit = (item: PartnerItem) => {
    setEditingId(item.itemId);
    setForm({
      section: item.section,
      name: item.name,
      category: item.category,
      price: item.price > 0 ? String(item.price) : '',
      unit: item.unit,
      description: item.description,
      dietary: item.dietary,
      inStock: item.inStock,
    });
    setErrorMsg('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setErrorMsg('Enter an item or dish name.');
      return;
    }
    const parsedPrice = form.price.trim() === '' ? 0 : Number(form.price);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > FIELD_LIMITS.itemPriceMax) {
      setErrorMsg('Enter a valid price in ₹ (leave blank or 0 if price varies by weight).');
      return;
    }

    const itemId = editingId || slugifyItemId(form.name);
    if (!FIELD_LIMITS.idPattern.test(itemId)) {
      setErrorMsg('Invalid item ID.');
      return;
    }

    setErrorMsg('');
    setSaving(true);
    try {
      const cleaned = sanitizePartnerItemInput({
        itemId,
        partnerId,
        section: form.section,
        name: form.name,
        category: form.category,
        price: parsedPrice,
        unit: form.unit,
        description: form.description,
        dietary: form.dietary,
        inStock: form.inStock,
      });

      const ref = doc(db, 'partners', partnerId, 'items', itemId);
      if (!editingId) {
        await setDoc(ref, {
          ...cleaned,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        onNotify(`Added "${cleaned.name}" to ${partnerName}.`);
      } else {
        await updateDoc(ref, {
          section: cleaned.section,
          name: cleaned.name,
          category: cleaned.category,
          price: cleaned.price,
          unit: cleaned.unit,
          description: cleaned.description,
          dietary: cleaned.dietary,
          inStock: cleaned.inStock,
          updatedAt: serverTimestamp(),
        });
        onNotify(`Updated "${cleaned.name}".`);
      }
      resetForm(form.section);
      await loadItems();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `partners/${partnerId}/items/${itemId}`);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStock = async (item: PartnerItem) => {
    try {
      await updateDoc(doc(db, 'partners', partnerId, 'items', item.itemId), {
        inStock: !item.inStock,
        updatedAt: serverTimestamp(),
      });
      setItems((prev) =>
        prev.map((row) =>
          row.itemId === item.itemId ? { ...row, inStock: !item.inStock } : row,
        ),
      );
      onNotify(`${item.name} marked ${!item.inStock ? 'in stock' : 'sold out'}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `partners/${partnerId}/items/${item.itemId}`);
    }
  };

  const handleDelete = async (item: PartnerItem) => {
    try {
      await deleteDoc(doc(db, 'partners', partnerId, 'items', item.itemId));
      setItems((prev) => prev.filter((row) => row.itemId !== item.itemId));
      setConfirmDeleteId(null);
      if (editingId === item.itemId) resetForm(form.section);
      onNotify(`Removed "${item.name}".`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `partners/${partnerId}/items/${item.itemId}`);
    }
  };

  const categorySuggestions =
    form.section === 'food' ? FOOD_CATEGORY_SUGGESTIONS : GROCERY_CATEGORY_SUGGESTIONS;

  return (
    <div className="space-y-5">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="bg-neutral-50 border border-neutral-200 rounded-2xl p-4 space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#111111] flex items-center gap-1.5">
            <UtensilsCrossed className="w-4 h-4 text-[#063A3D]" />
            <span>
              {editingId ? 'Edit product / dish' : `Add item to ${partnerName}`}
            </span>
          </h3>
          {allowedSections.length > 1 && (
            <div className="inline-flex rounded-lg bg-white border border-neutral-200 p-0.5 text-[11px] font-bold">
              {allowedSections.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      section: sec,
                      category:
                        sec === 'food'
                          ? FOOD_CATEGORY_SUGGESTIONS[0]
                          : GROCERY_CATEGORY_SUGGESTIONS[0],
                    }))
                  }
                  className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                    form.section === sec
                      ? 'bg-[#063A3D] text-white'
                      : 'text-neutral-600 hover:text-black'
                  }`}
                >
                  {sec === 'food' ? 'Food Menu' : 'Grocery Catalog'}
                </button>
              ))}
            </div>
          )}
        </div>

        {errorMsg && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {errorMsg}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="sm:col-span-2 space-y-1">
            <label htmlFor={`ci-name-${partnerId}`} className="block text-xs font-semibold text-neutral-700">
              Item / dish name *
            </label>
            <input
              id={`ci-name-${partnerId}`}
              type="text"
              required
              maxLength={FIELD_LIMITS.itemNameMax}
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder={
                form.section === 'food'
                  ? 'e.g. Chicken Dum Biryani, Masala Dosa'
                  : 'e.g. Ponni Boiled Rice, Gold Winner Oil'
              }
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white text-sm focus:outline-none focus:border-[#063A3D]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor={`ci-price-${partnerId}`} className="block text-xs font-semibold text-neutral-700">
              Price (₹) <span className="font-normal text-neutral-400">(0 = confirm)</span>
            </label>
            <input
              id={`ci-price-${partnerId}`}
              type="number"
              min="0"
              max={FIELD_LIMITS.itemPriceMax}
              step="0.5"
              value={form.price}
              onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
              placeholder="e.g. 120"
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white text-sm tabular-nums focus:outline-none focus:border-[#063A3D]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor={`ci-unit-${partnerId}`} className="block text-xs font-semibold text-neutral-700">
              Pack / portion
            </label>
            <input
              id={`ci-unit-${partnerId}`}
              type="text"
              maxLength={FIELD_LIMITS.itemUnitMax}
              value={form.unit}
              onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))}
              placeholder={form.section === 'food' ? '1 plate / Full' : '1 kg / 500 ml'}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white text-sm focus:outline-none focus:border-[#063A3D]"
            />
          </div>

          <div className="sm:col-span-2 space-y-1">
            <label htmlFor={`ci-cat-${partnerId}`} className="block text-xs font-semibold text-neutral-700">
              Menu / aisle category *
            </label>
            <input
              id={`ci-cat-${partnerId}`}
              type="text"
              required
              maxLength={FIELD_LIMITS.itemCategoryMax}
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              placeholder="Category name"
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white text-sm focus:outline-none focus:border-[#063A3D]"
            />
            <div className="flex flex-wrap gap-1 pt-1">
              {categorySuggestions.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, category: cat }))}
                  className={`px-2 py-0.5 rounded-md text-[10.5px] font-medium border cursor-pointer ${
                    form.category === cat
                      ? 'bg-[#063A3D] text-white border-[#063A3D]'
                      : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-100'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor={`ci-diet-${partnerId}`} className="block text-xs font-semibold text-neutral-700">
              Food / pack type
            </label>
            <select
              id={`ci-diet-${partnerId}`}
              value={form.dietary}
              onChange={(e) =>
                setForm((p) => ({ ...p, dietary: e.target.value as PartnerItemDietary }))
              }
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white text-sm focus:outline-none focus:border-[#063A3D]"
            >
              <option value="veg">Veg (Green dot)</option>
              <option value="non_veg">Non-Veg (Red dot)</option>
              <option value="egg">Egg (Amber dot)</option>
              <option value="none">General / No badge</option>
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor={`ci-desc-${partnerId}`} className="block text-xs font-semibold text-neutral-700">
              Short note (optional)
            </label>
            <input
              id={`ci-desc-${partnerId}`}
              type="text"
              maxLength={FIELD_LIMITS.itemDescMax}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="e.g. Served with raita & brinjal"
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white text-sm focus:outline-none focus:border-[#063A3D]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-neutral-800 cursor-pointer">
            <input
              type="checkbox"
              checked={form.inStock}
              onChange={(e) => setForm((p) => ({ ...p, inStock: e.target.checked }))}
              className="accent-[#059669] rounded"
            />
            <span>Available / In stock now</span>
          </label>

          <div className="flex items-center gap-2">
            {editingId && (
              <button
                type="button"
                onClick={() => resetForm(form.section)}
                className="px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-neutral-300 text-neutral-700 hover:bg-neutral-100 cursor-pointer"
              >
                Cancel edit
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#063A3D] text-white hover:bg-[#0B5B5D] disabled:opacity-50 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving…' : editingId ? 'Save item' : 'Add to store'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Listed Store Items */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-neutral-600">
          <span className="font-bold text-[#111111]">
            Store menu &amp; product list ({items.length})
          </span>
          <span>Customers see only items marked &ldquo;In stock&rdquo;</span>
        </div>

        {loading ? (
          <p className="text-xs text-neutral-500 py-6 text-center bg-neutral-50 rounded-xl border border-neutral-200">
            Loading items…
          </p>
        ) : items.length === 0 ? (
          <p className="text-xs text-neutral-500 py-6 text-center bg-neutral-50 rounded-xl border border-dashed border-neutral-300">
            No items listed for {partnerName} yet. Add dishes or grocery products above so customers
            can browse this store&apos;s own menu like Swiggy / Instamart.
          </p>
        ) : (
          <div className="divide-y divide-neutral-200 border border-neutral-200 rounded-2xl bg-white overflow-hidden">
            {items.map((item) => (
              <div
                key={item.itemId}
                className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10.5px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-neutral-100 text-neutral-700">
                      {item.section === 'food' ? 'Food' : 'Grocery'} · {item.category}
                    </span>
                    {!item.inStock && (
                      <span className="text-[10.5px] font-bold px-2 py-0.5 rounded bg-red-100 text-red-700">
                        Sold out
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-bold text-[#111111] flex flex-wrap items-baseline gap-2">
                    <span>{item.name}</span>
                    {item.unit && (
                      <span className="text-xs font-normal text-neutral-500">({item.unit})</span>
                    )}
                    <span className="text-xs font-bold text-[#0B5B5D] tabular-nums">
                      {item.price > 0 ? `₹${item.price}` : 'Price on WhatsApp'}
                    </span>
                  </div>
                  {item.description && (
                    <p className="text-xs text-neutral-500 truncate">{item.description}</p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleToggleStock(item)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      item.inStock
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-neutral-100 text-neutral-700 border-neutral-200 hover:bg-neutral-200'
                    }`}
                  >
                    <Power className="w-3 h-3" />
                    <span>{item.inStock ? 'In stock' : 'Sold out'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEdit(item)}
                    aria-label={`Edit ${item.name}`}
                    className="p-1.5 rounded-lg text-neutral-600 hover:bg-neutral-100 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {confirmDeleteId === item.itemId ? (
                    <span className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleDelete(item)}
                        className="px-2 py-1 rounded text-[11px] font-bold bg-red-600 text-white cursor-pointer"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 rounded text-[11px] font-semibold bg-neutral-100 text-neutral-700 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.itemId)}
                      aria-label={`Delete ${item.name}`}
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
