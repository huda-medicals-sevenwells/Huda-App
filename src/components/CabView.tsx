import { useEffect, useMemo, useState } from 'react';
import { Car, MessageCircle, Phone, Store } from 'lucide-react';
import { getActiveLocationSummary } from '../lib/location';
import { fetchActivePartners } from '../lib/partners';
import { loadHudaProfile } from '../lib/profile';
import { getScannedShopIdFromUrl } from '../lib/routes';
import type { PartnerShop } from '../types';
import type { ComplianceTab } from './ComplianceModal';

interface CabViewProps {
  onOpenLocation: () => void;
  onGoToParcel: () => void;
  onGoToMedical: () => void;
  onGoToPartner?: () => void;
  onOpenCompliance?: (tab: ComplianceTab) => void;
}

const SHOP_WA = '919962269992';

const VEHICLES = [
  { id: 'auto', label: 'Auto Rickshaw', desc: 'Up to 3 pax · Yellow-plate local rides' },
  { id: 'bike', label: 'Bike Taxi (TN notice)', desc: '1 pax · Commercial permit required in TN' },
  { id: 'mini', label: 'Hatchback / Mini', desc: 'Up to 4 pax · AC city rides' },
  { id: 'sedan', label: 'Sedan', desc: 'Up to 4 pax · Extra boot space' },
  { id: 'suv', label: 'SUV / 6-Seater', desc: 'Family, luggage & outstation trips' },
  { id: 'airport', label: 'Airport Drop / Pickup', desc: 'Chennai Airport (MAA) transfers' },
];

const TRIP_TYPES = ['One-way', 'Round trip', 'Hourly / Wait'];

export function CabView({
  onOpenLocation,
  onGoToParcel,
  onGoToMedical,
  onGoToPartner,
  onOpenCompliance,
}: CabViewProps) {
  const profile = useMemo(() => loadHudaProfile(), []);
  const loc = getActiveLocationSummary();

  const [partners, setPartners] = useState<PartnerShop[]>([]);
  const [selectedPartnerId, setSelectedPartnerId] = useState('');
  const [vehicle, setVehicle] = useState(VEHICLES[0].id);
  const [tripType, setTripType] = useState(TRIP_TYPES[0]);
  const [pickup, setPickup] = useState(
    loc.hasLocation ? `${loc.title}${loc.subtitle ? `, ${loc.subtitle}` : ''}` : '',
  );
  const [drop, setDrop] = useState('');
  const [passengers, setPassengers] = useState('2');
  const [leaveNow, setLeaveNow] = useState(true);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState('09:00');
  const [riderName, setRiderName] = useState(profile.name);
  const [riderPhone, setRiderPhone] = useState(profile.phone);
  const [note, setNote] = useState('');

  useEffect(() => {
    let active = true;
    const scannedId = getScannedShopIdFromUrl();
    void fetchActivePartners('cab').then((list) => {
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

  const canSubmit = pickup.trim().length >= 3 && drop.trim().length >= 3;

  const whatsappHref = useMemo(() => {
    const label = selectedPartner ? selectedPartner.name : 'Huda Cab & Auto Booking';
    const vehLabel = VEHICLES.find((v) => v.id === vehicle)?.label || vehicle;
    const lines = [`*${label} — Ride Request (via Huda App)*`];
    lines.push(`Vehicle: ${vehLabel}`);
    lines.push(`Trip: ${tripType} · ${passengers} passenger(s)`);
    lines.push(`When: ${leaveNow ? 'Leave now' : `${date} at ${time}`}`);
    lines.push('');
    lines.push(`Pickup: ${pickup.trim()}`);
    lines.push(`Drop: ${drop.trim()}`);
    if (riderName.trim() || riderPhone.trim()) {
      lines.push(`Passenger: ${riderName.trim()}${riderPhone.trim() ? ` (${riderPhone.trim()})` : ''}`);
    }
    if (note.trim()) {
      lines.push('');
      lines.push(`Note: ${note.trim()}`);
    }
    return `https://wa.me/${targetWa}?text=${encodeURIComponent(lines.join('\n'))}`;
  }, [date, drop, leaveNow, note, passengers, pickup, riderName, riderPhone, selectedPartner, targetWa, time, tripType, vehicle]);

  return (
    <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 space-y-6">
      <div className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-100 text-[#059669] flex items-center justify-center shrink-0">
            <Car className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-xl sm:text-2xl lg:text-[28px] font-bold text-[#111111] leading-tight">
              Huda Cab &amp; Auto
            </h1>
            <p className="text-sm text-neutral-600 mt-1">
              Local autos, cabs &amp; airport transfers · Direct driver fare confirmation · Seven Wells &amp; nearby
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={onGoToParcel}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-violet-50 text-[#7c3aed] hover:bg-violet-100 transition-colors cursor-pointer"
          >
            Send a Parcel
          </button>
          <button
            type="button"
            onClick={onGoToMedical}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#E3F3F1] text-[#0B6F71] hover:bg-[#d2ebe8] transition-colors cursor-pointer"
          >
            Browse Medical
          </button>
        </div>
      </div>

      {/* Partner Drivers / Travels Selector */}
      {partners.length > 0 && (
        <section className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-2.5" aria-label="Choose local cab or auto partner">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111111]">
              <Store className="w-4 h-4 text-[#059669]" />
              <span>Select local driver / travels ({partners.length})</span>
            </span>
            <span className="text-[11px] text-neutral-500">Confirm fare directly before ride</span>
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
                      ? 'bg-emerald-50 border-[#059669]'
                      : 'bg-neutral-50/70 border-neutral-200 hover:border-emerald-300'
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
          {selectedPartner?.licenceNumber && (
            <p className="text-[11px] text-neutral-500 tabular-nums">
              Permit / Reg: {selectedPartner.licenceNumber}
            </p>
          )}
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Form */}
        <section className="lg:col-span-8 bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="space-y-2">
            <label className="block text-xs font-bold text-neutral-700">Select vehicle type</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {VEHICLES.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setVehicle(v.id)}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    vehicle === v.id
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-white text-neutral-800 border-neutral-200 hover:border-emerald-300'
                  }`}
                >
                  <div className="text-xs font-bold">{v.label}</div>
                  <div className={`text-[11px] mt-0.5 ${vehicle === v.id ? 'text-emerald-100' : 'text-neutral-500'}`}>
                    {v.desc}
                  </div>
                </button>
              ))}
            </div>
            {vehicle === 'bike' && (
              <p className="text-[11.5px] text-amber-950 bg-amber-50 border border-amber-300/80 rounded-xl p-3 leading-relaxed">
                <strong>Tamil Nadu Bike Taxi Notice:</strong> Private white-plate motorcycles are
                not officially cleared for commercial passenger rides in Tamil Nadu until state
                aggregator rules are notified. Request a bike ride only from a commercially
                authorized operator — or choose an <strong>Auto Rickshaw</strong> / use{' '}
                <strong>Huda Parcel</strong> for two-wheeler delivery.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-neutral-100">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="cb-pickup" className="text-xs font-bold text-neutral-700">
                  Pickup point *
                </label>
                <button
                  type="button"
                  onClick={onOpenLocation}
                  className="text-[11px] font-semibold text-[#059669] hover:underline cursor-pointer"
                >
                  Use saved location
                </button>
              </div>
              <input
                id="cb-pickup"
                type="text"
                value={pickup}
                onChange={(e) => setPickup(e.target.value)}
                placeholder="Landmark, street, or Seven Wells"
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#059669]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cb-drop" className="block text-xs font-bold text-neutral-700">
                Drop destination *
              </label>
              <input
                id="cb-drop"
                type="text"
                value={drop}
                onChange={(e) => setDrop(e.target.value)}
                placeholder="e.g. Chennai Central, Airport, Hospital"
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#059669]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-neutral-100">
            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1.5">Trip type</label>
              <div className="flex flex-col gap-1.5">
                {TRIP_TYPES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTripType(t)}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold border text-left cursor-pointer ${
                      tripType === t
                        ? 'bg-emerald-50 border-[#059669] text-[#065f46]'
                        : 'bg-neutral-50 border-neutral-200 text-neutral-700'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="cb-pax" className="block text-xs font-bold text-neutral-700">
                Passengers
              </label>
              <select
                id="cb-pax"
                value={passengers}
                onChange={(e) => setPassengers(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 text-sm bg-white focus:outline-none focus:border-[#059669]"
              >
                {['1', '2', '3', '4', '5', '6', '7+'].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === '1' ? 'passenger' : 'passengers'}
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-neutral-800 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={leaveNow}
                  onChange={(e) => setLeaveNow(e.target.checked)}
                  className="accent-[#059669] rounded"
                />
                <span>Leave right now</span>
              </label>
            </div>

            {!leaveNow && (
              <div className="space-y-2">
                <label htmlFor="cb-date" className="block text-xs font-bold text-neutral-700">
                  Date &amp; time
                </label>
                <input
                  id="cb-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#059669]"
                />
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  aria-label="Pickup time"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#059669]"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-neutral-100">
            <input
              type="text"
              value={riderName}
              onChange={(e) => setRiderName(e.target.value)}
              placeholder="Your name"
              className="px-3 py-2 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#059669]"
            />
            <input
              type="tel"
              value={riderPhone}
              onChange={(e) => setRiderPhone(e.target.value)}
              placeholder="Mobile number for driver callback"
              className="px-3 py-2 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#059669]"
            />
          </div>

          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={200}
            placeholder="Luggage count, AC preference, senior/wheelchair help, or waiting stops..."
            className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#059669]"
          />
        </section>

        {/* Right: Summary & Passenger Safety */}
        <aside className="lg:col-span-4 lg:sticky lg:top-6 bg-white border border-neutral-200 rounded-2xl p-5 space-y-4">
          <h2 className="text-base font-bold text-[#111111]">Ride summary</h2>

          <div className="space-y-2 text-xs text-neutral-700 border-b border-neutral-100 pb-3">
            <div className="flex justify-between gap-2">
              <span className="text-neutral-500">Vehicle</span>
              <span className="font-semibold text-right">
                {VEHICLES.find((v) => v.id === vehicle)?.label}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-neutral-500">Trip</span>
              <span className="font-semibold">
                {tripType} · {passengers} pax
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-neutral-500">When</span>
              <span className="font-semibold tabular-nums">
                {leaveNow ? 'Leave now' : `${date} ${time}`}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-neutral-500">Partner</span>
              <span className="font-semibold text-right">
                {selectedPartner ? selectedPartner.name : 'Huda Local Desk'}
              </span>
            </div>
          </div>

          <p className="text-[11.5px] text-amber-950 bg-amber-50 border border-amber-200/80 rounded-xl p-3 leading-relaxed">
            <strong>Important Disclaimer (Customer Care &amp; Own Risk):</strong> Huda connects you
            with independent drivers (charging partners only a minimum rent / commission to build
            and maintain the app). Rides are taken at the passenger&apos;s own care and risk —
            confirm fare upfront, verify the yellow commercial plate &amp; driver details, and share
            your live trip with family. Emergency:{' '}
            <a href="tel:112" className="font-bold underline tabular-nums">112</a> /{' '}
            <a href="tel:108" className="font-bold underline tabular-nums">108</a>.{' '}
            {onOpenCompliance && (
              <button
                type="button"
                onClick={() => onOpenCompliance('terms')}
                className="font-semibold text-[#065f46] underline cursor-pointer"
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
              Auto / cab driver? Join &amp; enable parcel delivery too →
            </button>
          )}

          <div className="space-y-2">
            {canSubmit ? (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold bg-[#059669] text-white hover:bg-[#047857] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Request ride on WhatsApp</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="w-full py-3 rounded-xl text-sm font-bold bg-neutral-200 text-neutral-500 cursor-not-allowed"
              >
                Enter pickup &amp; drop
              </button>
            )}
            <a
              href={targetPhoneHref}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold bg-neutral-50 text-neutral-800 border border-neutral-200 hover:bg-neutral-100 transition-colors tabular-nums"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Call {selectedPartner ? 'driver' : 'desk'} · {targetPhoneDisplay}</span>
            </a>
          </div>
        </aside>
      </div>
    </main>
  );
}
