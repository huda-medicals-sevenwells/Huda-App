import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Car,
  ChevronRight,
  Clock,
  CloudUpload,
  ClipboardList,
  Copy,
  Download,
  FileText,
  FlaskConical,
  ListChecks,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Printer,
  RefreshCw,
  Share2,
  Shield,
  ShoppingBasket,
  Sparkles,
  Star,
  Store,
  Trash2,
  Upload,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react';
import { PHARMACY_STATUS_LABEL, type CustomerRecord, type PharmacyOrder, type PharmacyOrderStatus } from '../types';
import { loadAddressStore } from '../lib/location';
import type { HubTab } from '../lib/routes';
import type { ComplianceTab } from './ComplianceModal';
import {
  buildHudaBackupText,
  clearAllHudaLocalData,
  getSavedCounts,
  loadHudaPrefs,
  loadHudaProfile,
  restoreHudaBackupText,
  saveHudaPrefs,
  saveHudaProfile,
  type HudaHand,
  type HudaLang,
  type HudaPrefs,
  type HudaProfile,
  type HudaSex,
  type HudaTextSize,
  type HudaTheme,
} from '../lib/profile';

type DrawerView = 'main' | 'edit' | 'backup' | 'feedback';

interface ProfileDrawerProps {
  open: boolean;
  activeHub: HubTab;
  onClose: () => void;
  user: {
    displayName: string | null;
    email: string | null;
    photoURL: string | null;
  } | null;
  printJobCount: number;
  readyPrintJobCount?: number;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenLocation: () => void;
  onOpenPrintJobs: () => void;
  onOpenPrintOrder?: () => void;
  onOpenPrintQueue?: () => void;
  onOpenMedicalSection: (section: 'orders' | 'fav') => void;
  onProfileChanged: (profile: HudaProfile) => void;
  onPrefsChanged: (prefs: HudaPrefs) => void;
  onLocalDataCleared: () => void;
  onNotify: (msg: string) => void;
  isInstalled?: boolean;
  isIOS?: boolean;
  canNativeInstall?: boolean;
  onInstallApp?: () => Promise<'accepted' | 'dismissed' | 'manual'>;
  onOpenCompliance?: (tab: ComplianceTab) => void;
  onOpenPartnerPortal?: () => void;
  customerRecord?: CustomerRecord | null;
  pharmacyOrderCount?: number;
  pharmacyOrders?: PharmacyOrder[];
  onReorderRefill?: (items: RefillItem[]) => void;
  isAdmin?: boolean;
  onOpenPharmacyOrders?: () => void;
}

export interface RefillItem {
  name: string;
  qty: number;
  pack?: string;
  shopId?: string;
  p?: number;
}

interface RefillRecord {
  id: string;
  patient?: string;
  items: RefillItem[];
  createdAtMs: number;
  nextDueMs: number;
  intervalDays?: number;
  active?: boolean;
  source?: 'local' | 'cloud';
  orderNumber?: string;
}

const REFILL_STORAGE_KEY = 'huda_refills_v1';

function loadLocalRefills(): RefillRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(REFILL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((r): r is RefillRecord => Boolean(r && typeof r === 'object' && Array.isArray((r as RefillRecord).items)))
      .filter((r) => r.active !== false);
  } catch {
    return [];
  }
}

function saveLocalRefills(list: RefillRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REFILL_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

function parseCloudItemLine(line: string): RefillItem {
  const clean = String(line || '').trim();
  const match = clean.match(/^(.+?)\s*(?:×|x)\s*(\d+)(?:\s*\((.+)\))?$/i);
  if (match) {
    return {
      name: match[1].trim(),
      qty: Math.max(1, parseInt(match[2], 10) || 1),
      pack: match[3]?.trim() || '',
    };
  }
  return { name: clean, qty: 1 };
}

function toTimestampMs(val: PharmacyOrder['createdAt']): number {
  if (!val) return Date.now();
  if (val instanceof Date) return val.getTime();
  if (typeof (val as { toMillis?: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function getPharmacyStepIndex(status: PharmacyOrderStatus): number {
  if (status === 'completed') return 3;
  if (status === 'ready' || status === 'out_for_delivery') return 2;
  if (status === 'confirmed' || status === 'preparing') return 1;
  return 0;
}

function formatDueDate(ms: number): string {
  try {
    return new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  } catch {
    return '';
  }
}

const SHOP_WA = '919962269992';
const SHOP_MAIL = 'hudamedicals.sevenwells@gmail.com';
const REVIEW_URL = 'https://g.page/r/CaUdogdMEBtbECE/review';

function formatAgeSex(age: string, sex: HudaSex): string {
  const parts: string[] = [];
  if (age) parts.push(`${age} yrs`);
  if (sex) parts.push(sex);
  return parts.join(' · ');
}

const HUB_PROFILE_LABELS: Record<HubTab, string> = {
  medical: 'Medicals profile',
  lab: 'Lab Tests profile',
  groceries: 'Instamart profile',
  food: 'Food profile',
  parcel: 'Courier profile',
  cab: 'Taxi profile',
  print: 'Printing profile',
  partner: 'Partners profile',
};

export function ProfileDrawer({
  open,
  activeHub,
  onClose,
  user,
  printJobCount,
  readyPrintJobCount = 0,
  onSignIn,
  onSignOut,
  onOpenLocation,
  onOpenPrintJobs,
  onOpenPrintOrder,
  onOpenPrintQueue,
  onOpenMedicalSection,
  onProfileChanged,
  onPrefsChanged,
  onLocalDataCleared,
  onNotify,
  isInstalled = false,
  isIOS = false,
  canNativeInstall = false,
  onInstallApp,
  onOpenCompliance,
  onOpenPartnerPortal,
  customerRecord = null,
  pharmacyOrderCount = 0,
  pharmacyOrders = [],
  onReorderRefill,
  isAdmin = false,
  onOpenPharmacyOrders,
}: ProfileDrawerProps) {
  const [view, setView] = useState<DrawerView>('main');
  const [profile, setProfile] = useState<HudaProfile>(() => loadHudaProfile());
  const [prefs, setPrefs] = useState<HudaPrefs>(() => loadHudaPrefs());
  const [counts, setCounts] = useState<{ medicalOrders: number; lists: number; addresses: number }>({
    medicalOrders: 0,
    lists: 0,
    addresses: 0,
  });
  const [localRefills, setLocalRefills] = useState<RefillRecord[]>([]);

  // Backup state
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restoreInput, setRestoreInput] = useState('');
  const [restoreError, setRestoreError] = useState('');

  // Clear-data confirmation state (no window.confirm)
  const [confirmClear, setConfirmClear] = useState(false);

  // Feedback state
  const [fbTopic, setFbTopic] = useState('General / App');
  const [fbText, setFbText] = useState('');
  const [showInstallTip, setShowInstallTip] = useState(false);

  useEffect(() => {
    if (!open) return;
    const loaded = loadHudaProfile();
    const merged: HudaProfile = user
      ? {
          ...loaded,
          name: loaded.name || (user.displayName || '').slice(0, 40),
          email: user.email || loaded.email,
          photo: user.photoURL || loaded.photo,
        }
      : loaded;
    setProfile(merged);
    setPrefs(loadHudaPrefs());
    const medicalCounts = getSavedCounts();
    const addrCount = loadAddressStore().list.length;
    setCounts({
      medicalOrders: medicalCounts.medicalOrders,
      lists: medicalCounts.lists,
      addresses: addrCount,
    });
    setLocalRefills(loadLocalRefills());
    setView('main');
    setRestoreOpen(false);
    setRestoreError('');
    setConfirmClear(false);
  }, [open, user]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (view !== 'main') {
          setView('main');
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, view, onClose]);

  if (!open) return null;

  const updateProfileField = (patch: Partial<HudaProfile>) => {
    const saved = saveHudaProfile({ ...profile, ...patch });
    setProfile(saved);
    onProfileChanged(saved);
  };

  const updatePrefs = (patch: Partial<HudaPrefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    saveHudaPrefs(next);
    onPrefsChanged(next);
  };

  const displayName = profile.name.trim() || user?.displayName?.trim() || 'Your profile';
  const displayEmail = user?.email || profile.email;
  const ageSexLine = formatAgeSex(profile.age, profile.sex);
  const avatarPhoto = user?.photoURL || profile.photo;

  const handleShareHuda = async () => {
    const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const shareData = {
      title: 'Huda · Seven Wells, Chennai',
      text: 'Order medicines, lab tests, groceries, and print services from Huda.',
      url: shareUrl,
    };
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share(shareData);
        return;
      }
    } catch {
      // fall through to copy
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      onNotify('Huda link copied to clipboard.');
    } catch {
      onNotify('Share link ready to copy from the address bar.');
    }
  };

  const handleBackupCopy = async () => {
    const text = buildHudaBackupText();
    try {
      await navigator.clipboard.writeText(text);
      onNotify('Backup copied! Save or send it to yourself.');
    } catch {
      setRestoreOpen(true);
      setRestoreInput(text);
      onNotify('Backup generated — select and copy it below.');
    }
  };

  const handleBackupWhatsApp = () => {
    const text = buildHudaBackupText();
    const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    const anchor = document.createElement('a');
    anchor.href = waUrl;
    anchor.target = '_blank';
    anchor.rel = 'noopener';
    anchor.click();
  };

  const handleRestoreRun = () => {
    const res = restoreHudaBackupText(restoreInput);
    if (!res.ok) {
      setRestoreError(res.error);
      return;
    }
    setRestoreError('');
    setRestoreOpen(false);
    setRestoreInput('');
    const nextProfile = loadHudaProfile();
    const nextPrefs = loadHudaPrefs();
    setProfile(nextProfile);
    setPrefs(nextPrefs);
    const medicalCounts = getSavedCounts();
    const addrCount = loadAddressStore().list.length;
    setCounts({
      medicalOrders: medicalCounts.medicalOrders,
      lists: medicalCounts.lists,
      addresses: addrCount,
    });
    onProfileChanged(nextProfile);
    onPrefsChanged(nextPrefs);
    onLocalDataCleared();
    onNotify('Backup restored on this device.');
  };

  const handleClearData = () => {
    clearAllHudaLocalData();
    const empty = loadHudaProfile();
    const defaultPrefs = loadHudaPrefs();
    setProfile(empty);
    setPrefs(defaultPrefs);
    setCounts({ medicalOrders: 0, lists: 0, addresses: 0 });
    setConfirmClear(false);
    onProfileChanged(empty);
    onPrefsChanged(defaultPrefs);
    onLocalDataCleared();
    onNotify('Saved data removed from this device.');
  };

  const buildFeedbackHref = (mode: 'wa' | 'mail') => {
    const body = `[${fbTopic}] ${fbText.trim()}${
      profile.name ? `\n— ${profile.name}${profile.phone ? ` (${profile.phone})` : ''}` : ''
    }`;
    if (mode === 'wa') {
      return `https://wa.me/${SHOP_WA}?text=${encodeURIComponent(`Huda Feedback\n${body}`)}`;
    }
    return `mailto:${SHOP_MAIL}?subject=${encodeURIComponent(`Huda feedback: ${fbTopic}`)}&body=${encodeURIComponent(body)}`;
  };

  const viewTitle =
    view === 'edit'
      ? 'Edit profile'
      : view === 'backup'
        ? 'Backup & restore'
        : view === 'feedback'
          ? 'Suggestions & feedback'
          : HUB_PROFILE_LABELS[activeHub];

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
        aria-label={viewTitle}
        className="fixed top-0 right-0 bottom-0 sm:top-3 sm:right-3 sm:bottom-3 z-50 w-full sm:w-[400px] sm:rounded-2xl bg-[#f7f6f2] text-[#0B2323] shadow-2xl border border-neutral-200/80 flex flex-col overflow-hidden"
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 bg-[#0a0a0a] text-white shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {view !== 'main' && (
              <button
                type="button"
                onClick={() => setView('main')}
                aria-label="Back to profile"
                className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h2 className="text-base font-bold truncate">{viewTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {view === 'main' && (
            <>
              {/* Profile Header Card */}
              <div className="rounded-2xl bg-white border border-neutral-200/80 p-4 flex items-center gap-3.5 shadow-sm">
                <div className="w-14 h-14 rounded-full bg-[#0F8B8D] text-white font-bold text-xl flex items-center justify-center overflow-hidden shrink-0">
                  {avatarPhoto ? (
                    <img
                      src={avatarPhoto}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{(displayName || '?').charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-base font-bold text-[#0B2323] truncate">{displayName}</div>
                  {profile.phone ? (
                    <div className="text-xs text-neutral-600 truncate">{profile.phone}</div>
                  ) : (
                    <div className="text-xs text-neutral-400">Add phone for faster orders</div>
                  )}
                  {displayEmail && (
                    <div className="text-[11px] text-neutral-500 truncate">{displayEmail}</div>
                  )}
                  {ageSexLine && (
                    <div className="text-[11px] font-medium text-[#0F8B8D] mt-0.5">{ageSexLine}</div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setView('edit')}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#E3F3F1] text-[#0B6F71] hover:bg-[#d2ebe8] transition-colors shrink-0 cursor-pointer"
                >
                  Edit
                </button>
              </div>

              {/* Universal Huda Account Sign In / Sign Out Card */}
              <div className="rounded-2xl bg-white border border-neutral-200/80 p-3.5 space-y-2.5 shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#0B2323]">
                      {user ? 'Signed in with Huda Account' : 'Huda Account'}
                    </div>
                    <div className="text-[11px] text-neutral-500 truncate">
                      {user
                        ? user.email || 'Active across all Huda services'
                        : 'Customer sign in for all Huda services'}
                    </div>
                  </div>
                  {user ? (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSignOut();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200/70 transition-colors shrink-0 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign out</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSignIn();
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold text-[#111111] bg-[#facc15] hover:bg-[#eab308] transition-colors shrink-0 cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Sign in</span>
                    </button>
                  )}
                </div>

                {onOpenPartnerPortal && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPartnerPortal();
                    }}
                    className="w-full pt-2.5 border-t border-neutral-100 flex items-center justify-between gap-2 text-left cursor-pointer group"
                  >
                    <span className="text-[11.5px] font-semibold text-[#063A3D] group-hover:underline">
                      {user
                        ? 'Manage Merchant / Driver account →'
                        : 'Merchant, food, parcel, auto or cab? Sign in here →'}
                    </span>
                  </button>
                )}
              </div>

              {/* Section-specific card & links for the active Huda service tab */}
              {activeHub === 'medical' && (
                <>
                  {/* Huda Pharmacy Cashback Wallet */}
                  <div className="rounded-2xl bg-gradient-to-br from-[#063A3D] to-[#0B5B5D] text-white p-4 space-y-2.5 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#99f6e4]">
                          <Wallet className="w-3.5 h-3.5" />
                          <span>Huda Medicals Cashback</span>
                        </div>
                        <div className="text-2xl font-extrabold tracking-tight tabular-nums mt-0.5">
                          ₹{Number(customerRecord?.cashbackBalance || 0).toFixed(0)}
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 text-[10.5px] font-semibold text-[#fef08a]">
                        <Sparkles className="w-3 h-3" />
                        <span>{user ? 'Google Synced' : 'Sign in to save'}</span>
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-[11px] text-[#ccfbf1]">
                      <span>Earned: ₹{Number(customerRecord?.totalCashbackEarned || 0).toFixed(0)}</span>
                      <span>Used: ₹{Number(customerRecord?.totalCashbackRedeemed || 0).toFixed(0)}</span>
                    </div>
                    {customerRecord?.lastCashbackNote && (
                      <p className="text-[11px] text-[#99f6e4] leading-snug">
                        {customerRecord.lastCashbackNote}
                      </p>
                    )}
                    {isAdmin && onOpenPharmacyOrders && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenPharmacyOrders();
                        }}
                        className="w-full mt-1 py-2 px-3 rounded-xl bg-[#facc15] text-[#111111] hover:bg-[#eab308] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <ClipboardList className="w-3.5 h-3.5" />
                        <span>Owner: Medicals Orders &amp; Cashback</span>
                      </button>
                    )}
                  </div>

                  <div>
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 px-1 mb-1.5">
                      Medicals Activity
                    </h3>
                    <div className="rounded-2xl bg-white border border-neutral-200/80 divide-y divide-neutral-100 overflow-hidden shadow-sm">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenMedicalSection('orders');
                        }}
                        className="w-full flex items-center gap-3 px-3.5 py-3 hover:bg-neutral-50 transition-colors text-left cursor-pointer"
                      >
                        <span className="w-8 h-8 rounded-lg bg-[#E3F3F1] text-[#0F8B8D] flex items-center justify-center shrink-0">
                          <Clock className="w-4 h-4" />
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="block text-sm font-semibold text-[#0B2323]">Previous medical orders</span>
                          <span className="block text-[11px] text-neutral-500">
                            {Math.max(counts.medicalOrders, pharmacyOrderCount) > 0
                              ? `${Math.max(counts.medicalOrders, pharmacyOrderCount)} ${Math.max(counts.medicalOrders, pharmacyOrderCount) === 1 ? 'order' : 'orders'}${user ? ' · Google synced' : ''}`
                              : user
                                ? 'Synced with your Google Account'
                                : 'Nothing yet'}
                          </span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenMedicalSection('fav');
                        }}
                        className="w-full flex items-center gap-3 px-3.5 py-3 hover:bg-neutral-50 transition-colors text-left cursor-pointer"
                      >
                        <span className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                          <ListChecks className="w-4 h-4" />
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="block text-sm font-semibold text-[#0B2323]">My lists &amp; family lists</span>
                          <span className="block text-[11px] text-neutral-500">
                            {counts.lists > 0
                              ? `${counts.lists} ${counts.lists === 1 ? 'list' : 'lists'}`
                              : 'Family lists like Father or Mother'}
                          </span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                      </button>
                    </div>
                  </div>

                  {/* Active Pharmacy Order Live Progress Tracker */}
                  {(() => {
                    const activeOrders = pharmacyOrders.filter(
                      (o) => o.status !== 'completed' && o.status !== 'cancelled',
                    );
                    if (activeOrders.length === 0) return null;
                    const latest = activeOrders[0];
                    const isPickup = latest.deliveryMode === 'pickup';
                    const stepIdx = getPharmacyStepIndex(latest.status);
                    const steps = [
                      'Placed',
                      'Packing',
                      isPickup ? 'Ready' : 'Out',
                      isPickup ? 'Collected' : 'Delivered',
                    ];
                    return (
                      <div>
                        <div className="flex items-center justify-between px-1 mb-1.5">
                          <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                            Live Order Progress
                          </h3>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenMedicalSection('orders');
                            }}
                            className="text-[11px] font-bold text-[#0F8B8D] hover:underline cursor-pointer"
                          >
                            View all →
                          </button>
                        </div>
                        <div className="rounded-2xl bg-white border border-teal-200/80 p-3.5 space-y-3 shadow-sm">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#0B2323]">
                              Order #{latest.orderNumber}
                            </span>
                            <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-[#E3F3F1] text-[#0B6F71]">
                              {PHARMACY_STATUS_LABEL[latest.status]}
                            </span>
                          </div>
                          <div className="grid grid-cols-4 gap-1.5">
                            {steps.map((label, idx) => {
                              const done = idx < stepIdx;
                              const current = idx === stepIdx;
                              return (
                                <div key={label} className="flex flex-col items-center gap-1">
                                  <div className="w-full h-1.5 rounded-full bg-neutral-200 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full transition-all ${
                                        done || current ? 'bg-[#0F8B8D]' : 'bg-transparent'
                                      }`}
                                      style={{ width: done || current ? '100%' : '0%' }}
                                    />
                                  </div>
                                  <span
                                    className={`text-[10px] font-semibold truncate ${
                                      current
                                        ? 'text-[#0B6F71]'
                                        : done
                                          ? 'text-neutral-700'
                                          : 'text-neutral-400'
                                    }`}
                                  >
                                    {label}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                          {latest.ownerNote && (
                            <div className="rounded-xl bg-[#f0fdfa] border border-teal-200/70 px-3 py-2 text-[11.5px] text-[#063A3D] leading-snug">
                              <span className="font-bold">Pharmacist note: </span>
                              {latest.ownerNote}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Monthly Medicine Refill Manager */}
                  {(() => {
                    const seenSigs = new Set<string>();
                    const mergedRefills: RefillRecord[] = [];
                    localRefills.forEach((rec) => {
                      if (!rec.items || rec.items.length === 0) return;
                      const sig = rec.items
                        .map((it) => `${it.name.toLowerCase().trim()}x${it.qty || 1}`)
                        .sort()
                        .join('|');
                      seenSigs.add(sig);
                      mergedRefills.push({ ...rec, source: 'local' });
                    });
                    pharmacyOrders
                      .filter((o) => o.refillMonthly && o.status !== 'cancelled' && o.itemLines.length > 0)
                      .forEach((o) => {
                        const parsedItems = o.itemLines.map(parseCloudItemLine);
                        const sig = parsedItems
                          .map((it) => `${it.name.toLowerCase().trim()}x${it.qty || 1}`)
                          .sort()
                          .join('|');
                        if (seenSigs.has(sig)) return;
                        seenSigs.add(sig);
                        const createdMs = toTimestampMs(o.createdAt);
                        mergedRefills.push({
                          id: `cloud_${o.orderId}`,
                          patient: o.patientName || '',
                          items: parsedItems,
                          createdAtMs: createdMs,
                          nextDueMs: createdMs + 30 * 24 * 60 * 60 * 1000,
                          intervalDays: 30,
                          active: true,
                          source: 'cloud',
                          orderNumber: o.orderNumber,
                        });
                      });

                    return (
                      <div>
                        <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 px-1 mb-1.5">
                          My Medicine Refills
                        </h3>
                        <div className="rounded-2xl bg-white border border-neutral-200/80 overflow-hidden shadow-sm">
                          {mergedRefills.length === 0 ? (
                            <div className="p-3.5 flex items-start gap-3">
                              <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                                <RefreshCw className="w-4 h-4" />
                              </span>
                              <div className="text-xs text-neutral-600 leading-relaxed">
                                <div className="font-semibold text-[#0B2323]">No monthly refills yet</div>
                                <div className="text-[11px] text-neutral-500 mt-0.5">
                                  Tick &ldquo;Remind me to refill monthly&rdquo; at checkout to save recurring medicines here for 1-tap reorder.
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="divide-y divide-neutral-100">
                              {mergedRefills.slice(0, 6).map((ref) => {
                                const isDueSoon = ref.nextDueMs - Date.now() <= 5 * 24 * 60 * 60 * 1000;
                                const preview = ref.items
                                  .slice(0, 2)
                                  .map((it) => `${it.name} ×${it.qty || 1}`)
                                  .join(', ');
                                const extraCount = Math.max(0, ref.items.length - 2);
                                return (
                                  <div key={ref.id} className="p-3.5 space-y-2">
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                          <span className="text-xs font-bold text-[#0B2323] truncate">
                                            {ref.patient ? `${ref.patient} · ` : ''}
                                            {ref.items.length} {ref.items.length === 1 ? 'medicine' : 'medicines'}
                                          </span>
                                          <span
                                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                                              isDueSoon
                                                ? 'bg-amber-100 text-amber-800'
                                                : 'bg-emerald-50 text-emerald-700'
                                            }`}
                                          >
                                            Due {formatDueDate(ref.nextDueMs)}
                                          </span>
                                        </div>
                                        <div className="text-[11px] text-neutral-500 mt-0.5 truncate">
                                          {preview}
                                          {extraCount > 0 ? ` +${extraCount} more` : ''}
                                        </div>
                                      </div>
                                      {ref.source === 'local' && (
                                        <button
                                          type="button"
                                          aria-label="Remove refill reminder"
                                          onClick={() => {
                                            const next = localRefills.filter((r) => r.id !== ref.id);
                                            setLocalRefills(next);
                                            saveLocalRefills(next);
                                            onNotify('Refill reminder removed.');
                                          }}
                                          className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                    {onReorderRefill && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onClose();
                                          onReorderRefill(ref.items);
                                        }}
                                        className="w-full py-1.5 px-3 rounded-lg bg-[#0F8B8D] hover:bg-[#0b6f71] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                                      >
                                        <RefreshCw className="w-3.5 h-3.5" />
                                        <span>Reorder Refill</span>
                                      </button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </>
              )}

              {activeHub === 'print' && (
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 px-1 mb-1.5">
                    Printing Activity
                  </h3>
                  <div className="rounded-2xl bg-white border border-neutral-200/80 divide-y divide-neutral-100 overflow-hidden shadow-sm">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPrintJobs();
                      }}
                      className="w-full flex items-center gap-3 px-3.5 py-3 hover:bg-neutral-50 transition-colors text-left cursor-pointer"
                    >
                      <span className="w-8 h-8 rounded-lg bg-yellow-100 text-yellow-800 flex items-center justify-center shrink-0">
                        <Printer className="w-4 h-4" />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-semibold text-[#0B2323]">My Print Jobs</span>
                        <span className="block text-[11px] text-neutral-500">
                          {user
                            ? printJobCount > 0
                              ? `${printJobCount} ${printJobCount === 1 ? 'job' : 'jobs'}${readyPrintJobCount > 0 ? ` · ${readyPrintJobCount} ready` : ''}`
                              : 'No print jobs yet'
                            : 'Sign in to view your print jobs'}
                        </span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                    </button>
                    {onOpenPrintOrder && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenPrintOrder();
                        }}
                        className="w-full flex items-center gap-3 px-3.5 py-3 hover:bg-neutral-50 transition-colors text-left cursor-pointer"
                      >
                        <span className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                          <Upload className="w-4 h-4" />
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="block text-sm font-semibold text-[#0B2323]">Upload &amp; Order Print</span>
                          <span className="block text-[11px] text-neutral-500">PDF, image, DOCX or TXT</span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                      </button>
                    )}
                    {isAdmin && onOpenPrintQueue && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenPrintQueue();
                        }}
                        className="w-full flex items-center gap-3 px-3.5 py-3 hover:bg-amber-50/70 transition-colors text-left cursor-pointer"
                      >
                        <span className="w-8 h-8 rounded-lg bg-[#111111] text-[#facc15] flex items-center justify-center shrink-0">
                          <ClipboardList className="w-4 h-4" />
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="block text-sm font-semibold text-[#0B2323]">Owner: Shop Queue</span>
                          <span className="block text-[11px] text-neutral-500">Manage incoming counter prints</span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {activeHub === 'lab' && (
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 px-1 mb-1.5">
                    Lab Tests Details
                  </h3>
                  <div className="rounded-2xl bg-white border border-neutral-200/80 p-3.5 space-y-2 shadow-sm">
                    <div className="flex items-start gap-3">
                      <span className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                        <FlaskConical className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1 text-xs text-neutral-600 space-y-1">
                        <div className="text-sm font-semibold text-[#0B2323]">Patient details for lab reports</div>
                        <div>
                          {ageSexLine || 'Add age & sex for accurate lab slips'}
                          {profile.phone ? ` · ${profile.phone}` : ''}
                        </div>
                        <button
                          type="button"
                          onClick={() => setView('edit')}
                          className="text-xs font-semibold text-[#2563eb] hover:underline cursor-pointer"
                        >
                          Update patient details →
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeHub === 'groceries' && (
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 px-1 mb-1.5">
                    Instamart Details
                  </h3>
                  <div className="rounded-2xl bg-white border border-neutral-200/80 p-3.5 flex items-start gap-3 shadow-sm">
                    <span className="w-8 h-8 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center shrink-0">
                      <ShoppingBasket className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1 text-xs text-neutral-600 space-y-1">
                      <div className="text-sm font-semibold text-[#0B2323]">Instamart delivery contact</div>
                      <div>{profile.phone || 'Add your phone number for shop coordination'}</div>
                    </div>
                  </div>
                </div>
              )}

              {activeHub === 'food' && (
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 px-1 mb-1.5">
                    Food Delivery Details
                  </h3>
                  <div className="rounded-2xl bg-white border border-neutral-200/80 p-3.5 flex items-start gap-3 shadow-sm">
                    <span className="w-8 h-8 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                      <UtensilsCrossed className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1 text-xs text-neutral-600 space-y-1">
                      <div className="text-sm font-semibold text-[#0B2323]">Kitchen &amp; rider contact</div>
                      <div>{profile.phone || 'Add your phone number for order updates'}</div>
                    </div>
                  </div>
                </div>
              )}

              {activeHub === 'parcel' && (
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 px-1 mb-1.5">
                    Parcel Details
                  </h3>
                  <div className="rounded-2xl bg-white border border-neutral-200/80 p-3.5 flex items-start gap-3 shadow-sm">
                    <span className="w-8 h-8 rounded-lg bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
                      <Package className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1 text-xs text-neutral-600 space-y-1">
                      <div className="text-sm font-semibold text-[#0B2323]">Pickup &amp; courier contact</div>
                      <div>{profile.phone || 'Add your phone number for parcel pickups'}</div>
                    </div>
                  </div>
                </div>
              )}

              {activeHub === 'cab' && (
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 px-1 mb-1.5">
                    Taxi Details
                  </h3>
                  <div className="rounded-2xl bg-white border border-neutral-200/80 p-3.5 flex items-start gap-3 shadow-sm">
                    <span className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                      <Car className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1 text-xs text-neutral-600 space-y-1">
                      <div className="text-sm font-semibold text-[#0B2323]">Passenger contact</div>
                      <div>{profile.phone || 'Add your phone number for driver callbacks'}</div>
                    </div>
                  </div>
                </div>
              )}

              {activeHub === 'partner' && onOpenPartnerPortal && (
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 px-1 mb-1.5">
                    Partner Account
                  </h3>
                  <div className="rounded-2xl bg-white border border-neutral-200/80 overflow-hidden shadow-sm">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPartnerPortal();
                      }}
                      className="w-full flex items-center gap-3 px-3.5 py-3 hover:bg-teal-50/70 transition-colors text-left cursor-pointer"
                    >
                      <span className="w-8 h-8 rounded-lg bg-[#063A3D] text-[#facc15] flex items-center justify-center shrink-0">
                        <Store className="w-4 h-4" />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-semibold text-[#0B2323]">
                          Merchant / Driver Portal
                        </span>
                        <span className="block text-[11px] text-neutral-500">
                          Manage shop listings, food, parcel, auto or cab
                        </span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                    </button>
                  </div>
                </div>
              )}

              {/* Common Saved Addresses (shared across all Huda services) */}
              <div>
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 px-1 mb-1.5">
                  Shared Across Huda
                </h3>
                <div className="rounded-2xl bg-white border border-neutral-200/80 divide-y divide-neutral-100 overflow-hidden shadow-sm">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenLocation();
                    }}
                    className="w-full flex items-center gap-3 px-3.5 py-3 hover:bg-neutral-50 transition-colors text-left cursor-pointer"
                  >
                    <span className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                      <MapPin className="w-4 h-4" />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-semibold text-[#0B2323]">Saved addresses</span>
                      <span className="block text-[11px] text-neutral-500">
                        {counts.addresses > 0 ? `${counts.addresses} saved` : 'None yet — used across all services'}
                      </span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                  </button>
                </div>
              </div>

              {/* Universal Preferences */}
              <div>
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 px-1 mb-1.5">
                  Preferences
                </h3>
                <div className="rounded-2xl bg-white border border-neutral-200/80 p-3.5 space-y-3 shadow-sm">
                  <div>
                    <div className="text-xs font-semibold text-neutral-700 mb-1.5">Text size</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'normal', label: 'Normal' },
                          { id: 'large', label: 'Large' },
                          { id: 'xlarge', label: 'XL' },
                        ] as { id: HudaTextSize; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updatePrefs({ textSize: opt.id })}
                          className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                            prefs.textSize === opt.id
                              ? 'bg-[#0F8B8D] text-white border-[#0F8B8D]'
                              : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {activeHub === 'medical' && (
                    <div>
                      <div className="text-xs font-semibold text-neutral-700 mb-1.5">Appearance (Medical)</div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'light', label: 'Light' },
                            { id: 'dark', label: 'Dark' },
                            { id: 'auto', label: 'Auto' },
                          ] as { id: HudaTheme; label: string }[]
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updatePrefs({ theme: opt.id })}
                            className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                              prefs.theme === opt.id
                                ? 'bg-[#0a0a0a] text-white border-[#0a0a0a]'
                                : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="text-xs font-semibold text-neutral-700 mb-1.5">Language</div>
                      <div className="grid grid-cols-3 gap-1">
                        {(
                          [
                            { id: 'en', label: 'EN' },
                            { id: 'ta', label: 'தமிழ்' },
                            { id: 'hi', label: 'हिन्दी' },
                          ] as { id: HudaLang; label: string }[]
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updatePrefs({ lang: opt.id })}
                            className={`py-1.5 px-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                              prefs.lang === opt.id
                                ? 'bg-[#0F8B8D] text-white border-[#0F8B8D]'
                                : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-neutral-700 mb-1.5">One-hand mode</div>
                      <div className="grid grid-cols-2 gap-1">
                        {(
                          [
                            { id: 'left', label: 'Left' },
                            { id: 'right', label: 'Right' },
                          ] as { id: HudaHand; label: string }[]
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updatePrefs({ hand: opt.id })}
                            className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                              prefs.hand === opt.id
                                ? 'bg-[#0F8B8D] text-white border-[#0F8B8D]'
                                : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Backup & Support */}
              <div>
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 px-1 mb-1.5">
                  Backup &amp; Support
                </h3>
                <div className="rounded-2xl bg-white border border-neutral-200/80 divide-y divide-neutral-100 overflow-hidden shadow-sm">
                  {!isInstalled && onInstallApp && (
                    <button
                      type="button"
                      onClick={() => {
                        void (async () => {
                          if (canNativeInstall) {
                            const res = await onInstallApp();
                            if (res === 'manual') setShowInstallTip(true);
                          } else {
                            setShowInstallTip((prev) => !prev);
                          }
                        })();
                      }}
                      className="w-full flex items-center gap-3 px-3.5 py-3 hover:bg-neutral-50 transition-colors text-left cursor-pointer"
                    >
                      <span className="w-8 h-8 rounded-lg bg-[#E3F3F1] text-[#0F8B8D] flex items-center justify-center shrink-0">
                        <Download className="w-4 h-4" />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-semibold text-[#0B2323]">Install Huda App</span>
                        <span className="block text-[11px] text-neutral-500">Add to your phone&apos;s home screen</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                    </button>
                  )}

                  {showInstallTip && !isInstalled && (
                    <div className="px-3.5 py-3 bg-[#E3F3F1]/60 text-xs text-[#0B2323] leading-relaxed">
                      {isIOS ? (
                        <>Tap <strong>Share</strong> in Safari, then choose <strong>Add to Home Screen</strong>.</>
                      ) : (
                        <>Open your browser menu (<strong>⋮</strong>) and tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setView('backup')}
                    className="w-full flex items-center gap-3 px-3.5 py-3 hover:bg-neutral-50 transition-colors text-left cursor-pointer"
                  >
                    <span className="w-8 h-8 rounded-lg bg-neutral-100 text-neutral-700 flex items-center justify-center shrink-0">
                      <CloudUpload className="w-4 h-4" />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-semibold text-[#0B2323]">
                        {user ? 'Auto-synced with Google Account' : 'Export or restore data'}
                      </span>
                      <span className="block text-[11px] text-neutral-500">
                        {user
                          ? 'Saved automatically to cloud · optional WhatsApp copy'
                          : 'Save or restore via WhatsApp'}
                      </span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleShareHuda()}
                    className="w-full flex items-center gap-3 px-3.5 py-3 hover:bg-neutral-50 transition-colors text-left cursor-pointer"
                  >
                    <span className="w-8 h-8 rounded-lg bg-neutral-100 text-neutral-700 flex items-center justify-center shrink-0">
                      <Share2 className="w-4 h-4" />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-semibold text-[#0B2323]">Share Huda</span>
                      <span className="block text-[11px] text-neutral-500">Send the link to family and friends</span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                  </button>

                  <a
                    href={REVIEW_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center gap-3 px-3.5 py-3 hover:bg-neutral-50 transition-colors text-left"
                  >
                    <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                      <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-semibold text-[#0B2323]">Rate us on Google</span>
                      <span className="block text-[11px] text-neutral-500">Your review helps others find us</span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                  </a>

                  <button
                    type="button"
                    onClick={() => setView('feedback')}
                    className="w-full flex items-center gap-3 px-3.5 py-3 hover:bg-neutral-50 transition-colors text-left cursor-pointer"
                  >
                    <span className="w-8 h-8 rounded-lg bg-neutral-100 text-neutral-700 flex items-center justify-center shrink-0">
                      <MessageCircle className="w-4 h-4" />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-semibold text-[#0B2323]">Suggestions &amp; feedback</span>
                      <span className="block text-[11px] text-neutral-500">Tell us what we can do better</span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                  </button>

                  {onOpenCompliance && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenCompliance('terms');
                      }}
                      className="w-full flex items-center gap-3 px-3.5 py-3 hover:bg-neutral-50 transition-colors text-left cursor-pointer"
                    >
                      <span className="w-8 h-8 rounded-lg bg-[#E3F3F1] text-[#0F8B8D] flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4" />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-semibold text-[#0B2323]">
                          Terms, disclaimer &amp; safety
                        </span>
                        <span className="block text-[11px] text-neutral-500">
                          Intermediary rules, licences, returns &amp; 108/112
                        </span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                    </button>
                  )}

                  <a
                    href="/medical/privacy.html"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center gap-3 px-3.5 py-3 hover:bg-neutral-50 transition-colors text-left"
                  >
                    <span className="w-8 h-8 rounded-lg bg-neutral-100 text-neutral-700 flex items-center justify-center shrink-0">
                      <Shield className="w-4 h-4" />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-semibold text-[#0B2323]">Privacy policy</span>
                      <span className="block text-[11px] text-neutral-500">How we handle your information</span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                  </a>
                </div>
              </div>

              <p className="text-[11px] text-neutral-500 px-1 leading-relaxed">
                {user
                  ? 'Signed in with Google: your profile, addresses, saved lists, medical orders, and cashback wallet auto-sync across devices.'
                  : 'Sign in with Google to auto-sync your profile, saved addresses, medicine lists, orders, and cashback across devices.'}
              </p>

              {/* Remove local data */}
              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="w-full py-2.5 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 border border-red-200/70 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove my data from this device</span>
                </button>
              ) : (
                <div className="rounded-xl bg-red-50 border border-red-200 p-3 space-y-2.5">
                  <p className="text-xs text-red-800 leading-relaxed">
                    Remove your saved name, phone, addresses, lists, orders and cart from this device? This cannot be undone.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleClearData}
                      className="flex-1 py-2 rounded-lg text-xs font-bold bg-red-600 text-white hover:bg-red-700 transition-colors cursor-pointer"
                    >
                      Yes, remove
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="flex-1 py-2 rounded-lg text-xs font-semibold bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {view === 'edit' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-white border border-neutral-200/80 p-4 space-y-3.5 shadow-sm">
                <div>
                  <label htmlFor="hp-name" className="block text-xs font-bold text-neutral-700 mb-1">
                    Your name
                  </label>
                  <input
                    id="hp-name"
                    type="text"
                    maxLength={40}
                    autoComplete="name"
                    value={profile.name}
                    onChange={(e) => updateProfileField({ name: e.target.value })}
                    placeholder="Full name"
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#0F8B8D] bg-white"
                  />
                </div>

                <div>
                  <label htmlFor="hp-phone" className="block text-xs font-bold text-neutral-700 mb-1">
                    Phone number
                  </label>
                  <input
                    id="hp-phone"
                    type="tel"
                    inputMode="tel"
                    maxLength={15}
                    autoComplete="tel"
                    value={profile.phone}
                    onChange={(e) => updateProfileField({ phone: e.target.value })}
                    placeholder="+91 98765 43210"
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#0F8B8D] bg-white"
                  />
                </div>

                <div>
                  <label htmlFor="hp-email" className="block text-xs font-bold text-neutral-700 mb-1">
                    Email <span className="font-normal text-neutral-400">(optional)</span>
                  </label>
                  <input
                    id="hp-email"
                    type="email"
                    inputMode="email"
                    maxLength={80}
                    value={profile.email}
                    onChange={(e) => updateProfileField({ email: e.target.value })}
                    placeholder="you@example.com"
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#0F8B8D] bg-white"
                  />
                </div>

                <div>
                  <label htmlFor="hp-age" className="block text-xs font-bold text-neutral-700 mb-1">
                    Age <span className="font-normal text-neutral-400">(optional)</span>
                  </label>
                  <input
                    id="hp-age"
                    type="text"
                    inputMode="numeric"
                    maxLength={3}
                    value={profile.age}
                    onChange={(e) => updateProfileField({ age: e.target.value })}
                    placeholder="Years"
                    className="w-32 px-3 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#0F8B8D] bg-white"
                  />
                </div>

                <div>
                  <div className="text-xs font-bold text-neutral-700 mb-1.5">
                    Sex <span className="font-normal text-neutral-400">(optional)</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'Male', label: 'Male' },
                        { id: 'Female', label: 'Female' },
                        { id: '', label: 'Prefer not' },
                      ] as { id: HudaSex; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id || 'none'}
                        type="button"
                        onClick={() => updateProfileField({ sex: opt.id })}
                        className={`py-2 px-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                          profile.sex === opt.id
                            ? 'bg-[#0F8B8D] text-white border-[#0F8B8D]'
                            : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-neutral-500 px-1 leading-relaxed">
                Saved once and shared across all Huda services (Medicals, Lab Tests, Instamart, Food, Courier, Taxi &amp; Printing) for faster requests, lab reports, and delivery contact. Stored only on this device.
              </p>

              <button
                type="button"
                onClick={() => setView('main')}
                className="w-full py-2.5 rounded-xl text-sm font-bold bg-[#0F8B8D] text-white hover:bg-[#0B6F71] transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          )}

          {view === 'backup' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-white border border-neutral-200/80 divide-y divide-neutral-100 overflow-hidden shadow-sm">
                <button
                  type="button"
                  onClick={handleBackupWhatsApp}
                  className="w-full flex items-center gap-3 px-3.5 py-3 hover:bg-neutral-50 transition-colors text-left cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <Upload className="w-4 h-4" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold text-[#0B2323]">Back up via WhatsApp</span>
                    <span className="block text-[11px] text-neutral-500">Send backup text to yourself</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => void handleBackupCopy()}
                  className="w-full flex items-center gap-3 px-3.5 py-3 hover:bg-neutral-50 transition-colors text-left cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-lg bg-neutral-100 text-neutral-700 flex items-center justify-center shrink-0">
                    <Copy className="w-4 h-4" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold text-[#0B2323]">Copy backup text</span>
                    <span className="block text-[11px] text-neutral-500">Compatible across all Huda services</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRestoreOpen((prev) => !prev);
                    setRestoreError('');
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-3 hover:bg-neutral-50 transition-colors text-left cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                    <Download className="w-4 h-4" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold text-[#0B2323]">Restore from backup</span>
                    <span className="block text-[11px] text-neutral-500">Paste your HUDA-BACKUP-1 text</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                </button>
              </div>

              {restoreOpen && (
                <div className="rounded-2xl bg-white border border-neutral-200/80 p-3.5 space-y-2.5 shadow-sm">
                  <label htmlFor="hp-restore" className="block text-xs font-bold text-neutral-700">
                    Paste your backup message
                  </label>
                  <textarea
                    id="hp-restore"
                    rows={4}
                    value={restoreInput}
                    onChange={(e) => {
                      setRestoreInput(e.target.value);
                      setRestoreError('');
                    }}
                    placeholder="HUDA-BACKUP-1:..."
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-mono focus:outline-none focus:border-[#0F8B8D]"
                  />
                  {restoreError && <p className="text-xs text-red-600">{restoreError}</p>}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleRestoreRun}
                      className="flex-1 py-2 rounded-xl text-xs font-bold bg-[#0F8B8D] text-white hover:bg-[#0B6F71] transition-colors cursor-pointer"
                    >
                      Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRestoreOpen(false);
                        setRestoreError('');
                      }}
                      className="flex-1 py-2 rounded-xl text-xs font-semibold bg-neutral-100 text-neutral-700 hover:bg-neutral-200 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <p className="text-[11px] text-neutral-500 px-1 leading-relaxed">
                The backup holds your profile, saved addresses, lists, cart and order history. Send it only to yourself.
              </p>
            </div>
          )}

          {view === 'feedback' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-white border border-neutral-200/80 p-4 space-y-3.5 shadow-sm">
                <div>
                  <label htmlFor="hp-fb-topic" className="block text-xs font-bold text-neutral-700 mb-1">
                    What is it about?
                  </label>
                  <select
                    id="hp-fb-topic"
                    value={fbTopic}
                    onChange={(e) => setFbTopic(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#0F8B8D] bg-white"
                  >
                    <option>General / App</option>
                    <option>Medicals</option>
                    <option>Lab Tests</option>
                    <option>Instamart</option>
                    <option>Food</option>
                    <option>Courier</option>
                    <option>Taxi</option>
                    <option>Printing</option>
                    <option>Partners</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="hp-fb-text" className="block text-xs font-bold text-neutral-700 mb-1">
                    Your message
                  </label>
                  <textarea
                    id="hp-fb-text"
                    rows={4}
                    maxLength={1000}
                    value={fbText}
                    onChange={(e) => setFbText(e.target.value)}
                    placeholder="Share a suggestion, issue, or request..."
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#0F8B8D] bg-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={buildFeedbackHref('wa')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold bg-[#16a34a] text-white hover:bg-[#15803d] transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </a>
                  <a
                    href={buildFeedbackHref('mail')}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold bg-[#0a0a0a] text-white hover:bg-neutral-800 transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Email</span>
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
