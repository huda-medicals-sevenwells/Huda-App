import { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { QRCodeSVG } from 'qrcode.react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  MessageCircle,
  Pencil,
  Plus,
  Printer,
  QrCode,
  Store,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { PartnerCatalogManager } from './PartnerCatalogManager';
import {
  FIELD_LIMITS,
  OWNER_EMAIL,
  PARTNER_CATEGORY_LABEL,
  PARTNER_SERVICE_LABEL,
  type PartnerCategory,
  type PartnerServiceCode,
  type PartnerShop,
  type ServiceAccount,
  type VehicleType,
} from '../types';
import {
  SERVICE_ROLE_OPTIONS,
  sanitizePartnerInput,
  serviceCodeToCategory,
  slugifyPartnerId,
} from '../lib/partners';
import { buildPartnerShopUrl } from '../lib/routes';

interface PartnersViewProps {
  userUid: string | null;
  isAdmin: boolean;
  onRequireSignIn: () => Promise<void>;
  onNotify: (msg: string) => void;
}

interface PartnerFormState {
  partnerId: string;
  name: string;
  category: PartnerCategory;
  services: PartnerServiceCode[];
  vehicleType: VehicleType;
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
}

const EMPTY_FORM: PartnerFormState = {
  partnerId: '',
  name: '',
  category: 'grocery',
  services: ['grocery'],
  vehicleType: 'none',
  area: 'Seven Wells',
  address: '',
  hours: '',
  whatsappNumber: '',
  phone: '',
  pickupEnabled: true,
  deliveryEnabled: false,
  deliveryNote: '',
  licenceNumber: '',
  isActive: true,
};

const SHOP_WA = '919962269992';

function downloadPartnerQrPng(partner: PartnerShop, url: string) {
  const svg = document.getElementById(`partner-qr-svg-${partner.partnerId}`);
  if (!(svg instanceof SVGSVGElement)) return;

  const serializer = new XMLSerializer();
  const svgString = serializer.serializeToString(svg);
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const blobUrl = URL.createObjectURL(svgBlob);

  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    const width = 960;
    const height = 1180;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      URL.revokeObjectURL(blobUrl);
      return;
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = '#063A3D';
    ctx.fillRect(0, 0, width, 150);

    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HUDA LOCAL NETWORK', width / 2, 62);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, -apple-system, sans-serif';
    const shortName = partner.name.length > 28 ? `${partner.name.slice(0, 27)}…` : partner.name;
    ctx.fillText(shortName, width / 2, 118);

    ctx.drawImage(img, 160, 210, 640, 640);

    ctx.fillStyle = '#111111';
    ctx.font = 'bold 38px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      partner.category === 'lab'
        ? 'Scan to book tests'
        : partner.category === 'grocery'
          ? 'Scan to order groceries'
          : partner.category === 'food'
            ? 'Scan to order food'
            : partner.category === 'parcel'
              ? 'Scan to send a parcel'
              : partner.category === 'cab'
                ? 'Scan to book a ride'
                : partner.category === 'pharmacy'
                  ? 'Scan to order medicines'
                  : 'Scan to upload & print',
      width / 2,
      925,
    );

    ctx.fillStyle = '#334155';
    ctx.font = '26px system-ui, -apple-system, sans-serif';
    const fulfillText =
      partner.pickupEnabled && partner.deliveryEnabled
        ? 'Pickup at shop · Delivery available'
        : partner.deliveryEnabled
          ? 'Home delivery / pickup available'
          : 'Collect at shop when ready';
    ctx.fillText(`${partner.area} · ${fulfillText}`, width / 2, 980);

    ctx.fillStyle = '#64748b';
    ctx.font = '20px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(url.length > 62 ? `${url.slice(0, 61)}…` : url, width / 2, 1045);

    ctx.fillStyle = '#64748b';
    ctx.font = '22px system-ui, -apple-system, sans-serif';
    ctx.fillText('Install Huda App on your phone · Seven Wells & Nearby', width / 2, 1110);

    URL.revokeObjectURL(blobUrl);

    const pngUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = pngUrl;
    link.download = `huda-${partner.partnerId}-qr.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };
  img.onerror = () => {
    URL.revokeObjectURL(blobUrl);
  };
  img.src = blobUrl;
}

export function PartnersView({
  userUid,
  isAdmin,
  onRequireSignIn,
  onNotify,
}: PartnersViewProps) {
  const [partners, setPartners] = useState<PartnerShop[]>([]);
  const [applications, setApplications] = useState<ServiceAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<PartnerFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [qrModalPartner, setQrModalPartner] = useState<PartnerShop | null>(null);
  const [catalogModalPartner, setCatalogModalPartner] = useState<PartnerShop | null>(null);
  const [copiedId, setCopiedId] = useState('');
  const [actingAppUid, setActingAppUid] = useState('');

  const loadPartners = async () => {
    setLoading(true);
    try {
      const colRef = collection(db, 'partners');
      const q = isAdmin
        ? query(colRef, limit(50))
        : query(colRef, where('isActive', '==', true), limit(50));
      const snap = await getDocs(q);
      const list = snap.docs
        .map((d) => d.data() as PartnerShop)
        .sort((a, b) => a.name.localeCompare(b.name));
      setPartners(list);

      if (isAdmin) {
        try {
          const appsSnap = await getDocs(query(collection(db, 'serviceAccounts'), limit(50)));
          const apps = appsSnap.docs
            .map((d) => d.data() as ServiceAccount)
            .sort((a, b) => (a.approvalStatus === 'pending' ? -1 : b.approvalStatus === 'pending' ? 1 : a.businessName.localeCompare(b.businessName)));
          setApplications(apps);
        } catch {
          setApplications([]);
        }
      } else {
        setApplications([]);
      }
    } catch {
      setPartners([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPartners();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const handleApproveApplication = async (app: ServiceAccount) => {
    if (!isAdmin || !userUid) return;
    setActingAppUid(app.uid);
    const primaryCat = serviceCodeToCategory(app.services[0] || 'grocery');
    const partnerId = app.linkedPartnerId || slugifyPartnerId(`${app.businessName}-${app.uid.slice(0, 6)}`);
    try {
      const cleaned = sanitizePartnerInput({
        partnerId,
        ownerId: userUid,
        name: app.businessName,
        category: primaryCat,
        area: app.area,
        address: app.address,
        hours: app.hours,
        whatsappNumber: app.whatsappNumber,
        phone: app.phone,
        pickupEnabled: app.pickupEnabled,
        deliveryEnabled: app.deliveryEnabled,
        deliveryNote: app.deliveryNote,
        licenceNumber: app.licenceNumber,
        isActive: true,
        services: app.services,
        isOnline: app.isOnline,
        vehicleType: app.vehicleType,
        merchantUid: app.uid,
      });

      const partnerRef = doc(db, 'partners', partnerId);
      const existsInList = partners.some((p) => p.partnerId === partnerId);
      if (existsInList) {
        await updateDoc(partnerRef, {
          name: cleaned.name,
          category: cleaned.category,
          area: cleaned.area,
          address: cleaned.address,
          hours: cleaned.hours,
          whatsappNumber: cleaned.whatsappNumber,
          phone: cleaned.phone,
          pickupEnabled: cleaned.pickupEnabled,
          deliveryEnabled: cleaned.deliveryEnabled,
          deliveryNote: cleaned.deliveryNote,
          licenceNumber: cleaned.licenceNumber,
          isActive: true,
          services: cleaned.services,
          isOnline: cleaned.isOnline,
          vehicleType: cleaned.vehicleType,
          merchantUid: app.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(partnerRef, {
          ...cleaned,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await updateDoc(doc(db, 'serviceAccounts', app.uid), {
        approvalStatus: 'approved',
        linkedPartnerId: partnerId,
        updatedAt: serverTimestamp(),
      });

      onNotify(`Approved & published ${cleaned.name}.`);
      await loadPartners();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `partners/${partnerId}`);
    } finally {
      setActingAppUid('');
    }
  };

  const handlePauseApplication = async (app: ServiceAccount) => {
    if (!isAdmin) return;
    setActingAppUid(app.uid);
    try {
      await updateDoc(doc(db, 'serviceAccounts', app.uid), {
        approvalStatus: 'paused',
        updatedAt: serverTimestamp(),
      });
      if (app.linkedPartnerId) {
        await updateDoc(doc(db, 'partners', app.linkedPartnerId), {
          isActive: false,
          updatedAt: serverTimestamp(),
        });
      }
      onNotify(`Paused ${app.businessName}.`);
      await loadPartners();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `serviceAccounts/${app.uid}`);
    } finally {
      setActingAppUid('');
    }
  };

  const openCreateForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setFormOpen(true);
  };

  const openEditForm = (partner: PartnerShop) => {
    setEditingId(partner.partnerId);
    setForm({
      partnerId: partner.partnerId,
      name: partner.name,
      category: partner.category,
      services:
        Array.isArray(partner.services) && partner.services.length > 0
          ? partner.services
          : [partner.category],
      vehicleType: partner.vehicleType || 'none',
      area: partner.area,
      address: partner.address,
      hours: partner.hours,
      whatsappNumber: partner.whatsappNumber,
      phone: partner.phone,
      pickupEnabled: partner.pickupEnabled,
      deliveryEnabled: partner.deliveryEnabled,
      deliveryNote: partner.deliveryNote,
      licenceNumber: partner.licenceNumber,
      isActive: partner.isActive,
    });
    setFormError('');
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !userUid) return;

    const name = form.name.trim();
    if (!name) {
      setFormError('Enter the shop name.');
      return;
    }
    if (!form.pickupEnabled && !form.deliveryEnabled) {
      setFormError('Enable at least one option: pickup/walk-in or delivery.');
      return;
    }

    const cleanWa = form.whatsappNumber.replace(/[^0-9]/g, '');
    if (cleanWa.length < FIELD_LIMITS.partnerWhatsappMin) {
      setFormError('Enter a valid WhatsApp order number (10-digit mobile or with 91).');
      return;
    }

    const partnerId = editingId || slugifyPartnerId(name);
    if (!FIELD_LIMITS.idPattern.test(partnerId)) {
      setFormError('Invalid shop ID format.');
      return;
    }

    setFormError('');
    setSaving(true);
    try {
      const cleaned = sanitizePartnerInput({
        ...form,
        partnerId,
        ownerId: userUid,
        services: form.services.length > 0 ? form.services : [form.category],
        vehicleType: form.vehicleType,
      });

      const ref = doc(db, 'partners', partnerId);
      if (!editingId) {
        await setDoc(ref, {
          ...cleaned,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        onNotify(`Added ${cleaned.name}. Ready to print its counter QR.`);
      } else {
        await updateDoc(ref, {
          name: cleaned.name,
          category: cleaned.category,
          area: cleaned.area,
          address: cleaned.address,
          hours: cleaned.hours,
          whatsappNumber: cleaned.whatsappNumber,
          phone: cleaned.phone,
          pickupEnabled: cleaned.pickupEnabled,
          deliveryEnabled: cleaned.deliveryEnabled,
          deliveryNote: cleaned.deliveryNote,
          licenceNumber: cleaned.licenceNumber,
          isActive: cleaned.isActive,
          services: cleaned.services,
          vehicleType: cleaned.vehicleType,
          updatedAt: serverTimestamp(),
        });
        onNotify(`Updated ${cleaned.name}.`);
      }

      setFormOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      await loadPartners();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `partners/${partnerId}`);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (partner: PartnerShop) => {
    if (!isAdmin) return;
    try {
      await updateDoc(doc(db, 'partners', partner.partnerId), {
        isActive: !partner.isActive,
        updatedAt: serverTimestamp(),
      });
      setPartners((prev) =>
        prev.map((p) =>
          p.partnerId === partner.partnerId ? { ...p, isActive: !partner.isActive } : p,
        ),
      );
      onNotify(
        !partner.isActive ? `${partner.name} is now live.` : `${partner.name} paused from directory.`,
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `partners/${partner.partnerId}`);
    }
  };

  const handleDelete = async (partner: PartnerShop) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'partners', partner.partnerId));
      setPartners((prev) => prev.filter((p) => p.partnerId !== partner.partnerId));
      setConfirmDeleteId(null);
      if (qrModalPartner?.partnerId === partner.partnerId) setQrModalPartner(null);
      onNotify(`Removed ${partner.name}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `partners/${partner.partnerId}`);
    }
  };

  const handleCopyLink = async (partner: PartnerShop) => {
    const url = buildPartnerShopUrl(partner.category, partner.partnerId);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(partner.partnerId);
      setTimeout(() => setCopiedId(''), 1800);
      onNotify(`Copied QR link for ${partner.name}.`);
    } catch {
      onNotify('Copy failed — use the link shown under the QR code.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
            Local partner shops &amp; counter QRs
          </h1>
          <p className="text-sm text-slate-500 max-w-2xl">
            Connect nearby grocery stores, restaurants, labs, parcel couriers, auto/cab services,
            pharmacies, and print shops around Seven Wells. Only you approve partners, pause
            listings, and generate each counter QR code.
          </p>
        </div>

        {isAdmin ? (
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-[#063A3D] rounded-lg hover:bg-[#0B5B5D] transition-colors shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add partner shop</span>
          </button>
        ) : (
          <a
            href={`https://wa.me/${SHOP_WA}?text=${encodeURIComponent('Hi Huda, I would like to list my local business (grocery / food / lab / parcel / auto-cab / pharmacy / print) on the Huda App.')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-[#16a34a] rounded-lg hover:bg-[#15803d] transition-colors shrink-0"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Apply to list your shop</span>
          </a>
        )}
      </div>

      {/* How the Platform Works & Owner Control Guide */}
      <div className="no-print grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-neutral-200 rounded-xl p-4 space-y-1">
          <p className="text-xs font-bold text-[#063A3D]">1. Minimum rent &amp; full control</p>
          <p className="text-xs text-neutral-600 leading-relaxed">
            Every shop is approved, paused, or edited by the platform owner. Huda operates on a
            minimum rent / minimum service commission solely to build, host, and maintain the app
            while customers pay shops directly.
          </p>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-4 space-y-1">
          <p className="text-xs font-bold text-[#063A3D]">2. Place unique shop QRs</p>
          <p className="text-xs text-neutral-600 leading-relaxed">
            Print a dedicated QR poster on your B&amp;W A4 printer for each store. Scanning opens
            their exact store inside the Huda App so customers keep installing and returning.
          </p>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-4 space-y-1">
          <p className="text-xs font-bold text-[#063A3D]">3. Pickup first, delivery ready</p>
          <p className="text-xs text-neutral-600 leading-relaxed">
            Shops without riders run smooth counter pickup. Toggle delivery ON whenever a shop
            offers its own delivery — or when you tie up with local delivery partners later.
          </p>
        </div>
      </div>

      {!isAdmin && (
        <div className="no-print bg-[#fefce8] border border-[#facc15]/60 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-[#111111] leading-relaxed">
            Platform owner ({OWNER_EMAIL})? Sign in to add, approve, pause, or generate printable QR
            posters for local partner shops.
          </p>
          <button
            type="button"
            onClick={() => void onRequireSignIn()}
            className="px-3.5 py-2 text-xs font-semibold text-[#111111] bg-[#facc15] rounded-lg hover:bg-[#eab308] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Owner Sign In
          </button>
        </div>
      )}

      {/* Owner Add / Edit Form */}
      {isAdmin && formOpen && (
        <form
          onSubmit={(e) => void handleSave(e)}
          className="no-print bg-white border border-neutral-300 rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm"
        >
          <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
            <h2 className="text-base font-bold text-[#111111]">
              {editingId ? `Edit partner: ${form.name}` : 'Onboard new local partner shop'}
            </h2>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingId(null);
              }}
              aria-label="Close form"
              className="w-8 h-8 rounded-full hover:bg-neutral-100 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {formError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-1 sm:col-span-2 lg:col-span-1">
              <label htmlFor="ps-name" className="block text-xs font-semibold text-neutral-700">
                Shop name *
              </label>
              <input
                id="ps-name"
                type="text"
                required
                maxLength={FIELD_LIMITS.shopNameMax}
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Sri Murugan Provision Store"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-[#063A3D]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="ps-cat" className="block text-xs font-semibold text-neutral-700">
                Category *
              </label>
              <select
                id="ps-cat"
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value as PartnerCategory }))}
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm bg-white focus:outline-none focus:border-[#063A3D]"
              >
                <option value="grocery">Instamart Store</option>
                <option value="food">Food &amp; Restaurant</option>
                <option value="lab">Diagnostic Lab</option>
                <option value="parcel">Parcel / Courier</option>
                <option value="cab">Auto / Taxi Service</option>
                <option value="pharmacy">Medicals</option>
                <option value="print">Print Shop</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="ps-area" className="block text-xs font-semibold text-neutral-700">
                Area / Neighbourhood *
              </label>
              <input
                id="ps-area"
                type="text"
                required
                maxLength={FIELD_LIMITS.partnerAreaMax}
                value={form.area}
                onChange={(e) => setForm((p) => ({ ...p, area: e.target.value }))}
                placeholder="Seven Wells, Mannadi, Sowcarpet"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-[#063A3D]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="ps-wa" className="block text-xs font-semibold text-neutral-700">
                WhatsApp order number *
              </label>
              <input
                id="ps-wa"
                type="tel"
                required
                maxLength={FIELD_LIMITS.partnerWhatsappMax}
                value={form.whatsappNumber}
                onChange={(e) => setForm((p) => ({ ...p, whatsappNumber: e.target.value }))}
                placeholder="919876543210"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm font-mono tabular-nums focus:outline-none focus:border-[#063A3D]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="ps-hours" className="block text-xs font-semibold text-neutral-700">
                Working hours
              </label>
              <input
                id="ps-hours"
                type="text"
                maxLength={FIELD_LIMITS.hoursMax}
                value={form.hours}
                onChange={(e) => setForm((p) => ({ ...p, hours: e.target.value }))}
                placeholder="7 AM – 10 PM daily"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-[#063A3D]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="ps-lic" className="block text-xs font-semibold text-neutral-700">
                Licence / FSSAI / NABL No. (if given)
              </label>
              <input
                id="ps-lic"
                type="text"
                maxLength={FIELD_LIMITS.partnerLicenceMax}
                value={form.licenceNumber}
                onChange={(e) => setForm((p) => ({ ...p, licenceNumber: e.target.value }))}
                placeholder="Optional statutory number"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-[#063A3D]"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="ps-addr" className="block text-xs font-semibold text-neutral-700">
                Street address
              </label>
              <input
                id="ps-addr"
                type="text"
                maxLength={FIELD_LIMITS.addressMax}
                value={form.address}
                onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                placeholder="Shop number, street, landmark"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-[#063A3D]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="ps-dnote" className="block text-xs font-semibold text-neutral-700">
                Pickup / delivery note
              </label>
              <input
                id="ps-dnote"
                type="text"
                maxLength={FIELD_LIMITS.partnerDeliveryNoteMax}
                value={form.deliveryNote}
                onChange={(e) => setForm((p) => ({ ...p, deliveryNote: e.target.value }))}
                placeholder="e.g. Free delivery within 1 km"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-[#063A3D]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-2 text-xs font-medium text-neutral-800">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.pickupEnabled}
                onChange={(e) => setForm((p) => ({ ...p, pickupEnabled: e.target.checked }))}
                className="accent-[#063A3D] rounded"
              />
              <span>Counter pickup / walk-in</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.deliveryEnabled}
                onChange={(e) => setForm((p) => ({ ...p, deliveryEnabled: e.target.checked }))}
                className="accent-[#063A3D] rounded"
              />
              <span>Shop delivery / home sample</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                className="accent-[#063A3D] rounded"
              />
              <span>Active (visible to customers)</span>
            </label>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-neutral-100">
            <p className="text-xs font-semibold text-neutral-700">
              Additional services offered (shows this partner in every selected tab)
            </p>
            <div className="flex flex-wrap gap-2">
              {SERVICE_ROLE_OPTIONS.map((opt) => {
                const selected = form.services.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setForm((prev) => {
                        const has = prev.services.includes(opt.id);
                        if (has && prev.services.length <= 1) return prev;
                        const next = has
                          ? prev.services.filter((s) => s !== opt.id)
                          : prev.services.length < FIELD_LIMITS.servicesMax
                            ? [...prev.services, opt.id]
                            : prev.services;
                        return { ...prev, services: next };
                      })
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#063A3D] text-white border-[#063A3D]'
                        : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                    }`}
                  >
                    {PARTNER_SERVICE_LABEL[opt.id]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-200">
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingId(null);
              }}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-neutral-100 text-neutral-700 hover:bg-neutral-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg text-xs font-bold bg-[#063A3D] text-white hover:bg-[#0B5B5D] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add & approve shop'}
            </button>
          </div>
        </form>
      )}

      {/* Owner Approval Queue for Self-Registered Service Accounts */}
      {isAdmin && applications.length > 0 && (
        <section className="no-print bg-white border border-neutral-200 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#111111]">
              Merchant &amp; Driver Applications ({applications.length})
            </h2>
            <span className="text-[11px] text-neutral-500">
              Only approved entries appear in customer tabs
            </span>
          </div>
          <div className="divide-y divide-neutral-100">
            {applications.map((app) => (
              <div key={app.uid} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#111111] truncate">{app.businessName}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                        app.approvalStatus === 'approved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : app.approvalStatus === 'paused'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {app.approvalStatus}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-600">
                    {app.ownerName} · {app.area} · WA: <span className="tabular-nums">{app.whatsappNumber}</span>
                    {app.vehicleNumber ? ` · ${app.vehicleNumber}` : ''}
                  </p>
                  <p className="text-[11px] text-neutral-500">
                    Services: {app.services.map((s) => PARTNER_SERVICE_LABEL[s]).join(', ')}
                    {app.licenceNumber ? ` · Lic: ${app.licenceNumber}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={actingAppUid === app.uid}
                    onClick={() => void handleApproveApplication(app)}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#059669] text-white hover:bg-[#047857] disabled:opacity-50 cursor-pointer"
                  >
                    {app.approvalStatus === 'approved' ? 'Sync & Update' : 'Approve & Publish'}
                  </button>
                  {app.approvalStatus !== 'paused' && (
                    <button
                      type="button"
                      disabled={actingAppUid === app.uid}
                      onClick={() => void handlePauseApplication(app)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-neutral-300 text-neutral-700 hover:bg-neutral-100 disabled:opacity-50 cursor-pointer"
                    >
                      Pause
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Partner Directory List */}
      <div className="no-print space-y-3">
        {loading ? (
          <p className="text-sm text-neutral-500 py-8 text-center bg-white border border-neutral-200 rounded-xl">
            Loading partner shops…
          </p>
        ) : partners.length === 0 ? (
          <div className="bg-white border border-dashed border-neutral-300 rounded-xl p-8 text-center space-y-2">
            <Store className="w-8 h-8 text-neutral-400 mx-auto" />
            <p className="text-sm font-semibold text-neutral-800">
              No partner shops added yet
            </p>
            <p className="text-xs text-neutral-500 max-w-md mx-auto">
              When you visit a nearby grocery store, restaurant, diagnostic lab, parcel courier,
              auto/cab operator, pharmacy, or print shop, add them here to generate their own
              counter QR code and connect customers directly.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {partners.map((partner) => {
              const url = buildPartnerShopUrl(partner.category, partner.partnerId);
              const fulfillSummary =
                partner.pickupEnabled && partner.deliveryEnabled
                  ? 'Pickup · Delivery'
                  : partner.deliveryEnabled
                    ? 'Delivery only'
                    : 'Pickup only';
              return (
                <div
                  key={partner.partnerId}
                  className={`bg-white border rounded-xl p-4 space-y-3 ${
                    partner.isActive ? 'border-neutral-200' : 'border-neutral-200 bg-neutral-50 opacity-85'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-[#0F8B8D]">
                        {PARTNER_CATEGORY_LABEL[partner.category]} · {partner.area}
                        {!partner.isActive && ' · Paused'}
                      </p>
                      <h3 className="text-base font-bold text-[#111111] truncate mt-0.5">
                        {partner.name}
                      </h3>
                      <p className="text-xs text-neutral-600 mt-0.5">
                        {fulfillSummary}
                        {partner.hours ? ` · ${partner.hours}` : ''}
                      </p>
                      {partner.address && (
                        <p className="text-xs text-neutral-500 mt-0.5 truncate">{partner.address}</p>
                      )}
                      {partner.licenceNumber && (
                        <p className="text-[11px] text-neutral-500 mt-1 tabular-nums">
                          Licence / Reg: {partner.licenceNumber}
                        </p>
                      )}
                    </div>

                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-[#0B5B5D] hover:underline inline-flex items-center gap-1 shrink-0"
                    >
                      <span>Open</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className="pt-2 border-t border-neutral-100 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQrModalPartner(partner)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#063A3D] text-white hover:bg-[#0B5B5D] cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>Counter QR</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopyLink(partner)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-neutral-100 text-neutral-800 hover:bg-neutral-200 cursor-pointer"
                    >
                      {copiedId === partner.partnerId ? (
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === partner.partnerId ? 'Copied' : 'Copy link'}</span>
                    </button>

                    {isAdmin && (
                      <>
                        {(partner.category === 'food' ||
                          partner.category === 'grocery' ||
                          partner.services?.includes('food') ||
                          partner.services?.includes('grocery')) && (
                          <button
                            type="button"
                            onClick={() => setCatalogModalPartner(partner)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 cursor-pointer"
                          >
                            <UtensilsCrossed className="w-3.5 h-3.5" />
                            <span>Menu / Items</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleToggleActive(partner)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-neutral-200 text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                        >
                          {partner.isActive ? 'Pause' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditForm(partner)}
                          aria-label={`Edit ${partner.name}`}
                          className="p-1.5 rounded-lg text-neutral-600 hover:bg-neutral-100 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {confirmDeleteId === partner.partnerId ? (
                          <span className="inline-flex items-center gap-1 ml-auto">
                            <button
                              type="button"
                              onClick={() => void handleDelete(partner)}
                              className="px-2 py-1 rounded text-[11px] font-bold bg-red-600 text-white cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded text-[11px] font-semibold bg-neutral-100 text-neutral-700 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(partner.partnerId)}
                            aria-label={`Delete ${partner.name}`}
                            className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 ml-auto cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Printable Counter QR Modal for a Selected Partner Shop */}
      {qrModalPartner && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Counter QR for ${qrModalPartner.name}`}
        >
          <div
            className="no-print fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            aria-hidden="true"
            onClick={() => setQrModalPartner(null)}
          />
          <div className="print-only-area relative z-10 w-full max-w-md bg-white border-2 border-[#063A3D] rounded-2xl overflow-hidden shadow-2xl text-center">
            <button
              type="button"
              onClick={() => setQrModalPartner(null)}
              aria-label="Close QR poster"
              className="no-print absolute top-3 right-3 w-8 h-8 rounded-full bg-white/15 text-white hover:bg-white/25 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="bg-[#063A3D] text-white px-6 py-5 border-b-4 border-[#facc15] space-y-1">
              <p className="text-[11px] font-bold tracking-wider text-[#facc15]">
                HUDA LOCAL NETWORK · {PARTNER_CATEGORY_LABEL[qrModalPartner.category].toUpperCase()}
              </p>
              <h2 className="text-2xl font-bold leading-snug">{qrModalPartner.name}</h2>
              <p className="text-xs text-teal-100">{qrModalPartner.area}</p>
            </div>

            <div className="p-6 space-y-4">
              <div className="inline-flex flex-col items-center gap-3 p-5 bg-neutral-50 border border-neutral-200 rounded-xl">
                <QRCodeSVG
                  id={`partner-qr-svg-${qrModalPartner.partnerId}`}
                  value={buildPartnerShopUrl(qrModalPartner.category, qrModalPartner.partnerId)}
                  size={210}
                  level="H"
                  includeMargin={false}
                />
                <p className="text-sm font-bold text-[#111111]">
                  {qrModalPartner.category === 'lab'
                    ? 'Scan to book lab tests'
                    : qrModalPartner.category === 'grocery'
                      ? 'Scan to order groceries'
                      : qrModalPartner.category === 'food'
                        ? 'Scan to order food'
                        : qrModalPartner.category === 'parcel'
                          ? 'Scan to send a parcel'
                          : qrModalPartner.category === 'cab'
                            ? 'Scan to book a ride'
                            : 'Scan to open shop in Huda App'}
                </p>
                <p className="text-[11px] font-mono text-neutral-500 break-all max-w-[260px]">
                  {buildPartnerShopUrl(qrModalPartner.category, qrModalPartner.partnerId)}
                </p>
              </div>

              <p className="text-xs text-neutral-600 leading-relaxed">
                {qrModalPartner.pickupEnabled && qrModalPartner.deliveryEnabled
                  ? 'Order on your phone · Collect at counter or local delivery'
                  : qrModalPartner.deliveryEnabled
                    ? 'Order on your phone · Local delivery available'
                    : 'Order on your phone · Collect at shop when ready'}
                {qrModalPartner.hours ? ` · ${qrModalPartner.hours}` : ''}
              </p>

              <div className="no-print grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const url = buildPartnerShopUrl(
                      qrModalPartner.category,
                      qrModalPartner.partnerId,
                    );
                    downloadPartnerQrPng(qrModalPartner, url);
                    onNotify(`Downloaded QR poster for ${qrModalPartner.name}.`);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold bg-[#111111] text-white hover:bg-neutral-800 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold bg-[#facc15] text-[#111111] hover:bg-[#eab308] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print A4 QR</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Store Menu & Product Catalog Modal for Admin */}
      {isAdmin && catalogModalPartner && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Manage menu and items for ${catalogModalPartner.name}`}
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            aria-hidden="true"
            onClick={() => setCatalogModalPartner(null)}
          />
          <div className="relative z-10 w-full sm:max-w-3xl max-h-[90dvh] bg-white text-[#111111] rounded-t-2xl sm:rounded-2xl border border-neutral-200 shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-5 py-4 bg-[#063A3D] text-white shrink-0">
              <div className="min-w-0">
                <h2 className="text-base font-bold truncate">
                  {catalogModalPartner.name} — Menu &amp; Store Catalog
                </h2>
                <p className="text-xs text-teal-100 truncate">
                  Items added here appear exclusively inside this store&apos;s page
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCatalogModalPartner(null)}
                aria-label="Close catalog manager"
                className="w-8 h-8 rounded-full hover:bg-white/15 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              <PartnerCatalogManager
                partnerId={catalogModalPartner.partnerId}
                partnerName={catalogModalPartner.name}
                allowedSections={
                  catalogModalPartner.services?.includes('food') &&
                  catalogModalPartner.services?.includes('grocery')
                    ? ['food', 'grocery']
                    : catalogModalPartner.category === 'food' ||
                        catalogModalPartner.services?.includes('food')
                      ? ['food']
                      : ['grocery']
                }
                onNotify={onNotify}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
