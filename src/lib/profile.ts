export type HudaSex = '' | 'Male' | 'Female';
export type HudaLang = 'en' | 'ta' | 'hi';
export type HudaTextSize = 'normal' | 'large' | 'xlarge';
export type HudaTheme = 'light' | 'dark' | 'auto';
export type HudaHand = 'left' | 'right';

export interface HudaProfile {
  name: string;
  phone: string;
  age: string;
  sex: HudaSex;
  email: string;
  photo: string;
}

export interface HudaPrefs {
  lang: HudaLang;
  textSize: HudaTextSize;
  theme: HudaTheme;
  hand: HudaHand;
}

export const PROFILE_STORAGE_KEY = 'huda_profile_v1';
export const LANG_STORAGE_KEY = 'huda_lang_v1';
export const TEXT_SIZE_STORAGE_KEY = 'huda_textsize_v1';
export const THEME_STORAGE_KEY = 'huda_theme_v1';
export const HAND_STORAGE_KEY = 'huda_hand_v1';
export const LISTS_STORAGE_KEY = 'huda_lists_v1';
export const ORDERS_STORAGE_KEY = 'huda_orders_v1';
export const PREV_ORDERS_STORAGE_KEY = 'huda_prev_orders_v1';

export const BK_PREFIX = 'HUDA-BACKUP-1:';
export const BK_KEYS = [
  'huda_profile_v1',
  'huda_addresses_v1',
  'huda_lists_v1',
  'huda_later_v1',
  'huda_prev_orders_v1',
  'huda_orders_v1',
  'huda_cart_v1',
  'huda_cart2_v1',
  'huda_cart3_v1',
  'huda_buynow_v1',
  'huda_textsize_v1',
  'huda_fulfil_v1',
  'huda_lastreq_v1',
  'huda_lang_v1',
  'huda_people_v1',
  'huda_forwho_v1',
  'huda_orderinfo_v1',
  'huda_searches_v1',
  'huda_theme_v1',
  'huda_hand_v1',
];

const TEXT_SIZE_SCALE: Record<HudaTextSize, number> = {
  normal: 1,
  large: 1.08,
  xlarge: 1.16,
};

export function sanitizePhotoUrl(url: string | null | undefined): string {
  const s = String(url || '').trim();
  return /^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\/[^\s"'<>]{1,500}$/i.test(s) ? s : '';
}

export function loadHudaProfile(): HudaProfile {
  const empty: HudaProfile = { name: '', phone: '', age: '', sex: '', email: '', photo: '' };
  if (typeof window === 'undefined') return empty;
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return empty;
    const d = JSON.parse(raw) as Record<string, unknown>;
    const sexRaw = String(d?.sex || '');
    return {
      name: String(d?.name || '').slice(0, 40),
      phone: String(d?.phone || '').replace(/[^0-9+ ]/g, '').slice(0, 15),
      age: String(d?.age || '').replace(/\D/g, '').slice(0, 3),
      sex: sexRaw === 'Male' || sexRaw === 'Female' ? sexRaw : '',
      email: String(d?.email || '').slice(0, 80),
      photo: sanitizePhotoUrl(String(d?.photo || '')),
    };
  } catch {
    return empty;
  }
}

export function saveHudaProfile(next: HudaProfile): HudaProfile {
  const ageNum = Number(next.age.replace(/\D/g, '').slice(0, 3));
  const clean: HudaProfile = {
    name: next.name.slice(0, 40),
    phone: next.phone.replace(/[^0-9+ ]/g, '').slice(0, 15),
    age: next.age.replace(/\D/g, '').slice(0, 3) ? String(Math.min(120, ageNum)) : '',
    sex: next.sex === 'Male' || next.sex === 'Female' ? next.sex : '',
    email: next.email.slice(0, 80),
    photo: sanitizePhotoUrl(next.photo),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // ignore quota errors
    }
  }
  return clean;
}

export function loadHudaPrefs(): HudaPrefs {
  if (typeof window === 'undefined') {
    return { lang: 'en', textSize: 'normal', theme: 'light', hand: 'left' };
  }
  try {
    const langRaw = window.localStorage.getItem(LANG_STORAGE_KEY);
    const lang: HudaLang = langRaw === 'ta' || langRaw === 'hi' ? langRaw : 'en';
    const tsRaw = window.localStorage.getItem(TEXT_SIZE_STORAGE_KEY);
    const textSize: HudaTextSize =
      tsRaw === 'large' || tsRaw === 'xlarge' ? tsRaw : 'normal';
    const thRaw = window.localStorage.getItem(THEME_STORAGE_KEY);
    const theme: HudaTheme = thRaw === 'dark' || thRaw === 'auto' ? thRaw : 'light';
    const handRaw = window.localStorage.getItem(HAND_STORAGE_KEY);
    const hand: HudaHand = handRaw === 'right' ? 'right' : 'left';
    return { lang, textSize, theme, hand };
  } catch {
    return { lang: 'en', textSize: 'normal', theme: 'light', hand: 'left' };
  }
}

export function saveHudaPrefs(prefs: HudaPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    if (prefs.lang === 'en') {
      window.localStorage.removeItem(LANG_STORAGE_KEY);
    } else {
      window.localStorage.setItem(LANG_STORAGE_KEY, prefs.lang);
    }
    window.localStorage.setItem(TEXT_SIZE_STORAGE_KEY, prefs.textSize);
    window.localStorage.setItem(THEME_STORAGE_KEY, prefs.theme);
    window.localStorage.setItem(HAND_STORAGE_KEY, prefs.hand);
  } catch {
    // ignore storage errors
  }
  applyRootTextSize(prefs.textSize);
}

export function applyRootTextSize(size: HudaTextSize): void {
  if (typeof document === 'undefined') return;
  const scale = TEXT_SIZE_SCALE[size] ?? 1;
  document.documentElement.style.fontSize = scale === 1 ? '' : `${Math.round(scale * 100)}%`;
}

export function getSavedCounts(): { medicalOrders: number; lists: number } {
  if (typeof window === 'undefined') return { medicalOrders: 0, lists: 0 };
  let medicalOrders = 0;
  let lists = 0;
  try {
    const rawOrders = window.localStorage.getItem(ORDERS_STORAGE_KEY);
    const parsedOrders = rawOrders ? JSON.parse(rawOrders) : [];
    if (Array.isArray(parsedOrders) && parsedOrders.length > 0) {
      medicalOrders = parsedOrders.length;
    } else {
      const rawPrev = window.localStorage.getItem(PREV_ORDERS_STORAGE_KEY);
      const parsedPrev = rawPrev ? JSON.parse(rawPrev) : [];
      if (Array.isArray(parsedPrev) && parsedPrev.length > 0) {
        medicalOrders = 1;
      }
    }
  } catch {
    medicalOrders = 0;
  }
  try {
    const rawLists = window.localStorage.getItem(LISTS_STORAGE_KEY);
    const parsedLists = rawLists ? JSON.parse(rawLists) : [];
    if (Array.isArray(parsedLists)) {
      lists = parsedLists.length;
    }
  } catch {
    lists = 0;
  }
  return { medicalOrders, lists };
}

export function buildHudaBackupText(): string {
  const data: Record<string, string> = {};
  if (typeof window !== 'undefined') {
    for (const key of BK_KEYS) {
      try {
        const val = window.localStorage.getItem(key);
        if (val !== null) data[key] = val;
      } catch {
        // ignore
      }
    }
  }
  const json = JSON.stringify({ v: 1, at: Date.now(), data });
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return BK_PREFIX + btoa(bin);
}

export function restoreHudaBackupText(rawInput: string): { ok: true } | { ok: false; error: string } {
  const trimmed = rawInput.trim();
  const idx = trimmed.indexOf(BK_PREFIX);
  if (idx === -1) {
    return { ok: false, error: 'This is not a Huda backup. Paste the whole backup message.' };
  }
  const b64 = trimmed.slice(idx + BK_PREFIX.length).replace(/\s+/g, '');
  if (!b64) {
    return { ok: false, error: 'The backup looks cut off. Copy the whole message and try again.' };
  }
  let parsed: { data?: Record<string, unknown> };
  try {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    parsed = JSON.parse(new TextDecoder().decode(bytes)) as { data?: Record<string, unknown> };
  } catch {
    return { ok: false, error: 'The backup could not be read. Check that nothing was deleted.' };
  }
  if (!parsed || typeof parsed !== 'object' || !parsed.data || typeof parsed.data !== 'object') {
    return { ok: false, error: 'The backup format is invalid.' };
  }
  try {
    for (const key of BK_KEYS) {
      const value = parsed.data[key];
      if (typeof value === 'string') {
        window.localStorage.setItem(key, value);
      } else {
        window.localStorage.removeItem(key);
      }
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not save restored data on this device.' };
  }
}

export function clearAllHudaLocalData(): void {
  if (typeof window === 'undefined') return;
  for (const key of BK_KEYS) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
  try {
    window.sessionStorage.removeItem('huda_gps_v1');
  } catch {
    // ignore
  }
}
