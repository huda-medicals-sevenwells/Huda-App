import { useEffect, useState } from 'react';
import { Camera, CheckCircle2, FileImage, FileText, LogIn, Loader2, Upload, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { createPharmacyOrder } from '../lib/customerSync';
import { loadAddressStore } from '../lib/location';
import type { PharmacyDeliveryMode } from '../types';

interface RxUploadModalProps {
  open: boolean;
  mode: 'standalone' | 'attach-cart';
  user: User | null;
  onClose: () => void;
  onRequireSignIn: () => void;
  onAttached?: (rxFileId: string, rxFileName: string) => void;
  onStandaloneOrderCreated?: (orderNumber: string) => void;
  onNotify: (msg: string) => void;
}

export function RxUploadModal({
  open,
  mode,
  user,
  onClose,
  onRequireSignIn,
  onAttached,
  onStandaloneOrderCreated,
  onNotify,
}: RxUploadModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [deliveryMode, setDeliveryMode] = useState<PharmacyDeliveryMode>('delivery');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setSelectedFile(null);
    setPreviewUrl('');
    setNotes('');
    setDeliveryMode('delivery');
    setError('');
    setUploading(false);
  }, [open, mode]);

  useEffect(() => {
    if (!selectedFile || !selectedFile.type.startsWith('image/')) {
      setPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setError('');
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError('File is larger than 15 MB. Please select a clearer compressed photo or PDF.');
      return;
    }
    setSelectedFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireSignIn();
      return;
    }
    if (!user.emailVerified) {
      setError('Please sign in with a verified Google account.');
      return;
    }
    if (!selectedFile) {
      setError('Choose a photo of your prescription or product first.');
      return;
    }

    setUploading(true);
    setError('');
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/files', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': selectedFile.type || 'application/octet-stream',
          'X-File-Name': encodeURIComponent(selectedFile.name || 'prescription.jpg'),
          'X-File-Type': selectedFile.type || 'application/octet-stream',
        },
        body: selectedFile,
      });

      const body = (await res.json()) as {
        fileId?: string;
        fileName?: string;
        error?: string;
      };
      if (!res.ok || !body.fileId) {
        throw new Error(body.error || 'Could not upload photo.');
      }

      const fileName = body.fileName || selectedFile.name || 'Photo';

      if (mode === 'attach-cart') {
        onAttached?.(body.fileId, fileName);
        onClose();
        return;
      }

      const store = loadAddressStore();
      const addr = store.list.find((a) => a.id === store.sel) || store.list[0] || null;
      const cleanNotes = notes.trim().slice(0, 300);
      const itemLabel = cleanNotes
        ? `Photo request: ${cleanNotes.slice(0, 120)}`
        : 'Uploaded Prescription / Product Photo';

      const created = await createPharmacyOrder({
        user,
        payload: {
          itemsSummaryLines: [itemLabel],
          itemCount: 1,
          deliveryMode,
          addressLabel: deliveryMode === 'delivery' ? String(addr?.label || '') : '',
          addressText: deliveryMode === 'delivery' ? String(addr?.text || '') : '',
          addressMapUrl:
            deliveryMode === 'delivery' && addr?.ll
              ? `https://www.google.com/maps?q=${addr.ll.lat},${addr.ll.lng}`
              : '',
          notes: cleanNotes,
          rxNeeded: true,
          rxHow: 'app',
          rxFileId: body.fileId,
          rxFileName: fileName,
          redeemRequested: false,
        },
      });

      onStandaloneOrderCreated?.(created.orderNumber);
      onNotify(`Photo submitted in app (#${created.orderNumber}). Pharmacist will confirm shortly.`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Upload prescription or product image"
    >
      <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl border border-neutral-200 overflow-hidden max-h-[92dvh] flex flex-col">
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 bg-[#0a0a0a] text-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-full bg-[#0F8B8D] text-white flex items-center justify-center shrink-0">
              <Camera className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold truncate">
                {mode === 'attach-cart'
                  ? 'Attach Prescription Photo'
                  : 'Upload Rx or Product Photo'}
              </h2>
              <p className="text-[11px] text-neutral-300 truncate">
                Sent directly inside Huda Medicals to our pharmacist
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upload dialog"
            className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {!user ? (
            <div className="rounded-xl bg-[#E3F3F1] border border-[#0F8B8D]/25 p-4 text-center space-y-3">
              <p className="text-sm font-bold text-[#0B2323]">
                Sign in with Google to upload your Rx or product photo
              </p>
              <p className="text-xs text-[#4F6868]">
                Signing in saves your order, uploaded prescription, and cashback directly to your account.
              </p>
              <button
                type="button"
                onClick={onRequireSignIn}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F8B8D] text-white text-xs font-bold hover:bg-[#0B6F71] cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign in with Google</span>
              </button>
            </div>
          ) : (
            <>
              <label className="block border-2 border-dashed border-[#0F8B8D]/40 hover:border-[#0F8B8D] rounded-2xl p-4 text-center bg-[#f7f6f2] cursor-pointer transition-colors">
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  capture="environment"
                  onChange={handleFileChange}
                  className="sr-only"
                />
                {selectedFile ? (
                  <div className="space-y-2">
                    {previewUrl ? (
                      <img
                        src={previewUrl}
                        alt="Selected preview"
                        className="mx-auto max-h-44 rounded-xl object-contain border border-neutral-200 bg-white"
                      />
                    ) : (
                      <div className="mx-auto w-12 h-12 rounded-xl bg-[#E3F3F1] text-[#0F8B8D] flex items-center justify-center">
                        <FileText className="w-6 h-6" />
                      </div>
                    )}
                    <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-[#0B6F71]">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span className="truncate max-w-[260px]">{selectedFile.name}</span>
                    </div>
                    <p className="text-[11px] text-neutral-500">Tap to choose a different photo</p>
                  </div>
                ) : (
                  <div className="py-3 space-y-2">
                    <div className="mx-auto w-12 h-12 rounded-full bg-[#E3F3F1] text-[#0F8B8D] flex items-center justify-center">
                      <FileImage className="w-6 h-6" />
                    </div>
                    <div className="text-sm font-bold text-[#0B2323]">
                      Tap to take photo or pick from gallery
                    </div>
                    <div className="text-[11px] text-neutral-500">
                      Supports doctor prescription photo, medicine strip/box photo, or PDF (max 15 MB)
                    </div>
                  </div>
                )}
              </label>

              {mode === 'standalone' && (
                <>
                  <div>
                    <div className="text-xs font-bold text-[#0B2323] mb-1.5">Order preference</div>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'delivery', label: 'Home Delivery' },
                          { id: 'pickup', label: 'Store Pickup' },
                        ] as { id: PharmacyDeliveryMode; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDeliveryMode(opt.id)}
                          className={`py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                            deliveryMode === opt.id
                              ? 'bg-[#0F8B8D] text-white border-[#0F8B8D]'
                              : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="rx-photo-note" className="block text-xs font-bold text-[#0B2323] mb-1">
                      Note for pharmacist (optional)
                    </label>
                    <textarea
                      id="rx-photo-note"
                      rows={2}
                      maxLength={300}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="E.g., Full prescription for 10 days, or need 2 strips of this medicine"
                      className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-xs text-[#0B2323] focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
                    />
                  </div>
                </>
              )}

              {error && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-neutral-300 text-xs font-bold text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading || !selectedFile}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F8B8D] text-white text-xs font-bold hover:bg-[#0B6F71] disabled:opacity-50 cursor-pointer"
                >
                  {uploading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Uploading...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      <span>
                        {mode === 'attach-cart'
                          ? 'Attach to Cart Order'
                          : 'Send Photo to Huda Medicals'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
