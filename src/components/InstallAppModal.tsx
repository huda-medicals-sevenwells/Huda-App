import { useEffect, useState } from 'react';
import {
  Download,
  HardDrive,
  Layers,
  PlusSquare,
  Share2,
  Smartphone,
  Sparkles,
  Wifi,
  X,
} from 'lucide-react';

interface InstallAppModalProps {
  open: boolean;
  isIOS: boolean;
  canNativeInstall: boolean;
  onInstall: () => Promise<'accepted' | 'dismissed' | 'manual'>;
  onDismiss: () => void;
}

export function InstallAppModal({
  open,
  isIOS,
  canNativeInstall,
  onInstall,
  onDismiss,
}: InstallAppModalProps) {
  const [showManualGuide, setShowManualGuide] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onDismiss]);

  if (!open) return null;

  const handleInstallClick = async () => {
    if (canNativeInstall) {
      setInstalling(true);
      try {
        const result = await onInstall();
        if (result === 'manual') {
          setShowManualGuide(true);
        } else if (result === 'accepted') {
          onDismiss();
        }
      } finally {
        setInstalling(false);
      }
    } else {
      setShowManualGuide(true);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-modal-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[2px] transition-opacity"
        aria-hidden="true"
        onClick={onDismiss}
      />

      {/* Modal Dialog */}
      <div className="relative z-10 w-full sm:max-w-lg max-h-[92dvh] bg-[#f7f6f2] text-[#111111] rounded-t-3xl sm:rounded-3xl border border-neutral-300/80 shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header with visual App Badge */}
        <div className="relative bg-[#0F8B8D] text-white px-5 sm:px-6 pt-6 pb-5 shrink-0 overflow-hidden">
          {/* Subtle decorative glow */}
          <div
            aria-hidden="true"
            className="absolute -top-12 -right-12 w-44 h-44 rounded-full bg-[#facc15]/25 blur-2xl pointer-events-none"
          />

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Skip install for now"
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-teal-100 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-3 pr-8">
            <div className="relative">
              <img
                src="/huda-badge.png"
                alt="Huda App Icon"
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-2xl bg-white p-1 shadow-md object-contain shrink-0"
              />
              <span
                aria-hidden="true"
                className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#19874C] ring-2 ring-white"
              />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/20 text-[#facc15] text-[10px] font-extrabold uppercase tracking-wider mb-0.5">
                <Sparkles className="w-3 h-3 text-[#facc15]" />
                <span>Ultra-Light &middot; Under 1 MB</span>
              </div>
              <h2
                id="install-modal-title"
                className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight leading-tight"
              >
                Install Huda App
              </h2>
            </div>
          </div>
          <p className="text-xs sm:text-[13px] text-teal-50/90 mt-2 leading-relaxed">
            Add Huda directly to your home screen for the fastest, full-screen everyday experience.
          </p>
        </div>

        {/* Value Proposition List or iOS Guide */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-3">
          {isIOS ? (
            /* iOS Safari Step-by-Step Guide */
            <div className="space-y-3">
              <p className="text-xs font-bold text-neutral-800">
                Install on your iPhone or iPad in 3 easy steps:
              </p>

              <div className="space-y-2.5">
                <div className="flex items-center gap-3 p-3 rounded-2xl bg-white border border-neutral-200/80 shadow-xs">
                  <span className="w-8 h-8 rounded-xl bg-teal-50 text-[#0F8B8D] font-extrabold text-xs flex items-center justify-center shrink-0">
                    1
                  </span>
                  <div className="flex-1 min-w-0 text-xs text-neutral-800">
                    Tap the <strong className="inline-flex items-center gap-1 font-bold"><Share2 className="w-3.5 h-3.5 text-blue-600 inline" /> Share</strong> icon at the bottom of Safari.
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-2xl bg-white border border-neutral-200/80 shadow-xs">
                  <span className="w-8 h-8 rounded-xl bg-teal-50 text-[#0F8B8D] font-extrabold text-xs flex items-center justify-center shrink-0">
                    2
                  </span>
                  <div className="flex-1 min-w-0 text-xs text-neutral-800">
                    Scroll down and tap <strong className="inline-flex items-center gap-1 font-bold"><PlusSquare className="w-3.5 h-3.5 text-neutral-700 inline" /> Add to Home Screen</strong>.
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-2xl bg-white border border-neutral-200/80 shadow-xs">
                  <span className="w-8 h-8 rounded-xl bg-teal-50 text-[#0F8B8D] font-extrabold text-xs flex items-center justify-center shrink-0">
                    3
                  </span>
                  <div className="flex-1 min-w-0 text-xs text-neutral-800">
                    Tap <strong className="font-bold text-blue-600">Add</strong> in the top-right corner. You&apos;re done!
                  </div>
                </div>
              </div>
            </div>
          ) : showManualGuide ? (
            /* Android / Chrome Manual Step-by-Step Guide */
            <div className="space-y-3">
              <p className="text-xs font-bold text-neutral-800">
                Install via your browser menu:
              </p>

              <div className="space-y-2.5">
                <div className="flex items-center gap-3 p-3 rounded-2xl bg-white border border-neutral-200/80 shadow-xs">
                  <span className="w-8 h-8 rounded-xl bg-teal-50 text-[#0F8B8D] font-extrabold text-xs flex items-center justify-center shrink-0">
                    1
                  </span>
                  <div className="flex-1 min-w-0 text-xs text-neutral-800">
                    Tap your browser&apos;s <strong className="font-bold">three dots menu (⋮)</strong> in the top-right corner.
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-2xl bg-white border border-neutral-200/80 shadow-xs">
                  <span className="w-8 h-8 rounded-xl bg-teal-50 text-[#0F8B8D] font-extrabold text-xs flex items-center justify-center shrink-0">
                    2
                  </span>
                  <div className="flex-1 min-w-0 text-xs text-neutral-800">
                    Select <strong className="font-bold">Install App</strong> or <strong className="font-bold">Add to Home Screen</strong>.
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-2xl bg-white border border-neutral-200/80 shadow-xs">
                  <span className="w-8 h-8 rounded-xl bg-teal-50 text-[#0F8B8D] font-extrabold text-xs flex items-center justify-center shrink-0">
                    3
                  </span>
                  <div className="flex-1 min-w-0 text-xs text-neutral-800">
                    Confirm install. Huda will appear on your home screen ready to use!
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Standard Compelling Benefits List */
            <>
              <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Why install the Huda App?
              </p>

              <div className="space-y-2.5">
                {/* Reason 1 */}
                <div className="flex items-start gap-3 p-3 rounded-2xl bg-white border border-neutral-200/80 shadow-xs">
                  <span className="w-9 h-9 rounded-xl bg-teal-50 text-[#0F8B8D] flex items-center justify-center shrink-0 mt-0.5">
                    <Smartphone className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xs sm:text-sm font-bold text-neutral-900 leading-snug">
                      Instant 1-Tap Home Screen Access
                    </h3>
                    <p className="text-[11.5px] text-neutral-600 mt-0.5 leading-relaxed">
                      Launch immediately like a store app—no typing URLs, searching bookmarks, or opening tabs.
                    </p>
                  </div>
                </div>

                {/* Reason 2 */}
                <div className="flex items-start gap-3 p-3 rounded-2xl bg-white border border-neutral-200/80 shadow-xs">
                  <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
                    <Layers className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xs sm:text-sm font-bold text-neutral-900 leading-snug">
                      Full-Screen &amp; Distraction-Free
                    </h3>
                    <p className="text-[11.5px] text-neutral-600 mt-0.5 leading-relaxed">
                      Removes browser address bars and clutter. Smooth navigation crafted specifically for phone touch.
                    </p>
                  </div>
                </div>

                {/* Reason 3 */}
                <div className="flex items-start gap-3 p-3 rounded-2xl bg-white border border-neutral-200/80 shadow-xs">
                  <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                    <HardDrive className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xs sm:text-sm font-bold text-neutral-900 leading-snug">
                      Ultra-Lightweight &middot; Less Than 1 MB
                    </h3>
                    <p className="text-[11.5px] text-neutral-600 mt-0.5 leading-relaxed">
                      Won&apos;t slow down your phone memory. No heavy 50 MB downloads or Play Store updates needed.
                    </p>
                  </div>
                </div>

                {/* Reason 4 */}
                <div className="flex items-start gap-3 p-3 rounded-2xl bg-white border border-neutral-200/80 shadow-xs">
                  <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0 mt-0.5">
                    <Wifi className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xs sm:text-sm font-bold text-neutral-900 leading-snug">
                      Fast Loading &amp; Pickup OTP Ready
                    </h3>
                    <p className="text-[11.5px] text-neutral-600 mt-0.5 leading-relaxed">
                      Instantly pull up counter pickup OTPs and emergency numbers even on spotty network connections.
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 sm:px-6 py-4 bg-white border-t border-neutral-200/80 shrink-0 space-y-2">
          {isIOS ? (
            <button
              type="button"
              onClick={onDismiss}
              className="w-full h-11 rounded-xl bg-[#0F8B8D] text-white hover:bg-[#0B6F71] font-bold text-sm flex items-center justify-center gap-2 transition-all duration-150 shadow-md cursor-pointer"
            >
              <span>I Understand</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={installing}
              onClick={() => void handleInstallClick()}
              className="w-full h-12 rounded-xl bg-[#0F8B8D] text-white hover:bg-[#0B6F71] font-bold text-sm flex items-center justify-center gap-2.5 transition-all duration-150 shadow-md hover:shadow-lg active:scale-[0.99] disabled:opacity-60 cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>{canNativeInstall ? 'Install Huda App Now' : 'Show How to Install'}</span>
            </button>
          )}

          <div className="text-center pt-1">
            <button
              type="button"
              onClick={onDismiss}
              className="text-xs font-semibold text-neutral-500 hover:text-neutral-800 transition-colors cursor-pointer"
            >
              Maybe later / Skip
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
