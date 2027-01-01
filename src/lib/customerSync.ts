import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { loadAddressStore, type SavedAddress as HudaAddress } from './location';
import { loadHudaProfile, type HudaProfile } from './profile';
import type {
  CustomerAddressDoc,
  CustomerMedListDoc,
  CustomerRecord,
  PharmacyOrderSubmitPayload,
} from '../types';

export interface MedicalMedListItem {
  name: string;
  qty: number;
  pack?: string;
  shopId?: string;
  size?: string;
  f?: string;
  swFrom?: string;
}

export interface MedicalMedList {
  id: string;
  name: string;
  who?: string;
  items: MedicalMedListItem[];
}

function cleanId(raw: string, prefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 64);
  return cleaned || `${prefix}_${Date.now().toString(36)}`;
}

function encodeListItem(it: MedicalMedListItem): string {
  const name = String(it.name || '').replace(/\|\|/g, ' ').trim().slice(0, 80);
  const qty = Math.max(1, Math.min(99, Number(it.qty) || 1));
  const pack = String(it.pack || '').replace(/\|\|/g, ' ').trim().slice(0, 32);
  const shopId = String(it.shopId || '').replace(/\|\|/g, ' ').trim().slice(0, 32);
  const size = String(it.size || '').replace(/\|\|/g, ' ').trim().slice(0, 24);
  const f = String(it.f || '').replace(/\|\|/g, ' ').trim().slice(0, 24);
  return [name, String(qty), pack, shopId, size, f].join('||').slice(0, 200);
}

function decodeListItem(line: string): MedicalMedListItem | null {
  const parts = String(line || '').split('||');
  const name = (parts[0] || '').trim();
  if (!name) return null;
  const qty = Math.max(1, Math.min(99, Number(parts[1]) || 1));
  const item: MedicalMedListItem = { name, qty };
  if (parts[2]?.trim()) item.pack = parts[2].trim();
  if (parts[3]?.trim()) item.shopId = parts[3].trim();
  if (parts[4]?.trim()) item.size = parts[4].trim();
  if (parts[5]?.trim()) item.f = parts[5].trim();
  return item;
}

export function serializeAddressesForMedical(docs: CustomerAddressDoc[]): HudaAddress[] {
  return docs.slice(0, 10).map((d) => ({
    id: d.addrId,
    label: d.label || 'Saved',
    text: d.text,
    ...(d.hasCoords ? { ll: { lat: d.lat, lng: d.lng } } : {}),
  }));
}

export function serializeListsForMedical(docs: CustomerMedListDoc[]): MedicalMedList[] {
  return docs.slice(0, 12).map((d) => ({
    id: d.listId,
    name: d.name,
    ...(d.who ? { who: d.who } : {}),
    items: (d.itemLines || [])
      .map(decodeListItem)
      .filter((x): x is MedicalMedListItem => Boolean(x)),
  }));
}

export async function ensureCustomerDoc(
  user: User,
  profileOverride?: Partial<HudaProfile>,
): Promise<CustomerRecord | null> {
  if (!user.emailVerified) return null;
  const customerRef = doc(db, 'customers', user.uid);
  const localProfile = loadHudaProfile();
  const store = loadAddressStore();
  const defaultAddr = store.list.find((a) => a.id === store.sel) || store.list[0] || null;

  const cleanName = String(
    profileOverride?.name || localProfile.name || user.displayName || user.email?.split('@')[0] || 'Customer',
  )
    .trim()
    .slice(0, 80);
  const cleanEmail = String(user.email || profileOverride?.email || localProfile.email || '')
    .trim()
    .slice(0, 100);
  const cleanPhone = String(profileOverride?.phone || localProfile.phone || '')
    .replace(/[^0-9+ ]/g, '')
    .trim()
    .slice(0, 20);
  const cleanAge = String(profileOverride?.age || localProfile.age || '')
    .replace(/\D/g, '')
    .slice(0, 10);
  const rawSex = profileOverride?.sex ?? localProfile.sex;
  const cleanSex: '' | 'Male' | 'Female' =
    rawSex === 'Male' || rawSex === 'Female' ? rawSex : '';

  try {
    const snap = await getDoc(customerRef);
    if (snap.exists()) {
      return snap.data() as CustomerRecord;
    }

    const record: Omit<CustomerRecord, 'createdAt' | 'updatedAt'> = {
      uid: user.uid,
      name: cleanName || 'Customer',
      email: cleanEmail,
      phone: cleanPhone,
      age: cleanAge,
      sex: cleanSex,
      defaultAddressLabel: String(defaultAddr?.label || '').slice(0, 30),
      defaultAddressText: String(defaultAddr?.text || '').slice(0, 250),
      cashbackBalance: 0,
      totalCashbackEarned: 0,
      totalCashbackRedeemed: 0,
      orderCount: 0,
      lastCashbackNote: '',
    };

    await setDoc(customerRef, {
      ...record,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return record;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `customers/${user.uid}`);
    return null;
  }
}

export async function syncCustomerDataToCloud(params: {
  user: User;
  profile?: Partial<HudaProfile>;
  addresses?: HudaAddress[];
  lists?: MedicalMedList[];
}): Promise<void> {
  const { user, profile, addresses, lists } = params;
  if (!user.emailVerified) return;

  await ensureCustomerDoc(user, profile);
  const localProfile = loadHudaProfile();
  const addrList = (addresses || loadAddressStore().list).slice(0, 10);
  const defaultAddr = addrList[0] || null;

  const cleanName = String(
    profile?.name ?? localProfile.name ?? user.displayName ?? '',
  )
    .trim()
    .slice(0, 80);
  const cleanEmail = String(user.email || profile?.email || localProfile.email || '')
    .trim()
    .slice(0, 100);
  const cleanPhone = String(profile?.phone ?? localProfile.phone ?? '')
    .replace(/[^0-9+ ]/g, '')
    .trim()
    .slice(0, 20);
  const cleanAge = String(profile?.age ?? localProfile.age ?? '')
    .replace(/\D/g, '')
    .slice(0, 10);
  const rawSex = profile?.sex ?? localProfile.sex;
  const cleanSex: '' | 'Male' | 'Female' =
    rawSex === 'Male' || rawSex === 'Female' ? rawSex : '';

  const customerRef = doc(db, 'customers', user.uid);
  try {
    await updateDoc(customerRef, {
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      age: cleanAge,
      sex: cleanSex,
      defaultAddressLabel: String(defaultAddr?.label || '').slice(0, 30),
      defaultAddressText: String(defaultAddr?.text || '').slice(0, 250),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `customers/${user.uid}`);
  }

  if (addresses) {
    try {
      const colRef = collection(db, 'customers', user.uid, 'addresses');
      const existingSnap = await getDocs(query(colRef, limit(20)));
      const batch = writeBatch(db);
      const nextIds = new Set<string>();
      addrList.forEach((a, idx) => {
        if (!a || !a.text) return;
        const addrId = cleanId(a.id || `addr_${idx}`, 'addr');
        nextIds.add(addrId);
        const hasCoords = Boolean(a.ll && Number.isFinite(a.ll.lat) && Number.isFinite(a.ll.lng));
        batch.set(doc(colRef, addrId), {
          addrId,
          customerId: user.uid,
          label: String(a.label || 'Saved').slice(0, 30),
          text: String(a.text || '').slice(0, 250),
          hasCoords,
          lat: hasCoords ? Number(a.ll!.lat) : 0,
          lng: hasCoords ? Number(a.ll!.lng) : 0,
          isDefault: idx === 0,
          updatedAt: serverTimestamp(),
        });
      });
      existingSnap.docs.forEach((d) => {
        if (!nextIds.has(d.id)) {
          batch.delete(d.ref);
        }
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `customers/${user.uid}/addresses`);
    }
  }

  if (lists) {
    try {
      const colRef = collection(db, 'customers', user.uid, 'lists');
      const existingSnap = await getDocs(query(colRef, limit(20)));
      const batch = writeBatch(db);
      const nextIds = new Set<string>();
      lists.slice(0, 12).forEach((l, idx) => {
        if (!l || !l.name) return;
        const listId = cleanId(l.id || `list_${idx}`, 'list');
        nextIds.add(listId);
        const itemLines = (Array.isArray(l.items) ? l.items : [])
          .filter((it) => it && it.name)
          .slice(0, 40)
          .map(encodeListItem);
        batch.set(doc(colRef, listId), {
          listId,
          customerId: user.uid,
          name: String(l.name).trim().slice(0, 40) || 'My List',
          who: String(l.who || '').trim().slice(0, 30),
          itemLines,
          updatedAt: serverTimestamp(),
        });
      });
      existingSnap.docs.forEach((d) => {
        if (!nextIds.has(d.id)) {
          batch.delete(d.ref);
        }
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `customers/${user.uid}/lists`);
    }
  }
}

export async function createPharmacyOrder(params: {
  user: User;
  payload: PharmacyOrderSubmitPayload;
}): Promise<{ orderId: string; orderNumber: string }> {
  const { user, payload } = params;
  if (!user.emailVerified) {
    throw new Error('Please use a verified Google account to submit orders.');
  }

  await ensureCustomerDoc(user);

  const localProfile = loadHudaProfile();
  const orderId = `po_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const rawOrderNo = String(
    payload.localOrderNo || `HM-${Math.floor(100000 + Math.random() * 900000)}`,
  )
    .toUpperCase()
    .replace(/[^A-Z0-9\-]/g, '')
    .slice(0, 24);
  const orderNumber = rawOrderNo.length >= 2 ? rawOrderNo : `HM-${Date.now().toString(36).toUpperCase().slice(-6)}`;

  const itemLines = (Array.isArray(payload.itemsSummaryLines) ? payload.itemsSummaryLines : [])
    .map((s) => String(s || '').trim().slice(0, 200))
    .filter(Boolean)
    .slice(0, 50);

  if (itemLines.length === 0) {
    itemLines.push('Medicine / Prescription Request');
  }

  const rxFileId = String(payload.rxFileId || '').replace(/[^a-zA-Z0-9\-]/g, '').slice(0, 64);

  const orderDoc = {
    orderId,
    orderNumber,
    customerId: user.uid,
    customerName:
      String(localProfile.name || user.displayName || user.email?.split('@')[0] || 'Customer')
        .trim()
        .slice(0, 80) || 'Customer',
    customerEmail: String(user.email || localProfile.email || '').trim().slice(0, 100),
    customerPhone: String(localProfile.phone || '')
      .replace(/[^0-9+ ]/g, '')
      .trim()
      .slice(0, 20),
    patientName: String(payload.patientName || '').trim().slice(0, 60),
    patientMeta: String(payload.patientMeta || '').trim().slice(0, 80),
    doctorName: String(payload.doctorName || '').trim().slice(0, 60),
    deliveryMode: payload.deliveryMode === 'pickup' ? 'pickup' : 'delivery',
    addressLabel: String(payload.addressLabel || '').trim().slice(0, 30),
    addressText: String(payload.addressText || '').trim().slice(0, 250),
    addressMapUrl: String(payload.addressMapUrl || '').trim().slice(0, 160),
    itemLines,
    itemCount: Math.max(1, Math.min(1000, Math.round(Number(payload.itemCount) || itemLines.length))),
    rxNeeded: Boolean(payload.rxNeeded),
    rxHow:
      payload.rxHow === 'app' || payload.rxHow === 'store'
        ? payload.rxHow
        : rxFileId
          ? 'app'
          : 'none',
    rxFileId,
    rxFileName: String(payload.rxFileName || '').trim().slice(0, 160),
    notes: String(payload.notes || '').trim().slice(0, 300),
    refillMonthly: Boolean(payload.refillMonthly),
    redeemRequested: Boolean(payload.redeemRequested),
    status: 'pending' as const,
    billAmount: 0,
    cashbackEarned: 0,
    cashbackRedeemed: 0,
    paymentMethod: 'upi' as const,
    paymentStatus: 'unpaid' as const,
    ownerNote: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'pharmacyOrders', orderId), orderDoc);
    return { orderId, orderNumber };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `pharmacyOrders/${orderId}`);
    throw err;
  }
}

export async function cancelPharmacyOrderInCloud(orderId: string): Promise<void> {
  const ref = doc(db, 'pharmacyOrders', orderId);
  try {
    await updateDoc(ref, {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `pharmacyOrders/${orderId}`);
    throw err;
  }
}
