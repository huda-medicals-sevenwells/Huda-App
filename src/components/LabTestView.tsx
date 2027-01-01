import { useEffect, useMemo, useState } from 'react';
import { Check, FlaskConical, MessageCircle, Phone, Printer, Search, Store, X } from 'lucide-react';
import { getActiveLocationSummary } from '../lib/location';
import { fetchActivePartners } from '../lib/partners';
import { loadHudaProfile } from '../lib/profile';
import { getScannedShopIdFromUrl } from '../lib/routes';
import type { PartnerShop } from '../types';
import type { ComplianceTab } from './ComplianceModal';

interface LabTestViewProps {
  onOpenLocation: () => void;
  onGoToMedical: () => void;
  onGoToPrint: () => void;
  onGoToPartner?: () => void;
  onOpenCompliance?: (tab: ComplianceTab) => void;
}

const SHOP_WA = '919962269992';

const POPULAR_TESTS: { name: string; desc: string; fasting: string }[] = [
  { name: 'CBC (Complete Blood Count)', desc: 'Hemoglobin, WBC, platelets', fasting: 'No fasting needed' },
  { name: 'Blood Sugar (Fasting / PP)', desc: 'Glucose monitoring', fasting: '8–10 hr fasting for FBS' },
  { name: 'HbA1c', desc: '3-month average sugar', fasting: 'No fasting needed' },
  { name: 'Lipid Profile', desc: 'Cholesterol & triglycerides', fasting: '10–12 hr fasting' },
  { name: 'Thyroid Profile (T3, T4, TSH)', desc: 'Thyroid function check', fasting: 'No fasting needed' },
  { name: 'Liver Function Test (LFT)', desc: 'Bilirubin, SGOT, SGPT', fasting: '8–10 hr fasting preferred' },
  { name: 'Kidney Function Test (KFT)', desc: 'Creatinine, urea, uric acid', fasting: '8–10 hr fasting preferred' },
  { name: 'Vitamin D & B12', desc: 'Energy & bone health', fasting: 'No fasting needed' },
  { name: 'Urine Routine', desc: 'Basic infection & kidney screen', fasting: 'First morning sample best' },
  { name: 'Full Body Health Checkup', desc: 'Comprehensive annual package', fasting: '10–12 hr fasting' },
];

const HEALTH_PACKAGES: { label: string; subtitle: string; tests: string[] }[] = [
  {
    label: 'Basic Fever Panel',
    subtitle: 'CBC & Urine Routine',
    tests: ['CBC (Complete Blood Count)', 'Urine Routine'],
  },
  {
    label: 'Diabetes Check',
    subtitle: 'Blood Sugar, HbA1c & KFT',
    tests: ['Blood Sugar (Fasting / PP)', 'HbA1c', 'Kidney Function Test (KFT)'],
  },
  {
    label: 'Senior Citizen Check',
    subtitle: 'CBC, Lipid, Thyroid, LFT, KFT & HbA1c',
    tests: [
      'CBC (Complete Blood Count)',
      'HbA1c',
      'Lipid Profile',
      'Thyroid Profile (T3, T4, TSH)',
      'Liver Function Test (LFT)',
      'Kidney Function Test (KFT)',
    ],
  },
];

const SLOTS = [
  'Morning Fasting (6–9 AM)',
  'Mid-Morning (9–12 PM)',
  'Afternoon (12–4 PM)',
  'Evening (4–8 PM)',
];

export function LabTestView({
  onOpenLocation,
  onGoToMedical,
  onGoToPrint,
  onGoToPartner,
  onOpenCompliance,
}: LabTestViewProps) {
  const savedProfile = useMemo(() => loadHudaProfile(), []);
  const loc = getActiveLocationSummary();

  const [selected, setSelected] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [customTest, setCustomTest] = useState('');
  const [patientName, setPatientName] = useState(savedProfile.name);
  const [phone, setPhone] = useState(savedProfile.phone);
  const [age, setAge] = useState(savedProfile.age);
  const [slot, setSlot] = useState(SLOTS[0]);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [partners, setPartners] = useState<PartnerShop[]>([]);
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>('');

  useEffect(() => {
    let active = true;
    const scannedId = getScannedShopIdFromUrl();
    void fetchActivePartners('lab').then((list) => {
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

  const trimmedQuery = searchQuery.trim();
  const visibleTests = useMemo(() => {
    if (!trimmedQuery) return POPULAR_TESTS;
    const q = trimmedQuery.toLowerCase();
    return POPULAR_TESTS.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.desc.toLowerCase().includes(q) ||
        t.fasting.toLowerCase().includes(q),
    );
  }, [trimmedQuery]);

  const toggleTest = (testName: string) => {
    setSelected((prev) =>
      prev.includes(testName) ? prev.filter((t) => t !== testName) : [...prev, testName],
    );
  };

  const applyPackage = (pkgTests: string[]) => {
    setSelected((prev) => {
      const allIncluded = pkgTests.every((t) => prev.includes(t));
      if (allIncluded) {
        return prev.filter((t) => !pkgTests.includes(t));
      }
      const next = new Set(prev);
      pkgTests.forEach((t) => next.add(t));
      return Array.from(next);
    });
  };

  const selectedNeedsFasting = useMemo(
    () =>
      selected.some((name) => {
        const meta = POPULAR_TESTS.find((t) => t.name === name);
        return meta ? meta.fasting.toLowerCase().includes('fasting') && !meta.fasting.toLowerCase().includes('no fasting') : false;
      }),
    [selected],
  );

  const hasTests = selected.length > 0 || customTest.trim().length > 0;

  const whatsappHref = useMemo(() => {
    const labLabel = selectedPartner ? selectedPartner.name : 'Huda Lab Tests';
    const modeLabel = selectedPartner
      ? selectedPartner.deliveryEnabled
        ? 'Home Sample / Lab Visit'
        : 'Walk-in Lab Visit'
      : 'Home Sample Request';
    const lines = [`*${labLabel} — ${modeLabel} (via Huda App)*`];
    if (patientName.trim()) {
      lines.push(`Patient: ${patientName.trim()}${age.trim() ? ` (${age.trim()} yrs)` : ''}`);
    }
    if (phone.trim()) lines.push(`Phone: ${phone.trim()}`);
    if (loc.hasLocation) {
      lines.push(`Address: ${loc.title}${loc.subtitle ? ` — ${loc.subtitle}` : ''}`);
    }
    lines.push(`Preferred Date: ${date}`);
    lines.push(`Time Slot: ${slot}`);
    lines.push('');
    lines.push('Tests requested:');
    selected.forEach((t, i) => lines.push(`${i + 1}. ${t}`));
    if (customTest.trim()) {
      lines.push(`${selected.length + 1}. ${customTest.trim()}`);
    }
    if (note.trim()) {
      lines.push('');
      lines.push(`Note: ${note.trim()}`);
    }
    return `https://wa.me/${targetWa}?text=${encodeURIComponent(lines.join('\n'))}`;
  }, [age, customTest, date, loc.hasLocation, loc.subtitle, loc.title, note, patientName, phone, selected, selectedPartner, slot, targetWa]);

  return (
    <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 space-y-6">
      <div className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-100 text-[#2563eb] flex items-center justify-center shrink-0">
            <FlaskConical className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-xl sm:text-2xl lg:text-[28px] font-bold text-[#111111] leading-tight">
              Huda Lab Tests
            </h1>
            <p className="text-sm text-neutral-600 mt-1">
              Home sample collection · Digital PDF reports · Print ready at Seven Wells counter
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={onGoToPrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-yellow-100 text-[#111111] hover:bg-yellow-200 transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Lab Report</span>
          </button>
          <button
            type="button"
            onClick={onGoToMedical}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#E3F3F1] text-[#0B6F71] hover:bg-[#d2ebe8] transition-colors cursor-pointer"
          >
            Browse Pharmacy
          </button>
        </div>
      </div>

      {/* Local Partner Lab Selector */}
      {partners.length > 0 && (
        <section className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-2.5" aria-label="Choose local diagnostic lab">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111111]">
              <Store className="w-4 h-4 text-[#2563eb]" />
              <span>Select local diagnostic lab ({partners.length})</span>
            </span>
            <span className="text-[11px] text-neutral-500">Reports printable at Huda Printing</span>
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
                      ? 'bg-blue-50 border-[#2563eb]'
                      : 'bg-neutral-50/70 border-neutral-200 hover:border-blue-300'
                  }`}
                >
                  <div className="text-xs font-bold text-[#111111] truncate">{p.name}</div>
                  <div className="text-[11px] text-neutral-600 mt-0.5 truncate">
                    {p.area} · {p.deliveryEnabled ? 'Home sample available' : 'Walk-in lab visit'}
                  </div>
                </button>
              );
            })}
          </div>
          {selectedPartner && (selectedPartner.licenceNumber || selectedPartner.deliveryNote) && (
            <p className="text-[11px] text-neutral-500">
              {selectedPartner.deliveryNote && <span>{selectedPartner.deliveryNote}</span>}
              {selectedPartner.deliveryNote && selectedPartner.licenceNumber && <span> · </span>}
              {selectedPartner.licenceNumber && (
                <span className="tabular-nums">Lab Reg / NABL: {selectedPartner.licenceNumber}</span>
              )}
            </p>
          )}
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Packages + Search + Test Selection Grid (1mg / Apollo style) */}
        <section className="lg:col-span-8 space-y-4 min-w-0">
          {/* Popular Health Packages */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {HEALTH_PACKAGES.map((pkg) => {
              const allIncluded = pkg.tests.every((t) => selected.includes(t));
              return (
                <button
                  key={pkg.label}
                  type="button"
                  onClick={() => applyPackage(pkg.tests)}
                  className={`p-3.5 rounded-xl border text-left transition-colors duration-150 cursor-pointer flex items-start justify-between gap-2 ${
                    allIncluded
                      ? 'bg-blue-50 border-[#2563eb]'
                      : 'bg-white border-neutral-200 hover:border-blue-300'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#111111] truncate">{pkg.label}</div>
                    <div className="text-[11px] text-neutral-500 mt-0.5 line-clamp-1">
                      {pkg.subtitle}
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-[#2563eb] shrink-0">
                    {allIncluded ? 'Added' : '+ Add'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tests (e.g. CBC, Thyroid, Sugar, Vitamin D)..."
              aria-label="Search lab tests"
              className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-white border border-neutral-300 text-sm focus:outline-none focus:border-[#2563eb]"
            />
            {trimmedQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear test search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {visibleTests.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {visibleTests.map((test) => {
                const active = selected.includes(test.name);
                return (
                  <button
                    key={test.name}
                    type="button"
                    onClick={() => toggleTest(test.name)}
                    className={`p-4 rounded-xl border text-left transition-[transform,box-shadow,border-color,background-color] duration-150 flex items-start justify-between gap-2.5 cursor-pointer hover:-translate-y-0.5 hover:shadow-sm ${
                      active
                        ? 'bg-blue-50 border-[#2563eb]'
                        : 'bg-white border-neutral-200 hover:border-blue-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="block text-sm font-bold text-[#111111] leading-snug">
                        {test.name}
                      </span>
                      <span className="block text-xs text-neutral-500 mt-1">{test.desc}</span>
                      <span className="block text-[11px] font-medium text-neutral-600 mt-2">
                        {test.fasting} · Home sample
                      </span>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${
                        active
                          ? 'bg-[#2563eb] border-[#2563eb] text-white'
                          : 'border-neutral-300 bg-white'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="bg-white border border-dashed border-neutral-300 rounded-xl p-6 text-center text-sm text-neutral-600">
              No popular test matches &ldquo;{trimmedQuery}&rdquo;. Enter it below under{' '}
              <strong>Other test / doctor prescription test name</strong>.
            </div>
          )}

          <div className="bg-white border border-neutral-200 rounded-xl p-4 space-y-1.5">
            <label htmlFor="lt-custom" className="block text-xs font-bold text-neutral-700">
              Other test / doctor prescription test name
            </label>
            <input
              id="lt-custom"
              type="text"
              value={customTest}
              onChange={(e) => setCustomTest(e.target.value)}
              placeholder="e.g. Dengue NS1, CRP, Iron Studies..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#2563eb]"
            />
          </div>

          {/* Customer Care, Own-Risk Disclaimer & Preparation Note */}
          <div className="rounded-xl bg-amber-50/80 border border-amber-200/90 p-3.5 text-xs text-amber-950 leading-relaxed space-y-1">
            <div className="font-bold">Important Disclaimer: Customer Care &amp; Use at Own Risk</div>
            <p>
              Diagnostic tests, phlebotomy hygiene, billing, and report accuracy are managed solely
              by the independent partner lab and availed at the{' '}
              <strong>customer&apos;s own care, verification, and risk</strong>. Confirm single-use
              sterile sealed needles/vials before sample collection and always consult a qualified
              doctor to interpret reports. Huda charges partner labs only a minimum rent / minimum
              commission to build and maintain the app. Emergency:{' '}
              <a href="tel:108" className="font-semibold underline tabular-nums">108</a> /{' '}
              <a href="tel:112" className="font-semibold underline tabular-nums">112</a>.{' '}
              {onOpenCompliance && (
                <button
                  type="button"
                  onClick={() => onOpenCompliance('services')}
                  className="font-semibold text-[#2563eb] underline cursor-pointer"
                >
                  Lab terms &amp; disclaimers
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
                    List your lab
                  </button>
                </>
              )}
            </p>
          </div>
        </section>

        {/* Right: Sticky Booking Summary */}
        <aside className="lg:col-span-4 lg:sticky lg:top-6 bg-white border border-neutral-200 rounded-2xl p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#111111]">
              Booking details{' '}
              {selected.length > 0 && (
                <span className="text-[#2563eb] tabular-nums">({selected.length})</span>
              )}
            </h2>
            {selected.length > 0 && (
              <button
                type="button"
                onClick={() => setSelected([])}
                className="text-xs font-semibold text-neutral-500 hover:text-red-600 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          {selectedNeedsFasting && (
            <p className="text-[11.5px] text-amber-900 bg-amber-50 border border-amber-200/80 rounded-xl px-3 py-2 leading-snug">
              One or more selected tests may need 8–12 hr fasting. Plain water is usually okay
              unless your doctor advises otherwise.
            </p>
          )}

          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label htmlFor="lt-name" className="block text-[11px] font-bold text-neutral-600 mb-1">
                Patient name
              </label>
              <input
                id="lt-name"
                type="text"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="Full name"
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#2563eb]"
              />
            </div>
            <div>
              <label htmlFor="lt-age" className="block text-[11px] font-bold text-neutral-600 mb-1">
                Age
              </label>
              <input
                id="lt-age"
                type="text"
                inputMode="numeric"
                maxLength={3}
                value={age}
                onChange={(e) => setAge(e.target.value.replace(/\D/g, '').slice(0, 3))}
                placeholder="Yrs"
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#2563eb]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="lt-phone" className="block text-[11px] font-bold text-neutral-600 mb-1">
              Phone number
            </label>
            <input
              id="lt-phone"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#2563eb]"
            />
          </div>

          <button
            type="button"
            onClick={onOpenLocation}
            className="w-full px-3 py-2.5 rounded-xl text-xs text-left bg-neutral-50 border border-neutral-200 hover:border-blue-300 transition-colors cursor-pointer"
          >
            <span className="font-bold text-neutral-700 block">
              {loc.hasLocation ? `Pickup at: ${loc.title}` : 'Select pickup address'}
            </span>
            <span className="text-neutral-500 truncate block">
              {loc.hasLocation ? loc.subtitle : 'Tap to choose address'}
            </span>
          </button>

          <div className="grid grid-cols-1 gap-2">
            <div>
              <label htmlFor="lt-date" className="block text-[11px] font-bold text-neutral-600 mb-1">
                Preferred date
              </label>
              <input
                id="lt-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#2563eb]"
              />
            </div>
            <div>
              <label htmlFor="lt-slot" className="block text-[11px] font-bold text-neutral-600 mb-1">
                Time slot
              </label>
              <select
                id="lt-slot"
                value={slot}
                onChange={(e) => setSlot(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#2563eb] bg-white"
              >
                {SLOTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={200}
            placeholder="Optional note (fasting status, doctor name, printout needed)..."
            className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#2563eb]"
          />

          <div className="space-y-2">
            {hasTests ? (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold bg-[#2563eb] text-white hover:bg-[#1d4ed8] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Book on WhatsApp</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="w-full py-3 rounded-xl text-sm font-bold bg-neutral-200 text-neutral-500 cursor-not-allowed"
              >
                Select at least 1 test
              </button>
            )}

            <a
              href={targetPhoneHref}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold bg-neutral-50 text-neutral-800 border border-neutral-200 hover:bg-neutral-100 transition-colors tabular-nums"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Call {selectedPartner ? 'lab' : 'shop'} · {targetPhoneDisplay}</span>
            </a>
          </div>
        </aside>
      </div>
    </main>
  );
}
