import { useEffect, useMemo, useState } from 'react';
import { MessageCircle, Package, Phone, Store } from 'lucide-react';
import { getActiveLocationSummary } from '../lib/location';
import { fetchActivePartners } from '../lib/partners';
import { loadHudaProfile } from '../lib/profile';
import { getScannedShopIdFromUrl } from '../lib/routes';
import type { PartnerShop } from '../types';
import type { ComplianceTab } from './ComplianceModal';

interface ParcelViewProps {
  onOpenLocation: () => void;
  onGoToCab: () => void;
  onGoToGroceries: () => void;
  onGoToPartner?: () => void;
  onOpenCompliance?: (tab: ComplianceTab) => void;
}

const SHOP_WA = '919962269992';

const PARCEL_TYPES = [
  'Documents / Envelope',
  'Home Tiffin / Food Box',
  'Medicines / Prescription',
  'Keys / Forgotten Item',
  'Groceries / Shopping Bag',
  'Small Box / Electronics',
];

const WEIGHT_TIERS = [
  { id: 'light', label: 'Light (< 2 kg)', desc: 'Documents, keys, small bag' },
  { id: 'medium', label: 'Medium (2–5 kg)', desc: 'Tiffin, groceries, small carton' },
  { id: 'heavy', label: 'Heavy (5–10 kg)', desc: 'Two-wheeler rear rack / large bag' },
];

const URGENCY_OPTIONS = ['Pickup Now', 'Within 2 hours', 'Schedule for later'];

const PARCEL_VEHICLES = [
  { id: 'bike', label: 'Two-Wheeler', desc: 'Up to 10 kg · Fast local drop' },
  { id: 'auto', label: 'Auto / 3-Wheeler', desc: 'Boxes, sacks & medium loads' },
  { id: 'mini_truck', label: 'Mini Truck / Goods', desc: 'Bulk cartons & shifting' },
];

export function ParcelView({
  onOpenLocation,
  onGoToCab,
  onGoToGroceries,
  onGoToPartner,
  onOpenCompliance,
}: ParcelViewProps) {
  const profile = useMemo(() => loadHudaProfile(), []);
  const loc = getActiveLocationSummary();

  const [partners, setPartners] = useState<PartnerShop[]>([]);
  const [selectedPartnerId, setSelectedPartnerId] = useState('');
  const [itemType, setItemType] = useState(PARCEL_TYPES[0]);
  const [weight, setWeight] = useState(WEIGHT_TIERS[0].id);
  const [parcelVehicle, setParcelVehicle] = useState(PARCEL_VEHICLES[0].id);
  const [urgency, setUrgency] = useState(URGENCY_OPTIONS[0]);
  const [pickupAddress, setPickupAddress] = useState(
    loc.hasLocation ? `${loc.title}${loc.subtitle ? `, ${loc.subtitle}` : ''}` : '',
  );
  const [dropAddress, setDropAddress] = useState('');
  const [senderName, setSenderName] = useState(profile.name);
  const [senderPhone, setSenderPhone] = useState(profile.phone);
  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [fragile, setFragile] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    let active = true;
    const scannedId = getScannedShopIdFromUrl();
    void fetchActivePartners('parcel').then((list) => {
      if (!active) return;
      setPartners(list);
      if (list.length > 0) {
        const matched = scannedId ? list.find((p) => p.partnerId === scannedId) : undefined;
        setSelectedPartnerId((matched || list[0]).partnerId);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const selectedPartner = useMemo(
    () => partners.find((p) => p.partnerId === selectedPartnerId) || null,
    [partners, selectedPartnerId],
  );
  const targetWa = selectedPartner?.whatsappNumber.replace(/[^0-9]/g, '') || SHOP_WA;
  const targetPhoneDisplay = selectedPartner?.phone || '+91 99622 69992';
  const targetPhoneHref = `tel:${targetPhoneDisplay.replace(/[^0-9+]/g, '') || '+919962269992'}`;

  const canSubmit = pickupAddress.trim().length >= 5 && dropAddress.trim().length >= 5;

  const whatsappHref = useMemo(() => {
    const label = selectedPartner ? selectedPartner.name : 'Huda Parcel Delivery';
    const weightLabel = WEIGHT_TIERS.find((w) => w.id === weight)?.label || weight;
    const vehLabel = PARCEL_VEHICLES.find((v) => v.id === parcelVehicle)?.label || parcelVehicle;
    const lines = [`*${label} — Parcel Request (via Huda App)*`];
    lines.push(`Item: ${itemType} (${weightLabel})`);
    lines.push(`Vehicle: ${vehLabel}`);
    lines.push(`When: ${urgency}`);
    if (fragile) lines.push('Handling: Fragile / Keep upright');
    lines.push('');
    lines.push(`Pickup: ${pickupAddress.trim()}`);
    if (senderName.trim() || senderPhone.trim()) {
      lines.push(`Sender: ${senderName.trim()}${senderPhone.trim() ? ` (${senderPhone.trim()})` : ''}`);
    }
    lines.push(`Drop: ${dropAddress.trim()}`);
    if (receiverName.trim() || receiverPhone.trim()) {
      lines.push(`Receiver: ${receiverName.trim()}${receiverPhone.trim() ? ` (${receiverPhone.trim()})` : ''}`);
    }
    if (note.trim()) {
      lines.push('');
      lines.push(`Note: ${note.trim()}`);
    }
    return `https://wa.me/${targetWa}?text=${encodeURIComponent(lines.join('\n'))}`;
  }, [dropAddress, fragile, itemType, note, parcelVehicle, pickupAddress, receiverName, receiverPhone, selectedPartner, senderName, senderPhone, targetWa, urgency, weight]);

  return (
    <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 space-y-6">
      <div className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-violet-100 text-[#7c3aed] flex items-center justify-center shrink-0">
            <Package className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-xl sm:text-2xl lg:text-[28px] font-bold text-[#111111] leading-tight">
              Huda Parcel
            </h1>
            <p className="text-sm text-neutral-600 mt-1">
              Local pickup &amp; drop delivery across Seven Wells &amp; nearby · Direct rider confirmation
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={onGoToCab}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-50 text-[#059669] hover:bg-emerald-100 transition-colors cursor-pointer"
          >
            Book a Cab / Auto
          </button>
          <button
            type="button"
            onClick={onGoToGroceries}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-orange-50 text-[#ea580c] hover:bg-orange-100 transition-colors cursor-pointer"
          >
            Groceries
          </button>
        </div>
      </div>

      {/* Partner Courier / Runner Selector */}
      {partners.length > 0 && (
        <section className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-2.5" aria-label="Choose local delivery partner">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111111]">
              <Store className="w-4 h-4 text-[#7c3aed]" />
              <span>Select local courier / runner ({partners.length})</span>
            </span>
            <span className="text-[11px] text-neutral-500">Confirm charges directly before pickup</span>
          </div>
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {partners.map((p) => {
              const active = p.partnerId === selectedPartnerId;
              return (
                <button
                  key={p.partnerId}
                  type="button"
                  onClick={() => setSelectedPartnerId(p.partnerId)}
                  className={`px-3.5 py-2.5 rounded-xl border text-left shrink-0 transition-colors cursor-pointer min-w-[200px] ${
                    active
                      ? 'bg-violet-50 border-[#7c3aed]'
                      : 'bg-neutral-50/70 border-neutral-200 hover:border-violet-300'
                  }`}
                >
                  <div className="text-xs font-bold text-[#111111] truncate">{p.name}</div>
                  <div className="text-[11px] text-neutral-600 mt-0.5 truncate">
                    {p.area}{p.hours ? ` · ${p.hours}` : ''}{p.isOnline === false ? ' · Offline' : ''}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Form */}
        <section className="lg:col-span-8 bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="space-y-2">
            <label className="block text-xs font-bold text-neutral-700">What are you sending?</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {PARCEL_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setItemType(t)}
                  className={`px-3 py-2.5 rounded-xl text-xs font-semibold border text-left transition-colors cursor-pointer ${
                    itemType === t
                      ? 'bg-violet-50 border-[#7c3aed] text-[#5b21b6]'
                      : 'bg-neutral-50/60 border-neutral-200 text-neutral-700 hover:border-violet-300'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {WEIGHT_TIERS.map((tier) => (
              <button
                key={tier.id}
                type="button"
                onClick={() => setWeight(tier.id)}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  weight === tier.id
                    ? 'bg-[#7c3aed] text-white border-[#7c3aed]'
                    : 'bg-white text-neutral-800 border-neutral-200 hover:border-violet-300'
                }`}
              >
                <div className="text-xs font-bold">{tier.label}</div>
                <div className={`text-[11px] mt-0.5 ${weight === tier.id ? 'text-violet-100' : 'text-neutral-500'}`}>
                  {tier.desc}
                </div>
              </button>
            ))}
          </div>

          <div className="space-y-2 pt-2 border-t border-neutral-100">
            <label className="block text-xs font-bold text-neutral-700">Preferred delivery vehicle (Porter-style)</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {PARCEL_VEHICLES.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setParcelVehicle(v.id)}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    parcelVehicle === v.id
                      ? 'bg-violet-50 border-[#7c3aed] text-[#5b21b6]'
                      : 'bg-neutral-50/60 border-neutral-200 text-neutral-800 hover:border-violet-300'
                  }`}
                >
                  <div className="text-xs font-bold">{v.label}</div>
                  <div className="text-[11px] text-neutral-500 mt-0.5">{v.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-neutral-100">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="pr-pickup" className="text-xs font-bold text-neutral-700">
                  Pickup address *
                </label>
                <button
                  type="button"
                  onClick={onOpenLocation}
                  className="text-[11px] font-semibold text-[#7c3aed] hover:underline cursor-pointer"
                >
                  Use saved location
                </button>
              </div>
              <textarea
                id="pr-pickup"
                rows={2}
                value={pickupAddress}
                onChange={(e) => setPickupAddress(e.target.value)}
                placeholder="Shop/house no., street, landmark"
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#7c3aed]"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Sender name"
                  className="px-3 py-2 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#7c3aed]"
                />
                <input
                  type="tel"
                  value={senderPhone}
                  onChange={(e) => setSenderPhone(e.target.value)}
                  placeholder="Sender phone"
                  className="px-3 py-2 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#7c3aed]"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="pr-drop" className="block text-xs font-bold text-neutral-700">
                Drop address *
              </label>
              <textarea
                id="pr-drop"
                rows={2}
                value={dropAddress}
                onChange={(e) => setDropAddress(e.target.value)}
                placeholder="Recipient street, floor, landmark"
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#7c3aed]"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={receiverName}
                  onChange={(e) => setReceiverName(e.target.value)}
                  placeholder="Receiver name"
                  className="px-3 py-2 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#7c3aed]"
                />
                <input
                  type="tel"
                  value={receiverPhone}
                  onChange={(e) => setReceiverPhone(e.target.value)}
                  placeholder="Receiver phone"
                  className="px-3 py-2 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#7c3aed]"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-neutral-100">
            <div className="flex flex-wrap gap-2">
              {URGENCY_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setUrgency(opt)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                    urgency === opt
                      ? 'bg-[#7c3aed] text-white border-[#7c3aed]'
                      : 'bg-neutral-50 text-neutral-700 border-neutral-200'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-neutral-800 cursor-pointer">
              <input
                type="checkbox"
                checked={fragile}
                onChange={(e) => setFragile(e.target.checked)}
                className="accent-[#7c3aed] rounded"
              />
              <span>Fragile / keep upright</span>
            </label>
          </div>

          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={200}
            placeholder="Gate code, pickup instructions, or preferred time window..."
            className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#7c3aed]"
          />
        </section>

        {/* Right: Summary & Safety Notice */}
        <aside className="lg:col-span-4 lg:sticky lg:top-6 bg-white border border-neutral-200 rounded-2xl p-5 space-y-4">
          <h2 className="text-base font-bold text-[#111111]">Dispatch summary</h2>

          <div className="space-y-2 text-xs text-neutral-700 border-b border-neutral-100 pb-3">
            <div className="flex justify-between gap-2">
              <span className="text-neutral-500">Item</span>
              <span className="font-semibold text-right">{itemType}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-neutral-500">Weight</span>
              <span className="font-semibold">{WEIGHT_TIERS.find((w) => w.id === weight)?.label}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-neutral-500">Pickup</span>
              <span className="font-semibold">{urgency}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-neutral-500">Vehicle</span>
              <span className="font-semibold text-right">
                {PARCEL_VEHICLES.find((v) => v.id === parcelVehicle)?.label}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-neutral-500">Partner</span>
              <span className="font-semibold text-right">{selectedPartner ? selectedPartner.name : 'Huda Local Desk'}</span>
            </div>
          </div>

          <p className="text-[11.5px] text-amber-950 bg-amber-50 border border-amber-200/80 rounded-xl p-3 leading-relaxed">
            <strong>Important Disclaimer (Customer Care &amp; Own Risk):</strong> Parcels are packed
            and sent at the customer&apos;s own care, inspection, and risk. Do not send cash,
            jewellery, alcohol, tobacco, flammables, weapons, unprescribed Schedule X drugs, or
            illegal goods. Confirm fare and receiver handover photo/OTP directly with the independent
            rider on WhatsApp (Huda charges only a minimum platform rent / commission to build and
            maintain the app).{' '}
            {onOpenCompliance && (
              <button
                type="button"
                onClick={() => onOpenCompliance('terms')}
                className="font-semibold underline cursor-pointer"
              >
                Terms &amp; disclaimers
              </button>
            )}
          </p>

          {onGoToPartner && (
            <button
              type="button"
              onClick={onGoToPartner}
              className="w-full py-2 px-3 rounded-xl text-[11.5px] font-semibold bg-neutral-50 text-[#063A3D] border border-neutral-200 hover:bg-neutral-100 transition-colors cursor-pointer"
            >
              Own a bike, auto, or mini truck? Deliver with Huda →
            </button>
          )}

          <div className="space-y-2">
            {canSubmit ? (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold bg-[#7c3aed] text-white hover:bg-[#6d28d9] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Send parcel request</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="w-full py-3 rounded-xl text-sm font-bold bg-neutral-200 text-neutral-500 cursor-not-allowed"
              >
                Enter pickup &amp; drop address
              </button>
            )}
            <a
              href={targetPhoneHref}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold bg-neutral-50 text-neutral-800 border border-neutral-200 hover:bg-neutral-100 transition-colors tabular-nums"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Call {selectedPartner ? 'rider' : 'desk'} · {targetPhoneDisplay}</span>
            </a>
          </div>
        </aside>
      </div>
    </main>
  );
}
