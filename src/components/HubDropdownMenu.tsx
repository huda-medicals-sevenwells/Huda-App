import { useEffect } from 'react';
import type { HubTab } from '../lib/routes';

interface HubDropdownMenuProps {
  open: boolean;
  activeHub: HubTab;
  onClose: () => void;
  onSelectHub: (hub: HubTab) => void;
}

const HUB_ITEMS: { id: HubTab; label: string; activeClass: string; hoverClass: string }[] = [
  {
    id: 'medical',
    label: 'Medical',
    activeClass: 'bg-[#0F8B8D]/12 text-[#0B6F71] font-bold',
    hoverClass: 'hover:bg-[#E3F3F1] text-[#0B2323]',
  },
  {
    id: 'lab',
    label: 'Lab Test',
    activeClass: 'bg-[#2563eb]/12 text-[#1d4ed8] font-bold',
    hoverClass: 'hover:bg-blue-50 text-[#0B2323]',
  },
  {
    id: 'groceries',
    label: 'Groceries',
    activeClass: 'bg-[#ea580c]/12 text-[#c2410c] font-bold',
    hoverClass: 'hover:bg-orange-50 text-[#0B2323]',
  },
  {
    id: 'food',
    label: 'Food',
    activeClass: 'bg-[#e11d48]/12 text-[#be123c] font-bold',
    hoverClass: 'hover:bg-rose-50 text-[#0B2323]',
  },
  {
    id: 'parcel',
    label: 'Parcel',
    activeClass: 'bg-[#7c3aed]/12 text-[#6d28d9] font-bold',
    hoverClass: 'hover:bg-violet-50 text-[#0B2323]',
  },
  {
    id: 'cab',
    label: 'Cab & Auto',
    activeClass: 'bg-[#059669]/12 text-[#047857] font-bold',
    hoverClass: 'hover:bg-emerald-50 text-[#0B2323]',
  },
  {
    id: 'print',
    label: 'Print Desk',
    activeClass: 'bg-[#ca8a04]/15 text-[#926103] font-bold',
    hoverClass: 'hover:bg-amber-50 text-[#0B2323]',
  },
];

export function HubDropdownMenu({
  open,
  activeHub,
  onClose,
  onSelectHub,
}: HubDropdownMenuProps) {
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
        className="fixed inset-0 z-40 bg-black/25"
        aria-hidden="true"
        onClick={onClose}
      />

      <div
        role="menu"
        aria-label="Huda sections"
        className="absolute left-0 top-full mt-2 z-50 min-w-[164px] rounded-xl bg-white text-[#0B2323] border border-neutral-200/90 shadow-xl p-1.5"
      >
        {HUB_ITEMS.map((item) => {
          const isActive = item.id === activeHub;
          return (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                onSelectHub(item.id);
                onClose();
              }}
              className={`w-full px-3.5 py-2 rounded-lg text-sm text-left whitespace-nowrap transition-colors cursor-pointer ${
                isActive ? item.activeClass : `font-medium ${item.hoverClass}`
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </>
  );
}
