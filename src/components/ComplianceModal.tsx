import { useEffect } from 'react';
import { ExternalLink, Mail, Phone, ShieldCheck, X } from 'lucide-react';

export type ComplianceTab = 'terms' | 'rx' | 'returns' | 'privacy' | 'grievance' | 'services';

interface ComplianceModalProps {
  openTab: ComplianceTab | null;
  onChangeTab: (tab: ComplianceTab) => void;
  onClose: () => void;
  onOpenProfile?: () => void;
}

const SHOP_PHONE_DISPLAY = '+91 99622 69992';
const SHOP_PHONE_HREF = 'tel:+919962269992';
const SHOP_EMAIL = 'hudamedicals.sevenwells@gmail.com';
const SHOP_ADDRESS = '109(52), St. Xavier St., Seven Wells, George Town, Chennai – 600001';

const TABS: { id: ComplianceTab; label: string }[] = [
  { id: 'terms', label: 'Terms & Intermediary' },
  { id: 'rx', label: 'Rx & Safety' },
  { id: 'returns', label: 'Returns & MRP' },
  { id: 'privacy', label: 'Privacy (DPDP)' },
  { id: 'grievance', label: 'Grievance & Licences' },
  { id: 'services', label: 'Services & Safety' },
];

export function ComplianceModal({
  openTab,
  onChangeTab,
  onClose,
  onOpenProfile,
}: ComplianceModalProps) {
  useEffect(() => {
    if (!openTab) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openTab, onClose]);

  if (!openTab) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Policies, Safety and Indian Law Guidelines"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
        aria-hidden="true"
        onClick={onClose}
      />

      <div className="relative z-10 w-full sm:max-w-2xl max-h-[88dvh] bg-white text-[#111111] rounded-t-2xl sm:rounded-2xl border border-neutral-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 bg-[#0a0a0a] text-white shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-[#facc15]/15 text-[#facc15] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold leading-snug">
                Policies, Safety &amp; Guidelines
              </h2>
              <p className="text-xs text-neutral-300 mt-0.5">
                Huda Local Hub · Seven Wells, Chennai
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close policies"
            className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Emergency Notice Strip */}
        <div className="px-5 py-2.5 bg-red-50 border-b border-red-200/80 text-xs text-red-900 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="font-medium">
            Emergency? Call{' '}
            <a href="tel:108" className="font-bold underline tabular-nums">
              108
            </a>{' '}
            (Ambulance) or{' '}
            <a href="tel:112" className="font-bold underline tabular-nums">
              112
            </a>{' '}
            (National Emergency).
          </span>
          <a
            href={SHOP_PHONE_HREF}
            className="font-bold text-red-900 hover:underline tabular-nums whitespace-nowrap"
          >
            Support: {SHOP_PHONE_DISPLAY}
          </a>
        </div>

        {/* Tabs */}
        <div
          className="flex items-center gap-1 overflow-x-auto px-4 border-b border-neutral-200 bg-neutral-50/70 shrink-0"
          role="tablist"
          aria-label="Policy sections"
        >
          {TABS.map((tab) => {
            const active = openTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeTab(tab.id)}
                className={`px-3 py-3 text-xs sm:text-[13px] font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors duration-150 cursor-pointer ${
                  active
                    ? 'text-[#111111] border-[#0F8B8D]'
                    : 'text-neutral-500 border-transparent hover:text-[#111111]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 text-[13px] leading-relaxed text-neutral-700 space-y-5">
          {openTab === 'terms' && (
            <>
              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-[#111111]">
                  Qualified Intermediary Disclaimer (IT Act, 2000 &amp; IT Rules, 2021)
                </h3>
                <p>
                  Except for <strong>Huda Medicals</strong> (retail pharmacy under Drug Licences{' '}
                  <span className="tabular-nums">TN/Z01/20/00923</span> &amp;{' '}
                  <span className="tabular-nums">TN/Z01/21/00923</span>) and{' '}
                  <strong>Huda Print Desk</strong> (B&amp;W A4 printing), this platform operates as a{' '}
                  <strong>digital intermediary / local directory</strong> connecting customers with
                  independent local shops, restaurants, diagnostic labs, parcel riders, and auto/cab
                  operators.
                </p>
                <p>
                  For all third-party partner listings, the respective merchant or driver is solely
                  responsible for pricing, tax invoicing, product quality, hygiene, valid licences,
                  permits, vehicle fitness, insurance, and direct fulfillment. Huda does not own,
                  manufacture, store, cook, or drive third-party goods or vehicles, and does not
                  hold customer payment escrow at launch.
                </p>
              </section>

              <section className="space-y-1.5 border border-amber-300/90 bg-amber-50/90 text-amber-950 rounded-xl p-3.5">
                <h3 className="text-sm font-bold">
                  Important Disclaimer: Customer Care &amp; Use at Own Risk
                </h3>
                <p>
                  All third-party products, cooked food, grocery items, diagnostic lab tests,
                  parcel deliveries, and passenger auto/cab rides discovered through Huda are
                  availed strictly at the <strong>customer&apos;s own care, independent verification,
                  discretion, and risk</strong>. Customers must personally check expiry dates, MRP,
                  intact seals, allergen suitability, FSSAI / Drug / Lab licences, vehicle yellow
                  plates, and agreed fares before accepting goods or starting a service. Huda
                  assumes no liability for third-party quality, allergic reactions, diagnostic errors,
                  parcel loss or damage, fare disputes, delays, accidents, or injury.
                </p>
              </section>

              <section className="space-y-1.5 border-t border-neutral-200 pt-4">
                <h3 className="text-sm font-bold text-[#111111]">
                  Minimum Platform Rent &amp; Commission (App Maintenance)
                </h3>
                <p>
                  To keep the neighbourhood network accessible for Seven Wells and nearby small
                  businesses, Huda starts with a{' '}
                  <strong>minimum platform rent and/or minimum service commission</strong> applied
                  strictly toward <strong>building, hosting, and maintaining the Huda App</strong>.
                  Customers pay participating shops, kitchens, labs, riders, and drivers directly at
                  counter pickup or delivery.
                </p>
              </section>

              <section className="space-y-1.5 border-t border-neutral-200 pt-4">
                <h3 className="text-sm font-bold text-[#111111]">
                  Consumer Protection (E-Commerce) Rules, 2020
                </h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    Independent sellers must display accurate business name, locality, contact
                    details, applicable statutory licences (FSSAI / DL / Lab Reg / Drug Licence),
                    and transparent MRP/fare terms before accepting payment.
                  </li>
                  <li>
                    No dark patterns, hidden charges, or fake scarcity claims are permitted.
                    Customers should always confirm the final price or fare directly with the shop
                    or driver before confirming an order or ride.
                  </li>
                  <li>
                    <strong>Grievance redressal:</strong> Complaints regarding any listing or order
                    are acknowledged within <strong>48 hours</strong> and targeted for resolution
                    within <strong>30 days</strong> via our Grievance Desk.
                  </li>
                </ul>
              </section>

              <section className="space-y-1.5 border-t border-neutral-200 pt-4">
                <h3 className="text-sm font-bold text-[#111111]">
                  Acceptable Use &amp; Takedown Notice (Rule 3, IT Rules, 2021)
                </h3>
                <p>
                  Users, merchants, and service partners must <strong>not</strong> upload, list,
                  request, or transmit anything unlawful, counterfeit, obscene, defamatory,
                  infringing, unsafe, or prohibited under Indian law — including narcotics,
                  unprescribed Schedule X drugs, weapons, cash/jewellery parcels, or forged IDs.
                  Reported non-compliant listings are reviewed and disabled expeditiously within
                  statutory timelines (typically 36–72 hours).
                </p>
              </section>

              <section className="space-y-1.5 border-t border-neutral-200 pt-4">
                <h3 className="text-sm font-bold text-[#111111]">
                  Tamil Nadu Transport &amp; Bike Taxi Notice (Motor Vehicles Act)
                </h3>
                <p>
                  Commercial passenger transport (autos and cabs) must operate only with a valid{' '}
                  <strong>yellow commercial number plate</strong>, permit, fitness certificate,
                  insurance, and commercial DL badge. <strong>Bike Taxi status:</strong> Private
                  white-plate motorcycles are not officially cleared for commercial passenger rides
                  in Tamil Nadu until state aggregator rules are formally notified; white-plate
                  two-wheelers may be listed only for lawful local <strong>parcel/delivery</strong>{' '}
                  tasks where permitted.
                </p>
              </section>
            </>
          )}

          {openTab === 'rx' && (
            <>
              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-[#111111]">
                  Prescription Rules (Drugs &amp; Cosmetics Act, 1940 &amp; Rules, 1945)
                </h3>
                <p>
                  Medicines listed under <strong>Schedule H</strong> and <strong>Schedule H1</strong>{' '}
                  are dispensed strictly against a valid prescription from a registered medical
                  practitioner. You may share the prescription photo on WhatsApp before dispatch or
                  present the original at our Seven Wells counter.
                </p>
                <p>
                  <strong>Schedule X and narcotic/psychotropic substances</strong> are excluded from
                  our retail licences and are not stocked or fulfilled through this website.
                </p>
              </section>

              <section className="space-y-1.5 border-t border-neutral-200 pt-4">
                <h3 className="text-sm font-bold text-[#111111]">
                  Pharmacist Verification &amp; Generic Substitutes
                </h3>
                <p>
                  Every prescription order is checked for dosage, age/sex suitability, and pack
                  strength before packing. A generic or same-salt substitute is suggested only with
                  your consent and pharmacist verification — consult your prescribing doctor before
                  changing chronic medications.
                </p>
              </section>

              <section className="space-y-1.5 border-t border-neutral-200 pt-4">
                <h3 className="text-sm font-bold text-[#111111]">Medical Disclaimer</h3>
                <p>
                  Product descriptions, search tags, and wellness details on this site are for
                  informational reference only and do not replace professional medical advice,
                  diagnosis, or treatment. Always read the physical label, verify expiry dates, and
                  follow your doctor&apos;s directions at your own care.
                </p>
              </section>
            </>
          )}

          {openTab === 'returns' && (
            <>
              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-[#111111]">
                  Pack Inspection &amp; Legal Metrology Check on Delivery
                </h3>
                <p>
                  Under Consumer Protection (E-Commerce) Rules, 2020 and Legal Metrology (Packaged
                  Commodities) Rules, 2011, please inspect each physical item at delivery or counter
                  pickup for:
                </p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Intact factory seal and undamaged outer pack</li>
                  <li>Printed MRP (maximum retail price inclusive of all taxes)</li>
                  <li>Batch number, manufacturing date, and expiry date</li>
                  <li>FSSAI licence mark on packaged food &amp; nutrition items</li>
                </ul>
                <p className="text-xs text-neutral-600 pt-1">
                  Purchases from third-party partner stores are made directly from the seller at the
                  customer&apos;s own care and risk — inspect goods before completing payment.
                </p>
              </section>

              <section className="space-y-1.5 border-t border-neutral-200 pt-4">
                <h3 className="text-sm font-bold text-[#111111]">
                  Return, Replacement &amp; Cancellation Policy
                </h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    <strong>Cancellations:</strong> Free to cancel or edit before dispatch by
                    calling or messaging us on WhatsApp.
                  </li>
                  <li>
                    <strong>Wrong, damaged, or near-expiry items:</strong> Report within 24 hours of
                    delivery with a clear pack photo and bill for prompt replacement or refund.
                  </li>
                  <li>
                    <strong>Non-returnable for patient safety:</strong> Opened strips, partially used
                    bottles, temperature-sensitive / cold-chain items (such as insulin), and personal
                    hygiene products cannot be returned once accepted.
                  </li>
                </ul>
              </section>

              <section className="space-y-1.5 border-t border-neutral-200 pt-4">
                <h3 className="text-sm font-bold text-[#111111]">
                  Delivery Terms &amp; Billing
                </h3>
                <p>
                  Local delivery covers Amman Koil, Kondithope, Mannadi, and Sowcarpet. Minimum
                  order value ₹500; free delivery above ₹1,000, otherwise ₹30 delivery charge. Final
                  prices and applicable GST/taxes are confirmed on the retail invoice issued at the
                  shop counter.
                </p>
              </section>
            </>
          )}

          {openTab === 'privacy' && (
            <>
              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-[#111111]">
                  Your Privacy (Digital Personal Data Protection Act, 2023)
                </h3>
                <p>
                  We collect only the minimum details needed to fulfill a request you initiate.
                  Saved profile details, addresses, lists, and past medical order logs stay locally
                  in your device&apos;s browser storage unless you choose to send a request via
                  WhatsApp or submit a Print Desk job.
                </p>
              </section>

              <section className="space-y-1.5 border-t border-neutral-200 pt-4">
                <h3 className="text-sm font-bold text-[#111111]">
                  Consent &amp; Third-Party Services
                </h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    <strong>WhatsApp orders:</strong> Messages are sent only when you tap the send
                    button and are handled according to WhatsApp&apos;s terms.
                  </li>
                  <li>
                    <strong>Google Sign-In:</strong> Optional for browsing. Used for Print Desk job
                    tracking and to pre-fill your name, email, and profile photo.
                  </li>
                  <li>
                    <strong>No tracking ads:</strong> We do not sell customer data or run
                    advertising trackers on this website.
                  </li>
                </ul>
              </section>

              <section className="space-y-2 border-t border-neutral-200 pt-4">
                <h3 className="text-sm font-bold text-[#111111]">
                  Your Right to Access &amp; Erase Data
                </h3>
                <p>
                  You can edit or permanently remove your saved local profile, addresses, lists, and
                  history at any time from <strong>My profile</strong>. To ask about order records
                  sent over WhatsApp or Print Desk, email{' '}
                  <a href={`mailto:${SHOP_EMAIL}`} className="font-semibold text-[#0F8B8D] underline">
                    {SHOP_EMAIL}
                  </a>
                  .
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {onOpenProfile && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenProfile();
                      }}
                      className="px-3.5 py-2 rounded-lg text-xs font-bold bg-[#E3F3F1] text-[#0B6F71] hover:bg-[#d2ebe8] transition-colors cursor-pointer"
                    >
                      Open My profile &amp; data controls
                    </button>
                  )}
                  <a
                    href="/medical/privacy.html"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F8B8D] hover:underline"
                  >
                    <span>Read full privacy policy</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </section>
            </>
          )}

          {openTab === 'grievance' && (
            <>
              <section className="space-y-2">
                <h3 className="text-sm font-bold text-[#111111]">
                  First-Party Pharmacy (Huda Medicals) &amp; Drug Licences
                </h3>
                <p className="font-semibold text-[#111111]">Huda Medicals</p>
                <p>{SHOP_ADDRESS}</p>
                <p>Working hours: 4 PM – 12 AM daily</p>
                <div className="border border-neutral-200 rounded-xl p-3.5 bg-neutral-50 space-y-1.5 text-xs">
                  <div>
                    <span className="font-bold text-[#111111]">Form 20 Licence:</span>{' '}
                    <span className="tabular-nums">TN/Z01/20/00923</span> — Retail sale of drugs
                    other than Schedules C, C(1) &amp; X
                  </div>
                  <div>
                    <span className="font-bold text-[#111111]">Form 21 Licence:</span>{' '}
                    <span className="tabular-nums">TN/Z01/21/00923</span> — Retail sale of drugs
                    under Schedules C &amp; C(1), excluding Schedule X
                  </div>
                  <div className="text-neutral-500 pt-1">
                    Original licences, registered pharmacist certificate, and applicable food/retail
                    registrations are displayed at our Seven Wells counter and shared on request.
                  </div>
                </div>
              </section>

              <section className="space-y-2 border-t border-neutral-200 pt-4">
                <h3 className="text-sm font-bold text-[#111111]">
                  Marketplace &amp; Intermediary Role (E-Commerce Rules, 2020 &amp; IT Rules, 2021)
                </h3>
                <p>
                  <strong>Huda Medicals &amp; Print Desk</strong> directly sells medicines (under
                  licences above) and B&amp;W A4 printing. For{' '}
                  <strong>independent local partner shops &amp; service providers</strong> listed in
                  the Huda App (grocery stores, restaurants, diagnostic labs, parcel couriers,
                  auto/cab operators, partner pharmacies, or print shops), Huda acts solely as a
                  digital directory connecting you with the provider&apos;s WhatsApp/phone — each
                  partner fulfills orders or rides, sets prices, accepts payment, and issues its own
                  bill directly.
                </p>
                <p className="text-xs text-neutral-600">
                  Partner businesses are responsible for holding valid statutory licences (such as
                  FSSAI for food/groceries, commercial permit &amp; yellow plate for cabs/autos,
                  Clinical Establishment / lab registration, or Drug Licence for pharmacies) and
                  complying with MRP, hygiene, safety, and tax laws.
                </p>
              </section>

              <section className="space-y-2 border-t border-neutral-200 pt-4">
                <h3 className="text-sm font-bold text-[#111111]">
                  Customer Grievance Redressal &amp; Takedown Contact
                </h3>
                <p>
                  For any complaint regarding medicine quality, billing, delivery, a listed partner
                  shop, print quality, or personal data, please contact the platform owner /
                  grievance desk directly. We acknowledge complaints within 48 hours and can pause
                  or remove non-compliant partner listings promptly.
                </p>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <a
                    href={SHOP_PHONE_HREF}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-[#111111] text-white hover:bg-neutral-800 transition-colors tabular-nums"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>{SHOP_PHONE_DISPLAY}</span>
                  </a>
                  <a
                    href={`mailto:${SHOP_EMAIL}?subject=${encodeURIComponent('Huda Grievance / Feedback')}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-neutral-100 text-[#111111] border border-neutral-200 hover:bg-neutral-200 transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>{SHOP_EMAIL}</span>
                  </a>
                </div>
              </section>
            </>
          )}

          {openTab === 'services' && (
            <>
              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-[#111111]">
                  Print Desk Privacy &amp; Acceptable Use
                </h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    Uploaded documents are accessed strictly to complete your print, scan, or copy
                    request and are removed when your job is deleted or cleared after pickup.
                  </li>
                  <li>
                    Customers are responsible for the legality of submitted files. We cannot print
                    forged IDs, tampered certificates, or restricted/illegal material.
                  </li>
                  <li>
                    Check page count, colour vs. B&amp;W selection, and copies before sending a job.
                  </li>
                </ul>
              </section>

              <section className="space-y-1.5 border-t border-neutral-200 pt-4">
                <h3 className="text-sm font-bold text-[#111111]">
                  Lab Test Home Collection &amp; Safety
                </h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    Sample pickups use fresh, single-use sterile needles and labelled collection
                    vials. You may verify the sealed kit before collection.
                  </li>
                  <li>
                    Fasting tests (such as Blood Sugar Fasting and Lipid Profile) generally require
                    10–12 hours without food; plain water is usually allowed unless your doctor
                    advises otherwise.
                  </li>
                  <li>
                    Reports are shared digitally as PDF and can be printed at our Seven Wells
                    counter. Always share lab results with a qualified doctor for interpretation.
                  </li>
                </ul>
              </section>
              <section className="space-y-1.5 border-t border-neutral-200 pt-4">
                <h3 className="text-sm font-bold text-[#111111]">
                  Food Safety &amp; Allergen Guidance (FSSAI)
                </h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    Local restaurants, tiffin centres, and bakeries listed on Huda are responsible
                    for maintaining valid FSSAI registration/licences, safe kitchen hygiene, and
                    fresh packaging.
                  </li>
                  <li>
                    Always inform the restaurant directly about food allergies, dietary needs (Veg /
                    Halal / Jain), or spice preferences before confirming your order. Check tamper
                    seals and consume freshly prepared food promptly.
                  </li>
                </ul>
              </section>

              <section className="space-y-1.5 border-t border-neutral-200 pt-4">
                <h3 className="text-sm font-bold text-[#111111]">
                  Parcel Delivery &amp; Prohibited Items
                </h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    For everyone&apos;s safety under Indian law, do <strong>not</strong> send cash,
                    jewellery, precious metals, alcohol, tobacco, illegal drugs, flammable liquids,
                    explosives, weapons, live animals, or unprescribed Schedule H/X medicines.
                  </li>
                  <li>
                    Pack fragile or liquid items securely before handing them over. Verify the
                    rider&apos;s name and phone number with the sender/receiver and confirm delivery
                    directly over WhatsApp or phone.
                  </li>
                </ul>
              </section>

              <section className="space-y-1.5 border-t border-neutral-200 pt-4">
                <h3 className="text-sm font-bold text-[#111111]">
                  Cab &amp; Auto Passenger Safety
                </h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    Before boarding, verify the <strong>yellow commercial number plate</strong>,
                    driver details, and the <strong>upfront fare / meter rate</strong> (plus any
                    night, toll, or waiting charges) directly with the operator.
                  </li>
                  <li>
                    Share your live location and vehicle number with a trusted family member on
                    long or late-night trips. In any emergency, dial{' '}
                    <a href="tel:112" className="font-bold underline tabular-nums">
                      112
                    </a>{' '}
                    (Police / National Emergency) or{' '}
                    <a href="tel:108" className="font-bold underline tabular-nums">
                      108
                    </a>{' '}
                    (Ambulance). All third-party cab, parcel, lab, and food services are used at the
                    customer&apos;s own care and risk after verifying the partner&apos;s permits and
                    terms.
                  </li>
                </ul>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
