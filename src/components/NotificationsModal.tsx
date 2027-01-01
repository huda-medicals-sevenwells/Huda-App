import { useEffect, useState } from 'react';
import {
  Bell,
  Car,
  Clock,
  FlaskConical,
  Info,
  MessageCircle,
  Package,
  Printer,
  ShoppingBasket,
  Store,
  Tag,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { HubTab } from '../lib/routes';

export const HUDA_NOTIF_SEEN_KEY = 'huda_notif_seen_v2';

export interface HubUpdateItem {
  id: string;
  type?: 'offer' | 'timing' | 'new' | 'notice';
  pin?: boolean;
  date?: string;
  until?: string;
  title: string;
  text?: string;
  to?: string;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatDateLabel(raw?: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw || '');
  if (!m) return '';
  return `${parseInt(m[3], 10)} ${MONTHS[parseInt(m[2], 10) - 1]} ${m[1]}`;
}

function isFreshDate(raw?: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw || '');
  if (!m) return true;
  const ageDays = Math.floor(
    (Date.now() - new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime()) / 86400000,
  );
  return ageDays <= 14;
}

export function cleanUpdates(raw: unknown): HubUpdateItem[] {
  if (!Array.isArray(raw)) return [];
  const today = todayIso();
  const seen = new Set<string>();
  const filtered: HubUpdateItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const x = item as Partial<HubUpdateItem>;
    const id = String(x.id || '').trim();
    const title = String(x.title || '').trim();
    if (!id || !title || seen.has(id)) continue;
    if (x.until && String(x.until) < today) continue;
    seen.add(id);
    filtered.push({
      id,
      type: x.type === 'offer' || x.type === 'timing' || x.type === 'new' || x.type === 'notice' ? x.type : 'notice',
      pin: Boolean(x.pin),
      date: x.date ? String(x.date) : undefined,
      until: x.until ? String(x.until) : undefined,
      title,
      text: x.text ? String(x.text) : undefined,
      to: x.to ? String(x.to) : undefined,
    });
  }
  return filtered.sort((a, b) => {
    const pinDiff = (b.pin ? 1 : 0) - (a.pin ? 1 : 0);
    if (pinDiff !== 0) return pinDiff;
    return String(b.date || '').localeCompare(String(a.date || ''));
  });
}

export function readSeenNotifIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = JSON.parse(window.localStorage.getItem(HUDA_NOTIF_SEEN_KEY) || '[]');
    return Array.isArray(raw) ? raw.map(String) : [];
  } catch {
    return [];
  }
}

export function saveSeenNotifIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HUDA_NOTIF_SEEN_KEY, JSON.stringify(ids.slice(0, 80)));
  } catch {
    // ignore storage errors
  }
}

interface NotificationsModalProps {
  open: boolean;
  activeHub: HubTab;
  updates: HubUpdateItem[];
  loading: boolean;
  error: boolean;
  seenIds: string[];
  readyPrintJobsCount?: number;
  activePrintJobsCount?: number;
  pendingPharmacyOrdersCount?: number;
  onRetry: () => void;
  onClose: () => void;
  onOpenPharmacy: () => void;
  onOpenPrintJobs: () => void;
}

const HUB_NOTIF_META: Record<
  HubTab,
  { title: string; emptyTitle: string; emptyDesc: string; icon: typeof Bell; accentBg: string }
> = {
  medical: {
    title: 'Pharmacy updates',
    emptyTitle: 'No pharmacy updates right now.',
    emptyDesc: 'New offers, timings, and medicine notices will appear here.',
    icon: Tag,
    accentBg: 'bg-teal-50 text-[#0F8B8D]',
  },
  lab: {
    title: 'Lab Tests updates',
    emptyTitle: 'No lab notifications right now.',
    emptyDesc: 'Home sample collection notices and lab updates will appear here.',
    icon: FlaskConical,
    accentBg: 'bg-blue-50 text-[#2563eb]',
  },
  groceries: {
    title: 'Groceries updates',
    emptyTitle: 'No grocery notifications right now.',
    emptyDesc: 'Partner shop updates and delivery notices will appear here.',
    icon: ShoppingBasket,
    accentBg: 'bg-orange-50 text-[#ea580c]',
  },
  food: {
    title: 'Food updates',
    emptyTitle: 'No food notifications right now.',
    emptyDesc: 'Kitchen availability and local food updates will appear here.',
    icon: UtensilsCrossed,
    accentBg: 'bg-rose-50 text-[#e11d48]',
  },
  parcel: {
    title: 'Courier updates',
    emptyTitle: 'No courier notifications right now.',
    emptyDesc: 'Pickup alerts and courier notices will appear here.',
    icon: Package,
    accentBg: 'bg-violet-50 text-[#7c3aed]',
  },
  cab: {
    title: 'Rides updates',
    emptyTitle: 'No ride notifications right now.',
    emptyDesc: 'Local driver notices and ride updates will appear here.',
    icon: Car,
    accentBg: 'bg-emerald-50 text-[#059669]',
  },
  print: {
    title: 'Printing updates',
    emptyTitle: 'No print alerts right now.',
    emptyDesc: 'Your print job readiness and counter updates will appear here.',
    icon: Printer,
    accentBg: 'bg-amber-50 text-[#ca8a04]',
  },
  partner: {
    title: 'Partners updates',
    emptyTitle: 'No partner notifications right now.',
    emptyDesc: 'Shop registration and listing updates will appear here.',
    icon: Store,
    accentBg: 'bg-teal-50 text-[#063A3D]',
  },
};

const TYPE_META: Record<
  NonNullable<HubUpdateItem['type']>,
  { label: string; iconBg: string; icon: typeof Tag }
> = {
  offer: { label: 'Offer', iconBg: 'bg-amber-100 text-amber-800', icon: Tag },
  timing: { label: 'Shop timing', iconBg: 'bg-teal-100 text-[#0B5B5D]', icon: Clock },
  new: { label: 'New in shop', iconBg: 'bg-emerald-100 text-emerald-800', icon: Package },
  notice: { label: 'Notice', iconBg: 'bg-sky-100 text-sky-800', icon: Info },
};

export function NotificationsModal({
  open,
  activeHub,
  updates,
  loading,
  error,
  seenIds,
  readyPrintJobsCount = 0,
  activePrintJobsCount = 0,
  pendingPharmacyOrdersCount = 0,
  onRetry,
  onClose,
  onOpenPharmacy,
  onOpenPrintJobs,
}: NotificationsModalProps) {
  const [showOfferCard, setShowOfferCard] = useState(false);

  useEffect(() => {
    if (!open) {
      setShowOfferCard(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showOfferCard) {
          setShowOfferCard(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, showOfferCard]);

  if (!open) return null;

  const hubMeta = HUB_NOTIF_META[activeHub];
  const HubEmptyIcon = hubMeta.icon;

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px]"
        aria-hidden="true"
        onClick={onClose}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={hubMeta.title}
        className="fixed top-0 right-0 bottom-0 sm:top-3 sm:right-3 sm:bottom-3 z-50 w-full sm:w-[400px] sm:rounded-2xl bg-[#f7f6f2] text-[#111111] shadow-2xl border border-neutral-200/80 flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3 bg-[#063A3D] text-white shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="w-4 h-4 text-[#facc15] shrink-0" />
            <h2 className="text-base font-bold truncate">{hubMeta.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {activeHub === 'medical' ? (
            showOfferCard ? (
              <div className="rounded-2xl bg-gradient-to-br from-[#063A3D] to-[#0B5B5D] text-white p-5 space-y-3 text-center shadow-sm">
                <div className="text-[11px] font-bold tracking-wider uppercase text-[#facc15]">
                  Limited Period Offer
                </div>
                <h3 className="text-lg font-bold">Exclusive offer for medicine</h3>
                <div className="rounded-xl bg-[#FFF8EA] text-[#111111] p-3 space-y-1">
                  <div className="text-xs font-semibold">Prescribed branded medicines</div>
                  <div className="text-2xl font-extrabold text-[#063A3D]">10% OFF</div>
                  <div className="text-xs font-bold text-[#0F8B8D]">+ 2% Cashback*</div>
                </div>
                <div className="rounded-xl bg-[#FFF8EA] text-[#111111] p-3 space-y-1">
                  <div className="text-xs font-semibold">Genuine generic alternative</div>
                  <div className="text-2xl font-extrabold text-[#063A3D]">UP TO 40% OFF</div>
                  <div className="text-xs font-bold text-[#0F8B8D]">+ 8% Cashback*</div>
                </div>
                <div className="rounded-xl border border-dashed border-white/50 bg-white/10 px-3 py-2 text-xs font-semibold">
                  Bill above ₹1,000: extra 5% off
                </div>
                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPharmacy();
                    }}
                    className="w-full py-2.5 rounded-xl bg-[#facc15] text-[#111111] font-bold text-sm hover:bg-[#eab308] transition-colors cursor-pointer"
                  >
                    Start ordering
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowOfferCard(false)}
                    className="w-full py-2 rounded-xl bg-white/10 text-white font-semibold text-xs hover:bg-white/20 transition-colors cursor-pointer"
                  >
                    Back to updates
                  </button>
                </div>
              </div>
            ) : (
              <>
                {pendingPharmacyOrdersCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPharmacy();
                    }}
                    className="w-full rounded-xl bg-teal-50 border border-teal-200 p-3 flex items-center gap-3 text-left cursor-pointer hover:bg-teal-100/70 transition-colors"
                  >
                    <span className="w-9 h-9 rounded-lg bg-[#0F8B8D] text-white flex items-center justify-center shrink-0">
                      <Package className="w-4 h-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-[#111111]">
                        {pendingPharmacyOrdersCount} pending pharmacy {pendingPharmacyOrdersCount === 1 ? 'order' : 'orders'}
                      </span>
                      <span className="block text-xs text-[#0B5B5D]">In progress with Huda Medicals</span>
                    </span>
                  </button>
                )}

                {loading ? (
                  <div className="rounded-xl bg-white border border-neutral-200/80 p-6 text-center text-sm text-neutral-500">
                    Loading updates…
                  </div>
                ) : error ? (
                  <div className="rounded-xl bg-white border border-neutral-200/80 p-6 text-center space-y-2.5">
                    <div className="text-sm font-semibold text-[#111111]">Could not load updates.</div>
                    <p className="text-xs text-neutral-500">Check your internet connection and try again.</p>
                    <button
                      type="button"
                      onClick={onRetry}
                      className="px-4 py-2 rounded-lg text-xs font-bold bg-[#063A3D] text-white hover:bg-[#0F8B8D] transition-colors cursor-pointer"
                    >
                      Try again
                    </button>
                  </div>
                ) : updates.length === 0 ? (
                  <div className="rounded-xl bg-white border border-neutral-200/80 p-6 text-center space-y-2">
                    <span className={`w-10 h-10 rounded-xl mx-auto flex items-center justify-center ${hubMeta.accentBg}`}>
                      <HubEmptyIcon className="w-5 h-5" />
                    </span>
                    <div className="text-sm font-semibold text-[#111111]">{hubMeta.emptyTitle}</div>
                    <p className="text-xs text-neutral-500">{hubMeta.emptyDesc}</p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {updates.map((item) => {
                      const meta = TYPE_META[item.type || 'notice'];
                      const Icon = meta.icon;
                      const isNew = !seenIds.includes(item.id) && isFreshDate(item.date);
                      const dateText = formatDateLabel(item.date);
                      const isOfferAction = item.to === 'offers';
                      return (
                        <div
                          key={item.id}
                          className={`rounded-xl bg-white border p-3.5 flex items-start gap-3 ${
                            item.pin ? 'border-[#0F8B8D]/35' : 'border-neutral-200/80'
                          } ${isOfferAction ? 'cursor-pointer hover:border-[#0F8B8D] transition-colors' : ''}`}
                          onClick={isOfferAction ? () => setShowOfferCard(true) : undefined}
                          role={isOfferAction ? 'button' : undefined}
                          tabIndex={isOfferAction ? 0 : undefined}
                          onKeyDown={
                            isOfferAction
                              ? (e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    setShowOfferCard(true);
                                  }
                                }
                              : undefined
                          }
                        >
                          <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${meta.iconBg}`}>
                            <Icon className="w-4 h-4" />
                          </span>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-[11px] text-neutral-500">
                              <span className="font-semibold text-[#063A3D]">{meta.label}</span>
                              {isNew && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-bold text-[#c1272d]">New</span>
                                </>
                              )}
                              {(dateText || (item.pin && !item.date)) && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{dateText || 'Pinned'}</span>
                                </>
                              )}
                            </div>
                            <div className="text-sm font-bold text-[#111111] leading-snug">{item.title}</div>
                            {item.text && (
                              <p className="text-xs text-neutral-600 leading-relaxed">{item.text}</p>
                            )}
                            {isOfferAction && (
                              <span className="inline-block text-xs font-semibold text-[#0F8B8D] pt-0.5">
                                View offer details →
                              </span>
                            )}
                            {item.to === 'order' && (
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onOpenPharmacy();
                                }}
                                className="mt-1 inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-bold bg-[#063A3D] text-white hover:bg-[#0F8B8D] transition-colors cursor-pointer"
                              >
                                Start ordering
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )
          ) : activeHub === 'print' ? (
            <>
              {readyPrintJobsCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPrintJobs();
                  }}
                  className="w-full rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-center gap-3 text-left cursor-pointer hover:bg-amber-100/70 transition-colors"
                >
                  <span className="w-9 h-9 rounded-lg bg-[#facc15] text-[#111111] flex items-center justify-center shrink-0">
                    <Printer className="w-4 h-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-[#111111]">
                      {readyPrintJobsCount} print {readyPrintJobsCount === 1 ? 'job' : 'jobs'} ready for pickup
                    </span>
                    <span className="block text-xs text-amber-900/80">Tap to view your OTP in My Jobs</span>
                  </span>
                </button>
              )}

              {activePrintJobsCount > 0 && readyPrintJobsCount === 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPrintJobs();
                  }}
                  className="w-full rounded-xl bg-white border border-neutral-200 p-3 flex items-center gap-3 text-left cursor-pointer hover:bg-neutral-50 transition-colors"
                >
                  <span className="w-9 h-9 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-[#111111]">
                      {activePrintJobsCount} print {activePrintJobsCount === 1 ? 'job' : 'jobs'} in progress
                    </span>
                    <span className="block text-xs text-neutral-600">Tap to check status in My Jobs</span>
                  </span>
                </button>
              )}

              {readyPrintJobsCount === 0 && activePrintJobsCount === 0 && (
                <div className="rounded-xl bg-white border border-neutral-200/80 p-6 text-center space-y-2">
                  <span className={`w-10 h-10 rounded-xl mx-auto flex items-center justify-center ${hubMeta.accentBg}`}>
                    <HubEmptyIcon className="w-5 h-5" />
                  </span>
                  <div className="text-sm font-semibold text-[#111111]">{hubMeta.emptyTitle}</div>
                  <p className="text-xs text-neutral-500">{hubMeta.emptyDesc}</p>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-xl bg-white border border-neutral-200/80 p-6 text-center space-y-2">
              <span className={`w-10 h-10 rounded-xl mx-auto flex items-center justify-center ${hubMeta.accentBg}`}>
                <HubEmptyIcon className="w-5 h-5" />
              </span>
              <div className="text-sm font-semibold text-[#111111]">{hubMeta.emptyTitle}</div>
              <p className="text-xs text-neutral-500 leading-relaxed">{hubMeta.emptyDesc}</p>
            </div>
          )}
        </div>

        {activeHub === 'medical' && (
          <div className="px-4 py-3 border-t border-neutral-200 bg-white shrink-0 text-center">
            <a
              href="https://whatsapp.com/channel/0029VbDvf8f2phHOg4wji82i"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 text-xs font-bold text-[#19874C] hover:underline"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>Follow Huda Medicals on WhatsApp</span>
            </a>
          </div>
        )}
      </aside>
    </>
  );
}
