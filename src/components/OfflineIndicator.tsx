import { WifiOff } from 'lucide-react';

interface OfflineIndicatorProps {
  isOnline: boolean;
}

export function OfflineIndicator({ isOnline }: OfflineIndicatorProps) {
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="no-print fixed top-[62px] sm:top-[68px] left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-2 rounded-full bg-amber-600 text-white px-3.5 py-1.5 text-xs font-semibold shadow-lg whitespace-nowrap"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>You&apos;re offline — some actions need internet</span>
    </div>
  );
}
