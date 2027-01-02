import type { AppView } from '../types';

export type HubTab =
  | 'medical'
  | 'lab'
  | 'groceries'
  | 'food'
  | 'parcel'
  | 'cab'
  | 'print'
  | 'partner';

export interface HubRouteMeta {
  id: HubTab;
  label: string;
  shortLabel: string;
  path: string;
  aliases: string[];
  posterTitle: string;
  posterSubtitle: string;
  posterTagline: string;
  scanCta: string;
  headerBg: string;
  accentBorder: string;
  accentText: string;
  accentBg: string;
  buttonBg: string;
  buttonText: string;
  steps: [
    { num: string; title: string; desc: string },
    { num: string; title: string; desc: string },
    { num: string; title: string; desc: string },
  ];
}

export const HUB_ROUTES: HubRouteMeta[] = [
  {
    id: 'medical',
    label: 'Medicals',
    shortLabel: 'Medicals',
    path: '/pharmacy',
    aliases: ['/pharmacy', '/medical', '/medicals'],
    posterTitle: 'Huda Medicals',
    posterSubtitle: 'Huda Medicals · Medicines & Home Delivery',
    posterTagline: 'Scan to browse medicines, check essentials, and order from Huda Medicals.',
    scanCta: 'Scan to open Medicals',
    headerBg: 'bg-[#0B5B5D]',
    accentBorder: 'border-[#5eead4]',
    accentText: 'text-teal-200',
    accentBg: 'bg-teal-50',
    buttonBg: 'bg-[#0F8B8D] hover:bg-[#0B5B5D]',
    buttonText: 'text-white',
    steps: [
      { num: '01', title: 'Browse', desc: 'Search medicines & essentials' },
      { num: '02', title: 'Add to Cart', desc: 'Pick items & quantities' },
      { num: '03', title: 'Order', desc: 'Send list on WhatsApp' },
    ],
  },
  {
    id: 'lab',
    label: 'Lab Tests',
    shortLabel: 'Labs',
    path: '/lab',
    aliases: ['/lab', '/lab-test', '/labtest', '/labs'],
    posterTitle: 'Huda Lab Tests',
    posterSubtitle: 'Diagnostics & Home Sample Booking',
    posterTagline: 'Scan to book home sample collection and print digital lab reports.',
    scanCta: 'Scan to open Lab Tests',
    headerBg: 'bg-[#1e3a8a]',
    accentBorder: 'border-[#93c5fd]',
    accentText: 'text-sky-200',
    accentBg: 'bg-blue-50',
    buttonBg: 'bg-[#2563eb] hover:bg-[#1d4ed8]',
    buttonText: 'text-white',
    steps: [
      { num: '01', title: 'Scan', desc: 'Open Huda Lab Tests page' },
      { num: '02', title: 'Book', desc: 'Schedule home sample pickup' },
      { num: '03', title: 'Reports', desc: 'Digital copy & fast printout' },
    ],
  },
  {
    id: 'groceries',
    label: 'Instamart',
    shortLabel: 'Instamart',
    path: '/grocery',
    aliases: ['/grocery', '/groceries', '/instamart'],
    posterTitle: 'Huda Instamart',
    posterSubtitle: 'Daily Essentials · Seven Wells',
    posterTagline: 'Scan for quick Instamart ordering and counter pickup at Seven Wells.',
    scanCta: 'Scan to open Instamart',
    headerBg: 'bg-[#9a3412]',
    accentBorder: 'border-[#fdba74]',
    accentText: 'text-orange-200',
    accentBg: 'bg-orange-50',
    buttonBg: 'bg-[#ea580c] hover:bg-[#c2410c]',
    buttonText: 'text-white',
    steps: [
      { num: '01', title: 'Scan', desc: 'Open Huda Instamart on phone' },
      { num: '02', title: 'Select', desc: 'Choose daily home essentials' },
      { num: '03', title: 'Pickup', desc: 'Collect quickly at counter' },
    ],
  },
  {
    id: 'food',
    label: 'Food',
    shortLabel: 'Food',
    path: '/food',
    aliases: ['/food', '/foods', '/restaurant', '/tiffin', '/meals'],
    posterTitle: 'Huda Food',
    posterSubtitle: 'Local Restaurants, Tiffin & Bakeries',
    posterTagline: 'Scan to order fresh food from trusted local eateries nearby.',
    scanCta: 'Scan to open Food',
    headerBg: 'bg-[#9f1239]',
    accentBorder: 'border-[#fda4af]',
    accentText: 'text-rose-200',
    accentBg: 'bg-rose-50',
    buttonBg: 'bg-[#e11d48] hover:bg-[#be123c]',
    buttonText: 'text-white',
    steps: [
      { num: '01', title: 'Choose', desc: 'Pick local eatery & dishes' },
      { num: '02', title: 'Confirm', desc: 'Send order on WhatsApp' },
      { num: '03', title: 'Enjoy', desc: 'Pickup hot or local delivery' },
    ],
  },
  {
    id: 'parcel',
    label: 'Courier',
    shortLabel: 'Courier',
    path: '/parcel',
    aliases: ['/parcel', '/parcels', '/courier', '/pickup-drop'],
    posterTitle: 'Huda Courier',
    posterSubtitle: 'Local Pickup & Drop Delivery',
    posterTagline: 'Scan to request fast local pickup and drop across Seven Wells & nearby.',
    scanCta: 'Scan to send via Courier',
    headerBg: 'bg-[#5b21b6]',
    accentBorder: 'border-[#c4b5fd]',
    accentText: 'text-violet-200',
    accentBg: 'bg-violet-50',
    buttonBg: 'bg-[#7c3aed] hover:bg-[#6d28d9]',
    buttonText: 'text-white',
    steps: [
      { num: '01', title: 'Details', desc: 'Enter pickup & drop points' },
      { num: '02', title: 'Confirm', desc: 'Send request to local rider' },
      { num: '03', title: 'Delivered', desc: 'Safe handover at destination' },
    ],
  },
  {
    id: 'cab',
    label: 'Taxi',
    shortLabel: 'Taxi',
    path: '/cab',
    aliases: ['/cab', '/cabs', '/auto', '/taxi', '/ride'],
    posterTitle: 'Huda Taxi',
    posterSubtitle: 'Autos, Cabs & Airport Transfers',
    posterTagline: 'Scan to book an auto, mini, sedan, or SUV with local drivers.',
    scanCta: 'Scan to book a Taxi',
    headerBg: 'bg-[#065f46]',
    accentBorder: 'border-[#6ee7b7]',
    accentText: 'text-emerald-200',
    accentBg: 'bg-emerald-50',
    buttonBg: 'bg-[#059669] hover:bg-[#047857]',
    buttonText: 'text-white',
    steps: [
      { num: '01', title: 'Route', desc: 'Set pickup, drop & vehicle' },
      { num: '02', title: 'Book', desc: 'Confirm fare directly on call/WA' },
      { num: '03', title: 'Go', desc: 'Check plate & share live trip' },
    ],
  },
  {
    id: 'print',
    label: 'Printing',
    shortLabel: 'Print',
    path: '/print',
    aliases: ['/print', '/print-desk'],
    posterTitle: 'Huda Printing',
    posterSubtitle: 'Self-Service Document Printing',
    posterTagline: 'Fast B&W A4 printing — scan, upload, and collect with OTP.',
    scanCta: 'Scan with phone camera to print',
    headerBg: 'bg-[#111111]',
    accentBorder: 'border-[#facc15]',
    accentText: 'text-[#facc15]',
    accentBg: 'bg-[#fefce8]',
    buttonBg: 'bg-[#facc15] hover:bg-[#eab308]',
    buttonText: 'text-[#111111]',
    steps: [
      { num: '01', title: 'Upload', desc: 'Send PDF or photo from phone' },
      { num: '02', title: 'Configure', desc: 'B&W, color, duplex, copies' },
      { num: '03', title: 'Collect', desc: 'Show your 4-digit pickup OTP' },
    ],
  },
  {
    id: 'partner',
    label: 'Partners',
    shortLabel: 'Partners',
    path: '/partner',
    aliases: ['/partner', '/partners', '/merchant', '/driver', '/provider', '/sell', '/join'],
    posterTitle: 'Join Huda Network',
    posterSubtitle: 'Merchants, Delivery Riders & Drivers',
    posterTagline: 'Scan to register your shop, restaurant, lab, auto/cab, or parcel service.',
    scanCta: 'Scan to join as Partner',
    headerBg: 'bg-[#063A3D]',
    accentBorder: 'border-[#5eead4]',
    accentText: 'text-teal-200',
    accentBg: 'bg-teal-50',
    buttonBg: 'bg-[#063A3D] hover:bg-[#0B5B5D]',
    buttonText: 'text-white',
    steps: [
      { num: '01', title: 'Sign In', desc: 'Use Google as Merchant / Driver' },
      { num: '02', title: 'Pick Services', desc: 'Enable one or multiple services' },
      { num: '03', title: 'Go Live', desc: 'Owner approves & issues shop QR' },
    ],
  },
];

export const HUB_ROUTE_MAP: Record<HubTab, HubRouteMeta> = HUB_ROUTES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<HubTab, HubRouteMeta>,
);

const PRINT_VIEW_SLUGS: Record<AppView, string> = {
  order: '',
  'my-jobs': '/my-jobs',
  queue: '/queue',
  poster: '/poster',
};

export function parseLocationRoute(
  pathname: string,
  search: string,
): { hub: HubTab; view: AppView } {
  const cleanPath = (pathname || '/').replace(/\/+$/, '').toLowerCase() || '/';
  const segments = cleanPath.split('/').filter(Boolean);
  const first = segments[0] ? `/${segments[0]}` : '/';
  const second = (segments[1] || '').toLowerCase();

  // Check legacy ?view= query param first if on root or /print
  const queryView = new URLSearchParams(search || '').get('view');
  const validQueryView: AppView | null =
    queryView === 'order' ||
    queryView === 'my-jobs' ||
    queryView === 'queue' ||
    queryView === 'poster'
      ? queryView
      : null;

  if (first === '/') {
    if (validQueryView) {
      return { hub: 'print', view: validQueryView };
    }
    return { hub: 'medical', view: 'order' };
  }

  for (const meta of HUB_ROUTES) {
    if (meta.aliases.includes(first)) {
      if (meta.id === 'print') {
        let view: AppView = validQueryView || 'order';
        if (second === 'my-jobs' || second === 'jobs') view = 'my-jobs';
        else if (second === 'queue') view = 'queue';
        else if (second === 'poster' || second === 'qr' || second === 'settings') view = 'poster';
        else if (second === 'order') view = 'order';
        return { hub: 'print', view };
      }
      return { hub: meta.id, view: 'order' };
    }
  }

  return validQueryView
    ? { hub: 'print', view: validQueryView }
    : { hub: 'medical', view: 'order' };
}

export function buildRoutePath(hub: HubTab, view: AppView = 'order'): string {
  const meta = HUB_ROUTE_MAP[hub];
  if (hub === 'print') {
    return `${meta.path}${PRINT_VIEW_SLUGS[view]}`;
  }
  return meta.path;
}

export function buildFullTabUrl(hub: HubTab, view: AppView = 'order'): string {
  const path = buildRoutePath(hub, view);
  if (typeof window === 'undefined') {
    return `https://huda-medicals-sevenwells.github.io${path}`;
  }
  return `${window.location.origin}${path}`;
}

export function buildPartnerShopUrl(
  category: 'grocery' | 'lab' | 'pharmacy' | 'print' | 'food' | 'parcel' | 'cab',
  partnerId: string,
): string {
  const hub: HubTab =
    category === 'grocery'
      ? 'groceries'
      : category === 'lab'
        ? 'lab'
        : category === 'pharmacy'
          ? 'medical'
          : category === 'food'
            ? 'food'
            : category === 'parcel'
              ? 'parcel'
              : category === 'cab'
                ? 'cab'
                : 'print';
  const base = buildFullTabUrl(hub, 'order');
  return `${base}?shop=${encodeURIComponent(partnerId)}`;
}

export function getScannedShopIdFromUrl(): string {
  if (typeof window === 'undefined') return '';
  const raw = new URLSearchParams(window.location.search || '').get('shop') || '';
  const cleaned = raw.trim();
  return /^[a-zA-Z0-9_\-]{1,64}$/.test(cleaned) ? cleaned : '';
}
