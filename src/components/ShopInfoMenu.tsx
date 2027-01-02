import { useEffect, useState } from 'react';
import { ChevronRight, ClipboardList, Info, Mail, MapPin, MessageCircle, Phone, ShieldCheck, UserPlus, Users } from 'lucide-react';
import type { ComplianceTab } from './ComplianceModal';

interface ShopInfoMenuProps {
  open: boolean;
  onClose: () => void;
  onOpenCompliance?: (tab: ComplianceTab) => void;
  onOpenPartners?: () => void;
  onOpenPartnerPortal?: () => void;
  isAdmin?: boolean;
  onOpenPharmacyOrders?: () => void;
}

type MenuSection = '' | 'partner' | 'about';

const SECTION_TITLES: Record<Exclude<MenuSection, ''>, string> = {
  partner: 'Partner with us',
  about: 'About Huda',
};

export function ShopInfoMenu({ open, onClose, onOpenCompliance, onOpenPartners, onOpenPartnerPortal, isAdmin = false, onOpenPharmacyOrders }: ShopInfoMenuProps) {
  const [section, setSection] = useState<MenuSection>('');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSection('');
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleClose = () => {
    setSection('');
    onClose();
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[1px]"
        aria-hidden="true"
        onClick={handleClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Huda hub information and contact"
        className="fixed top-[60px] sm:top-[66px] left-3 sm:left-6 z-50 w-[min(324px,calc(100vw-24px))] max-h-[calc(100dvh-84px)] overflow-y-auto rounded-2xl bg-white text-[#0B2323] border border-neutral-200/90 shadow-2xl p-2"
      >
        {section !== '' && (
          <div className="flex items-center gap-1.5 pb-2 mb-2 border-b border-neutral-200">
            <button
              type="button"
              onClick={() => setSection('')}
              aria-label="Back to menu"
              className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#E3F3F1] text-[#0B2323] cursor-pointer transition-colors"
            >
              <span className="text-sm font-bold">←</span>
            </button>
            <span className="font-semibold text-[15px] text-[#0B2323]">
              {SECTION_TITLES[section]}
            </span>
            {isAdmin && onOpenPharmacyOrders && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  handleClose();
                  onOpenPharmacyOrders();
                }}
                className="w-full flex items-center gap-3 px-2.5 py-2.5 rounded-xl bg-amber-50/70 hover:bg-amber-100/70 transition-colors text-left cursor-pointer"
              >
                <span className="w-9 h-9 rounded-full bg-[#063A3D] text-[#facc15] flex items-center justify-center shrink-0">
                  <ClipboardList className="w-4 h-4" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-bold text-[#0B2323]">
                    Medicals Orders &amp; Cashback
                  </span>
                  <span className="block text-[11.5px] text-[#4F6868]">
                    Process customer orders, Rx photos &amp; wallets
                  </span>
                </span>
                <ChevronRight className="w-4 h-4 text-[#4F6868] shrink-0" />
              </button>
            )}
          </div>
        )}

        {section === '' && (
          <div className="divide-y divide-neutral-100">
            <button
              type="button"
              role="menuitem"
              onClick={() => setSection('about')}
              className="w-full flex items-center gap-3 px-2.5 py-2.5 rounded-xl hover:bg-[#E3F3F1]/70 transition-colors text-left cursor-pointer"
            >
              <span className="w-9 h-9 rounded-full bg-[#E3F3F1] text-[#0B5B5D] flex items-center justify-center shrink-0">
                <Info className="w-4 h-4" />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-semibold text-[#0B2323]">About Huda</span>
                <span className="block text-[11.5px] text-[#4F6868]">
                  Local hub, base address &amp; emergency
                </span>
              </span>
              <ChevronRight className="w-4 h-4 text-[#4F6868] shrink-0" />
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => setSection('partner')}
              className="w-full flex items-center gap-3 px-2.5 py-2.5 rounded-xl hover:bg-[#E3F3F1]/70 transition-colors text-left cursor-pointer"
            >
              <span className="w-9 h-9 rounded-full bg-[#E3F3F1] text-[#0B5B5D] flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-semibold text-[#0B2323]">Partner with us</span>
                <span className="block text-[11.5px] text-[#4F6868]">
                  Shops, labs, kitchens, riders &amp; drivers
                </span>
              </span>
              <ChevronRight className="w-4 h-4 text-[#4F6868] shrink-0" />
            </button>

            {onOpenCompliance && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  handleClose();
                  onOpenCompliance('terms');
                }}
                className="w-full flex items-center gap-3 px-2.5 py-2.5 rounded-xl hover:bg-[#E3F3F1]/70 transition-colors text-left cursor-pointer"
              >
                <span className="w-9 h-9 rounded-full bg-[#E3F3F1] text-[#0B5B5D] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold text-[#0B2323]">
                    Terms, safety &amp; grievance
                  </span>
                  <span className="block text-[11.5px] text-[#4F6868]">
                    Intermediary disclaimer &amp; policies
                  </span>
                </span>
                <ChevronRight className="w-4 h-4 text-[#4F6868] shrink-0" />
              </button>
            )}
          </div>
        )}

        {section === 'partner' && (
          <div className="px-2 pb-2 space-y-2 divide-y divide-neutral-100 text-xs">
            <div className="pt-1">
              <b className="block text-[#0B2323]">Local shops &amp; businesses</b>
              <span className="text-[#4F6868]">
                List your medicals store, diagnostic lab, Instamart store, restaurant, parcel courier, auto/taxi service, or print shop to serve Seven Wells and nearby areas
              </span>
            </div>
            <div className="pt-2">
              <b className="block text-[#0B2323]">Promotions</b>
              <span className="text-[#4F6868]">Contact us for local promotions</span>
            </div>
            <div className="pt-2">
              <b className="block text-[#0B2323]">Suppliers &amp; distributors</b>
              <span className="text-[#4F6868]">
                Share your products or supply terms with participating stores
              </span>
            </div>
            <div className="pt-2">
              <b className="block text-[#0B2323]">Minimum rent &amp; commission</b>
              <span className="text-[#4F6868]">
                Huda starts with a minimum platform rent and/or minimum service commission used
                strictly to build, host, and maintain the app for local businesses.
              </span>
            </div>
            <p className="pt-2 text-[#4F6868]">
              Use the buttons below to call, message or email us.
            </p>
            {onOpenPartnerPortal && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onOpenPartnerPortal();
                  }}
                  className="w-full py-2 px-3 rounded-xl text-xs font-bold bg-[#facc15] text-[#111111] hover:bg-[#eab308] transition-colors cursor-pointer"
                >
                  Merchant / Driver Sign In &amp; Portal
                </button>
              </div>
            )}
            {onOpenPartners && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onOpenPartners();
                  }}
                  className="w-full py-2 px-3 rounded-xl text-xs font-bold bg-[#063A3D] text-white hover:bg-[#0B5B5D] transition-colors cursor-pointer"
                >
                  Open Partner Shops &amp; QR codes
                </button>
              </div>
            )}
          </div>
        )}

        {section === 'about' && (
          <div className="px-2 pb-2 space-y-2 divide-y divide-neutral-100 text-xs">
            <div className="pt-1">
              <b className="block text-[#0B2323]">Huda Local Hub</b>
              <span className="text-[#4F6868]">
                A neighbourhood platform connecting Seven Wells and nearby Chennai residents with
                local shops, labs, kitchens, riders, and drivers.
              </span>
            </div>
            <div className="pt-2">
              <b className="block text-[#0B2323]">Base address</b>
              <span className="text-[#4F6868]">
                109(52), St. Xavier St., Seven Wells, George Town, Chennai – 600001
              </span>
            </div>
            <div className="pt-2">
              <b className="block text-[#0B2323]">Use at own care &amp; risk</b>
              <span className="text-[#4F6868]">
                Third-party shops, food, labs, parcels, and rides are availed directly with each
                partner at the customer&apos;s own care and risk. Tap <b className="text-[#0B2323]">i</b> next
                to any tab for section licences and details.
              </span>
            </div>
            <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5">
              {onOpenCompliance && (
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onOpenCompliance('terms');
                  }}
                  className="font-semibold text-[#0B5B5D] underline cursor-pointer"
                >
                  Terms &amp; Intermediary Disclaimer
                </button>
              )}
              <a
                href="/medical/privacy.html"
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleClose}
                className="font-semibold text-[#0B5B5D] underline"
              >
                Privacy policy
              </a>
            </div>
            <div className="pt-2 text-[#4F6868]">
              Emergency:{' '}
              <a href="tel:108" className="font-semibold text-[#0B2323] underline tabular-nums">
                108
              </a>{' '}
              /{' '}
              <a href="tel:112" className="font-semibold text-[#0B2323] underline tabular-nums">
                112
              </a>
            </div>
          </div>
        )}

        {/* Quick Contact Row */}
        <div
          className="mt-2 pt-2.5 border-t border-neutral-200 flex items-center justify-center gap-2 px-1"
          role="group"
          aria-label="Contact Huda"
        >
          <a
            href="tel:+919962269992"
            onClick={handleClose}
            aria-label="Call"
            className="w-11 h-11 rounded-xl bg-[#2563B8] text-white flex items-center justify-center hover:brightness-95 transition-all"
          >
            <Phone className="w-5 h-5" />
          </a>
          <a
            href="https://wa.me/919962269992?text=Hi%2C%20I%20need%20help%20with%20Huda."
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleClose}
            aria-label="Message on WhatsApp"
            className="w-11 h-11 rounded-xl bg-[#1FA855] text-white flex items-center justify-center hover:brightness-95 transition-all"
          >
            <MessageCircle className="w-5 h-5" />
          </a>
          <a
            href="mailto:hudamedicals.sevenwells@gmail.com?subject=Huda%20enquiry"
            onClick={handleClose}
            aria-label="Email"
            className="w-11 h-11 rounded-xl bg-white text-[#0B2323] border border-neutral-200 flex items-center justify-center hover:bg-neutral-50 transition-all"
          >
            <Mail className="w-5 h-5" />
          </a>
          <a
            href="https://maps.app.goo.gl/MUbMRhBBVutyp8mb8"
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleClose}
            aria-label="Locate us in Maps"
            className="w-11 h-11 rounded-xl bg-[#D84315] text-white flex items-center justify-center hover:brightness-95 transition-all"
          >
            <MapPin className="w-5 h-5" />
          </a>
          <a
            href="/medical/huda-medicals.vcf"
            download="huda-medicals.vcf"
            onClick={handleClose}
            aria-label="Save contact number"
            className="w-11 h-11 rounded-xl bg-[#0B5B5D] text-white flex items-center justify-center hover:brightness-95 transition-all"
          >
            <UserPlus className="w-5 h-5" />
          </a>
        </div>
      </div>
    </>
  );
}
