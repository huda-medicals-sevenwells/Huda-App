import { useEffect } from 'react';
import { FlaskConical, MapPin, Printer, ShoppingBasket } from 'lucide-react';
import type { HubTab } from '../lib/routes';

interface MedicalServiceMenuProps {
  open: boolean;
  onClose: () => void;
  onSelectHub: (hub: HubTab) => void;
}

export function MedicalServiceMenu({ open, onClose, onSelectHub }: MedicalServiceMenuProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[1px]"
        aria-hidden="true"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Huda services menu"
        className="fixed top-[60px] sm:top-[66px] left-3 sm:left-6 z-50 w-[min(300px,calc(100vw-24px))] rounded-2xl bg-white text-[#0B2323] border border-neutral-200/90 shadow-2xl p-2.5"
      >
        <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 px-3 py-1.5 mb-1">
          Huda Services
        </div>
        <div className="space-y-1">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onSelectHub('medical');
              onClose();
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#E3F3F1] transition-colors text-left cursor-pointer"
          >
            <span className="w-8 h-8 rounded-lg bg-[#0F8B8D]/15 text-[#0F8B8D] flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </span>
            <div>
              <span className="block text-sm font-bold text-[#0B2323]">Pharmacy</span>
              <span className="block text-[11px] text-[#4F6868]">Medicines &amp; health care</span>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onSelectHub('lab');
              onClose();
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-blue-50 transition-colors text-left cursor-pointer"
          >
            <span className="w-8 h-8 rounded-lg bg-blue-100 text-[#2563eb] flex items-center justify-center shrink-0">
              <FlaskConical className="w-4 h-4" />
            </span>
            <div>
              <span className="block text-sm font-bold text-[#0B2323]">Lab Tests</span>
              <span className="block text-[11px] text-[#4F6868]">Diagnostics &amp; reports</span>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onSelectHub('groceries');
              onClose();
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-orange-50 transition-colors text-left cursor-pointer"
          >
            <span className="w-8 h-8 rounded-lg bg-orange-100 text-[#ea580c] flex items-center justify-center shrink-0">
              <ShoppingBasket className="w-4 h-4" />
            </span>
            <div>
              <span className="block text-sm font-bold text-[#0B2323]">Groceries</span>
              <span className="block text-[11px] text-[#4F6868]">Daily essentials</span>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onSelectHub('print');
              onClose();
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-amber-50 transition-colors text-left cursor-pointer"
          >
            <span className="w-8 h-8 rounded-lg bg-amber-100 text-[#ca8a04] flex items-center justify-center shrink-0">
              <Printer className="w-4 h-4" />
            </span>
            <div>
              <span className="block text-sm font-bold text-[#0B2323]">Printing</span>
              <span className="block text-[11px] text-[#4F6868]">Print, scan &amp; copy service</span>
            </div>
          </button>
        </div>
      </div>
    </>
  );
}
