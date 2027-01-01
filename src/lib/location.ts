export interface SavedAddress {
  id: string;
  label: string;
  text: string;
  ll?: {
    lat: number;
    lng: number;
  };
}

export interface AddressStore {
  sel: string | null;
  list: SavedAddress[];
}

export interface GpsLocation {
  active: boolean;
  lat: number;
  lng: number;
}

export interface UniversalAuthUser {
  signedIn: boolean;
  uid: string;
  name: string;
  email: string;
  photo: string;
}

export const ADDR_STORAGE_KEY = 'huda_addresses_v1';
export const GPS_STORAGE_KEY = 'huda_gps_v1';
export const AUTH_MIRROR_KEY = 'huda_auth_user_v1';
export const ADDR_MAX = 10;

export function loadAddressStore(): AddressStore {
  if (typeof window === 'undefined') return { sel: null, list: [] };
  try {
    const raw = window.localStorage.getItem(ADDR_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const list: SavedAddress[] = Array.isArray(parsed?.list)
      ? parsed.list.filter(
          (item: unknown): item is SavedAddress =>
            Boolean(
              item &&
                typeof item === 'object' &&
                typeof (item as SavedAddress).id === 'string' &&
                typeof (item as SavedAddress).text === 'string',
            ),
        )
      : [];
    const sel =
      typeof parsed?.sel === 'string' && list.some((item) => item.id === parsed.sel)
        ? parsed.sel
        : null;
    return { sel, list: list.slice(0, ADDR_MAX) };
  } catch {
    return { sel: null, list: [] };
  }
}

export function saveAddressStore(store: AddressStore): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      ADDR_STORAGE_KEY,
      JSON.stringify({
        sel: store.sel,
        list: store.list.slice(0, ADDR_MAX),
      }),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function loadGpsLocation(): GpsLocation | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(GPS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      parsed.active === true &&
      typeof parsed.lat === 'number' &&
      typeof parsed.lng === 'number' &&
      Number.isFinite(parsed.lat) &&
      Number.isFinite(parsed.lng)
    ) {
      return { active: true, lat: parsed.lat, lng: parsed.lng };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveGpsLocation(gps: GpsLocation | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (gps && gps.active) {
      window.sessionStorage.setItem(GPS_STORAGE_KEY, JSON.stringify(gps));
    } else {
      window.sessionStorage.removeItem(GPS_STORAGE_KEY);
    }
  } catch {
    // Ignore sessionStorage errors
  }
}

export function saveUniversalAuthMirror(user: UniversalAuthUser | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (user && user.signedIn) {
      window.localStorage.setItem(AUTH_MIRROR_KEY, JSON.stringify(user));
    } else {
      window.localStorage.removeItem(AUTH_MIRROR_KEY);
    }
  } catch {
    // Ignore localStorage errors
  }
}

export function getActiveLocationSummary(): {
  title: string;
  subtitle: string;
  hasLocation: boolean;
  isGps: boolean;
} {
  const gps = loadGpsLocation();
  if (gps?.active) {
    return {
      title: 'Current location',
      subtitle: 'Live GPS position shared',
      hasLocation: true,
      isGps: true,
    };
  }
  const store = loadAddressStore();
  const chosen = store.sel ? store.list.find((item) => item.id === store.sel) : null;
  if (chosen) {
    return {
      title: chosen.label,
      subtitle: chosen.text.replace(/\s+/g, ' ').trim(),
      hasLocation: true,
      isGps: false,
    };
  }
  return {
    title: 'Add location',
    subtitle: 'Choose delivery address',
    hasLocation: false,
    isGps: false,
  };
}
