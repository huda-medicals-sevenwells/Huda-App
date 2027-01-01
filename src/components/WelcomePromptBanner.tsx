import { useState } from 'react';
import { Download, LogIn, X } from 'lucide-react';

interface WelcomePromptBannerProps {
  visible: boolean;
  isSignedIn: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  canNativeInstall: boolean;
  onSignIn: () => void;
  onInstall: () => Promise<'accepted' | 'dismissed' | 'manual'>;
  onDismiss: () => void;
  onOpenPartnerPortal?: () => void;
}

export function WelcomePromptBanner({
  visible,
  isSignedIn,
  isInstalled,
  isIOS,
  canNativeInstall,
  onSignIn,
  onInstall,
  onDismiss,
  onOpenPartnerPortal,
}: WelcomePromptBannerProps) {
  const [showGuide, setShowGuide] = useState(false);

  if (!visible || (isSignedIn && isInstalled)) return null;

  const handleInstallClick = async () => {
    if (canNativeInstall) {
      const result = await onInstall();
      if (result === 'manual') {
        setShowGuide(true);
      }
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <div
        role="region"
        aria-label="Quick setup"
        className="no-print fixed bottom-16 sm:bottom-4 left-3 right-3 sm:left-auto sm:right-4 z-40 sm:max-w-[390px] rounded-2xl bg-[#0a0a0a] text-white border border-neutral-700/80 shadow-2xl p-3.5"
      >
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-neutral-400 hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="pr-7 flex items-start gap-3">
          <img
            src="/huda-badge.png"
            alt="Huda App logo"
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-full shrink-0 bg-white object-contain"
          />
          <div className="min-w-0">
            <p className="text-sm font-bold text-white leading-snug">
              Welcome to Huda<span className="text-[#facc15]">.</span>
            </p>
            <p className="text-[11px] text-neutral-300 mt-0.5 leading-relaxed">
              {!isSignedIn && !isInstalled
                ? 'Local hub for pharmacy, labs, groceries, food, parcel, cab & print. Sign in as customer or partner.'
                : !isSignedIn
                  ? 'Sign in once with Google as a customer or service partner.'
                  : 'Install Huda App on your home screen for instant one-tap access.'}
            </p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {!isSignedIn && (
            <button
              type="button"
              onClick={onSignIn}
              className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-[#facc15] text-[#111111] hover:bg-[#eab308] transition-colors cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              <span>Sign in with Google</span>
            </button>
          )}
          {!isInstalled && (
            <button
              type="button"
              onClick={() => void handleInstallClick()}
              className="flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-[#0F8B8D] text-white hover:bg-[#0B6F71] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>Install App</span>
            </button>
          )}
        </div>
        {onOpenPartnerPortal && (
          <div className="mt-2 pt-2 border-t border-neutral-800 flex items-center justify-between text-[11px] text-neutral-400">
            <span>Shop, kitchen, auto or delivery rider?</span>
            <button
              type="button"
              onClick={() => {
                onDismiss();
                onOpenPartnerPortal();
              }}
              className="font-semibold text-[#facc15] hover:underline cursor-pointer"
            >
              Partner Sign In →
            </button>
          </div>
        )}
      </div>

      {showGuide && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px]"
            aria-hidden="true"
            onClick={() => setShowGuide(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="How to install Huda App"
            className="fixed inset-x-4 top-1/2 -translate-y-1/2 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-[360px] z-50 rounded-2xl bg-white text-[#0B2323] border border-neutral-200 shadow-2xl p-5 space-y-3"
          >
            <h3 className="text-base font-bold text-[#0B2323]">Install Huda App</h3>
            {isIOS ? (
              <ol className="text-sm text-neutral-700 space-y-2 list-decimal list-inside leading-relaxed">
                <li>Tap the <strong>Share</strong> icon in Safari at the bottom of your screen.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Tap <strong>Add</strong> to keep Huda App one tap away.</li>
              </ol>
            ) : (
              <ol className="text-sm text-neutral-700 space-y-2 list-decimal list-inside leading-relaxed">
                <li>Tap your browser&apos;s <strong>menu (⋮)</strong> in the top corner.</li>
                <li>Choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                <li>Confirm to launch Huda App full-screen from your phone.</li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-xl text-sm font-bold bg-[#0a0a0a] text-white hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </>
      )}
    </>
  );
}
