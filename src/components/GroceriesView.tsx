import { useEffect, useMemo, useState } from 'react';
import {
  MessageCircle,
  Minus,
  Phone,
  Plus,
  Printer,
  Search,
  ShieldAlert,
  ShoppingBasket,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { getActiveLocationSummary } from '../lib/location';
import { fetchActivePartners, fetchPartnerItems } from '../lib/partners';
import { loadHudaProfile } from '../lib/profile';
import { getScannedShopIdFromUrl } from '../lib/routes';
import type { PartnerItem, PartnerShop } from '../types';
import type { ComplianceTab } from './ComplianceModal';

interface GroceriesViewProps {
  onOpenLocation: () => void;
  onGoToMedical: () => void;
  onGoToPrint: () => void;
  onGoToPartner?: () => void;
  onOpenCompliance?: (tab: ComplianceTab) => void;
}

interface GroceryCartItem {
  id: string;
  name: string;
  qty: number;
  price: number;
  unit?: string;
}

const SHOP_WA = '919962269992';
const DESK_CART_KEY = '__huda_grocery_desk__';

export function GroceriesView({
  onOpenLocation,
  onGoToMedical,
  onGoToPrint,
  onGoToPartner,
  onOpenCompliance,
}: GroceriesViewProps) {
  const [partners, setPartners] = useState<PartnerShop[]>([]);
  const [partnersLoading, setPartnersLoading] = useState(true);
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>('');
  const [storeItems, setStoreItems] = useState<PartnerItem[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);

  const [activeCat, setActiveCat] = useState('All');
  const [cartsByPartner, setCartsByPartner] = useState<Record<string, GroceryCartItem[]>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [fulfil, setFulfil] = useState<'delivery' | 'pickup'>('pickup');
  const [note, setNote] = useState('');

  const profile = useMemo(() => loadHudaProfile(), []);
  const loc = getActiveLocationSummary();

  useEffect(() => {
    let active = true;
    const scannedId = getScannedShopIdFromUrl();
    setPartnersLoading(true);
    void fetchActivePartners('grocery')
      .then((list) => {
        if (!active) return;
        setPartners(list);
        if (list.length > 0) {
          const matched = scannedId ? list.find((p) => p.partnerId === scannedId) : undefined;
          const chosen = matched || list[0];
          setSelectedPartnerId(chosen.partnerId);
          setFulfil(chosen.deliveryEnabled ? 'delivery' : 'pickup');
        }
      })
      .finally(() => {
        if (active) setPartnersLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedPartner = useMemo(
    () => partners.find((p) => p.partnerId === selectedPartnerId) || null,
    [partners, selectedPartnerId],
  );

  // Load this specific grocery store's own product catalog whenever selectedPartnerId changes
  useEffect(() => {
    if (!selectedPartnerId) {
      setStoreItems([]);
      setItemsLoading(false);
      return;
    }
    let active = true;
    setItemsLoading(true);
    setActiveCat('All');
    setSearchQuery('');
    void fetchPartnerItems(selectedPartnerId, 'grocery')
      .then((items) => {
        if (!active) return;
        setStoreItems(items);
      })
      .finally(() => {
        if (active) setItemsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedPartnerId]);

  const activeCartKey = selectedPartnerId || DESK_CART_KEY;
  const cart = cartsByPartner[activeCartKey] ?? [];

  const setActiveCart = (updater: (prev: GroceryCartItem[]) => GroceryCartItem[]) => {
    setCartsByPartner((all) => ({
      ...all,
      [activeCartKey]: updater(all[activeCartKey] ?? []),
    }));
  };

  const canDeliver = selectedPartner ? selectedPartner.deliveryEnabled : true;
  const canPickup = selectedPartner ? selectedPartner.pickupEnabled : true;
  const effectiveFulfil: 'delivery' | 'pickup' =
    fulfil === 'delivery' && canDeliver ? 'delivery' : canPickup ? 'pickup' : 'delivery';
  const targetWa = selectedPartner?.whatsappNumber.replace(/[^0-9]/g, '') || SHOP_WA;
  const targetPhoneDisplay = selectedPartner?.phone || '+91 99622 69992';
  const targetPhoneHref = `tel:${targetPhoneDisplay.replace(/[^0-9+]/g, '') || '+919962269992'}`;

  const categories = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of storeItems) {
      const cat = item.category || 'Daily Essentials';
      map.set(cat, (map.get(cat) || 0) + 1);
    }
    return Array.from(map.entries()).map(([label, count]) => ({ label, count }));
  }, [storeItems]);

  const trimmedQuery = searchQuery.trim();
  const isSearching = trimmedQuery.length > 0;

  const visibleItems = useMemo(() => {
    if (isSearching) {
      const q = trimmedQuery.toLowerCase();
      return storeItems.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q),
      );
    }
    if (activeCat === 'All') return storeItems;
    return storeItems.filter((item) => item.category === activeCat);
  }, [activeCat, isSearching, storeItems, trimmedQuery]);

  const addStoreItem = (item: PartnerItem) => {
    setActiveCart((prev) => {
      const found = prev.find((i) => i.id === item.itemId || i.name.toLowerCase() === item.name.toLowerCase());
      if (found) {
        return prev.map((i) => (i.id === found.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [
        ...prev,
        {
          id: item.itemId,
          name: item.name,
          qty: 1,
          price: item.price,
          unit: item.unit,
        },
      ];
    });
  };

  const addCustomItem = (rawName: string) => {
    const name = rawName.trim();
    if (!name) return;
    setActiveCart((prev) => {
      const existing = prev.find((i) => i.name.toLowerCase() === name.toLowerCase());
      if (existing) {
        return prev.map((i) => (i.id === existing.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [
        ...prev,
        {
          id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name,
          qty: 1,
          price: 0,
        },
      ];
    });
  };

  const changeQty = (id: string, delta: number) => {
    setActiveCart((prev) =>
      prev
        .map((i) => (i.id === id ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0),
    );
  };

  const removeItem = (id: string) => {
    setActiveCart((prev) => prev.filter((i) => i.id !== id));
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmedQuery) return;
    addCustomItem(trimmedQuery);
    setSearchQuery('');
  };

  const totalCount = cart.reduce((sum, i) => sum + i.qty, 0);
  const pricedSubtotal = cart.reduce((sum, i) => sum + (i.price > 0 ? i.price * i.qty : 0), 0);
  const hasUnpricedItems = cart.some((i) => i.price <= 0);

  const whatsappHref = useMemo(() => {
    const shopLabel = selectedPartner ? selectedPartner.name : 'Huda Instamart';
    const lines = [`*${shopLabel} — Instamart Order (via Huda App)*`];
    lines.push(
      `Fulfillment: ${
        effectiveFulfil === 'delivery'
          ? 'Home delivery'
          : `Counter pickup at ${selectedPartner ? selectedPartner.name : 'Seven Wells'}`
      }`,
    );
    if (profile.name) lines.push(`Name: ${profile.name}`);
    if (profile.phone) lines.push(`Phone: ${profile.phone}`);
    if (effectiveFulfil === 'delivery' && loc.hasLocation) {
      lines.push(`Location: ${loc.title}${loc.subtitle ? ` — ${loc.subtitle}` : ''}`);
    }
    lines.push('');
    lines.push('Items:');
    cart.forEach((i, idx) => {
      const unitStr = i.unit ? ` (${i.unit})` : '';
      const priceStr = i.price > 0 ? ` — ₹${i.price * i.qty}` : ' — price to confirm';
      lines.push(`${idx + 1}. ${i.name}${unitStr} × ${i.qty}${priceStr}`);
    });
    if (pricedSubtotal > 0) {
      lines.push('');
      lines.push(
        `Estimated item total: ₹${pricedSubtotal}${hasUnpricedItems ? ' (+ custom items)' : ''} — final MRP/bill confirmed by shop`,
      );
    }
    if (note.trim()) {
      lines.push('');
      lines.push(`Note: ${note.trim()}`);
    }
    return `https://wa.me/${targetWa}?text=${encodeURIComponent(lines.join('\n'))}`;
  }, [
    cart,
    effectiveFulfil,
    hasUnpricedItems,
    loc.hasLocation,
    loc.subtitle,
    loc.title,
    note,
    pricedSubtotal,
    profile.name,
    profile.phone,
    selectedPartner,
    targetWa,
  ]);

  return (
    <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-orange-100 text-[#ea580c] flex items-center justify-center shrink-0">
            <ShoppingBasket className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-xl sm:text-2xl lg:text-[28px] font-bold text-[#111111] leading-tight">
              Huda Instamart
            </h1>
            <p className="text-sm text-neutral-600 mt-1">
              Each participating kirana &amp; supermarket lists its own stock and prices directly in its storefront
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={onGoToMedical}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#E3F3F1] text-[#0B6F71] hover:bg-[#d2ebe8] transition-colors cursor-pointer"
          >
            Browse Medicals
          </button>
          <button
            type="button"
            onClick={onGoToPrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-neutral-100 text-neutral-800 hover:bg-neutral-200 transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Printing</span>
          </button>
        </div>
      </div>

      {/* Swiggy-Instamart Style Partner Grocery Store Selector */}
      {partnersLoading ? (
        <section className="bg-white border border-neutral-200 rounded-2xl p-5 text-xs text-neutral-500">
          Loading local grocery stores…
        </section>
      ) : partners.length > 0 ? (
        <section className="bg-white border border-neutral-200 rounded-2xl p-4 sm:p-5 space-y-3" aria-label="Choose local grocery store">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#111111]">
              <Store className="w-4 h-4 text-[#ea580c]" />
              <span>Local Instamart &amp; Provision Stores ({partners.length})</span>
            </span>
            <span className="text-[11px] text-neutral-500">
              Select a store to browse its own product catalog &amp; prices
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {partners.map((p) => {
              const active = p.partnerId === selectedPartnerId;
              const storeCartCount = (cartsByPartner[p.partnerId] ?? []).reduce((s, i) => s + i.qty, 0);
              return (
                <button
                  key={p.partnerId}
                  type="button"
                  onClick={() => {
                    setSelectedPartnerId(p.partnerId);
                    if (!p.deliveryEnabled) setFulfil('pickup');
                    else if (!p.pickupEnabled) setFulfil('delivery');
                  }}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                    active
                      ? 'bg-orange-50 border-[#ea580c] shadow-sm'
                      : 'bg-neutral-50/70 border-neutral-200 hover:border-orange-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-bold text-[#111111] truncate">{p.name}</div>
                    <div className="flex items-center gap-1 shrink-0">
                      {storeCartCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-[#ea580c] text-white text-[10px] font-bold tabular-nums">
                          {storeCartCount} in list
                        </span>
                      )}
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          p.isOnline === false
                            ? 'bg-neutral-200 text-neutral-600'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {p.isOnline === false ? 'Offline' : 'Open'}
                      </span>
                    </div>
                  </div>
                  <div className="text-[11px] text-neutral-600 truncate">
                    {p.area}
                    {p.hours ? ` · ${p.hours}` : ''}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-neutral-500">
                    <span>{p.deliveryEnabled ? 'Pickup & Delivery' : 'Pickup only'}</span>
                    {p.licenceNumber && <span className="tabular-nums">· FSSAI / Reg: {p.licenceNumber}</span>}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="bg-white border border-dashed border-orange-300 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm sm:text-base font-bold text-[#111111]">
              Local grocery &amp; provision stores are onboarding
            </h2>
            <p className="text-xs text-neutral-600 leading-relaxed max-w-2xl">
              Each participating kirana store or supermarket uploads its own products, pack sizes, and
              prices inside its store page here. Until nearby shops publish their items, you can enter
              your list below or register your shop in the Partner Portal.
            </p>
          </div>
          {onGoToPartner && (
            <button
              type="button"
              onClick={onGoToPartner}
              className="px-4 py-2.5 rounded-xl text-xs font-bold bg-[#ea580c] text-white hover:bg-[#c2410c] transition-colors shrink-0 cursor-pointer"
            >
              List your grocery store →
            </button>
          )}
        </section>
      )}

      {/* Selected Storefront Header Banner */}
      {selectedPartner && (
        <div className="bg-gradient-to-r from-[#7c2d12] via-[#9a3412] to-[#0a0a0a] text-white rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10.5px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-white/15 text-orange-100">
                Storefront Catalog
              </span>
              <span className="text-[11px] text-orange-200">{selectedPartner.area}</span>
              {selectedPartner.hours && (
                <span className="text-[11px] text-orange-200">· {selectedPartner.hours}</span>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-bold truncate">{selectedPartner.name}</h2>
            <p className="text-xs text-orange-100/90">
              {selectedPartner.deliveryNote || (selectedPartner.deliveryEnabled ? 'Counter pickup & local delivery available' : 'Collect at store counter when packed')}
              {selectedPartner.licenceNumber ? ` · FSSAI / Reg: ${selectedPartner.licenceNumber}` : ''}
            </p>
          </div>
          <div className="text-xs text-orange-100 shrink-0 tabular-nums">
            {storeItems.length} {storeItems.length === 1 ? 'product' : 'products'} listed
          </div>
        </div>
      )}

      {/* Desktop 3-Zone Storefront Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Store Aisle / Category Sidebar */}
        <aside className="lg:col-span-2 lg:sticky lg:top-6">
          <div className="text-xs font-bold text-neutral-500 hidden lg:block px-2 mb-2">
            {selectedPartner ? `${selectedPartner.name} Aisles` : 'Categories'}
          </div>
          <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveCat('All');
              }}
              className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap lg:whitespace-normal text-left shrink-0 border transition-colors duration-150 cursor-pointer flex items-center justify-between gap-2 ${
                !isSearching && activeCat === 'All'
                  ? 'bg-[#ea580c] text-white border-[#ea580c]'
                  : 'bg-white text-neutral-700 border-neutral-200 hover:border-orange-300 hover:bg-orange-50/40'
              }`}
            >
              <span>All items</span>
              <span
                className={`hidden lg:inline text-[11px] tabular-nums ${
                  !isSearching && activeCat === 'All' ? 'text-orange-100' : 'text-neutral-400'
                }`}
              >
                {storeItems.length}
              </span>
            </button>

            {categories.map((cat) => {
              const isActive = !isSearching && activeCat === cat.label;
              return (
                <button
                  key={cat.label}
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveCat(cat.label);
                  }}
                  className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap lg:whitespace-normal text-left shrink-0 border transition-colors duration-150 cursor-pointer flex items-center justify-between gap-2 ${
                    isActive
                      ? 'bg-[#ea580c] text-white border-[#ea580c]'
                      : 'bg-white text-neutral-700 border-neutral-200 hover:border-orange-300 hover:bg-orange-50/40'
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`hidden lg:inline text-[11px] tabular-nums ${
                      isActive ? 'text-orange-100' : 'text-neutral-400'
                    }`}
                  >
                    {cat.count}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Center: Search + Custom Add + Store Product Grid */}
        <section className="lg:col-span-6 xl:col-span-7 space-y-4 min-w-0">
          <form onSubmit={handleAddCustom} className="flex gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  selectedPartner
                    ? `Search ${selectedPartner.name} products or add custom item...`
                    : 'Type any grocery item to add to your list...'
                }
                aria-label="Search or add grocery item"
                className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-white border border-neutral-300 text-sm focus:outline-none focus:border-[#ea580c]"
              />
              {isSearching && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={!trimmedQuery}
              className={`px-4 sm:px-5 py-2.5 rounded-xl text-sm font-bold transition-colors shrink-0 ${
                trimmedQuery
                  ? 'bg-[#ea580c] text-white hover:bg-[#c2410c] cursor-pointer'
                  : 'bg-neutral-200 text-neutral-500 cursor-not-allowed'
              }`}
            >
              Add custom
            </button>
          </form>

          {itemsLoading ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center text-xs text-neutral-500">
              Loading {selectedPartner ? `${selectedPartner.name} ` : ''}catalog…
            </div>
          ) : visibleItems.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {visibleItems.map((item) => {
                const inCart = cart.find((c) => c.id === item.itemId || c.name === item.name);
                return (
                  <div
                    key={item.itemId}
                    className="bg-white border border-neutral-200 rounded-xl p-4 flex flex-col justify-between gap-3 transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div className="space-y-1">
                      <div className="text-[11px] font-medium text-neutral-500 truncate">{item.category}</div>
                      <div className="text-sm font-bold text-[#111111] leading-snug">
                        {item.name}
                      </div>
                      {item.description && (
                        <p className="text-[11.5px] text-neutral-500 line-clamp-2 leading-snug">
                          {item.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#111111] tabular-nums">
                          {item.price > 0 ? `₹${item.price}` : 'Confirm on WA'}
                        </div>
                        {item.unit && (
                          <div className="text-[10.5px] text-neutral-500 truncate">{item.unit}</div>
                        )}
                      </div>

                      {inCart ? (
                        <div className="inline-flex items-center gap-2 bg-orange-50 border border-orange-200 rounded-lg px-1.5 py-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => changeQty(inCart.id, -1)}
                            aria-label={`Remove one ${item.name}`}
                            className="w-6 h-6 rounded flex items-center justify-center text-[#ea580c] hover:bg-orange-100 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-xs font-bold text-[#111111] min-w-[18px] text-center tabular-nums">
                            {inCart.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => changeQty(inCart.id, 1)}
                            aria-label={`Add one more ${item.name}`}
                            className="w-6 h-6 rounded flex items-center justify-center text-[#ea580c] hover:bg-orange-100 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => addStoreItem(item)}
                          className="px-4 py-1.5 rounded-lg text-xs font-bold bg-orange-50 text-[#ea580c] border border-orange-200 hover:bg-[#ea580c] hover:text-white transition-colors cursor-pointer shrink-0"
                        >
                          Add
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-white border border-dashed border-neutral-300 rounded-xl p-6 sm:p-8 text-center space-y-3">
              {isSearching ? (
                <>
                  <p className="text-sm text-neutral-600">
                    Can&apos;t find <strong>{trimmedQuery}</strong> in this store&apos;s list? Add it as
                    a custom item and the shop will confirm stock and MRP on WhatsApp.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      addCustomItem(trimmedQuery);
                      setSearchQuery('');
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-[#ea580c] text-white hover:bg-[#c2410c] transition-colors cursor-pointer"
                  >
                    + Add &ldquo;{trimmedQuery}&rdquo; to your list
                  </button>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-[#111111]">
                    {selectedPartner
                      ? `${selectedPartner.name} has not published products to its storefront yet.`
                      : 'No store products published yet.'}
                  </p>
                  <p className="text-xs text-neutral-600 max-w-md mx-auto leading-relaxed">
                    Grocery shop owners can upload items, pack weights, and prices from the Partner Portal.
                    Customers can type any needed items in the search bar above to send a WhatsApp list.
                  </p>
                  {onGoToPartner && (
                    <button
                      type="button"
                      onClick={onGoToPartner}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-[#063A3D] text-white hover:bg-[#0B5B5D] cursor-pointer"
                    >
                      Manage store catalog in Partner Portal →
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {/* Important Customer Care & Own-Risk Disclaimer + Legal Metrology + Minimum Fee Notice */}
          <div className="rounded-xl bg-amber-50/80 border border-amber-200/90 p-3.5 sm:p-4 text-xs text-amber-950 space-y-1.5 leading-relaxed">
            <div className="font-bold flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
              <span>Important Disclaimer: Customer Care &amp; Use at Own Risk</span>
            </div>
            <p>
              All grocery items, loose staples, fresh produce, pricing, and delivery are handled
              directly by the selected independent store and are{' '}
              <strong>purchased and used at the customer&apos;s own care, inspection, and risk</strong>.
              On pickup or delivery, always inspect sealed packs, net weight, printed MRP, FSSAI mark,
              and manufacturing/expiry dates (Legal Metrology Rules, 2011). Huda charges partner stores
              only a <strong>minimum platform rent / minimum service commission strictly to build, host,
              and maintain the app</strong>.{' '}
              {onOpenCompliance && (
                <button
                  type="button"
                  onClick={() => onOpenCompliance('returns')}
                  className="font-semibold text-[#ea580c] underline cursor-pointer"
                >
                  Returns, MRP &amp; Disclaimers
                </button>
              )}
              {onGoToPartner && (
                <>
                  {' · '}
                  <button
                    type="button"
                    onClick={onGoToPartner}
                    className="font-semibold text-[#063A3D] underline cursor-pointer"
                  >
                    List your grocery store
                  </button>
                </>
              )}
            </p>
          </div>
        </section>

        {/* Right: Sticky Order List (scoped per selected grocery store) */}
        <aside className="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-6 bg-white border border-neutral-200 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#111111] truncate">
                Your list{' '}
                {totalCount > 0 && (
                  <span className="text-[#ea580c] tabular-nums">({totalCount})</span>
                )}
              </h2>
              {selectedPartner && (
                <p className="text-[11px] text-neutral-500 truncate">From: {selectedPartner.name}</p>
              )}
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveCart(() => [])}
                className="text-xs font-semibold text-neutral-500 hover:text-red-600 cursor-pointer shrink-0"
              >
                Clear
              </button>
            )}
          </div>

          {cart.length === 0 ? (
            <p className="text-xs text-neutral-500 py-8 text-center bg-neutral-50 rounded-xl border border-dashed border-neutral-200">
              Tap products from {selectedPartner ? selectedPartner.name : 'a store'} or type any
              custom item to build your list.
            </p>
          ) : (
            <>
              <div className="divide-y divide-neutral-100 max-h-64 overflow-y-auto">
                {cart.map((item) => (
                  <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-sm font-medium text-[#111111] block truncate">
                        {item.name}
                      </span>
                      <span className="text-[11px] text-neutral-500 tabular-nums">
                        {item.unit ? `${item.unit} · ` : ''}
                        {item.price > 0 ? `₹${item.price * item.qty}` : 'Price on WhatsApp'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-xs font-bold text-neutral-600 tabular-nums">×{item.qty}</span>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remove ${item.name}`}
                        className="p-1 rounded text-neutral-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {pricedSubtotal > 0 && (
                <div className="flex items-center justify-between text-xs pt-2 border-t border-neutral-100">
                  <span className="text-neutral-600 font-medium">
                    Est. total{hasUnpricedItems ? ' (+ custom)' : ''}
                  </span>
                  <span className="font-bold text-[#111111] tabular-nums">₹{pricedSubtotal}</span>
                </div>
              )}
            </>
          )}

          {canPickup && canDeliver ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setFulfil('pickup')}
                className={`py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  effectiveFulfil === 'pickup'
                    ? 'bg-[#ea580c] text-white border-[#ea580c]'
                    : 'bg-neutral-50 text-neutral-700 border-neutral-200'
                }`}
              >
                Counter pickup
              </button>
              <button
                type="button"
                onClick={() => setFulfil('delivery')}
                className={`py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  effectiveFulfil === 'delivery'
                    ? 'bg-[#ea580c] text-white border-[#ea580c]'
                    : 'bg-neutral-50 text-neutral-700 border-neutral-200'
                }`}
              >
                Home delivery
              </button>
            </div>
          ) : (
            <p className="text-[11.5px] text-neutral-700 bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 leading-snug">
              {canPickup
                ? 'Collect at shop when ready. This store currently offers counter pickup only.'
                : 'This store offers local delivery only.'}
            </p>
          )}

          {effectiveFulfil === 'delivery' && (
            <button
              type="button"
              onClick={onOpenLocation}
              className="w-full px-3 py-2.5 rounded-xl text-xs text-left bg-neutral-50 border border-neutral-200 hover:border-orange-300 transition-colors cursor-pointer"
            >
              <span className="font-bold text-neutral-700 block">
                {loc.hasLocation ? `Deliver to: ${loc.title}` : 'Set delivery address'}
              </span>
              <span className="text-neutral-500 truncate block">
                {loc.hasLocation ? loc.subtitle : 'Tap to choose location'}
              </span>
            </button>
          )}

          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={200}
            placeholder="Notes (brand preference, pack size, pickup/delivery time)..."
            className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#ea580c]"
          />

          <div className="space-y-2">
            {cart.length > 0 ? (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold bg-[#16a34a] text-white hover:bg-[#15803d] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>
                  {selectedPartner ? `Send to ${selectedPartner.name}` : 'Send order on WhatsApp'}
                </span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="w-full py-3 rounded-xl text-sm font-bold bg-neutral-200 text-neutral-500 cursor-not-allowed"
              >
                Add items to order
              </button>
            )}

            <a
              href={targetPhoneHref}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold bg-neutral-50 text-neutral-800 border border-neutral-200 hover:bg-neutral-100 transition-colors tabular-nums"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Call {selectedPartner ? 'store' : 'shop'} · {targetPhoneDisplay}</span>
            </a>
          </div>
        </aside>
      </div>
    </main>
  );
}
