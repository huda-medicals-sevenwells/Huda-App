import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  FileImage,
  Loader2,
  MapPin,
  Phone,
  Search,
  Sparkles,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  doc,
  getDoc,
  serverTimestamp,
  updateDoc,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  PHARMACY_STATUS_LABEL,
  type CustomerRecord,
  type PaymentMethod,
  type PaymentStatus,
  type PharmacyOrder,
  type PharmacyOrderStatus,
} from '../types';

interface PharmacyOrdersViewProps {
  open: boolean;
  onClose: () => void;
  orders: PharmacyOrder[];
  customers: CustomerRecord[];
  loading: boolean;
  isAdmin: boolean;
  onNotify: (msg: string) => void;
}

type OrderFilter = 'all' | 'pending' | 'active' | 'completed' | 'cancelled';

const STATUS_BADGE: Record<PharmacyOrderStatus, string> = {
  pending: 'bg-amber-100 text-amber-800 border-amber-200',
  confirmed: 'bg-sky-100 text-sky-800 border-sky-200',
  preparing: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  ready: 'bg-teal-100 text-teal-800 border-teal-200',
  out_for_delivery: 'bg-blue-100 text-blue-800 border-blue-200',
  completed: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  cancelled: 'bg-neutral-200 text-neutral-600 border-neutral-300',
};

function formatDateTime(ts: Timestamp | Date | null | undefined): string {
  if (!ts) return 'Just now';
  try {
    const d = ts instanceof Date ? ts : typeof ts.toDate === 'function' ? ts.toDate() : new Date();
    return d.toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return 'Recent';
  }
}

export function PharmacyOrdersView({
  open,
  onClose,
  orders,
  customers,
  loading,
  isAdmin,
  onNotify,
}: PharmacyOrdersViewProps) {
  const [tab, setTab] = useState<'orders' | 'customers'>('orders');
  const [filter, setFilter] = useState<OrderFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');

  // Order editor form state
  const [editStatus, setEditStatus] = useState<PharmacyOrderStatus>('pending');
  const [editBill, setEditBill] = useState('0');
  const [editEarned, setEditEarned] = useState('0');
  const [editRedeemed, setEditRedeemed] = useState('0');
  const [editPayMethod, setEditPayMethod] = useState<PaymentMethod>('upi');
  const [editPayStatus, setEditPayStatus] = useState<PaymentStatus>('unpaid');
  const [editOwnerNote, setEditOwnerNote] = useState('');
  const [cashbackTier, setCashbackTier] = useState<'branded' | 'generic'>('branded');
  const [savingOrder, setSavingOrder] = useState(false);

  // Rx photo preview state (authenticated via Bearer ID token)
  const [rxBlobUrl, setRxBlobUrl] = useState('');
  const [rxMime, setRxMime] = useState('');
  const [rxLoading, setRxLoading] = useState(false);
  const [rxError, setRxError] = useState('');

  // Customer cashback manual adjustment state
  const [customerSearch, setCustomerSearch] = useState('');
  const [adjustUid, setAdjustUid] = useState('');
  const [adjustAmount, setAdjustAmount] = useState('');
  const [adjustNote, setAdjustNote] = useState('');
  const [savingCustomer, setSavingCustomer] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (filter === 'pending' && o.status !== 'pending') return false;
      if (
        filter === 'active' &&
        !['confirmed', 'preparing', 'ready', 'out_for_delivery'].includes(o.status)
      ) {
        return false;
      }
      if (filter === 'completed' && o.status !== 'completed') return false;
      if (filter === 'cancelled' && o.status !== 'cancelled') return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q) ||
        o.itemLines.some((l) => l.toLowerCase().includes(q))
      );
    });
  }, [orders, filter, searchQuery]);

  const selectedOrder = useMemo(() => {
    if (!filteredOrders.length) return null;
    return (
      filteredOrders.find((o) => o.orderId === selectedOrderId) || filteredOrders[0]
    );
  }, [filteredOrders, selectedOrderId]);

  const selectedCustomer = useMemo(() => {
    if (!selectedOrder) return null;
    return customers.find((c) => c.uid === selectedOrder.customerId) || null;
  }, [customers, selectedOrder]);

  useEffect(() => {
    if (!selectedOrder) return;
    setEditStatus(selectedOrder.status);
    setEditBill(String(selectedOrder.billAmount || 0));
    setEditEarned(String(selectedOrder.cashbackEarned || 0));
    setEditRedeemed(String(selectedOrder.cashbackRedeemed || 0));
    setEditPayMethod(selectedOrder.paymentMethod || 'upi');
    setEditPayStatus(selectedOrder.paymentStatus || 'unpaid');
    setEditOwnerNote(selectedOrder.ownerNote || '');
    const hasGeneric = selectedOrder.itemLines.some((l) => /generic alt/i.test(l));
    setCashbackTier(hasGeneric ? 'generic' : 'branded');
  }, [selectedOrder]);

  useEffect(() => {
    const fileId = open && selectedOrder?.rxFileId ? selectedOrder.rxFileId : '';
    if (!fileId) {
      setRxBlobUrl('');
      setRxMime('');
      setRxError('');
      setRxLoading(false);
      return;
    }

    let cancelled = false;
    let objectUrl = '';
    setRxLoading(true);
    setRxError('');
    setRxBlobUrl('');

    const fetchRx = async () => {
      try {
        const user = auth.currentUser;
        if (!user) throw new Error('Sign in required to load attachment.');
        const token = await user.getIdToken();
        const res = await fetch(`/api/files/${encodeURIComponent(fileId)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          throw new Error('Attachment unavailable or expired.');
        }
        const blob = await res.blob();
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setRxMime(blob.type || 'image/jpeg');
        setRxBlobUrl(objectUrl);
      } catch (err) {
        if (!cancelled) {
          setRxError(err instanceof Error ? err.message : 'Could not load prescription image.');
        }
      } finally {
        if (!cancelled) setRxLoading(false);
      }
    };

    void fetchRx();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, selectedOrder?.orderId, selectedOrder?.rxFileId]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q),
    );
  }, [customers, customerSearch]);

  if (!open || !isAdmin) return null;

  const pendingCount = orders.filter((o) => o.status === 'pending').length;

  const calcAutoCashback = (bill: number, tier: 'branded' | 'generic') => {
    const rate = tier === 'generic' ? 0.04 : 0.02;
    return Math.max(0, Math.min(10000, Math.round(bill * rate)));
  };

  const commitOrderUpdate = async (opts: {
    status: PharmacyOrderStatus;
    payStatus: PaymentStatus;
    earnedOverride?: number;
  }) => {
    if (!selectedOrder) return;

    const billAmount = Math.max(0, Math.min(100000, Math.round(Number(editBill) || 0)));
    const manualEarned =
      typeof opts.earnedOverride === 'number'
        ? opts.earnedOverride
        : Math.max(0, Math.min(10000, Math.round(Number(editEarned) || 0)));
    const autoApplied =
      opts.status === 'completed' && opts.payStatus === 'paid' && manualEarned === 0 && billAmount > 0;
    const nextEarned = autoApplied ? calcAutoCashback(billAmount, cashbackTier) : manualEarned;
    const nextRedeemed = Math.max(0, Math.min(10000, Math.round(Number(editRedeemed) || 0)));

    setSavingOrder(true);
    try {
      const orderRef = doc(db, 'pharmacyOrders', selectedOrder.orderId);
      const custRef = doc(db, 'customers', selectedOrder.customerId);
      const custSnap = await getDoc(custRef);

      const batch = writeBatch(db);
      batch.update(orderRef, {
        status: opts.status,
        billAmount,
        cashbackEarned: nextEarned,
        cashbackRedeemed: nextRedeemed,
        paymentMethod: editPayMethod,
        paymentStatus: opts.payStatus,
        ownerNote: editOwnerNote.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });

      if (custSnap.exists()) {
        const custData = custSnap.data() as CustomerRecord;
        const prevEarned = Number(selectedOrder.cashbackEarned || 0);
        const prevRedeemed = Number(selectedOrder.cashbackRedeemed || 0);
        const deltaEarned = nextEarned - prevEarned;
        const deltaRedeemed = nextRedeemed - prevRedeemed;

        const nextBalance = Math.max(
          0,
          Math.min(100000, Number(custData.cashbackBalance || 0) + deltaEarned - deltaRedeemed),
        );
        const nextTotalEarned = Math.max(
          0,
          Math.min(500000, Number(custData.totalCashbackEarned || 0) + deltaEarned),
        );
        const nextTotalRedeemed = Math.max(
          0,
          Math.min(500000, Number(custData.totalCashbackRedeemed || 0) + deltaRedeemed),
        );
        const custOrderCount = orders.filter(
          (o) => o.customerId === selectedOrder.customerId && o.status !== 'cancelled',
        ).length;

        let cashbackNote = custData.lastCashbackNote || '';
        if (nextEarned > 0 && deltaEarned !== 0) {
          cashbackNote = `+₹${nextEarned} cashback credited for #${selectedOrder.orderNumber}`;
        } else if (nextRedeemed > 0 && deltaRedeemed !== 0) {
          cashbackNote = `₹${nextRedeemed} cashback redeemed on #${selectedOrder.orderNumber}`;
        }

        batch.update(custRef, {
          cashbackBalance: nextBalance,
          totalCashbackEarned: nextTotalEarned,
          totalCashbackRedeemed: nextTotalRedeemed,
          orderCount: Math.max(custOrderCount, Number(custData.orderCount || 0)),
          lastCashbackNote: cashbackNote.slice(0, 240),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      if (autoApplied) setEditEarned(String(nextEarned));
      onNotify(
        autoApplied
          ? `Saved #${selectedOrder.orderNumber} · Delivered & Paid · +₹${nextEarned} cashback auto-credited!`
          : `Saved #${selectedOrder.orderNumber} (${PHARMACY_STATUS_LABEL[opts.status]}).`,
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `pharmacyOrders/${selectedOrder.orderId}`);
    } finally {
      setSavingOrder(false);
    }
  };

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    await commitOrderUpdate({ status: editStatus, payStatus: editPayStatus });
  };

  const handleMarkDeliveredAndPaid = async () => {
    if (!selectedOrder) return;
    const billAmount = Math.max(0, Math.min(100000, Math.round(Number(editBill) || 0)));
    if (billAmount <= 0) {
      onNotify('Enter Final Bill Amount first to auto-credit cashback.');
      return;
    }
    setEditStatus('completed');
    setEditPayStatus('paid');
    const curEarned = Math.max(0, Math.round(Number(editEarned) || 0));
    const earned = curEarned > 0 ? curEarned : calcAutoCashback(billAmount, cashbackTier);
    setEditEarned(String(earned));
    await commitOrderUpdate({ status: 'completed', payStatus: 'paid', earnedOverride: earned });
  };

  const handleAdjustCustomerCashback = async (cust: CustomerRecord, direction: 1 | -1) => {
    const amt = Math.max(1, Math.min(10000, Math.round(Number(adjustAmount) || 0)));
    if (!amt) {
      onNotify('Enter a valid cashback amount.');
      return;
    }
    setSavingCustomer(true);
    try {
      const nextBalance = Math.max(
        0,
        Math.min(100000, Number(cust.cashbackBalance || 0) + direction * amt),
      );
      const nextEarned =
        direction > 0
          ? Math.min(500000, Number(cust.totalCashbackEarned || 0) + amt)
          : Number(cust.totalCashbackEarned || 0);
      const nextRedeemed =
        direction < 0
          ? Math.min(500000, Number(cust.totalCashbackRedeemed || 0) + amt)
          : Number(cust.totalCashbackRedeemed || 0);

      const noteText =
        adjustNote.trim() ||
        (direction > 0 ? `+₹${amt} pharmacy cashback bonus` : `₹${amt} cashback adjusted`);

      await updateDoc(doc(db, 'customers', cust.uid), {
        cashbackBalance: nextBalance,
        totalCashbackEarned: nextEarned,
        totalCashbackRedeemed: nextRedeemed,
        lastCashbackNote: noteText.slice(0, 240),
        updatedAt: serverTimestamp(),
      });

      setAdjustUid('');
      setAdjustAmount('');
      setAdjustNote('');
      onNotify(`Updated cashback wallet for ${cust.name || cust.email}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `customers/${cust.uid}`);
    } finally {
      setSavingCustomer(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[1px] flex items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Huda Medicals owner order and cashback portal"
    >
      <div className="bg-[#f7f6f2] w-full max-w-6xl h-[100dvh] sm:h-[90dvh] sm:rounded-2xl shadow-2xl border border-neutral-200 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="bg-[#0a0a0a] text-white px-4 py-3 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-full bg-[#0F8B8D] text-white flex items-center justify-center shrink-0">
              <ClipboardList className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold truncate">
                Huda Medicals · Orders &amp; Cashback Portal
              </h2>
              <p className="text-[11px] text-neutral-300 truncate">
                Process in-app orders, inspect uploaded Rx photos &amp; credit customer cashback
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center bg-neutral-900 rounded-xl p-1 border border-neutral-800">
              <button
                type="button"
                onClick={() => setTab('orders')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  tab === 'orders' ? 'bg-[#0F8B8D] text-white' : 'text-neutral-300 hover:text-white'
                }`}
              >
                Orders ({orders.length})
                {pendingCount > 0 ? ` · ${pendingCount} new` : ''}
              </button>
              <button
                type="button"
                onClick={() => setTab('customers')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  tab === 'customers' ? 'bg-[#0F8B8D] text-white' : 'text-neutral-300 hover:text-white'
                }`}
              >
                Customers ({customers.length})
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close orders portal"
              className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="flex sm:hidden bg-white border-b border-neutral-200 px-3 py-2 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === 'orders' ? 'bg-[#0F8B8D] text-white' : 'bg-neutral-100 text-neutral-700'
            }`}
          >
            Orders ({orders.length}){pendingCount > 0 ? ` · ${pendingCount} new` : ''}
          </button>
          <button
            type="button"
            onClick={() => setTab('customers')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === 'customers' ? 'bg-[#0F8B8D] text-white' : 'bg-neutral-100 text-neutral-700'
            }`}
          >
            Customers ({customers.length})
          </button>
        </div>

        {/* Orders Tab */}
        {tab === 'orders' && (
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
            {/* Left List */}
            <div className="lg:w-[390px] border-b lg:border-b-0 lg:border-r border-neutral-200 bg-white flex flex-col max-h-[38dvh] lg:max-h-none shrink-0">
              <div className="p-3 border-b border-neutral-100 space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search order #, phone, customer, item..."
                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
                  />
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'pending', label: `Pending (${pendingCount})` },
                      { id: 'active', label: 'Active' },
                      { id: 'completed', label: 'Completed' },
                      { id: 'cancelled', label: 'Cancelled' },
                    ] as { id: OrderFilter; label: string }[]
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFilter(f.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                        filter === f.id
                          ? 'bg-[#0B2323] text-white'
                          : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-neutral-100">
                {loading && (
                  <div className="p-6 text-center text-xs text-neutral-500 flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Loading pharmacy orders...</span>
                  </div>
                )}
                {!loading && filteredOrders.length === 0 && (
                  <div className="p-6 text-center text-xs text-neutral-500">
                    No matching pharmacy orders yet. New in-app orders appear here automatically.
                  </div>
                )}
                {filteredOrders.map((order) => {
                  const isSel = selectedOrder?.orderId === order.orderId;
                  return (
                    <button
                      key={order.orderId}
                      type="button"
                      onClick={() => setSelectedOrderId(order.orderId)}
                      className={`w-full text-left p-3.5 transition-colors cursor-pointer ${
                        isSel ? 'bg-[#E3F3F1]/75 border-l-4 border-[#0F8B8D]' : 'hover:bg-neutral-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#0B2323]">
                          #{order.orderNumber}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${STATUS_BADGE[order.status]}`}
                        >
                          {PHARMACY_STATUS_LABEL[order.status]}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-[#0B2323] mt-1 truncate">
                        {order.customerName}
                        {order.customerPhone ? ` · ${order.customerPhone}` : ''}
                      </div>
                      <div className="text-[11px] text-neutral-500 truncate mt-0.5">
                        {order.itemLines[0]}
                        {order.itemLines.length > 1 ? ` (+${order.itemLines.length - 1} more)` : ''}
                      </div>
                      <div className="flex items-center justify-between text-[10.5px] text-neutral-500 mt-1.5">
                        <span>{formatDateTime(order.createdAt)}</span>
                        <span className="font-semibold text-[#0B6F71]">
                          {order.rxFileId ? '📷 Photo attached' : order.deliveryMode === 'pickup' ? 'Store Pickup' : 'Delivery'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Inspector */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5">
              {!selectedOrder ? (
                <div className="h-full flex items-center justify-center text-sm text-neutral-500">
                  Select an order to inspect details, Rx photo, and cashback.
                </div>
              ) : (
                <div className="max-w-3xl space-y-4">
                  {/* Customer & Delivery Header */}
                  <div className="rounded-2xl bg-white border border-neutral-200 p-4 space-y-3 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-extrabold text-[#0B2323]">
                            Order #{selectedOrder.orderNumber}
                          </h3>
                          <span
                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-md border ${STATUS_BADGE[selectedOrder.status]}`}
                          >
                            {PHARMACY_STATUS_LABEL[selectedOrder.status]}
                          </span>
                        </div>
                        <p className="text-xs text-neutral-500 mt-0.5">
                          Placed {formatDateTime(selectedOrder.createdAt)} ·{' '}
                          {selectedOrder.deliveryMode === 'pickup' ? 'Store Pickup' : 'Home Delivery'}
                        </p>
                      </div>

                      {selectedCustomer && (
                        <div className="rounded-xl bg-[#E3F3F1] px-3 py-2 text-right">
                          <div className="text-[10px] font-bold uppercase text-[#0B6F71]">
                            Customer Cashback Wallet
                          </div>
                          <div className="text-sm font-extrabold text-[#0B2323] tabular-nums">
                            ₹{Number(selectedCustomer.cashbackBalance || 0).toFixed(0)} available
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-neutral-100 text-xs">
                      <div className="space-y-1">
                        <div className="font-bold text-[#0B2323]">{selectedOrder.customerName}</div>
                        {selectedOrder.customerEmail && (
                          <div className="text-neutral-600 break-all">{selectedOrder.customerEmail}</div>
                        )}
                        {selectedOrder.customerPhone && (
                          <a
                            href={`tel:${selectedOrder.customerPhone.replace(/[^0-9+]/g, '')}`}
                            className="inline-flex items-center gap-1.5 font-bold text-[#0F8B8D] hover:underline"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>{selectedOrder.customerPhone}</span>
                          </a>
                        )}
                        {selectedOrder.patientName && (
                          <div className="text-neutral-700 pt-1">
                            <strong>Patient:</strong> {selectedOrder.patientName}
                            {selectedOrder.patientMeta ? ` (${selectedOrder.patientMeta})` : ''}
                          </div>
                        )}
                        {selectedOrder.doctorName && (
                          <div className="text-neutral-700">
                            <strong>Doctor:</strong> Dr. {selectedOrder.doctorName}
                          </div>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="font-bold text-[#0B2323]">
                          {selectedOrder.deliveryMode === 'pickup' ? 'Pickup at Huda Medicals' : 'Delivery Address'}
                        </div>
                        {selectedOrder.deliveryMode === 'delivery' ? (
                          <>
                            <div className="text-neutral-700">
                              {selectedOrder.addressLabel ? `${selectedOrder.addressLabel}: ` : ''}
                              {selectedOrder.addressText || 'No street text saved'}
                            </div>
                            {selectedOrder.addressMapUrl && (
                              <a
                                href={selectedOrder.addressMapUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[#0F8B8D] font-bold hover:underline"
                              >
                                <MapPin className="w-3.5 h-3.5" />
                                <span>Open GPS in Google Maps</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </>
                        ) : (
                          <div className="text-neutral-600">Customer will collect from counter</div>
                        )}
                      </div>
                    </div>

                    {selectedOrder.redeemRequested && (
                      <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-900">
                        Customer requested to use their Huda Cashback balance on this order.
                      </div>
                    )}
                  </div>

                  {/* Items & Uploaded Rx Photo */}
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="rounded-2xl bg-white border border-neutral-200 p-4 space-y-2.5 shadow-sm">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                        Items Requested ({selectedOrder.itemCount})
                      </h4>
                      <ul className="space-y-1.5 text-xs text-[#0B2323]">
                        {selectedOrder.itemLines.map((line, i) => (
                          <li key={i} className="leading-relaxed border-b border-neutral-100 pb-1 last:border-0">
                            {line}
                          </li>
                        ))}
                      </ul>
                      {selectedOrder.notes && (
                        <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-2.5 text-xs text-neutral-700">
                          <strong>Customer note:</strong> {selectedOrder.notes}
                        </div>
                      )}
                      {selectedOrder.refillMonthly && (
                        <div className="text-[11px] font-bold text-[#0F8B8D]">
                          Marked for monthly refill reminder
                        </div>
                      )}
                    </div>

                    <div className="rounded-2xl bg-white border border-neutral-200 p-4 space-y-2.5 shadow-sm">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                        <FileImage className="w-3.5 h-3.5" />
                        <span>Rx / Product Photo</span>
                      </h4>
                      {!selectedOrder.rxFileId ? (
                        <div className="text-xs text-neutral-500 py-4">
                          {selectedOrder.rxNeeded
                            ? selectedOrder.rxHow === 'store'
                              ? 'Customer will show prescription at counter.'
                              : 'Rx required — no file attached.'
                            : 'No prescription attachment on this order.'}
                        </div>
                      ) : rxLoading ? (
                        <div className="py-8 flex items-center justify-center gap-2 text-xs text-neutral-500">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Loading prescription image...</span>
                        </div>
                      ) : rxError ? (
                        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
                          {rxError}
                        </div>
                      ) : rxBlobUrl ? (
                        <div className="space-y-2">
                          {rxMime.startsWith('image/') ? (
                            <img
                              src={rxBlobUrl}
                              alt={selectedOrder.rxFileName || 'Prescription upload'}
                              className="w-full max-h-60 object-contain rounded-xl border border-neutral-200 bg-neutral-50"
                            />
                          ) : (
                            <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-4 text-xs text-neutral-700">
                              Document ready: {selectedOrder.rxFileName || 'attachment'}
                            </div>
                          )}
                          <a
                            href={rxBlobUrl}
                            download={selectedOrder.rxFileName || 'prescription'}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E3F3F1] text-[#0B6F71] text-xs font-bold hover:bg-[#d2ebe8]"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Download {selectedOrder.rxFileName || 'file'}</span>
                          </a>
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {/* Owner Processing & Cashback Credit Form */}
                  <form
                    onSubmit={(e) => void handleSaveOrder(e)}
                    className="rounded-2xl bg-white border border-neutral-200 p-4 space-y-4 shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-extrabold text-[#0B2323]">
                        Process Order &amp; Cashback
                      </h4>
                      <span className="text-[11px] text-neutral-500">
                        Updates customer app &amp; Google Account automatically
                      </span>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-3">
                      <div>
                        <label htmlFor="po-status" className="block text-xs font-bold text-neutral-700 mb-1">
                          Order Status
                        </label>
                        <select
                          id="po-status"
                          value={editStatus}
                          onChange={(e) => {
                            const nextSt = e.target.value as PharmacyOrderStatus;
                            setEditStatus(nextSt);
                            const bill = Math.max(0, Math.round(Number(editBill) || 0));
                            if (nextSt === 'completed' && editPayStatus === 'paid' && Number(editEarned) === 0 && bill > 0) {
                              setEditEarned(String(calcAutoCashback(bill, cashbackTier)));
                            }
                          }}
                          className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-xs font-semibold bg-white"
                        >
                          {(Object.keys(PHARMACY_STATUS_LABEL) as PharmacyOrderStatus[]).map((st) => (
                            <option key={st} value={st}>
                              {PHARMACY_STATUS_LABEL[st]}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="po-bill" className="block text-xs font-bold text-neutral-700 mb-1">
                          Final Bill Amount (₹)
                        </label>
                        <input
                          id="po-bill"
                          type="number"
                          min={0}
                          max={100000}
                          value={editBill}
                          onChange={(e) => setEditBill(e.target.value)}
                          className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-xs font-bold tabular-nums"
                        />
                      </div>

                      <div>
                        <div className="block text-xs font-bold text-neutral-700 mb-1">Payment</div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <select
                            aria-label="Payment method"
                            value={editPayMethod}
                            onChange={(e) => setEditPayMethod(e.target.value as PaymentMethod)}
                            className="rounded-xl border border-neutral-300 px-2 py-2 text-xs font-semibold bg-white"
                          >
                            <option value="upi">UPI</option>
                            <option value="cash">Cash</option>
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              setEditPayStatus((p) => {
                                const next = p === 'paid' ? 'unpaid' : 'paid';
                                const bill = Math.max(0, Math.round(Number(editBill) || 0));
                                if (next === 'paid' && editStatus === 'completed' && Number(editEarned) === 0 && bill > 0) {
                                  setEditEarned(String(calcAutoCashback(bill, cashbackTier)));
                                }
                                return next;
                              })
                            }
                            className={`rounded-xl px-2 py-2 text-xs font-bold border cursor-pointer ${
                              editPayStatus === 'paid'
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-neutral-100 text-neutral-700 border-neutral-300'
                            }`}
                          >
                            {editPayStatus === 'paid' ? 'Paid ✓' : 'Unpaid'}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3 rounded-xl bg-[#f7f6f2] p-3 border border-neutral-200/80">
                      <div>
                        <label htmlFor="po-earned" className="block text-xs font-bold text-[#0B6F71] mb-1">
                          Credit Cashback (₹)
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            id="po-earned"
                            type="number"
                            min={0}
                            max={10000}
                            value={editEarned}
                            onChange={(e) => setEditEarned(e.target.value)}
                            className="w-24 rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-xs font-bold tabular-nums"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setCashbackTier('branded');
                              const bill = Math.max(0, Number(editBill) || 0);
                              setEditEarned(String(calcAutoCashback(bill, 'branded')));
                            }}
                            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                              cashbackTier === 'branded'
                                ? 'bg-[#0B5B5D] text-white border-[#0B5B5D]'
                                : 'bg-white border-neutral-300 text-neutral-700 hover:bg-neutral-100'
                            }`}
                          >
                            2% Branded
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCashbackTier('generic');
                              const bill = Math.max(0, Number(editBill) || 0);
                              setEditEarned(String(calcAutoCashback(bill, 'generic')));
                            }}
                            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                              cashbackTier === 'generic'
                                ? 'bg-emerald-700 text-white border-emerald-700'
                                : 'bg-[#E3F3F1] border-[#0F8B8D]/30 text-[#0B6F71] hover:bg-[#d2ebe8]'
                            }`}
                          >
                            4% Generic
                          </button>
                        </div>
                        <p className="text-[10.5px] text-neutral-500 mt-1">
                          Auto-credits <strong>{cashbackTier === 'generic' ? '4%' : '2%'}</strong> cashback (₹{calcAutoCashback(Math.max(0, Number(editBill) || 0), cashbackTier)}) once marked Delivered &amp; Paid.
                        </p>
                      </div>

                      <div>
                        <label htmlFor="po-redeemed" className="block text-xs font-bold text-neutral-700 mb-1">
                          Cashback Redeemed / Deducted (₹)
                        </label>
                        <input
                          id="po-redeemed"
                          type="number"
                          min={0}
                          max={10000}
                          value={editRedeemed}
                          onChange={(e) => setEditRedeemed(e.target.value)}
                          className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-xs font-bold tabular-nums"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="po-owner-note" className="block text-xs font-bold text-neutral-700 mb-1">
                        Pharmacist Update for Customer (optional)
                      </label>
                      <input
                        id="po-owner-note"
                        type="text"
                        maxLength={300}
                        value={editOwnerNote}
                        onChange={(e) => setEditOwnerNote(e.target.value)}
                        placeholder="E.g., All items packed. Ready for delivery in 20 mins."
                        className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-xs"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {(editStatus !== 'completed' || editPayStatus !== 'paid') && (
                        <button
                          type="button"
                          disabled={savingOrder}
                          onClick={() => void handleMarkDeliveredAndPaid()}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                        >
                          <Sparkles className="w-4 h-4" />
                          <span>Mark Delivered &amp; Paid (Auto +{cashbackTier === 'generic' ? '4%' : '2%'})</span>
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={savingOrder}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F8B8D] text-white text-xs font-bold hover:bg-[#0B6F71] disabled:opacity-50 cursor-pointer"
                      >
                        {savingOrder ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4" />
                        )}
                        <span>Save Order &amp; Update Cashback</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Customers & Cashback Tab */}
        {tab === 'customers' && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="p-3 sm:p-4 bg-white border-b border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 text-xs text-neutral-600">
                <Users className="w-4 h-4 text-[#0F8B8D]" />
                <span>
                  Verified customer Google accounts synced automatically ({customers.length})
                </span>
              </div>
              <div className="relative sm:w-72">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder="Search customer name, phone, email..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 sm:p-5 grid sm:grid-cols-2 lg:grid-cols-3 gap-3 content-start">
              {filteredCustomers.map((c) => {
                const isAdjusting = adjustUid === c.uid;
                return (
                  <div
                    key={c.uid}
                    className="rounded-2xl bg-white border border-neutral-200 p-4 space-y-3 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-[#0B2323] truncate flex items-center gap-1.5">
                          <UserCheck className="w-3.5 h-3.5 text-[#0F8B8D] shrink-0" />
                          <span>{c.name || 'Customer'}</span>
                        </div>
                        {c.phone && (
                          <a
                            href={`tel:${c.phone.replace(/[^0-9+]/g, '')}`}
                            className="text-xs font-semibold text-[#0F8B8D] hover:underline block mt-0.5"
                          >
                            {c.phone}
                          </a>
                        )}
                        {c.email && (
                          <div className="text-[11px] text-neutral-500 truncate">{c.email}</div>
                        )}
                      </div>
                      <div className="text-right shrink-0 rounded-xl bg-[#E3F3F1] px-2.5 py-1.5">
                        <div className="text-[10px] font-bold text-[#0B6F71]">Cashback</div>
                        <div className="text-sm font-extrabold text-[#0B2323] tabular-nums">
                          ₹{Number(c.cashbackBalance || 0).toFixed(0)}
                        </div>
                      </div>
                    </div>

                    {c.defaultAddressText && (
                      <div className="text-[11px] text-neutral-600 line-clamp-2">
                        <strong>{c.defaultAddressLabel || 'Address'}:</strong> {c.defaultAddressText}
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[11px] text-neutral-500 pt-1 border-t border-neutral-100">
                      <span>Earned: ₹{Number(c.totalCashbackEarned || 0).toFixed(0)}</span>
                      <span>Used: ₹{Number(c.totalCashbackRedeemed || 0).toFixed(0)}</span>
                      <span>{c.orderCount || 0} orders</span>
                    </div>

                    {!isAdjusting ? (
                      <button
                        type="button"
                        onClick={() => {
                          setAdjustUid(c.uid);
                          setAdjustAmount('');
                          setAdjustNote('');
                        }}
                        className="w-full py-1.5 px-3 rounded-xl bg-neutral-100 hover:bg-[#E3F3F1] text-xs font-bold text-[#0B2323] flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Wallet className="w-3.5 h-3.5 text-[#0F8B8D]" />
                        <span>Adjust Cashback Balance</span>
                      </button>
                    ) : (
                      <div className="rounded-xl bg-[#f7f6f2] p-2.5 space-y-2 border border-neutral-200">
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={1}
                            max={10000}
                            value={adjustAmount}
                            onChange={(e) => setAdjustAmount(e.target.value)}
                            placeholder="₹ Amount"
                            className="w-24 rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-bold"
                          />
                          <input
                            type="text"
                            maxLength={120}
                            value={adjustNote}
                            onChange={(e) => setAdjustNote(e.target.value)}
                            placeholder="Reason (optional)"
                            className="flex-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={savingCustomer}
                            onClick={() => void handleAdjustCustomerCashback(c, 1)}
                            className="flex-1 py-1.5 rounded-lg bg-[#0F8B8D] text-white text-[11px] font-bold hover:bg-[#0B6F71] cursor-pointer"
                          >
                            + Credit
                          </button>
                          <button
                            type="button"
                            disabled={savingCustomer}
                            onClick={() => void handleAdjustCustomerCashback(c, -1)}
                            className="flex-1 py-1.5 rounded-lg bg-amber-600 text-white text-[11px] font-bold hover:bg-amber-700 cursor-pointer"
                          >
                            - Deduct
                          </button>
                          <button
                            type="button"
                            onClick={() => setAdjustUid('')}
                            className="px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white text-[11px] font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {filteredCustomers.length === 0 && (
                <div className="col-span-full py-10 text-center text-xs text-neutral-500">
                  <Sparkles className="w-6 h-6 mx-auto mb-2 text-[#0F8B8D]" />
                  <span>
                    Customers appear here automatically as soon as they sign in with Google or place an order.
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
