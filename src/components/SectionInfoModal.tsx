import { useEffect } from 'react';
import {
  Car,
  FlaskConical,
  HeartPulse,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Printer,
  ShieldCheck,
  ShoppingBasket,
  Store,
  UserPlus,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { CURRENCY_SYMBOL, type ShopConfig } from '../types';
import type { HubTab } from '../lib/routes';
import type { ComplianceTab } from './ComplianceModal';

export type InfoSectionTab = Exclude<HubTab, 'partner'>;

interface SectionInfoModalProps {
  openHub: InfoSectionTab | null;
  shop: ShopConfig;
  onClose: () => void;
  onOpenCompliance: (tab: ComplianceTab) => void;
  onOpenPartnerPortal: () => void;
}

interface SectionMeta {
  title: string;
  subtitle: string;
  headerBg: string;
  badgeText: string;
  complianceTab: ComplianceTab;
  complianceLabel: string;
  icon: typeof HeartPulse;
}

const SECTION_META: Record<InfoSectionTab, SectionMeta> = {
  medical: {
    title: 'Huda Medicals',
    subtitle: 'Pharmacy, FMCG, surgical supplies & tele-counseling',
    headerBg: 'bg-[#0B5B5D]',
    badgeText: 'text-[#5eead4]',
    complianceTab: 'rx',
    complianceLabel: 'Rx Rules & Safety',
    icon: HeartPulse,
  },
  lab: {
    title: 'Lab Test',
    subtitle: 'Local diagnostic labs, home sample pickup & reports',
    headerBg: 'bg-[#1e3a8a]',
    badgeText: 'text-[#93c5fd]',
    complianceTab: 'services',
    complianceLabel: 'Services & Safety',
    icon: FlaskConical,
  },
  groceries: {
    title: 'Groceries',
    subtitle: 'Local provision stores & daily essentials nearby',
    headerBg: 'bg-[#9a3412]',
    badgeText: 'text-[#fdba74]',
    complianceTab: 'returns',
    complianceLabel: 'Returns & MRP',
    icon: ShoppingBasket,
  },
  food: {
    title: 'Food',
    subtitle: 'Local restaurants, tiffin centres & bakeries',
    headerBg: 'bg-[#9f1239]',
    badgeText: 'text-[#fda4af]',
    complianceTab: 'services',
    complianceLabel: 'Services & Safety',
    icon: UtensilsCrossed,
  },
  parcel: {
    title: 'Parcel',
    subtitle: 'Local pickup & drop delivery across nearby areas',
    headerBg: 'bg-[#5b21b6]',
    badgeText: 'text-[#c4b5fd]',
    complianceTab: 'terms',
    complianceLabel: 'Terms & Intermediary Disclaimer',
    icon: Package,
  },
  cab: {
    title: 'Cab & Auto',
    subtitle: 'Local autos, cabs & airport transfers',
    headerBg: 'bg-[#065f46]',
    badgeText: 'text-[#6ee7b7]',
    complianceTab: 'terms',
    complianceLabel: 'Terms & Intermediary Disclaimer',
    icon: Car,
  },
  print: {
    title: 'Print Desk',
    subtitle: 'Self-service document printing at Seven Wells',
    headerBg: 'bg-[#111111]',
    badgeText: 'text-[#facc15]',
    complianceTab: 'privacy',
    complianceLabel: 'Privacy (DPDP)',
    icon: Printer,
  },
};

export function SectionInfoModal({
  openHub,
  shop,
  onClose,
  onOpenCompliance,
  onOpenPartnerPortal,
}: SectionInfoModalProps) {
  useEffect(() => {
    if (!openHub) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openHub, onClose]);

  if (!openHub) return null;

  const meta = SECTION_META[openHub];
  const Icon = meta.icon;
  const currency = CURRENCY_SYMBOL[shop.currency] || '₹';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${meta.title} information`}
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
        aria-hidden="true"
        onClick={onClose}
      />

      <div className="relative z-10 w-full sm:max-w-lg max-h-[88dvh] bg-white text-[#111111] rounded-t-2xl sm:rounded-2xl border border-neutral-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className={`flex items-start justify-between gap-3 px-5 py-4 text-white shrink-0 ${meta.headerBg}`}>
          <div className="flex items-start gap-3 min-w-0">
            <span className={`w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0 mt-0.5 ${meta.badgeText}`}>
              <Icon className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-bold leading-tight">{meta.title}</h2>
              <p className="text-xs text-white/80 mt-0.5">{meta.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close section info"
            className="w-8 h-8 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 text-xs sm:text-[13px] text-neutral-700 leading-relaxed">
          {openHub === 'medical' && (
            <>
              <section className="space-y-2">
                <h3 className="font-bold text-[13px] text-[#0B5B5D] border-b border-[#E3F3F1] pb-1">
                  Products available
                </h3>
                <div className="space-y-2 divide-y divide-neutral-100">
                  <div className="pt-1">
                    <b className="block text-[#0B2323]">Medicines</b>
                    <span className="text-[#4F6868]">
                      Popular brands and genuine generic alternatives
                    </span>
                  </div>
                  <div className="pt-2">
                    <b className="block text-[#0B2323]">FMCG &amp; daily needs</b>
                    <span className="text-[#4F6868]">Daily health and personal care</span>
                  </div>
                  <div className="pt-2">
                    <b className="block text-[#0B2323]">Surgical supplies</b>
                    <span className="text-[#4F6868]">Available at the shop</span>
                  </div>
                </div>
              </section>

              <section className="space-y-2">
                <h3 className="font-bold text-[13px] text-[#0B5B5D] border-b border-[#E3F3F1] pb-1">
                  Services &amp; home delivery
                </h3>
                <div className="space-y-2 divide-y divide-neutral-100">
                  <div className="pt-1">
                    <b className="block text-[#0B2323]">Print, Scan &amp; Copy</b>
                    <span className="text-[#4F6868]">
                      High-speed document printing, scanning and copying at the counter
                    </span>
                  </div>
                  <div className="pt-2">
                    <b className="block text-[#0B2323]">BP &amp; sugar checking</b>
                    <span className="text-[#4F6868]">Available at the shop</span>
                  </div>
                  <div className="pt-2">
                    <b className="block text-[#0B2323]">Tele-Counseling</b>
                    <span className="text-[#4F6868]">24×7 pharmacist advice</span>
                  </div>
                  <div className="pt-2">
                    <b className="block text-[#0B2323]">Home Delivery</b>
                    <span className="text-[#4F6868] block">
                      Amman Koil, Kondithope, Mannadi, Sowcarpet
                    </span>
                    <span className="text-[#4F6868] block">
                      Free above ₹1,000, else ₹30. Minimum order ₹500
                    </span>
                  </div>
                </div>
              </section>

              <section className="space-y-2 rounded-xl bg-[#f7faf9] border border-[#dceae8] p-3.5 text-xs">
                <div>
                  <b className="block text-[#0B2323]">Address &amp; working hours</b>
                  <span className="block text-[#4F6868]">
                    109(52), St. Xavier St., Seven Wells, George Town, Chennai – 600001
                  </span>
                  <span className="block text-[#4F6868] font-medium mt-0.5">
                    4 PM – 12 AM daily
                  </span>
                </div>
                <div className="pt-2 border-t border-[#dceae8] space-y-1">
                  <b className="block text-[#0B2323]">Drug licences</b>
                  <span className="block text-[#4F6868]">
                    Licence No. TN/Z01/20/00923 — Retail sale of drugs other than Schedules C, C(1) &amp; X
                  </span>
                  <span className="block text-[#4F6868]">
                    Licence No. TN/Z01/21/00923 — Retail sale of drugs under Schedules C &amp; C(1), excluding Schedule X
                  </span>
                </div>
              </section>

              <div
                className="flex items-center justify-center gap-2 pt-1"
                role="group"
                aria-label="Contact Huda Medicals"
              >
                <a
                  href="tel:+919962269992"
                  onClick={onClose}
                  aria-label="Call Huda Medicals"
                  className="w-11 h-11 rounded-xl bg-[#2563B8] text-white flex items-center justify-center hover:brightness-95 transition-all"
                >
                  <Phone className="w-5 h-5" />
                </a>
                <a
                  href="https://wa.me/919962269992?text=Hi%2C%20I%20need%20help%20with%20a%20medical%20order."
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onClose}
                  aria-label="Message Huda Medicals on WhatsApp"
                  className="w-11 h-11 rounded-xl bg-[#1FA855] text-white flex items-center justify-center hover:brightness-95 transition-all"
                >
                  <MessageCircle className="w-5 h-5" />
                </a>
                <a
                  href="mailto:hudamedicals.sevenwells@gmail.com?subject=Huda%20Medicals%20enquiry"
                  onClick={onClose}
                  aria-label="Email Huda Medicals"
                  className="w-11 h-11 rounded-xl bg-white text-[#0B2323] border border-neutral-200 flex items-center justify-center hover:bg-neutral-50 transition-all"
                >
                  <Mail className="w-5 h-5" />
                </a>
                <a
                  href="https://maps.app.goo.gl/MUbMRhBBVutyp8mb8"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onClose}
                  aria-label="Locate Huda Medicals in Maps"
                  className="w-11 h-11 rounded-xl bg-[#D84315] text-white flex items-center justify-center hover:brightness-95 transition-all"
                >
                  <MapPin className="w-5 h-5" />
                </a>
                <a
                  href="/medical/huda-medicals.vcf"
                  download="huda-medicals.vcf"
                  onClick={onClose}
                  aria-label="Save Huda Medicals contact"
                  className="w-11 h-11 rounded-xl bg-[#0B5B5D] text-white flex items-center justify-center hover:brightness-95 transition-all"
                >
                  <UserPlus className="w-5 h-5" />
                </a>
              </div>

              <p className="text-[11.5px] text-amber-950 bg-amber-50 border border-amber-200/80 rounded-xl p-3 leading-relaxed">
                <strong>Important Disclaimer (Own Care &amp; Risk):</strong> Medicines, health
                products, and tele-counseling guidance should be verified against your doctor&apos;s
                prescription and physical pack expiry at your own care and discretion.
              </p>

              <p className="text-center text-[11px] italic text-[#4F6868]">
                &ldquo;And when I am ill, it is He who cures me.&rdquo; &mdash; Qur&apos;an 26:80
              </p>
            </>
          )}

          {openHub === 'lab' && (
            <>
              <section className="space-y-1.5">
                <h3 className="font-bold text-neutral-900">How Lab Test works</h3>
                <p>
                  Connect directly with independent partner diagnostic labs serving Seven Wells and
                  nearby areas for walk-in tests or home sample collection.
                </p>
              </section>
              <section className="space-y-2 rounded-xl bg-blue-50/70 border border-blue-200/70 p-3.5 text-xs">
                <div>
                  <b className="block text-neutral-900">Fasting preparation</b>
                  <span>
                    For fasting blood sugar or lipid profile tests, check if 10–12 hours of fasting is
                    needed before the sample is taken.
                  </span>
                </div>
                <div className="pt-2 border-t border-blue-200/60">
                  <b className="block text-neutral-900">Sterile single-use kit check</b>
                  <span>
                    Confirm that the phlebotomist opens a sealed single-use needle/tube kit and shows
                    their lab ID.
                  </span>
                </div>
                <div className="pt-2 border-t border-blue-200/60">
                  <b className="block text-neutral-900">Reports &amp; counter print</b>
                  <span>
                    Receive digital PDF reports directly from the lab. You can print reports anytime
                    at the Huda Print Desk.
                  </span>
                </div>
              </section>
              <p className="text-xs text-amber-950 bg-amber-50 border border-amber-200/80 rounded-xl p-3 leading-relaxed">
                <strong>Important Disclaimer (Use at Own Care &amp; Risk):</strong> Huda acts as a
                local discovery intermediary charging partners only a minimum platform rent /
                minimum commission to build and maintain the app. Testing, sample handling, pricing,
                and report accuracy are the independent partner lab&apos;s responsibility and are
                availed at the customer&apos;s own care and risk.
              </p>
            </>
          )}

          {openHub === 'groceries' && (
            <>
              <section className="space-y-1.5">
                <h3 className="font-bold text-neutral-900">How Groceries works</h3>
                <p>
                  Browse nearby partner provision stores, send your grocery list on WhatsApp, and
                  pick up when packed — or request delivery if that shop offers it.
                </p>
              </section>
              <section className="space-y-2 rounded-xl bg-orange-50/70 border border-orange-200/70 p-3.5 text-xs">
                <div>
                  <b className="block text-neutral-900">MRP &amp; Legal Metrology check</b>
                  <span>
                    Always verify net weight, MRP (inclusive of taxes), manufacturing/expiry date,
                    and sealed packs at pickup or delivery.
                  </span>
                </div>
                <div className="pt-2 border-t border-orange-200/60">
                  <b className="block text-neutral-900">Direct shop billing &amp; app maintenance</b>
                  <span>
                    Each store manages its own catalog, prices, substitutions, and bills directly.
                    Huda collects only a minimum platform rent / commission to build and maintain
                    the app.
                  </span>
                </div>
              </section>
              <p className="text-xs text-amber-950 bg-amber-50 border border-amber-200/80 rounded-xl p-3 leading-relaxed">
                <strong>Important Disclaimer (Use at Own Care &amp; Risk):</strong> All third-party
                grocery items are purchased and consumed at the customer&apos;s own care,
                inspection, and risk. Always verify intact seals, MRP, and expiry dates on handover.
              </p>
            </>
          )}

          {openHub === 'food' && (
            <>
              <section className="space-y-1.5">
                <h3 className="font-bold text-neutral-900">How Food works</h3>
                <p>
                  Order directly from independent local restaurants, tiffin centres, and bakeries
                  for quick counter pickup or local delivery where available.
                </p>
              </section>
              <section className="space-y-2 rounded-xl bg-rose-50/70 border border-rose-200/70 p-3.5 text-xs">
                <div>
                  <b className="block text-neutral-900">FSSAI &amp; hygiene</b>
                  <span>
                    Check the partner eatery&apos;s FSSAI registration/licence number shown on their
                    listing or bill. Inform the kitchen directly about food allergies or spice
                    preferences before confirming.
                  </span>
                </div>
                <div className="pt-2 border-t border-rose-200/60">
                  <b className="block text-neutral-900">Tamper-seal, billing &amp; app fee</b>
                  <span>
                    Verify sealed packaging on handover. Each restaurant lists its own menu and
                    prices directly; Huda charges only a minimum platform rent / minimum commission
                    strictly to build and maintain the app.
                  </span>
                </div>
              </section>
              <p className="text-xs text-amber-950 bg-amber-50 border border-amber-200/80 rounded-xl p-3 leading-relaxed">
                <strong>Important Disclaimer (Use at Own Care &amp; Risk):</strong> Food quality,
                ingredients, allergens, hygiene, and delivery are handled solely by the independent
                restaurant and availed at the customer&apos;s own care, discretion, and risk.
              </p>
            </>
          )}

          {openHub === 'parcel' && (
            <>
              <section className="space-y-1.5">
                <h3 className="font-bold text-neutral-900">How Parcel works</h3>
                <p>
                  Connect with independent local riders and goods carriers (two-wheeler, auto, or
                  mini truck) for point-to-point pickup and drop across Seven Wells and Chennai.
                </p>
              </section>
              <section className="space-y-2 rounded-xl bg-violet-50/70 border border-violet-200/70 p-3.5 text-xs">
                <div>
                  <b className="block text-neutral-900">Prohibited items</b>
                  <span>
                    Do not send cash, jewellery, narcotics, alcohol, weapons, explosives, flammable
                    liquids, illegal goods, or unapproved restricted medicines.
                  </span>
                </div>
                <div className="pt-2 border-t border-violet-200/60">
                  <b className="block text-neutral-900">Safe handover reminder</b>
                  <span>
                    Confirm fare directly before dispatch, pack fragile items securely, and share a
                    handover photo or recipient confirmation OTP with the rider.
                  </span>
                </div>
              </section>
              <p className="text-xs text-amber-950 bg-amber-50 border border-amber-200/80 rounded-xl p-3 leading-relaxed">
                <strong>Important Disclaimer (Use at Own Care &amp; Risk):</strong> Huda is a
                platform intermediary (charging a minimum rent / commission to build and maintain
                the app) and does not insure or take custody of parcels. Senders and receivers pack,
                verify, and hand over items at their own care and risk.
              </p>
            </>
          )}

          {openHub === 'cab' && (
            <>
              <section className="space-y-1.5">
                <h3 className="font-bold text-neutral-900">How Cab &amp; Auto works</h3>
                <p>
                  Connect directly with independent local auto rickshaw, hatchback, sedan, and SUV
                  drivers for city rides and airport transfers.
                </p>
              </section>
              <section className="space-y-2 rounded-xl bg-emerald-50/70 border border-emerald-200/70 p-3.5 text-xs">
                <div>
                  <b className="block text-neutral-900">Commercial permit &amp; upfront fare</b>
                  <span>
                    Verify the commercial yellow number plate, driver details, and agreed total
                    fare (including any toll/parking) before starting the trip.
                  </span>
                </div>
                <div className="pt-2 border-t border-emerald-200/60">
                  <b className="block text-neutral-900">Tamil Nadu bike taxi notice</b>
                  <span>
                    Two-wheeler passenger bike taxis require valid state/commercial permits under the
                    Motor Vehicles Act. Always verify current Tamil Nadu Transport Department rules
                    before booking any two-wheeler ride.
                  </span>
                </div>
                <div className="pt-2 border-t border-emerald-200/60">
                  <b className="block text-neutral-900">Trip safety &amp; emergency</b>
                  <span>
                    Share your live location and vehicle plate with family. For any emergency call{' '}
                    <a href="tel:112" className="font-bold text-[#065f46] underline">
                      112
                    </a>{' '}
                    or{' '}
                    <a href="tel:108" className="font-bold text-[#065f46] underline">
                      108
                    </a>
                    .
                  </span>
                </div>
              </section>
              <p className="text-xs text-amber-950 bg-amber-50 border border-amber-200/80 rounded-xl p-3 leading-relaxed">
                <strong>Important Disclaimer (Use at Own Care &amp; Risk):</strong> Rides are
                fulfilled directly by independent drivers (with Huda charging only a minimum
                platform rent / commission to build and maintain the app). Passengers travel at
                their own care and risk — verify permit, vehicle plate, and fare before boarding.
              </p>
            </>
          )}

          {openHub === 'print' && (
            <>
              <section className="space-y-1.5">
                <h3 className="font-bold text-neutral-900">Counter rates &amp; pickup</h3>
                <p>
                  Upload your PDF or photo, choose single-sided or duplex B&amp;W printing, and
                  collect at the Seven Wells counter using your 4-digit pickup OTP.
                </p>
              </section>
              <section className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-2.5">
                  <span className="block text-[11px] text-neutral-500">Single side</span>
                  <b className="text-sm text-neutral-900 tabular-nums">
                    {currency}
                    {shop.bwSingleRate}
                    <span className="text-[11px] font-normal text-neutral-500">/pg</span>
                  </b>
                </div>
                <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-2.5">
                  <span className="block text-[11px] text-neutral-500">Duplex</span>
                  <b className="text-sm text-neutral-900 tabular-nums">
                    {currency}
                    {shop.bwDuplexRate}
                    <span className="text-[11px] font-normal text-neutral-500">/sheet</span>
                  </b>
                </div>
                <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-2.5">
                  <span className="block text-[11px] text-neutral-500">Min order</span>
                  <b className="text-sm text-neutral-900 tabular-nums">
                    {currency}
                    {shop.minOrderCharge}
                  </b>
                </div>
              </section>
              <section className="space-y-2 rounded-xl bg-neutral-50 border border-neutral-200 p-3.5 text-xs">
                <div>
                  <b className="block text-neutral-900">Privacy &amp; acceptable use</b>
                  <span>
                    Uploaded files are used only to fulfil your print job and deleted after pickup.
                    Forged IDs, unlawful documents, and copyrighted books are not accepted.
                  </span>
                </div>
                <div className="pt-2 border-t border-neutral-200">
                  <b className="block text-neutral-900">Counter address &amp; hours</b>
                  <span className="block">{shop.address}</span>
                  <span className="block font-medium mt-0.5">{shop.hours}</span>
                  {shop.phone && (
                    <a
                      href={`tel:${shop.phone.replace(/[^0-9+]/g, '')}`}
                      className="inline-block mt-1 font-semibold text-neutral-900 underline tabular-nums"
                    >
                      {shop.phone}
                    </a>
                  )}
                </div>
              </section>
              <p className="text-xs text-amber-950 bg-amber-50 border border-amber-200/80 rounded-xl p-3 leading-relaxed">
                <strong>Important Disclaimer (Use at Own Care &amp; Risk):</strong> Customers
                submit documents at their own care and responsibility and must verify print pages,
                copies, and originals at counter pickup.
              </p>
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3 bg-neutral-50 border-t border-neutral-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              const target = meta.complianceTab;
              onClose();
              onOpenCompliance(target);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B5B5D] hover:underline cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{meta.complianceLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenPartnerPortal();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-700 hover:text-neutral-950 cursor-pointer"
          >
            <Store className="w-3.5 h-3.5" />
            <span>List your business in this section →</span>
          </button>
        </div>
      </div>
    </div>
  );
}
