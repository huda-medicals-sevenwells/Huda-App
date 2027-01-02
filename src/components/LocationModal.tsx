import { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  LocateFixed,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  ADDR_MAX,
  checkDeliveryRadius,
  HUDA_DELIVERY_RADIUS_KM,
  loadAddressStore,
  loadGpsLocation,
  saveAddressStore,
  saveGpsLocation,
  type AddressStore,
  type GpsLocation,
  type SavedAddress,
} from '../lib/location';

interface LocationModalProps {
  open: boolean;
  onClose: () => void;
  onLocationUpdated: () => void;
}

const PRESET_LABELS = ['Home', 'Office', 'Mom'];

export function LocationModal({ open, onClose, onLocationUpdated }: LocationModalProps) {
  const [store, setStore] = useState<AddressStore>(() => loadAddressStore());
  const [gps, setGps] = useState<GpsLocation | null>(() => loadGpsLocation());
  const [queryText, setQueryText] = useState('');
  const [mode, setMode] = useState<'list' | 'form'>('list');

  const [gpsStatus, setGpsStatus] = useState<'idle' | 'asking' | 'error'>('idle');
  const [gpsErrorMsg, setGpsErrorMsg] = useState('');

  const [editId, setEditId] = useState<string | null>(null);
  const [pendingCoords, setPendingCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [formText, setFormText] = useState('');
  const [formLabel, setFormLabel] = useState('');
  const [formErr, setFormErr] = useState('');

  useEffect(() => {
    if (!open) return;
    setStore(loadAddressStore());
    setGps(loadGpsLocation());
    setQueryText('');
    setMode('list');
    setGpsStatus('idle');
    setGpsErrorMsg('');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (mode === 'form') {
          setMode('list');
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, mode, onClose]);

  if (!open) return null;

  const commitChange = (nextStore: AddressStore, nextGps: GpsLocation | null) => {
    saveAddressStore(nextStore);
    saveGpsLocation(nextGps);
    setStore(nextStore);
    setGps(nextGps);
    onLocationUpdated();
  };

  const handleSelectAddress = (id: string) => {
    const nextStore: AddressStore = { ...store, sel: id };
    commitChange(nextStore, null);
    onClose();
  };

  const handleDeleteAddress = (id: string) => {
    const nextList = store.list.filter((item) => item.id !== id);
    const nextSel = store.sel === id ? null : store.sel;
    commitChange({ sel: nextSel, list: nextList }, gps);
  };

  const openAddForm = (
    prefillText = '',
    coords: { lat: number; lng: number } | null = null,
    editItem?: SavedAddress,
  ) => {
    if (!editItem && store.list.length >= ADDR_MAX) return;
    setEditId(editItem ? editItem.id : null);
    setPendingCoords(coords);
    setFormText(editItem ? editItem.text : prefillText.replace(/\s+/g, ' ').trim());
    setFormLabel(editItem ? editItem.label : '');
    setFormErr('');
    setMode('form');
  };

  const handleUseCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('error');
      setGpsErrorMsg('Location is not available in this browser. Add an address instead.');
      return;
    }
    setGpsStatus('asking');
    setGpsErrorMsg('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextGps: GpsLocation = {
          active: true,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setGpsStatus('idle');
        commitChange(store, nextGps);
        if (store.list.length < ADDR_MAX) {
          openAddForm('', {
            lat: Math.round(nextGps.lat * 1e5) / 1e5,
            lng: Math.round(nextGps.lng * 1e5) / 1e5,
          });
        } else {
          onClose();
        }
      },
      () => {
        setGpsStatus('error');
        setGpsErrorMsg('Could not get your location. Allow location permission or type an address.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  const handleRemoveGps = () => {
    commitChange(store, null);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedText = formText
      .replace(/[ \t]+/g, ' ')
      .replace(/\s*\n\s*/g, '\n')
      .trim();
    const cleanedLabel = formLabel.replace(/\s+/g, ' ').trim().slice(0, 24);

    if (cleanedText.length < 5 && !(pendingCoords && !editId && !cleanedText)) {
      setFormErr('Please enter your full street address and landmark.');
      return;
    }
    if (!cleanedLabel) {
      setFormErr('Please give this place a short name, like Home or Office.');
      return;
    }

    if (editId) {
      const nextList = store.list.map((item) =>
        item.id === editId ? { ...item, label: cleanedLabel, text: cleanedText } : item,
      );
      commitChange({ ...store, list: nextList }, gps);
      setMode('list');
      return;
    }

    const newItem: SavedAddress = {
      id: 'a' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36),
      label: cleanedLabel,
      text: cleanedText || 'Live position shared',
      ...(pendingCoords ? { ll: pendingCoords } : {}),
    };
    const nextList = [newItem, ...store.list].slice(0, ADDR_MAX);
    commitChange({ sel: newItem.id, list: nextList }, null);
    setPendingCoords(null);
    onClose();
  };

  const q = queryText.replace(/\s+/g, ' ').trim().toLowerCase();
  const filteredAddresses = store.list.filter(
    (item) => !q || `${item.label} ${item.text}`.toLowerCase().includes(q),
  );

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="location-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white border border-neutral-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#0a0a0a] text-white px-5 py-4 flex items-center justify-between gap-3 border-b-2 border-[#0F8B8D]">
          <div className="flex items-center gap-2.5 min-w-0">
            {mode === 'form' && (
              <button
                type="button"
                onClick={() => setMode('list')}
                className="p-1 -ml-1 rounded-lg text-neutral-300 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Back to saved locations"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}
            <MapPin className="w-4 h-4 text-[#facc15] shrink-0" />
            <h2 id="location-modal-title" className="text-sm sm:text-base font-bold truncate">
              {mode === 'form'
                ? editId
                  ? 'Edit Address'
                  : pendingCoords
                    ? 'Name This Location'
                    : 'Add New Address'
                : 'Select Delivery Location'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-300 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close location dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        {mode === 'list' ? (
          <div className="p-5 overflow-y-auto space-y-4">
            {/* Search box */}
            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Search an area or saved address"
                className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-neutral-50 border border-neutral-300 rounded-xl focus:outline-none focus:border-[#0F8B8D] focus:bg-white"
              />
            </div>

            {q ? (
              <button
                type="button"
                onClick={() => openAddForm(queryText)}
                disabled={store.list.length >= ADDR_MAX}
                className="w-full flex items-center gap-3 p-3.5 text-left rounded-xl border border-teal-200 bg-teal-50/70 hover:bg-teal-50 transition-colors cursor-pointer disabled:opacity-50"
              >
                <span className="w-8 h-8 rounded-full bg-[#0F8B8D] text-white flex items-center justify-center shrink-0">
                  <Plus className="w-4 h-4" />
                </span>
                <span className="text-sm font-semibold text-[#0B5B5D] truncate">
                  Add &ldquo;{queryText.trim()}&rdquo; as a new address
                </span>
              </button>
            ) : (
              <div className="rounded-xl border border-neutral-200 divide-y divide-neutral-200 bg-white overflow-hidden">
                <div className="flex items-center justify-between gap-2 p-3.5 hover:bg-neutral-50 transition-colors">
                  <button
                    type="button"
                    onClick={handleUseCurrentLocation}
                    className="flex-1 flex items-center gap-3 text-left cursor-pointer min-w-0"
                  >
                    <span className="w-9 h-9 rounded-full bg-teal-50 text-[#0F8B8D] flex items-center justify-center shrink-0">
                      <LocateFixed className="w-4 h-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-[#111111]">
                        {gpsStatus === 'asking'
                          ? 'Getting current location…'
                          : 'Use Current Location'}
                      </span>
                      <span className="block text-xs text-neutral-500 truncate">
                        {gps?.active
                          ? (() => {
                              const r = checkDeliveryRadius({ lat: gps.lat, lng: gps.lng });
                              if (!r.hasCoords || r.distanceKm === null) return 'Live GPS position currently active';
                              return r.withinRadius
                                ? `~${r.distanceKm.toFixed(2)} km away · Within ${HUDA_DELIVERY_RADIUS_KM} km delivery radius`
                                : `~${r.distanceKm.toFixed(2)} km away · Outside ${HUDA_DELIVERY_RADIUS_KM} km radius (pickup FREE)`;
                            })()
                          : 'Share your live GPS position'}
                      </span>
                    </span>
                  </button>
                  {gps?.active && (
                    <button
                      type="button"
                      onClick={handleRemoveGps}
                      className="text-xs font-semibold text-red-600 hover:underline px-2 py-1 shrink-0 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => openAddForm()}
                  disabled={store.list.length >= ADDR_MAX}
                  className="w-full flex items-center gap-3 p-3.5 text-left hover:bg-neutral-50 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <span className="w-9 h-9 rounded-full bg-amber-50 text-[#111111] flex items-center justify-center shrink-0">
                    <Plus className="w-4 h-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-[#111111]">
                      Add New Address
                    </span>
                    <span className="block text-xs text-neutral-500">
                      {store.list.length >= ADDR_MAX
                        ? `Maximum ${ADDR_MAX} addresses saved. Delete one first.`
                        : 'Save home, office, or family delivery address'}
                    </span>
                  </span>
                </button>
              </div>
            )}

            {gpsStatus === 'error' && gpsErrorMsg && (
              <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {gpsErrorMsg}
              </p>
            )}

            {/* Saved Addresses */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                Saved Addresses
              </h3>

              {filteredAddresses.length === 0 ? (
                <p className="text-xs text-neutral-500 py-3 text-center bg-neutral-50 rounded-xl border border-dashed border-neutral-200">
                  {store.list.length === 0
                    ? 'No saved addresses yet. Add your delivery address once for all Huda services.'
                    : 'No matching saved addresses.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {filteredAddresses.map((addr) => {
                    const isSelected = !gps?.active && store.sel === addr.id;
                    return (
                      <div
                        key={addr.id}
                        className={`rounded-xl border transition-colors p-3.5 flex items-start gap-3 ${
                          isSelected
                            ? 'border-[#0F8B8D] bg-teal-50/40'
                            : 'border-neutral-200 bg-white hover:border-neutral-300'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectAddress(addr.id)}
                          className="flex-1 text-left min-w-0 cursor-pointer"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-[#111111] truncate">
                              {addr.label}
                            </span>
                            {isSelected && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-white bg-[#0B5B5D] px-2 py-0.5 rounded">
                                <Check className="w-3 h-3" />
                                Selected
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-neutral-600 mt-1 line-clamp-2 whitespace-pre-line break-words">
                            {addr.text}
                          </p>
                          {(() => {
                            const rad = checkDeliveryRadius(addr.ll);
                            if (!rad.hasCoords || rad.distanceKm === null) return null;
                            return (
                              <span
                                className={`inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                                  rad.withinRadius
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-amber-50 text-amber-800'
                                }`}
                              >
                                {rad.withinRadius
                                  ? `✓ Delivery available (~${rad.distanceKm.toFixed(2)} km)`
                                  : `Outside ${HUDA_DELIVERY_RADIUS_KM} km (~${rad.distanceKm.toFixed(2)} km) · Pickup FREE`}
                              </span>
                            );
                          })()}
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openAddForm('', null, addr)}
                            className="p-1.5 text-neutral-500 hover:text-[#111111] hover:bg-neutral-100 rounded-lg cursor-pointer"
                            aria-label={`Edit ${addr.label}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteAddress(addr.id)}
                            className="p-1.5 text-neutral-500 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                            aria-label={`Delete ${addr.label}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSaveForm} className="p-5 overflow-y-auto space-y-4">
            <div>
              <label
                htmlFor="hub-addr-text"
                className="block text-xs font-bold text-[#111111] mb-1.5"
              >
                Full Address
              </label>
              <textarea
                id="hub-addr-text"
                rows={3}
                maxLength={250}
                value={formText}
                onChange={(e) => {
                  setFormText(e.target.value);
                  setFormErr('');
                }}
                placeholder={
                  pendingCoords
                    ? 'Street or landmark (optional)'
                    : 'House or flat no., street, area, landmark'
                }
                className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-xl focus:outline-none focus:border-[#0F8B8D]"
              />
            </div>

            <div>
              <label
                htmlFor="hub-addr-label"
                className="block text-xs font-bold text-[#111111] mb-1.5"
              >
                Save As
              </label>
              <input
                id="hub-addr-label"
                type="text"
                maxLength={24}
                value={formLabel}
                onChange={(e) => {
                  setFormLabel(e.target.value);
                  setFormErr('');
                }}
                placeholder="e.g. Home, Office, Mom"
                className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-xl focus:outline-none focus:border-[#0F8B8D]"
              />
              <div className="flex flex-wrap gap-2 mt-2">
                {PRESET_LABELS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setFormLabel(preset);
                      setFormErr('');
                    }}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                      formLabel === preset
                        ? 'bg-[#0B5B5D] text-white border-[#0B5B5D]'
                        : 'bg-white text-neutral-700 border-neutral-300 hover:border-neutral-400'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {formErr && (
              <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {formErr}
              </p>
            )}

            <button
              type="submit"
              className="w-full py-3 text-sm font-bold text-white bg-[#0B5B5D] hover:bg-[#0F8B8D] rounded-xl transition-colors cursor-pointer"
            >
              Save Address
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
