import { useEffect } from 'react';
import {
  BadgePercent,
  Clock,
  Cloud,
  MapPin,
  ShieldCheck,
  Store,
  X,
} from 'lucide-react';

interface SignInPromptModalProps {
  open: boolean;
  onSignIn: () => void;
  onDismiss: () => void;
  onOpenPartnerPortal?: () => void;
}

export function SignInPromptModal({
  open,
  onSignIn,
  onDismiss,
  onOpenPartnerPortal,
}: SignInPromptModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onDismiss]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="signin-modal-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[2px] transition-opacity"
        aria-hidden="true"
        onClick={onDismiss}
      />

      {/* Modal Dialog */}
      <div className="relative z-10 w-full sm:max-w-lg max-h-[92dvh] bg-[#f7f6f2] text-[#111111] rounded-t-3xl sm:rounded-3xl border border-neutral-300/80 shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header with Huda branding */}
        <div className="relative bg-[#063A3D] text-white px-5 sm:px-6 pt-6 pb-5 shrink-0 overflow-hidden">
          {/* Subtle decorative glow */}
          <div
            aria-hidden="true"
            className="absolute -top-12 -right-12 w-44 h-44 rounded-full bg-[#0F8B8D]/30 blur-2xl pointer-events-none"
          />

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Skip sign in for now"
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-neutral-300 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-3 pr-8">
            <img
              src="/huda-badge.png"
              alt="Huda App"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-2xl bg-white p-1 shadow-md object-contain shrink-0"
            />
            <div>
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#facc15]/20 text-[#facc15] text-[10px] font-extrabold uppercase tracking-wider mb-0.5">
                <span>Free &amp; 1-Click</span>
              </div>
              <h2
                id="signin-modal-title"
                className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight leading-tight"
              >
                Sign in to your Huda Account
              </h2>
            </div>
          </div>
          <p className="text-xs sm:text-[13px] text-teal-100/90 mt-2 leading-relaxed">
            One simple sign-in connects Medicals, Lab Tests, Instamart, Food, Courier, Taxi &amp; Printing.
          </p>
        </div>

        {/* Value Proposition List */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
            Why sign in with Google?
          </p>

          <div className="space-y-2.5">
            {/* Reason 1 */}
            <div className="flex items-start gap-3 p-3 rounded-2xl bg-white border border-neutral-200/80 shadow-xs">
              <span className="w-9 h-9 rounded-xl bg-teal-50 text-[#0F8B8D] flex items-center justify-center shrink-0 mt-0.5">
                <Clock className="w-5 h-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-xs sm:text-sm font-bold text-neutral-900 leading-snug">
                  Live Order Tracking &amp; Pickup OTPs
                </h3>
                <p className="text-[11.5px] text-neutral-600 mt-0.5 leading-relaxed">
                  Get real-time updates for pharmacy medicines and instant 4-digit OTPs for fast counter printing.
                </p>
              </div>
            </div>

            {/* Reason 2 */}
            <div className="flex items-start gap-3 p-3 rounded-2xl bg-white border border-neutral-200/80 shadow-xs">
              <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
                <BadgePercent className="w-5 h-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-xs sm:text-sm font-bold text-neutral-900 leading-snug">
                  Cashback Wallet &amp; Order Savings
                </h3>
                <p className="text-[11.5px] text-neutral-600 mt-0.5 leading-relaxed">
                  Earn cashback balance on medical orders, auto-redeem savings, and view your digital bills anytime.
                </p>
              </div>
            </div>

            {/* Reason 3 */}
            <div className="flex items-start gap-3 p-3 rounded-2xl bg-white border border-neutral-200/80 shadow-xs">
              <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0 mt-0.5">
                <MapPin className="w-5 h-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-xs sm:text-sm font-bold text-neutral-900 leading-snug">
                  Saved Family Addresses &amp; Prescriptions
                </h3>
                <p className="text-[11.5px] text-neutral-600 mt-0.5 leading-relaxed">
                  Save your Seven Wells delivery locations once. Never re-type addresses or re-upload regular prescriptions.
                </p>
              </div>
            </div>

            {/* Reason 4 */}
            <div className="flex items-start gap-3 p-3 rounded-2xl bg-white border border-neutral-200/80 shadow-xs">
              <span className="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center shrink-0 mt-0.5">
                <Cloud className="w-5 h-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-xs sm:text-sm font-bold text-neutral-900 leading-snug">
                  Zero Data Loss &amp; Cross-Device Sync
                </h3>
                <p className="text-[11.5px] text-neutral-600 mt-0.5 leading-relaxed">
                  Switch between your phone, tablet, and shop kiosk with your cart, lists, and jobs always backed up.
                </p>
              </div>
            </div>
          </div>

          {/* Privacy & Trust micro-banner */}
          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/60 text-[11px] text-emerald-900">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>100% Secure Google Sign-In · No password required · Private &amp; encrypted</span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 sm:px-6 py-4 bg-white border-t border-neutral-200/80 shrink-0 space-y-2.5">
          {/* Google Sign-in CTA */}
          <button
            type="button"
            onClick={onSignIn}
            className="w-full h-12 rounded-xl bg-[#111111] text-white hover:bg-neutral-800 font-bold text-sm flex items-center justify-center gap-3 transition-all duration-150 shadow-md hover:shadow-lg active:scale-[0.99] cursor-pointer"
          >
            {/* Authentic 4-color Google G icon */}
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.36 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.36 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          {/* Secondary actions: Skip & Partner */}
          <div className="flex items-center justify-between text-xs pt-1">
            <button
              type="button"
              onClick={onDismiss}
              className="text-neutral-500 hover:text-neutral-800 font-semibold px-2 py-1 -ml-2 rounded-lg transition-colors cursor-pointer"
            >
              Skip for now
            </button>

            {onOpenPartnerPortal && (
              <button
                type="button"
                onClick={() => {
                  onDismiss();
                  onOpenPartnerPortal();
                }}
                className="inline-flex items-center gap-1.5 font-bold text-[#0F8B8D] hover:text-[#063A3D] px-2 py-1 -mr-2 rounded-lg transition-colors cursor-pointer"
              >
                <Store className="w-3.5 h-3.5" />
                <span>Partner Sign In →</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
