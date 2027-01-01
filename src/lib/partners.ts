import {
  collection,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  FIELD_LIMITS,
  type PartnerCategory,
  type PartnerItem,
  type PartnerItemDietary,
  type PartnerItemSection,
  type PartnerServiceCode,
  type PartnerShop,
  type ServiceAccount,
  type VehicleType,
} from '../types';

export const ALLOWED_SERVICE_CODES: PartnerServiceCode[] = [
  'grocery',
  'food',
  'lab',
  'pharmacy',
  'print',
  'parcel',
  'cab',
  'auto',
  'bike_taxi',
];

export const SERVICE_ROLE_OPTIONS: {
  id: PartnerServiceCode;
  title: string;
  desc: string;
  group: 'merchant' | 'transport';
  needsLicenceHint: string;
  legalNote?: string;
}[] = [
  {
    id: 'grocery',
    title: 'Grocery / Provision Store',
    desc: 'Daily essentials, counter pickup or local delivery',
    group: 'merchant',
    needsLicenceHint: 'FSSAI / Shop & Est. / GST (if applicable)',
  },
  {
    id: 'food',
    title: 'Restaurant / Tiffin / Bakery',
    desc: 'Hot meals, tea, snacks & takeaway like Swiggy/Zomato',
    group: 'merchant',
    needsLicenceHint: 'FSSAI registration / licence required',
  },
  {
    id: 'lab',
    title: 'Diagnostic Lab / Sample Pickup',
    desc: 'Walk-in tests, home collection & PDF reports',
    group: 'merchant',
    needsLicenceHint: 'Clinical Establishment / NABL / Lab registration',
  },
  {
    id: 'pharmacy',
    title: 'Pharmacy / Medical Store',
    desc: 'Prescription-verified retail dispensing',
    group: 'merchant',
    needsLicenceHint: 'Valid Drug Licence (Form 20 / 21)',
  },
  {
    id: 'print',
    title: 'Print / Xerox / Scan Shop',
    desc: 'Document printing, scanning & copies',
    group: 'merchant',
    needsLicenceHint: 'Shop & Est. / Business registration',
  },
  {
    id: 'parcel',
    title: 'Parcel & Local Delivery (Porter-style)',
    desc: 'Two-wheeler, auto, or mini-truck pickup & drop',
    group: 'transport',
    needsLicenceHint: 'Driving Licence, RC, Insurance (no prohibited items)',
  },
  {
    id: 'auto',
    title: 'Auto Rickshaw (Passenger Rides)',
    desc: 'Local meter / upfront fare rides across Seven Wells & Chennai',
    group: 'transport',
    needsLicenceHint: 'Commercial yellow-plate Auto permit, DL badge & insurance',
  },
  {
    id: 'cab',
    title: 'Cab / Travels (Mini, Sedan, SUV)',
    desc: 'City rides, airport transfers & hourly rentals',
    group: 'transport',
    needsLicenceHint: 'Commercial yellow-plate permit, DL badge, RC & fitness cert.',
  },
  {
    id: 'bike_taxi',
    title: 'Bike Taxi (Subject to TN rules)',
    desc: 'Two-wheeler passenger rides — commercial permit required in TN',
    group: 'transport',
    needsLicenceHint: 'Valid commercial authorization & DL required',
    legalNote:
      'Tamil Nadu notice: Private white-plate motorcycles are not cleared for commercial passenger rides until state aggregator rules are notified. Use Parcel/Delivery instead for white-plate bikes.',
  },
];

export function serviceCodeToCategory(code: PartnerServiceCode): PartnerCategory {
  if (code === 'auto' || code === 'bike_taxi') return 'cab';
  return code;
}

export function partnerMatchesCategory(
  partner: PartnerShop,
  category: PartnerCategory,
): boolean {
  if (partner.category === category) return true;
  if (!Array.isArray(partner.services) || partner.services.length === 0) return false;
  return partner.services.some((code) => serviceCodeToCategory(code) === category);
}

export function slugifyPartnerId(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || `shop-${Date.now().toString(36)}`;
}

export function normalizeWhatsappNumber(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits.slice(0, FIELD_LIMITS.partnerWhatsappMax);
}

export function sanitizeServicesList(
  services: PartnerServiceCode[] | undefined,
  fallbackCategory?: PartnerCategory,
): PartnerServiceCode[] {
  const allow = new Set<string>(ALLOWED_SERVICE_CODES);
  const unique: PartnerServiceCode[] = [];
  for (const item of services || []) {
    if (allow.has(item) && !unique.includes(item)) {
      unique.push(item);
      if (unique.length >= FIELD_LIMITS.servicesMax) break;
    }
  }
  if (unique.length === 0 && fallbackCategory) {
    unique.push(fallbackCategory);
  }
  return unique;
}

export function sanitizePartnerInput(input: {
  partnerId: string;
  ownerId: string;
  name: string;
  category: PartnerCategory;
  area: string;
  address: string;
  hours: string;
  whatsappNumber: string;
  phone: string;
  pickupEnabled: boolean;
  deliveryEnabled: boolean;
  deliveryNote: string;
  licenceNumber: string;
  isActive: boolean;
  services?: PartnerServiceCode[];
  isOnline?: boolean;
  vehicleType?: VehicleType;
  merchantUid?: string;
}): Omit<PartnerShop, 'createdAt' | 'updatedAt'> {
  const cleanWa = normalizeWhatsappNumber(input.whatsappNumber);
  const services = sanitizeServicesList(input.services, input.category);
  const base: Omit<PartnerShop, 'createdAt' | 'updatedAt'> = {
    partnerId: input.partnerId.trim().slice(0, 64),
    ownerId: input.ownerId.trim().slice(0, 128),
    name: input.name.trim().slice(0, FIELD_LIMITS.shopNameMax),
    category: input.category,
    area: (input.area.trim() || 'Seven Wells').slice(0, FIELD_LIMITS.partnerAreaMax),
    address: input.address.trim().slice(0, FIELD_LIMITS.addressMax),
    hours: input.hours.trim().slice(0, FIELD_LIMITS.hoursMax),
    whatsappNumber: cleanWa,
    phone: (input.phone.trim() || cleanWa).slice(0, FIELD_LIMITS.phoneMax),
    pickupEnabled: Boolean(input.pickupEnabled),
    deliveryEnabled: Boolean(input.deliveryEnabled),
    deliveryNote: input.deliveryNote.trim().slice(0, FIELD_LIMITS.partnerDeliveryNoteMax),
    licenceNumber: input.licenceNumber.trim().slice(0, FIELD_LIMITS.partnerLicenceMax),
    isActive: Boolean(input.isActive),
    services,
    isOnline: input.isOnline !== undefined ? Boolean(input.isOnline) : true,
    vehicleType: input.vehicleType || 'none',
  };
  const merchantUid = (input.merchantUid || '').trim().slice(0, 128);
  if (merchantUid) {
    base.merchantUid = merchantUid;
  }
  return base;
}

export function sanitizeServiceAccountInput(input: {
  uid: string;
  businessName: string;
  ownerName: string;
  services: PartnerServiceCode[];
  vehicleType: VehicleType;
  vehicleNumber: string;
  area: string;
  address: string;
  hours: string;
  whatsappNumber: string;
  phone: string;
  licenceNumber: string;
  pickupEnabled: boolean;
  deliveryEnabled: boolean;
  deliveryNote: string;
  isOnline: boolean;
  termsAccepted: boolean;
  approvalStatus: ServiceAccount['approvalStatus'];
  linkedPartnerId: string;
}): Omit<ServiceAccount, 'createdAt' | 'updatedAt'> {
  const cleanWa = normalizeWhatsappNumber(input.whatsappNumber);
  return {
    uid: input.uid.trim().slice(0, 128),
    businessName: input.businessName.trim().slice(0, FIELD_LIMITS.shopNameMax),
    ownerName: input.ownerName.trim().slice(0, FIELD_LIMITS.shopNameMax),
    services: sanitizeServicesList(input.services),
    vehicleType: input.vehicleType,
    vehicleNumber: input.vehicleNumber.trim().toUpperCase().slice(0, FIELD_LIMITS.vehicleNumberMax),
    area: (input.area.trim() || 'Seven Wells').slice(0, FIELD_LIMITS.partnerAreaMax),
    address: input.address.trim().slice(0, FIELD_LIMITS.addressMax),
    hours: input.hours.trim().slice(0, FIELD_LIMITS.hoursMax),
    whatsappNumber: cleanWa,
    phone: (input.phone.trim() || cleanWa).slice(0, FIELD_LIMITS.phoneMax),
    licenceNumber: input.licenceNumber.trim().slice(0, FIELD_LIMITS.partnerLicenceMax),
    pickupEnabled: Boolean(input.pickupEnabled),
    deliveryEnabled: Boolean(input.deliveryEnabled),
    deliveryNote: input.deliveryNote.trim().slice(0, FIELD_LIMITS.partnerDeliveryNoteMax),
    isOnline: Boolean(input.isOnline),
    termsAccepted: Boolean(input.termsAccepted),
    approvalStatus: input.approvalStatus,
    linkedPartnerId: input.linkedPartnerId.trim().slice(0, 64),
  };
}

export async function fetchActivePartners(category?: PartnerCategory): Promise<PartnerShop[]> {
  try {
    const colRef = collection(db, 'partners');
    // Fetch bounded active set once and match primary category OR multi-service list client-side
    // so auto/bike/parcel providers appear in every service they offer without composite indexes.
    const q = query(colRef, where('isActive', '==', true), limit(50));
    const snap = await getDocs(q);
    const list = snap.docs
      .map((d) => d.data() as PartnerShop)
      .filter((p) => (category ? partnerMatchesCategory(p, category) : true))
      .sort((a, b) => {
        const aOnline = a.isOnline === false ? 1 : 0;
        const bOnline = b.isOnline === false ? 1 : 0;
        if (aOnline !== bOnline) return aOnline - bOnline;
        return a.name.localeCompare(b.name);
      });
    return list;
  } catch {
    return [];
  }
}

export function slugifyItemId(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 44);
  const rand = Math.random().toString(36).slice(2, 6);
  return `${base || 'item'}-${rand}`.slice(0, 64);
}

export function sanitizePartnerItemInput(input: {
  itemId: string;
  partnerId: string;
  section: PartnerItemSection;
  name: string;
  category: string;
  price: number;
  unit: string;
  description: string;
  dietary: PartnerItemDietary;
  inStock: boolean;
}): Omit<PartnerItem, 'createdAt' | 'updatedAt'> {
  const rawPrice = Number(input.price);
  const safePrice =
    Number.isFinite(rawPrice) && rawPrice >= 0
      ? Math.min(Math.round(rawPrice * 100) / 100, FIELD_LIMITS.itemPriceMax)
      : 0;
  return {
    itemId: input.itemId.trim().slice(0, 64),
    partnerId: input.partnerId.trim().slice(0, 64),
    section: input.section === 'grocery' ? 'grocery' : 'food',
    name: input.name.trim().slice(0, FIELD_LIMITS.itemNameMax),
    category: (input.category.trim() || 'Popular').slice(0, FIELD_LIMITS.itemCategoryMax),
    price: safePrice,
    unit: input.unit.trim().slice(0, FIELD_LIMITS.itemUnitMax),
    description: input.description.trim().slice(0, FIELD_LIMITS.itemDescMax),
    dietary:
      input.dietary === 'veg' || input.dietary === 'non_veg' || input.dietary === 'egg'
        ? input.dietary
        : 'none',
    inStock: Boolean(input.inStock),
  };
}

export async function fetchPartnerItems(
  partnerId: string,
  section?: PartnerItemSection,
  includeOutOfStock = false,
): Promise<PartnerItem[]> {
  if (!partnerId) return [];
  try {
    const colRef = collection(db, 'partners', partnerId, 'items');
    const q = query(colRef, limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as PartnerItem)
      .filter((item) => (section ? item.section === section : true))
      .filter((item) => (includeOutOfStock ? true : item.inStock !== false))
      .sort((a, b) => {
        const catCmp = a.category.localeCompare(b.category);
        return catCmp !== 0 ? catCmp : a.name.localeCompare(b.name);
      });
  } catch {
    return [];
  }
}
