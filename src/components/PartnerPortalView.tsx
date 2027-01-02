import { useEffect, useMemo, useState } from 'react';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Car,
  CheckCircle2,
  ExternalLink,
  LogIn,
  Power,
  ShieldCheck,
  Store,
  UserCheck,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  FIELD_LIMITS,
  PARTNER_SERVICE_LABEL,
  VEHICLE_TYPE_LABEL,
  type PartnerItemSection,
  type PartnerServiceCode,
  type ServiceAccount,
  type VehicleType,
} from '../types';
import {
  SERVICE_ROLE_OPTIONS,
  sanitizeServiceAccountInput,
  serviceCodeToCategory,
} from '../lib/partners';
import { buildPartnerShopUrl, type HubTab } from '../lib/routes';
import type { ComplianceTab } from './ComplianceModal';
import { PartnerCatalogManager } from './PartnerCatalogManager';

interface PartnerPortalViewProps {
  userUid: string | null;
  userEmail: string | null;
  userDisplayName: string;
  isAdmin: boolean;
  onRequireSignIn: () => Promise<void>;
  onNavigateHub: (hub: HubTab) => void;
  onOpenAdminPartners: () => void;
  onOpenCompliance: (tab: ComplianceTab) => void;
  onNotify: (msg: string) => void;
}

interface FormState {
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
}

const DEFAULT_FORM: FormState = {
  businessName: '',
  ownerName: '',
  services: ['grocery'],
  vehicleType: 'none',
  vehicleNumber: '',
  area: 'Seven Wells',
  address: '',
  hours: '',
  whatsappNumber: '',
  phone: '',
  licenceNumber: '',
  pickupEnabled: true,
  deliveryEnabled: false,
  deliveryNote: '',
  isOnline: true,
  termsAccepted: false,
};

export function PartnerPortalView({
  userUid,
  userEmail,
  userDisplayName,
  isAdmin,
  onRequireSignIn,
  onNavigateHub,
  onOpenAdminPartners,
  onOpenCompliance,
  onNotify,
}: PartnerPortalViewProps) {
  const [loading, setLoading] = useState(false);
  const [existing, setExisting] = useState<ServiceAccount | null>(null);
  const [form, setForm] = useState<FormState>({
    ...DEFAULT_FORM,
    ownerName: userDisplayName || '',
  });
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [togglingOnline, setTogglingOnline] = useState(false);

  useEffect(() => {
    if (!userUid) {
      setExisting(null);
      setForm(DEFAULT_FORM);
      return;
    }
    let active = true;
    setLoading(true);
    const ref = doc(db, 'serviceAccounts', userUid);
    void getDoc(ref)
      .then((snap) => {
        if (!active) return;
        if (snap.exists()) {
          const data = snap.data() as ServiceAccount;
          setExisting(data);
          setForm({
            businessName: data.businessName || '',
            ownerName: data.ownerName || userDisplayName || '',
            services: Array.isArray(data.services) && data.services.length > 0 ? data.services : ['grocery'],
            vehicleType: data.vehicleType || 'none',
            vehicleNumber: data.vehicleNumber || '',
            area: data.area || 'Seven Wells',
            address: data.address || '',
            hours: data.hours || '',
            whatsappNumber: data.whatsappNumber || '',
            phone: data.phone || '',
            licenceNumber: data.licenceNumber || '',
            pickupEnabled: Boolean(data.pickupEnabled),
            deliveryEnabled: Boolean(data.deliveryEnabled),
            deliveryNote: data.deliveryNote || '',
            isOnline: Boolean(data.isOnline),
            termsAccepted: Boolean(data.termsAccepted),
          });
        } else {
          setExisting(null);
          setForm((prev) => ({
            ...DEFAULT_FORM,
            ownerName: prev.ownerName || userDisplayName || '',
          }));
        }
      })
      .catch(() => {
        if (!active) return;
        setExisting(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userUid, userDisplayName]);

  const merchantOptions = useMemo(
    () => SERVICE_ROLE_OPTIONS.filter((o) => o.group === 'merchant'),
    [],
  );
  const transportOptions = useMemo(
    () => SERVICE_ROLE_OPTIONS.filter((o) => o.group === 'transport'),
    [],
  );

  const hasTransportRole = form.services.some(
    (s) => s === 'parcel' || s === 'cab' || s === 'auto' || s === 'bike_taxi',
  );
  const hasBikeTaxi = form.services.includes('bike_taxi');

  const toggleService = (code: PartnerServiceCode) => {
    setForm((prev) => {
      const exists = prev.services.includes(code);
      if (exists) {
        if (prev.services.length <= 1) return prev;
        return { ...prev, services: prev.services.filter((s) => s !== code) };
      }
      if (prev.services.length >= FIELD_LIMITS.servicesMax) return prev;
      const next = [...prev.services, code];
      // Suggest sensible vehicle/delivery defaults when selecting transport roles
      const nextVehicle: VehicleType =
        prev.vehicleType === 'none'
          ? code === 'auto'
            ? 'auto'
            : code === 'cab'
              ? 'mini'
              : code === 'bike_taxi' || code === 'parcel'
                ? 'bike'
                : prev.vehicleType
          : prev.vehicleType;
      const nextDelivery =
        code === 'parcel' || code === 'cab' || code === 'auto' || code === 'bike_taxi'
          ? true
          : prev.deliveryEnabled;
      return {
        ...prev,
        services: next,
        vehicleType: nextVehicle,
        deliveryEnabled: nextDelivery,
      };
    });
  };

  const handleToggleOnline = async () => {
    if (!userUid || !existing) return;
    setTogglingOnline(true);
    const nextOnline = !existing.isOnline;
    try {
      await updateDoc(doc(db, 'serviceAccounts', userUid), {
        isOnline: nextOnline,
        updatedAt: serverTimestamp(),
      });
      setExisting((prev) => (prev ? { ...prev, isOnline: nextOnline } : prev));
      setForm((prev) => ({ ...prev, isOnline: nextOnline }));
      onNotify(
        nextOnline
          ? 'You are now marked Online & accepting requests.'
          : 'You are now marked Offline.',
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `serviceAccounts/${userUid}`);
    } finally {
      setTogglingOnline(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userUid) return;

    const cleanWa = form.whatsappNumber.replace(/[^0-9]/g, '');
    if (!form.businessName.trim()) {
      setErrorMsg('Enter your shop, restaurant, or driver display name.');
      return;
    }
    if (!form.ownerName.trim()) {
      setErrorMsg('Enter the owner or driver full name.');
      return;
    }
    if (form.services.length === 0) {
      setErrorMsg('Select at least one service you offer.');
      return;
    }
    if (cleanWa.length < FIELD_LIMITS.partnerWhatsappMin) {
      setErrorMsg('Enter a valid WhatsApp order number (10-digit mobile or with 91).');
      return;
    }
    if (!form.pickupEnabled && !form.deliveryEnabled) {
      setErrorMsg('Enable at least one option: pickup/walk-in or delivery/on-demand.');
      return;
    }
    if (!form.termsAccepted) {
      setErrorMsg('Please confirm the intermediary terms and statutory licence declaration.');
      return;
    }

    setErrorMsg('');
    setSaving(true);
    try {
      const cleaned = sanitizeServiceAccountInput({
        uid: userUid,
        businessName: form.businessName,
        ownerName: form.ownerName,
        services: form.services,
        vehicleType: form.vehicleType,
        vehicleNumber: form.vehicleNumber,
        area: form.area,
        address: form.address,
        hours: form.hours,
        whatsappNumber: form.whatsappNumber,
        phone: form.phone,
        licenceNumber: form.licenceNumber,
        pickupEnabled: form.pickupEnabled,
        deliveryEnabled: form.deliveryEnabled,
        deliveryNote: form.deliveryNote,
        isOnline: form.isOnline,
        termsAccepted: true,
        approvalStatus: existing ? existing.approvalStatus : 'pending',
        linkedPartnerId: existing ? existing.linkedPartnerId : '',
      });

      const ref = doc(db, 'serviceAccounts', userUid);
      if (!existing) {
        await setDoc(ref, {
          ...cleaned,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setExisting({ ...cleaned, createdAt: new Date(), updatedAt: new Date() });
        onNotify('Partner profile submitted! Pending owner verification.');
      } else {
        await updateDoc(ref, {
          businessName: cleaned.businessName,
          ownerName: cleaned.ownerName,
          services: cleaned.services,
          vehicleType: cleaned.vehicleType,
          vehicleNumber: cleaned.vehicleNumber,
          area: cleaned.area,
          address: cleaned.address,
          hours: cleaned.hours,
          whatsappNumber: cleaned.whatsappNumber,
          phone: cleaned.phone,
          licenceNumber: cleaned.licenceNumber,
          pickupEnabled: cleaned.pickupEnabled,
          deliveryEnabled: cleaned.deliveryEnabled,
          deliveryNote: cleaned.deliveryNote,
          isOnline: cleaned.isOnline,
          termsAccepted: true,
          updatedAt: serverTimestamp(),
        });
        setExisting((prev) => (prev ? { ...prev, ...cleaned, updatedAt: new Date() } : prev));
        onNotify('Partner profile updated.');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `serviceAccounts/${userUid}`);
    } finally {
      setSaving(false);
    }
  };

  const selectedLicenceHints = useMemo(
    () =>
      SERVICE_ROLE_OPTIONS.filter((opt) => form.services.includes(opt.id)).map((opt) => ({
        title: opt.title,
        hint: opt.needsLicenceHint,
      })),
    [form.services],
  );

  const primaryPublicUrl =
    existing?.linkedPartnerId && existing.services.length > 0
      ? buildPartnerShopUrl(
          serviceCodeToCategory(existing.services[0]),
          existing.linkedPartnerId,
        )
      : '';

  return (
    <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-9 space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#063A3D] text-[#facc15] flex items-center justify-center shrink-0">
            <Store className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-xl sm:text-2xl lg:text-[28px] font-bold text-[#111111] leading-tight">
              Huda Partner &amp; Service Portal
            </h1>
            <p className="text-sm text-neutral-600 mt-1 max-w-2xl">
              One sign-in for local shops, restaurants, labs, parcel riders, and auto/cab drivers
              around Seven Wells. Enable multiple services under a single account.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdminPartners}
              className="px-3.5 py-2 rounded-lg text-xs font-bold bg-[#facc15] text-[#111111] hover:bg-[#eab308] transition-colors cursor-pointer"
            >
              Owner Approval Console
            </button>
          )}
          <button
            type="button"
            onClick={() => onComplianceClick(onOpenCompliance)}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-neutral-100 text-neutral-800 border border-neutral-200 hover:bg-neutral-200 transition-colors cursor-pointer"
          >
            Intermediary Terms
          </button>
        </div>
      </div>

      {/* Role-based Sign-In Gate */}
      {!userUid ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <section className="bg-white border border-neutral-200 rounded-2xl p-6 flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <span className="w-10 h-10 rounded-xl bg-[#E3F3F1] text-[#0F8B8D] flex items-center justify-center">
                <UserCheck className="w-5 h-5" />
              </span>
              <h2 className="text-lg font-bold text-[#111111]">I am a Customer</h2>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Order medicines, book lab tests, buy groceries, order local food, send a parcel,
                book an auto/cab, or print documents with one Huda account.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => void onRequireSignIn()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#0F8B8D] text-white hover:bg-[#0B6F71] transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign in as Customer</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateHub('medical')}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-neutral-100 text-neutral-800 hover:bg-neutral-200 transition-colors cursor-pointer"
              >
                Continue browsing
              </button>
            </div>
          </section>

          <section className="bg-[#063A3D] text-white rounded-2xl p-6 flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <span className="w-10 h-10 rounded-xl bg-[#facc15]/20 text-[#facc15] flex items-center justify-center">
                <Car className="w-5 h-5" />
              </span>
              <h2 className="text-lg font-bold">I am a Merchant or Service Partner</h2>
              <p className="text-sm text-teal-100 leading-relaxed">
                List your grocery store, restaurant, lab, pharmacy, print shop, parcel courier, or
                auto/cab. Combine multiple services — e.g., an auto or bike rider can handle both
                rides (where legally permitted) and parcel deliveries.
              </p>
            </div>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => void onRequireSignIn()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#facc15] text-[#111111] hover:bg-[#eab308] transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign in with Google to Register</span>
              </button>
              <p className="text-[11px] text-teal-200 leading-relaxed">
                Huda is a local intermediary directory — verified partners connect directly with
                customers on WhatsApp/phone. We start with a <strong>minimum platform rent and
                minimum service commission solely to build, host, and maintain the app</strong>.
              </p>
            </div>
          </section>
        </div>
      ) : loading ? (
        <div className="bg-white border border-neutral-200 rounded-2xl p-10 text-center text-sm text-neutral-500">
          Loading your partner account…
        </div>
      ) : (
        <div className="space-y-5">
          {/* Account Status & Online Switch */}
          <div className="bg-white border border-neutral-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-[#111111]">
                  {existing ? existing.businessName : 'New Partner Application'}
                </span>
                {existing && (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      existing.approvalStatus === 'approved'
                        ? 'bg-emerald-100 text-emerald-800'
                        : existing.approvalStatus === 'paused'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {existing.approvalStatus === 'approved'
                      ? 'Approved & live'
                      : existing.approvalStatus === 'paused'
                        ? 'Paused by owner'
                        : 'Pending owner review'}
                  </span>
                )}
              </div>
              <p className="text-xs text-neutral-500 truncate">
                Signed in as {userEmail || userUid}
                {existing?.services?.length
                  ? ` · ${existing.services.map((s) => PARTNER_SERVICE_LABEL[s]).join(', ')}`
                  : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {primaryPublicUrl && (
                <a
                  href={primaryPublicUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold bg-neutral-100 text-neutral-800 hover:bg-neutral-200"
                >
                  <span>View live page</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              {existing && (
                <button
                  type="button"
                  disabled={togglingOnline}
                  onClick={() => void handleToggleOnline()}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                    existing.isOnline
                      ? 'bg-[#059669] text-white hover:bg-[#047857]'
                      : 'bg-neutral-200 text-neutral-800 hover:bg-neutral-300'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>{existing.isOnline ? 'Online' : 'Offline'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Multi-Service Onboarding / Edit Form */}
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            <div className="lg:col-span-8 bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6 space-y-6">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                  {errorMsg}
                </div>
              )}

              {/* Service Role Picker (Multi-select) */}
              <div className="space-y-4">
                <div>
                  <h2 className="text-base font-bold text-[#111111]">
                    1. Choose your services (select one or more)
                  </h2>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    One account can run multiple services — e.g., an auto driver or bike rider can
                    also accept local parcel deliveries, or a bakery can also list groceries.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                    Shops, Kitchens &amp; Local Services
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {merchantOptions.map((opt) => {
                      const checked = form.services.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => toggleService(opt.id)}
                          className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                            checked
                              ? 'bg-[#E3F3F1] border-[#0F8B8D]'
                              : 'bg-neutral-50/70 border-neutral-200 hover:border-neutral-300'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold text-[#111111]">{opt.title}</span>
                            <span
                              className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                                checked
                                  ? 'bg-[#0F8B8D] border-[#0F8B8D] text-white'
                                  : 'border-neutral-300 bg-white'
                              }`}
                            >
                              {checked && <CheckCircle2 className="w-3 h-3" />}
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-600 mt-1">{opt.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                    Rides, Auto/Cab &amp; Parcel Delivery (Rapido / Uber / Ola / Porter)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {transportOptions.map((opt) => {
                      const checked = form.services.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => toggleService(opt.id)}
                          className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                            checked
                              ? 'bg-emerald-50 border-[#059669]'
                              : 'bg-neutral-50/70 border-neutral-200 hover:border-neutral-300'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold text-[#111111]">{opt.title}</span>
                            <span
                              className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                                checked
                                  ? 'bg-[#059669] border-[#059669] text-white'
                                  : 'border-neutral-300 bg-white'
                              }`}
                            >
                              {checked && <CheckCircle2 className="w-3 h-3" />}
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-600 mt-1">{opt.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {hasBikeTaxi && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300/80 flex items-start gap-2.5 text-xs text-amber-950">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      <strong>Tamil Nadu Bike Taxi Legal Notice:</strong> Private white-plate
                      motorcycles are not officially cleared for commercial passenger transport in
                      Tamil Nadu until state aggregator rules are notified under the Motor Vehicles
                      Act. Two-wheeler owners may legally offer <strong>Parcel &amp; Local Delivery</strong>;
                      passenger bike taxi listings require valid commercial authorization.
                    </p>
                  </div>
                )}
              </div>

              {/* Business / Driver Details */}
              <div className="space-y-4 pt-4 border-t border-neutral-200">
                <h2 className="text-base font-bold text-[#111111]">
                  2. Business, shop, or driver details
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label htmlFor="pp-bname" className="block text-xs font-semibold text-neutral-700">
                      Shop / Business / Driver display name *
                    </label>
                    <input
                      id="pp-bname"
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.shopNameMax}
                      value={form.businessName}
                      onChange={(e) => setForm((p) => ({ ...p, businessName: e.target.value }))}
                      placeholder="e.g. Karthik Auto & Parcel, or Bismi Tiffin"
                      className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#063A3D]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="pp-oname" className="block text-xs font-semibold text-neutral-700">
                      Owner / Driver full name *
                    </label>
                    <input
                      id="pp-oname"
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.shopNameMax}
                      value={form.ownerName}
                      onChange={(e) => setForm((p) => ({ ...p, ownerName: e.target.value }))}
                      placeholder="Full legal name"
                      className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#063A3D]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="pp-wa" className="block text-xs font-semibold text-neutral-700">
                      WhatsApp order / booking number *
                    </label>
                    <input
                      id="pp-wa"
                      type="tel"
                      required
                      maxLength={FIELD_LIMITS.partnerWhatsappMax}
                      value={form.whatsappNumber}
                      onChange={(e) => setForm((p) => ({ ...p, whatsappNumber: e.target.value }))}
                      placeholder="9876543210 or 919876543210"
                      className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm font-mono tabular-nums focus:outline-none focus:border-[#063A3D]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="pp-area" className="block text-xs font-semibold text-neutral-700">
                      Primary area / locality *
                    </label>
                    <input
                      id="pp-area"
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.partnerAreaMax}
                      value={form.area}
                      onChange={(e) => setForm((p) => ({ ...p, area: e.target.value }))}
                      placeholder="Seven Wells, Mannadi, Sowcarpet"
                      className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#063A3D]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="pp-hours" className="block text-xs font-semibold text-neutral-700">
                      Working hours
                    </label>
                    <input
                      id="pp-hours"
                      type="text"
                      maxLength={FIELD_LIMITS.hoursMax}
                      value={form.hours}
                      onChange={(e) => setForm((p) => ({ ...p, hours: e.target.value }))}
                      placeholder="e.g. 7 AM – 10 PM daily"
                      className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#063A3D]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="pp-lic" className="block text-xs font-semibold text-neutral-700">
                      FSSAI / Drug Lic / DL / Permit No.
                    </label>
                    <input
                      id="pp-lic"
                      type="text"
                      maxLength={FIELD_LIMITS.partnerLicenceMax}
                      value={form.licenceNumber}
                      onChange={(e) => setForm((p) => ({ ...p, licenceNumber: e.target.value }))}
                      placeholder="Enter applicable statutory licence no."
                      className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#063A3D]"
                    />
                  </div>

                  {hasTransportRole && (
                    <>
                      <div className="space-y-1">
                        <label htmlFor="pp-veh" className="block text-xs font-semibold text-neutral-700">
                          Vehicle type
                        </label>
                        <select
                          id="pp-veh"
                          value={form.vehicleType}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, vehicleType: e.target.value as VehicleType }))
                          }
                          className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm bg-white focus:outline-none focus:border-[#063A3D]"
                        >
                          {(Object.keys(VEHICLE_TYPE_LABEL) as VehicleType[]).map((key) => (
                            <option key={key} value={key}>
                              {VEHICLE_TYPE_LABEL[key]}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="pp-vnum" className="block text-xs font-semibold text-neutral-700">
                          Vehicle reg. number (kept private)
                        </label>
                        <input
                          id="pp-vnum"
                          type="text"
                          maxLength={FIELD_LIMITS.vehicleNumberMax}
                          value={form.vehicleNumber}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, vehicleNumber: e.target.value.toUpperCase() }))
                          }
                          placeholder="e.g. TN 01 AB 1234"
                          className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm font-mono uppercase focus:outline-none focus:border-[#063A3D]"
                        />
                      </div>
                    </>
                  )}

                  <div className="space-y-1 sm:col-span-2">
                    <label htmlFor="pp-addr" className="block text-xs font-semibold text-neutral-700">
                      Shop address / usual stand location
                    </label>
                    <input
                      id="pp-addr"
                      type="text"
                      maxLength={FIELD_LIMITS.addressMax}
                      value={form.address}
                      onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                      placeholder="Shop no., street, landmark (kept private until approved)"
                      className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#063A3D]"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label htmlFor="pp-dnote" className="block text-xs font-semibold text-neutral-700">
                      Prep time / delivery radius / fare note
                    </label>
                    <input
                      id="pp-dnote"
                      type="text"
                      maxLength={FIELD_LIMITS.partnerDeliveryNoteMax}
                      value={form.deliveryNote}
                      onChange={(e) => setForm((p) => ({ ...p, deliveryNote: e.target.value }))}
                      placeholder="e.g. 20 min prep · Free delivery within 1 km · Meter/upfront auto fare"
                      className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#063A3D]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-6 pt-1 text-xs font-medium text-neutral-800">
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
                    <span>Delivery / on-demand pickup</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isOnline}
                      onChange={(e) => setForm((p) => ({ ...p, isOnline: e.target.checked }))}
                      className="accent-[#059669] rounded"
                    />
                    <span>Available / Online</span>
                  </label>
                </div>
              </div>

              {/* Mandatory Intermediary Terms & Legal Declaration */}
              <div className="pt-4 border-t border-neutral-200 space-y-3">
                <label className="flex items-start gap-2.5 text-xs text-neutral-800 cursor-pointer leading-relaxed">
                  <input
                    type="checkbox"
                    checked={form.termsAccepted}
                    onChange={(e) => setForm((p) => ({ ...p, termsAccepted: e.target.checked }))}
                    className="mt-0.5 accent-[#063A3D] rounded shrink-0"
                  />
                  <span>
                    I confirm that I am an independent business / service operator holding all
                    required Indian &amp; Tamil Nadu licences, permits, insurance, and tax
                    registrations for my selected services, and that I remain solely responsible for
                    product quality, food hygiene, pricing, and delivery/ride safety (used by
                    customers at their own care and risk). I understand that{' '}
                    <strong>Huda acts solely as an intermediary directory</strong> (IT Rules, 2021
                    &amp; Consumer Protection E-Commerce Rules, 2020), charges only a{' '}
                    <strong>minimum rent / minimum service commission to build and maintain the
                    app</strong>, and I accept the{' '}
                    <button
                      type="button"
                      onClick={() => onOpenCompliance('terms')}
                      className="font-semibold text-[#0F8B8D] underline cursor-pointer"
                    >
                      Terms, Intermediary Disclaimer &amp; Grievance Policy
                    </button>
                    .
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl text-sm font-bold bg-[#063A3D] text-white hover:bg-[#0B5B5D] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {saving
                    ? 'Saving…'
                    : existing
                      ? 'Save partner updates'
                      : 'Submit for owner verification'}
                </button>
              </div>
            </div>

            {/* Right Sidebar: Compliance Checklist & Privacy */}
            <aside className="lg:col-span-4 lg:sticky lg:top-6 space-y-4">
              <div className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-[#111111]">
                  <ShieldCheck className="w-4 h-4 text-[#0F8B8D]" />
                  <span>Required Licences Checklist</span>
                </div>
                <ul className="space-y-2.5 text-xs text-neutral-700">
                  {selectedLicenceHints.map((item) => (
                    <li key={item.title} className="border-b border-neutral-100 pb-2 last:border-0 last:pb-0">
                      <span className="font-bold text-[#111111] block">{item.title}</span>
                      <span className="text-neutral-500">{item.hint}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-amber-50 border border-amber-200/90 rounded-2xl p-4 space-y-1.5 text-xs text-amber-950 leading-relaxed">
                <p className="font-bold">Minimum Rent &amp; Commission Policy</p>
                <p>
                  Huda starts with a nominal <strong>minimum platform rent and/or minimum service
                  commission</strong> used strictly toward <strong>building, hosting, and maintaining
                  the app</strong> for Seven Wells and nearby local businesses. Customers pay
                  merchants directly at pickup or delivery.
                </p>
              </div>

              <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-4 space-y-2 text-xs text-neutral-600 leading-relaxed">
                <p className="font-bold text-[#111111]">Your privacy &amp; control</p>
                <p>
                  Your application details (phone, address, vehicle reg, licence) are stored
                  privately for owner review under India&apos;s DPDP Act, 2023. Only approved public
                  listing info appears in customer tabs.
                </p>
                <p>
                  Need help? Call or WhatsApp{' '}
                  <a
                    href="tel:+919962269992"
                    className="font-semibold text-[#063A3D] underline tabular-nums"
                  >
                    +91 99622 69992
                  </a>
                  .
                </p>
              </div>
            </aside>
          </form>

          {/* Store Menu & Grocery Product Catalog (for approved Food / Grocery storefronts) */}
          {(existing?.services.includes('food') || existing?.services.includes('grocery')) && (
            <section className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#111111]">
                  3. Your Storefront Menu &amp; Grocery Products
                </h2>
                <p className="text-xs text-neutral-600 mt-0.5">
                  List your own dishes, groceries, categories, pack sizes, and ₹ prices so customers
                  see your individual store catalog inside Huda Food / Huda Instamart.
                </p>
              </div>

              {existing.approvalStatus === 'approved' && existing.linkedPartnerId ? (
                <PartnerCatalogManager
                  partnerId={existing.linkedPartnerId}
                  partnerName={existing.businessName}
                  allowedSections={[
                    ...(existing.services.includes('food') ? (['food'] as PartnerItemSection[]) : []),
                    ...(existing.services.includes('grocery') ? (['grocery'] as PartnerItemSection[]) : []),
                  ]}
                  onNotify={onNotify}
                />
              ) : (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed">
                  Your storefront menu &amp; product manager unlocks automatically right here as soon
                  as the platform owner approves your Food or Grocery listing.
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </main>
  );
}

function onComplianceClick(fn: (tab: ComplianceTab) => void) {
  fn('terms');
}
