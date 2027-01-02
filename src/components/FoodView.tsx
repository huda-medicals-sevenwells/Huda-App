import { useEffect, useMemo, useState } from 'react';
import {
  MessageCircle,
  Minus,
  Phone,
  Plus,
  Search,
  ShieldAlert,
  Store,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { getActiveLocationSummary } from '../lib/location';
import { fetchActivePartners, fetchPartnerItems } from '../lib/partners';
import { loadHudaProfile } from '../lib/profile';
import { getScannedShopIdFromUrl } from '../lib/routes';
import type { PartnerItem, PartnerItemDietary, PartnerShop } from '../types';
import type { ComplianceTab } from './ComplianceModal';

interface FoodViewProps {
  onOpenLocation: () => void;
  onGoToGroceries: () => void;
  onGoToParcel: () => void;
  onGoToPartner?: () => void;
  onOpenCompliance?: (tab: ComplianceTab) => void;
}

interface FoodCartItem {
  id: string;
  name: string;
  qty: number;
  price: number;
  unit?: string;
}

const SHOP_WA = '919962269992';
const DESK_CART_KEY = '__huda_food_desk__';

function DietaryBadge({ dietary }: { dietary: PartnerItemDietary }) {
  if (dietary === 'none') return null;
  const color =
    dietary === 'veg'
      ? { border: 'border-emerald-600', dot: 'bg-emerald-600', label: 'Veg' }
      : dietary === 'non_veg'
        ? { border: 'border-rose-600', dot: 'bg-rose-600', label: 'Non-Veg' }
        : { border: 'border-amber-600', dot: 'bg-amber-600', label: 'Egg' };
  return (
    <span
      title={color.label}
      aria-label={color.label}
      className={`inline-flex items-center justify-center w-3.5 h-3.5 rounded-[3px] border ${color.border} shrink-0`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${color.dot}`} />
    </span>
  );
}

export function FoodView({
  onOpenLocation,
  onGoToGroceries,
  onGoToParcel,
  onGoToPartner,
  onOpenCompliance,
}: FoodViewProps) {
  const [partners, setPartners] = useState<PartnerShop[]>([]);
  const [partnersLoading, setPartnersLoading] = useState(true);
  const [selectedPartnerId, setSelectedPartnerId] = useState('');
  const [storeItems, setStoreItems] = useState<PartnerItem[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);

  const [activeCat, setActiveCat] = useState<string>('All');
  const [cartsByPartner, setCartsByPartner] = useState<Record<string, FoodCartItem[]>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [fulfil, setFulfil] = useState<'pickup' | 'delivery'>('pickup');
  const [dietPref, setDietPref] = useState<'any' | 'veg' | 'halal' | 'jain'>('any');
  const [note, setNote] = useState('');

  const profile = useMemo(() => loadHudaProfile(), []);
  const loc = getActiveLocationSummary();

  useEffect(() => {
    let active = true;
    const scannedId = getScannedShopIdFromUrl();
    setPartnersLoading(true);
    void fetchActivePartners('food')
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

  // Load this specific restaurant's own menu items whenever selectedPartnerId changes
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
    void fetchPartnerItems(selectedPartnerId, 'food')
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

  const setActiveCart = (updater: (prev: FoodCartItem[]) => FoodCartItem[]) => {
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
      const cat = item.category || 'Popular';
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
        (i) =>
          i.name.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q) ||
          i.description.toLowerCase().includes(q),
      );
    }
    if (activeCat === 'All') return storeItems;
    return storeItems.filter((i) => i.category === activeCat);
  }, [activeCat, isSearching, storeItems, trimmedQuery]);

  const addStoreItem = (item: PartnerItem) => {
    setActiveCart((prev) => {
      const found = prev.find((c) => c.id === item.itemId || c.name.toLowerCase() === item.name.toLowerCase());
      if (found) {
        return prev.map((c) => (c.id === found.id ? { ...c, qty: c.qty + 1 } : c));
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
      const found = prev.find((i) => i.name.toLowerCase() === name.toLowerCase());
      if (found) return prev.map((i) => (i.id === found.id ? { ...i, qty: i.qty + 1 } : i));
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
      prev.map((i) => (i.id === id ? { ...i, qty: i.qty + delta } : i)).filter((i) => i.qty > 0),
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
    const label = selectedPartner ? selectedPartner.name : 'Huda Food Order';
    const lines = [`*${label} — Food Order (via Huda App)*`];
    lines.push(
      `Fulfillment: ${
        effectiveFulfil === 'delivery'
          ? 'Home delivery'
          : `Counter pickup at ${selectedPartner ? selectedPartner.name : 'restaurant'}`
      }`,
    );
    if (dietPref !== 'any') lines.push(`Preference: ${dietPref.toUpperCase()}`);
    if (profile.name) lines.push(`Name: ${profile.name}`);
    if (profile.phone) lines.push(`Phone: ${profile.phone}`);
    if (effectiveFulfil === 'delivery' && loc.hasLocation) {
      lines.push(`Delivery address: ${loc.title}${loc.subtitle ? ` — ${loc.subtitle}` : ''}`);
    }
    lines.push('');
    lines.push('Order items:');
    cart.forEach((i, idx) => {
      const unitStr = i.unit ? ` (${i.unit})` : '';
      const priceStr = i.price > 0 ? ` — ₹${i.price * i.qty}` : ' — price to confirm';
      lines.push(`${idx + 1}. ${i.name}${unitStr} × ${i.qty}${priceStr}`);
    });
    if (pricedSubtotal > 0) {
      lines.push('');
      lines.push(
        `Estimated item subtotal: ₹${pricedSubtotal}${hasUnpricedItems ? ' (+ unpriced custom items)' : ''} — final bill & taxes confirmed by eatery`,
      );
    }
    if (note.trim()) {
      lines.push('');
      lines.push(`Cooking / allergy note: ${note.trim()}`);
    }
    return `https://wa.me/${targetWa}?text=${encodeURIComponent(lines.join('\n'))}`;
  }, [
    cart,
    dietPref,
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
          <div className="w-11 h-11 rounded-xl bg-rose-100 text-[#e11d48] flex items-center justify-center shrink-0">
            <UtensilsCrossed className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-xl sm:text-2xl lg:text-[28px] font-bold text-[#111111] leading-tight">
              Huda Food
            </h1>
            <p className="text-sm text-neutral-600 mt-1">
              Each participating restaurant &amp; tiffin kitchen lists its own menu and prices directly inside its store
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={onGoToGroceries}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-orange-50 text-[#ea580c] hover:bg-orange-100 transition-colors cursor-pointer"
          >
            Instamart
          </button>
          <button
            type="button"
            onClick={onGoToParcel}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-violet-50 text-[#7c3aed] hover:bg-violet-100 transition-colors cursor-pointer"
          >
            Send a Parcel
          </button>
        </div>
      </div>

      {/* Swiggy-Food Style Restaurants & Kitchens Storefront Rail */}
      {partnersLoading ? (
        <section className="bg-white border border-neutral-200 rounded-2xl p-5 text-xs text-neutral-500">
          Loading participating restaurants and kitchens…
        </section>
      ) : partners.length > 0 ? (
        <section className="bg-white border border-neutral-200 rounded-2xl p-4 sm:p-5 space-y-3" aria-label="Choose restaurant or kitchen">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#111111]">
              <Store className="w-4 h-4 text-[#e11d48]" />
              <span>Restaurants &amp; Kitchens ({partners.length})</span>
            </span>
            <span className="text-[11px] text-neutral-500">
              Select a restaurant to view its own menu &amp; prices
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
                      ? 'bg-rose-50 border-[#e11d48] shadow-sm'
                      : 'bg-neutral-50/70 border-neutral-200 hover:border-rose-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-bold text-[#111111] truncate">{p.name}</div>
                    <div className="flex items-center gap-1 shrink-0">
                      {storeCartCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-[#e11d48] text-white text-[10px] font-bold tabular-nums">
                          {storeCartCount} in cart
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
                    {p.licenceNumber && <span className="tabular-nums">· FSSAI: {p.licenceNumber}</span>}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="bg-white border border-dashed border-rose-300 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm sm:text-base font-bold text-[#111111]">
              Local restaurant storefronts are onboarding
            </h2>
            <p className="text-xs text-neutral-600 leading-relaxed max-w-2xl">
              Each participating hotel, biryani shop, tiffin centre, or bakery publishes its own menu
              and dish prices inside its store here. Until nearby kitchens finish listing their menus,
              you can still type a custom dish request below or register your kitchen in the Partner Portal.
            </p>
          </div>
          {onGoToPartner && (
            <button
              type="button"
              onClick={onGoToPartner}
              className="px-4 py-2.5 rounded-xl text-xs font-bold bg-[#e11d48] text-white hover:bg-[#be123c] transition-colors shrink-0 cursor-pointer"
            >
              List your restaurant / kitchen →
            </button>
          )}
        </section>
      )}

      {/* Selected Storefront Header Banner */}
      {selectedPartner && (
        <div className="bg-gradient-to-r from-rose-950 via-rose-900 to-[#0a0a0a] text-white rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10.5px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-white/15 text-rose-100">
                Restaurant Storefront
              </span>
              <span className="text-[11px] text-rose-200">{selectedPartner.area}</span>
              {selectedPartner.hours && (
                <span className="text-[11px] text-rose-200">· {selectedPartner.hours}</span>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-bold truncate">{selectedPartner.name}</h2>
            <p className="text-xs text-rose-100/90">
              {selectedPartner.deliveryNote || (selectedPartner.deliveryEnabled ? 'Counter pickup & local delivery available' : 'Counter pickup when freshly packed')}
              {selectedPartner.licenceNumber ? ` · FSSAI: ${selectedPartner.licenceNumber}` : ''}
            </p>
          </div>
          <div className="text-xs text-rose-100 shrink-0 tabular-nums">
            {storeItems.length} {storeItems.length === 1 ? 'dish' : 'dishes'} listed
          </div>
        </div>
      )}

      {/* 3-Zone Store Menu Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Category Rail (derived from this restaurant's own menu) */}
        <aside className="lg:col-span-2 lg:sticky lg:top-6">
          <div className="text-xs font-bold text-neutral-500 hidden lg:block px-2 mb-2">
            {selectedPartner ? `${selectedPartner.name} Menu` : 'Menu'}
          </div>
          <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveCat('All');
              }}
              className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap lg:whitespace-normal text-left shrink-0 border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                !isSearching && activeCat === 'All'
                  ? 'bg-[#e11d48] text-white border-[#e11d48]'
                  : 'bg-white text-neutral-700 border-neutral-200 hover:border-rose-300 hover:bg-rose-50/40'
              }`}
            >
              <span>All dishes</span>
              <span className={`hidden lg:inline text-[11px] tabular-nums ${!isSearching && activeCat === 'All' ? 'text-rose-100' : 'text-neutral-400'}`}>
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
                  className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap lg:whitespace-normal text-left shrink-0 border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                    isActive
                      ? 'bg-[#e11d48] text-white border-[#e11d48]'
                      : 'bg-white text-neutral-700 border-neutral-200 hover:border-rose-300 hover:bg-rose-50/40'
                  }`}
                >
                  <span>{cat.label}</span>
                  <span className={`hidden lg:inline text-[11px] tabular-nums ${isActive ? 'text-rose-100' : 'text-neutral-400'}`}>
                    {cat.count}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Center: Search + Store Menu Items + Custom Dish Fallback */}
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
                    ? `Search ${selectedPartner.name} menu or type custom dish...`
                    : 'Type any dish or tiffin request...'
                }
                aria-label="Search menu or add custom dish"
                className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-white border border-neutral-300 text-sm focus:outline-none focus:border-[#e11d48]"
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
              className={`px-4 py-2.5 rounded-xl text-sm font-bold shrink-0 transition-colors ${
                trimmedQuery
                  ? 'bg-[#e11d48] text-white hover:bg-[#be123c] cursor-pointer'
                  : 'bg-neutral-200 text-neutral-500 cursor-not-allowed'
              }`}
            >
              Add custom
            </button>
          </form>

          {itemsLoading ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center text-xs text-neutral-500">
              Loading {selectedPartner ? `${selectedPartner.name} ` : ''}menu…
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
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-neutral-500 truncate">
                          {item.category}
                        </span>
                        <DietaryBadge dietary={item.dietary} />
                      </div>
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
                        <div className="inline-flex items-center gap-2 bg-rose-50 border border-rose-200 rounded-lg px-1.5 py-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => changeQty(inCart.id, -1)}
                            aria-label={`Remove one ${item.name}`}
                            className="w-6 h-6 rounded flex items-center justify-center text-[#e11d48] hover:bg-rose-100 cursor-pointer"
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
                            className="w-6 h-6 rounded flex items-center justify-center text-[#e11d48] hover:bg-rose-100 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => addStoreItem(item)}
                          className="px-4 py-1.5 rounded-lg text-xs font-bold bg-rose-50 text-[#e11d48] border border-rose-200 hover:bg-[#e11d48] hover:text-white transition-colors cursor-pointer shrink-0"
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
                    Add <strong>{trimmedQuery}</strong> as a custom request — the kitchen will
                    confirm availability and price directly on WhatsApp.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      addCustomItem(trimmedQuery);
                      setSearchQuery('');
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-[#e11d48] text-white hover:bg-[#be123c] cursor-pointer"
                  >
                    + Add &ldquo;{trimmedQuery}&rdquo;
                  </button>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-[#111111]">
                    {selectedPartner
                      ? `${selectedPartner.name} has not published dishes to its store menu yet.`
                      : 'No restaurant dishes published yet.'}
                  </p>
                  <p className="text-xs text-neutral-600 max-w-md mx-auto leading-relaxed">
                    Restaurant owners can add their dishes, prices, and portions from the Partner Portal.
                    Customers can type any dish in the box above to message the eatery directly on WhatsApp.
                  </p>
                  {onGoToPartner && (
                    <button
                      type="button"
                      onClick={onGoToPartner}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-[#063A3D] text-white hover:bg-[#0B5B5D] cursor-pointer"
                    >
                      Manage menu in Partner Portal →
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {/* Important Customer Care & Own-Risk Disclaimer + Minimum Commission Notice */}
          <div className="rounded-xl bg-amber-50/80 border border-amber-200/90 p-3.5 sm:p-4 text-xs text-amber-950 space-y-1.5 leading-relaxed">
            <div className="font-bold flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
              <span>Important Disclaimer: Customer Care &amp; Use at Own Risk</span>
            </div>
            <p>
              All food items, ingredients, cooking hygiene, packaging, and delivery are supplied
              directly by the selected independent restaurant/kitchen and are{' '}
              <strong>ordered and consumed at the customer&apos;s own care, discretion, and risk</strong>.
              Always verify the eatery&apos;s FSSAI registration, allergen suitability (Veg / Halal /
              Jain), and intact tamper-evident seal before eating. Huda charges participating partners
              only a <strong>minimum platform rent / minimum service commission strictly to build, host,
              and maintain the app</strong>.{' '}
              {onOpenCompliance && (
                <button
                  type="button"
                  onClick={() => onOpenCompliance('terms')}
                  className="font-semibold text-[#e11d48] underline cursor-pointer"
                >
                  Full Terms &amp; Disclaimers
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
                    List your restaurant
                  </button>
                </>
              )}
            </p>
          </div>
        </section>

        {/* Right: Sticky Order Panel (scoped per selected restaurant) */}
        <aside className="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-6 bg-white border border-neutral-200 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#111111] truncate">
                Your order {totalCount > 0 && <span className="text-[#e11d48] tabular-nums">({totalCount})</span>}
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
              Tap dishes from {selectedPartner ? selectedPartner.name : 'the menu'} or type a custom
              request to send directly on WhatsApp.
            </p>
          ) : (
            <>
              <div className="divide-y divide-neutral-100 max-h-60 overflow-y-auto">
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
                    Est. subtotal{hasUnpricedItems ? ' (+ custom)' : ''}
                  </span>
                  <span className="font-bold text-[#111111] tabular-nums">₹{pricedSubtotal}</span>
                </div>
              )}
            </>
          )}

          <div>
            <div className="text-[11px] font-bold text-neutral-600 mb-1.5">Dietary preference</div>
            <div className="grid grid-cols-4 gap-1">
              {(
                [
                  { id: 'any', label: 'Any' },
                  { id: 'veg', label: 'Veg' },
                  { id: 'halal', label: 'Halal' },
                  { id: 'jain', label: 'Jain' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDietPref(opt.id)}
                  className={`py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                    dietPref === opt.id
                      ? 'bg-[#e11d48] text-white border-[#e11d48]'
                      : 'bg-neutral-50 text-neutral-700 border-neutral-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {canPickup && canDeliver ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setFulfil('pickup')}
                className={`py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  effectiveFulfil === 'pickup'
                    ? 'bg-[#e11d48] text-white border-[#e11d48]'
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
                    ? 'bg-[#e11d48] text-white border-[#e11d48]'
                    : 'bg-neutral-50 text-neutral-700 border-neutral-200'
                }`}
              >
                Home delivery
              </button>
            </div>
          ) : (
            <p className="text-[11.5px] text-neutral-700 bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2">
              {canPickup
                ? 'Pickup at eatery when ready. Delivery is not offered by this outlet yet.'
                : 'This outlet offers delivery only.'}
            </p>
          )}

          {effectiveFulfil === 'delivery' && (
            <button
              type="button"
              onClick={onOpenLocation}
              className="w-full px-3 py-2.5 rounded-xl text-xs text-left bg-neutral-50 border border-neutral-200 hover:border-rose-300 transition-colors cursor-pointer"
            >
              <span className="font-bold text-neutral-700 block">
                {loc.hasLocation ? `Deliver to: ${loc.title}` : 'Set delivery address'}
              </span>
              <span className="text-neutral-500 truncate block">
                {loc.hasLocation ? loc.subtitle : 'Tap to choose location'}
              </span>
            </button>
          )}

          <div className="flex flex-wrap gap-1.5">
            {['Less spicy', 'No cutlery', 'Call on arrival', 'Leave at gate'].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() =>
                  setNote((prev) =>
                    prev.toLowerCase().includes(chip.toLowerCase())
                      ? prev
                      : prev.trim()
                        ? `${prev.trim()}, ${chip}`
                        : chip,
                  )
                }
                className="px-2 py-1 rounded-md text-[10.5px] font-semibold bg-neutral-100 text-neutral-700 hover:bg-rose-50 hover:text-[#e11d48] transition-colors cursor-pointer"
              >
                + {chip}
              </button>
            ))}
          </div>

          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={200}
            placeholder="Allergies, spice level, cutlery, pickup time..."
            className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#e11d48]"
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
                <span>{selectedPartner ? `Send to ${selectedPartner.name}` : 'Order on WhatsApp'}</span>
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
              <span>Call {selectedPartner ? 'eatery' : 'desk'} · {targetPhoneDisplay}</span>
            </a>
          </div>
        </aside>
      </div>
    </main>
  );
}
