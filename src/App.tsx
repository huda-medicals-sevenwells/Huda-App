import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, ChevronDown, ClipboardList, Info, MapPin, User as UserIcon } from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import {
  DEFAULT_SHOP_CONFIG,
  DEFAULT_SHOP_ID,
  OWNER_EMAIL,
  type AppView,
  type CustomerAddressDoc,
  type CustomerMedListDoc,
  type CustomerRecord,
  type JobStatus,
  type PharmacyOrder,
  type PharmacyOrderSubmitPayload,
  type PrintJob,
  type ShopConfig,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OrderView } from './components/OrderView';
import { MyJobsView } from './components/MyJobsView';
import { ShopQueueView } from './components/ShopQueueView';
import { QrPosterView } from './components/QrPosterView';
import { JobReceiptModal } from './components/JobReceiptModal';
import { PrintPreviewModal } from './components/PrintPreviewModal';
import { LocationModal } from './components/LocationModal';
import { ShopInfoMenu } from './components/ShopInfoMenu';
import { SectionInfoModal, type InfoSectionTab } from './components/SectionInfoModal';
import { HubDropdownMenu } from './components/HubDropdownMenu';
import { HudaLogo } from './components/HudaLogo';
import {
  NotificationsModal,
  cleanUpdates,
  readSeenNotifIds,
  saveSeenNotifIds,
  type HubUpdateItem,
} from './components/NotificationsModal';
import { ProfileDrawer } from './components/ProfileDrawer';
import { SignInPromptModal } from './components/SignInPromptModal';
import { InstallAppModal } from './components/InstallAppModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { GroceriesView } from './components/GroceriesView';
import { LabTestView } from './components/LabTestView';
import { FoodView } from './components/FoodView';
import { ParcelView } from './components/ParcelView';
import { CabView } from './components/CabView';
import { PartnerPortalView } from './components/PartnerPortalView';
import { PharmacyOrdersView } from './components/PharmacyOrdersView';
import { RxUploadModal } from './components/RxUploadModal';
import { ComplianceModal, type ComplianceTab } from './components/ComplianceModal';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  applyRootTextSize,
  loadHudaPrefs,
  loadHudaProfile,
  saveHudaProfile,
  type HudaProfile,
} from './lib/profile';
import {
  cancelPharmacyOrderInCloud,
  createPharmacyOrder,
  ensureCustomerDoc,
  serializeAddressesForMedical,
  serializeListsForMedical,
  syncCustomerDataToCloud,
  type MedicalMedList,
} from './lib/customerSync';

import {
  ADDR_STORAGE_KEY,
  getActiveLocationSummary,
  loadAddressStore,
  saveUniversalAuthMirror,
  type SavedAddress as HudaAddress,
  type UniversalAuthUser,
} from './lib/location';
import {
  buildRoutePath,
  parseLocationRoute,
  type HubTab,
} from './lib/routes';

function tsToMs(ts: Timestamp | Date | null | undefined): number {
  if (!ts) return 0;
  if (ts instanceof Date) return ts.getTime();
  if (typeof (ts as Timestamp).toMillis === 'function') {
    return (ts as Timestamp).toMillis();
  }
  return 0;
}

function getInitialRoute(): { hub: HubTab; view: AppView } {
  if (typeof window === 'undefined') return { hub: 'medical', view: 'order' };
  return parseLocationRoute(window.location.pathname, window.location.search);
}

function toUniversalAuthUser(nextUser: User | null): UniversalAuthUser | null {
  if (!nextUser) return null;
  return {
    signedIn: true,
    uid: nextUser.uid,
    name: (nextUser.displayName || '').trim(),
    email: (nextUser.email || '').trim(),
    photo: (nextUser.photoURL || '').trim(),
  };
}

function PrintDeskApp() {
  const initialRoute = getInitialRoute();
  const [activeHub, setActiveHub] = useState<HubTab>(initialRoute.hub);
  const [view, setView] = useState<AppView>(initialRoute.view);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  const [shop, setShop] = useState<ShopConfig>(DEFAULT_SHOP_CONFIG);
  const [shopExists, setShopExists] = useState(false);
  const [shopLoaded, setShopLoaded] = useState(false);

  const [myJobs, setMyJobs] = useState<PrintJob[]>([]);
  const [myJobsLoading, setMyJobsLoading] = useState(false);

  const [queueJobs, setQueueJobs] = useState<PrintJob[]>([]);
  const [queueLoading, setQueueLoading] = useState(false);

  const [receiptJob, setReceiptJob] = useState<PrintJob | null>(null);
  const [previewJob, setPreviewJob] = useState<PrintJob | null>(null);
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [medicalMenuOpen, setMedicalMenuOpen] = useState(false);
  const [hubDropdownOpen, setHubDropdownOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [hubUpdates, setHubUpdates] = useState<HubUpdateItem[]>([]);
  const [hubUpdatesLoading, setHubUpdatesLoading] = useState(false);
  const [hubUpdatesError, setHubUpdatesError] = useState(false);
  const [seenNotifIds, setSeenNotifIds] = useState<string[]>(() => readSeenNotifIds());
  const [complianceTab, setComplianceTab] = useState<ComplianceTab | null>(null);
  const [sectionInfoTab, setSectionInfoTab] = useState<InfoSectionTab | null>(null);
  const [posterSection, setPosterSection] = useState<'shop' | 'partners'>('shop');
  const [locSummary, setLocSummary] = useState(() => getActiveLocationSummary());
  const [toast, setToast] = useState<string>('');
  const [customerRecord, setCustomerRecord] = useState<CustomerRecord | null>(null);
  const [cloudAddresses, setCloudAddresses] = useState<CustomerAddressDoc[]>([]);
  const [cloudLists, setCloudLists] = useState<CustomerMedListDoc[]>([]);
  const [myPharmacyOrders, setMyPharmacyOrders] = useState<PharmacyOrder[]>([]);
  const [ownerPharmacyOrders, setOwnerPharmacyOrders] = useState<PharmacyOrder[]>([]);
  const [ownerPharmacyLoading, setOwnerPharmacyLoading] = useState(false);
  const [ownerCustomers, setOwnerCustomers] = useState<CustomerRecord[]>([]);
  const [pharmacyPortalOpen, setPharmacyPortalOpen] = useState(false);
  const [rxUploadModal, setRxUploadModal] = useState<{
    open: boolean;
    mode: 'standalone' | 'attach-cart';
  }>({ open: false, mode: 'standalone' });
  const [signInPromptDismissed, setSignInPromptDismissed] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.sessionStorage.getItem('huda_signin_prompt_dismissed_v1') === '1';
    } catch {
      return false;
    }
  });
  const [installPromptDismissed, setInstallPromptDismissed] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.sessionStorage.getItem('huda_install_prompt_dismissed_v1') === '1';
    } catch {
      return false;
    }
  });
  const [promptsReady, setPromptsReady] = useState(false);
  const pwa = usePWAInstall();

  useEffect(() => {
    if (!authReady) return;
    const timer = setTimeout(() => {
      setPromptsReady(true);
    }, 750);
    return () => clearTimeout(timer);
  }, [authReady]);

  const medicalIframeRef = useRef<HTMLIFrameElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const [headerHeight, setHeaderHeight] = useState(56);
  const [headerHidden, setHeaderHidden] = useState(false);

  const isSignInPromptOpen =
    promptsReady &&
    !user &&
    !signInPromptDismissed &&
    !medicalMenuOpen &&
    !hubDropdownOpen &&
    !profileMenuOpen &&
    !notifOpen &&
    !locationModalOpen &&
    !rxUploadModal.open &&
    !pharmacyPortalOpen &&
    !complianceTab &&
    !sectionInfoTab;

  const isInstallPromptOpen =
    promptsReady &&
    (Boolean(user) || signInPromptDismissed) &&
    !pwa.isInstalled &&
    !installPromptDismissed &&
    !isSignInPromptOpen &&
    !medicalMenuOpen &&
    !hubDropdownOpen &&
    !profileMenuOpen &&
    !notifOpen &&
    !locationModalOpen &&
    !rxUploadModal.open &&
    !pharmacyPortalOpen &&
    !complianceTab &&
    !sectionInfoTab;

  const anyOverlayOpen =
    medicalMenuOpen ||
    hubDropdownOpen ||
    profileMenuOpen ||
    notifOpen ||
    locationModalOpen ||
    rxUploadModal.open ||
    pharmacyPortalOpen ||
    Boolean(receiptJob) ||
    Boolean(previewJob) ||
    Boolean(complianceTab) ||
    Boolean(sectionInfoTab) ||
    isSignInPromptOpen ||
    isInstallPromptOpen;

  const isAdmin = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === OWNER_EMAIL.toLowerCase(),
  );

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const postToMedical = useCallback((payload: unknown) => {
    if (typeof window === 'undefined') return;
    try {
      const targetOrigin =
        window.location.origin && window.location.origin !== 'null'
          ? window.location.origin
          : '*';
      medicalIframeRef.current?.contentWindow?.postMessage(payload, targetOrigin);
    } catch {
      // Ignore iframe communication errors if unloaded
    }
  }, []);

  // Auth listener + universal auth mirror sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      const mirror = toUniversalAuthUser(nextUser);
      saveUniversalAuthMirror(mirror);
      postToMedical({ type: 'huda-auth-state', user: mirror });
    });
    return unsub;
  }, [postToMedical]);

  // Load shop config once on mount and refresh after sign-in changes
  useEffect(() => {
    let active = true;
    const loadShop = async () => {
      const shopRef = doc(db, 'shops', DEFAULT_SHOP_ID);
      try {
        const snap = await getDoc(shopRef);
        if (!active) return;
        if (snap.exists()) {
          setShop({ ...DEFAULT_SHOP_CONFIG, ...(snap.data() as Partial<ShopConfig>) });
          setShopExists(true);
        } else {
          setShopExists(false);
        }
      } catch {
        if (!active) return;
        setShopExists(false);
      } finally {
        if (active) setShopLoaded(true);
      }
    };
    void loadShop();
    return () => {
      active = false;
    };
  }, [user?.uid]);

  // Ensure default shop document exists once owner logs in and initial load completes
  useEffect(() => {
    if (!authReady || !shopLoaded || !isAdmin || !user || shopExists) return;
    let active = true;
    const bootstrapShop = async () => {
      const shopRef = doc(db, 'shops', DEFAULT_SHOP_ID);
      let snapExists = false;
      try {
        const snap = await getDoc(shopRef);
        if (!active) return;
        if (snap.exists()) {
          setShop({ ...DEFAULT_SHOP_CONFIG, ...(snap.data() as Partial<ShopConfig>) });
          setShopExists(true);
          snapExists = true;
        }
      } catch (err) {
        if (!active) return;
        handleFirestoreError(err, OperationType.GET, `shops/${DEFAULT_SHOP_ID}`);
        return;
      }

      if (snapExists || !active) return;

      try {
        const initial: Omit<ShopConfig, 'createdAt' | 'updatedAt'> = {
          ...DEFAULT_SHOP_CONFIG,
          ownerId: user.uid,
        };
        await setDoc(shopRef, {
          ...initial,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (!active) return;
        setShop(initial);
        setShopExists(true);
      } catch (err) {
        if (!active) return;
        handleFirestoreError(err, OperationType.WRITE, `shops/${DEFAULT_SHOP_ID}`);
      }
    };
    void bootstrapShop();
    return () => {
      active = false;
    };
  }, [authReady, shopLoaded, isAdmin, user, shopExists]);

  // Subscribe to customer's own jobs when signed in
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setMyJobs([]);
      return;
    }
    setMyJobsLoading(true);
    const jobsPath = `shops/${DEFAULT_SHOP_ID}/jobs`;
    const q = query(
      collection(db, 'shops', DEFAULT_SHOP_ID, 'jobs'),
      where('customerId', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(50),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as PrintJob);
        setMyJobs(list);
        setMyJobsLoading(false);
      },
      (err) => {
        setMyJobsLoading(false);
        handleFirestoreError(err, OperationType.LIST, jobsPath);
      },
    );
    return unsub;
  }, [authReady, user]);

  // Subscribe to full shop queue when owner is signed in
  useEffect(() => {
    if (!authReady || !isAdmin) {
      setQueueJobs([]);
      return;
    }
    setQueueLoading(true);
    const jobsPath = `shops/${DEFAULT_SHOP_ID}/jobs`;
    const q = query(
      collection(db, 'shops', DEFAULT_SHOP_ID, 'jobs'),
      orderBy('createdAt', 'desc'),
      limit(100),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as PrintJob);
        setQueueJobs(list);
        setQueueLoading(false);
        setPreviewJob((curr) =>
          curr ? list.find((item) => item.jobId === curr.jobId) || curr : null,
        );
      },
      (err) => {
        setQueueLoading(false);
        handleFirestoreError(err, OperationType.LIST, jobsPath);
      },
    );
    return unsub;
  }, [authReady, isAdmin]);

  // Ensure verified customer doc + subscribe to customer profile, saved addresses, lists, and pharmacy orders
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setCustomerRecord(null);
      setCloudAddresses([]);
      setCloudLists([]);
      setMyPharmacyOrders([]);
      return;
    }

    void ensureCustomerDoc(user);

    const custRef = doc(db, 'customers', user.uid);
    const unsubCust = onSnapshot(
      custRef,
      (snap) => {
        setCustomerRecord(snap.exists() ? (snap.data() as CustomerRecord) : null);
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `customers/${user.uid}`);
      },
    );

    const addrQ = query(collection(db, 'customers', user.uid, 'addresses'), limit(10));
    const unsubAddr = onSnapshot(
      addrQ,
      (snap) => {
        setCloudAddresses(snap.docs.map((d) => d.data() as CustomerAddressDoc));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `customers/${user.uid}/addresses`);
      },
    );

    const listQ = query(collection(db, 'customers', user.uid, 'lists'), limit(12));
    const unsubList = onSnapshot(
      listQ,
      (snap) => {
        setCloudLists(snap.docs.map((d) => d.data() as CustomerMedListDoc));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `customers/${user.uid}/lists`);
      },
    );

    const ordersQ = query(
      collection(db, 'pharmacyOrders'),
      where('customerId', '==', user.uid),
      limit(50),
    );
    const unsubOrders = onSnapshot(
      ordersQ,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as PharmacyOrder)
          .sort((a, b) => tsToMs(b.createdAt) - tsToMs(a.createdAt));
        setMyPharmacyOrders(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'pharmacyOrders');
      },
    );

    return () => {
      unsubCust();
      unsubAddr();
      unsubList();
      unsubOrders();
    };
  }, [authReady, user]);

  // Subscribe to all pharmacy orders & customer wallets when owner is signed in
  useEffect(() => {
    if (!authReady || !isAdmin) {
      setOwnerPharmacyOrders([]);
      setOwnerCustomers([]);
      return;
    }
    setOwnerPharmacyLoading(true);
    const ordersQ = query(
      collection(db, 'pharmacyOrders'),
      orderBy('createdAt', 'desc'),
      limit(100),
    );
    const unsubOrders = onSnapshot(
      ordersQ,
      (snap) => {
        setOwnerPharmacyOrders(snap.docs.map((d) => d.data() as PharmacyOrder));
        setOwnerPharmacyLoading(false);
      },
      (err) => {
        setOwnerPharmacyLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'pharmacyOrders');
      },
    );

    const custQ = query(collection(db, 'customers'), limit(100));
    const unsubCusts = onSnapshot(
      custQ,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as CustomerRecord)
          .sort((a, b) => tsToMs(b.updatedAt) - tsToMs(a.updatedAt));
        setOwnerCustomers(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'customers');
      },
    );

    return () => {
      unsubOrders();
      unsubCusts();
    };
  }, [authReady, isAdmin]);

  const syncedOrdersForMedical = useMemo(
    () =>
      myPharmacyOrders.map((o) => ({
        ...o,
        createdAtMs: tsToMs(o.createdAt) || Date.now(),
      })),
    [myPharmacyOrders],
  );

  const syncedAddressesForMedical = useMemo(
    () => serializeAddressesForMedical(cloudAddresses),
    [cloudAddresses],
  );

  const syncedListsForMedical = useMemo(
    () => serializeListsForMedical(cloudLists),
    [cloudLists],
  );

  const pushPharmacySyncToMedical = useCallback(() => {
    postToMedical({
      type: 'huda-pharmacy-sync',
      customer: customerRecord
        ? {
            name: customerRecord.name,
            phone: customerRecord.phone,
            email: customerRecord.email,
            cashbackBalance: Number(customerRecord.cashbackBalance || 0),
            totalCashbackEarned: Number(customerRecord.totalCashbackEarned || 0),
            totalCashbackRedeemed: Number(customerRecord.totalCashbackRedeemed || 0),
            lastCashbackNote: customerRecord.lastCashbackNote || '',
          }
        : null,
      orders: syncedOrdersForMedical,
      addresses: syncedAddressesForMedical,
      lists: syncedListsForMedical,
    });
  }, [
    postToMedical,
    customerRecord,
    syncedOrdersForMedical,
    syncedAddressesForMedical,
    syncedListsForMedical,
  ]);

  useEffect(() => {
    pushPharmacySyncToMedical();
  }, [pushPharmacySyncToMedical]);

  const handleSignIn = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const signedInUser = cred.user;
      if (signedInUser) {
        const currentProfile = loadHudaProfile();
        saveHudaProfile({
          ...currentProfile,
          name: currentProfile.name || (signedInUser.displayName || '').slice(0, 40),
          email: signedInUser.email || currentProfile.email,
          photo: signedInUser.photoURL || currentProfile.photo,
        });
        postToMedical({ type: 'huda-profile-updated' });
      }
      notify('Signed in successfully.');
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const msg = err instanceof Error ? err.message : '';
      if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
        return;
      }
      if (code === 'auth/popup-blocked') {
        notify('Pop-up blocked. Allow pop-ups or open this link in Chrome/Safari to sign in.');
      } else if (code === 'auth/network-request-failed') {
        notify('Network issue while signing in. Check your connection and try again.');
      } else if (code === 'auth/unauthorized-domain' || code === 'auth/operation-not-supported-in-this-environment') {
        notify('Open this page directly in Chrome or Safari to sign in with Google.');
      } else {
        notify('Could not sign in with Google. Please try again.');
      }
    }
  }, [notify, postToMedical]);

  const navigateTo = useCallback(
    (nextHub: HubTab, nextView: AppView = 'order', mode: 'push' | 'replace' = 'push') => {
      setActiveHub(nextHub);
      setHeaderHidden(false);
      if (nextHub === 'print') {
        setView(nextView);
      }
      if (typeof window !== 'undefined') {
        const nextPath = buildRoutePath(nextHub, nextView);
        const currentPath = `${window.location.pathname}${window.location.search}`;
        if (currentPath !== nextPath) {
          if (mode === 'replace') {
            window.history.replaceState({}, '', nextPath);
          } else {
            window.history.pushState({}, '', nextPath);
          }
        }
      }
    },
    [],
  );

  // Sync URL on browser back/forward
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      const next = parseLocationRoute(window.location.pathname, window.location.search);
      setActiveHub(next.hub);
      setView(next.view);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Normalize root "/" or legacy "?view=" URLs to clean paths on initial load (preserving ?shop= QR params)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const basePath = buildRoutePath(activeHub, view);
    const params = new URLSearchParams(window.location.search);
    const shopParam = params.get('shop');
    const nextPath = shopParam ? `${basePath}?shop=${encodeURIComponent(shopParam)}` : basePath;
    const current = `${window.location.pathname}${window.location.search}`;
    if (window.location.pathname === '/' || window.location.search.includes('view=')) {
      if (current !== nextPath) {
        window.history.replaceState({}, '', nextPath);
      }
    }
    // Run once on mount to normalize landing URL
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
    saveUniversalAuthMirror(null);
    postToMedical({ type: 'huda-auth-state', user: null });
    notify('Signed out.');
  }, [notify, postToMedical]);

  const handleLocationChanged = useCallback(() => {
    setLocSummary(getActiveLocationSummary());
    postToMedical({ type: 'huda-location-sync' });
    if (user && user.emailVerified) {
      void syncCustomerDataToCloud({ user, addresses: loadAddressStore().list });
    }
  }, [postToMedical, user]);

  // Listen for auth, location, Rx upload, order, or cloud-sync updates from Medical iframe or sibling tabs
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onMessage = (event: MessageEvent) => {
      const orig = window.location.origin;
      if ((orig && orig !== 'null' && event.origin !== orig) || !event.data || typeof event.data !== 'object') {
        return;
      }
      const data = event.data as {
        type?: string;
        dir?: 'up' | 'down';
        mode?: 'standalone' | 'attach-cart';
        order?: PharmacyOrderSubmitPayload;
        orderId?: string;
        profile?: Partial<HudaProfile>;
        addresses?: HudaAddress[];
        lists?: MedicalMedList[];
        refills?: unknown[];
      };
      if (data.type === 'huda-auth-signin') {
        void handleSignIn();
      } else if (data.type === 'huda-auth-signout') {
        void handleSignOut();
      } else if (data.type === 'huda-open-location') {
        setLocationModalOpen(true);
      } else if (data.type === 'huda-location-updated') {
        setLocSummary(getActiveLocationSummary());
      } else if (data.type === 'huda-open-rx-upload') {
        setRxUploadModal({
          open: true,
          mode: data.mode === 'attach-cart' ? 'attach-cart' : 'standalone',
        });
      } else if (data.type === 'huda-submit-pharmacy-order' && data.order) {
        if (!user || !user.emailVerified) {
          postToMedical({
            type: 'huda-pharmacy-order-saved',
            ok: false,
            error: 'Sign in with Google first to place your order in the app.',
          });
          void handleSignIn();
          return;
        }
        void createPharmacyOrder({ user, payload: data.order })
          .then((res) => {
            postToMedical({
              type: 'huda-pharmacy-order-saved',
              ok: true,
              orderId: res.orderId,
              orderNumber: res.orderNumber,
            });
            notify(`Order #${res.orderNumber} sent to Huda Medicals.`);
          })
          .catch((err) => {
            postToMedical({
              type: 'huda-pharmacy-order-saved',
              ok: false,
              error: err instanceof Error ? err.message : 'Could not save order.',
            });
          });
      } else if (data.type === 'huda-cancel-pharmacy-order' && data.orderId) {
        if (!user || !user.emailVerified) return;
        void cancelPharmacyOrderInCloud(data.orderId)
          .then(() => {
            notify('Pending order cancelled.');
          })
          .catch(() => {
            notify('Only pending orders can be cancelled.');
          });
      } else if (data.type === 'huda-customer-sync-push') {
        if (!user || !user.emailVerified) return;
        void syncCustomerDataToCloud({
          user,
          profile: data.profile,
          addresses: data.addresses,
          lists: data.lists,
        });
      } else if (data.type === 'huda-refills-updated' && Array.isArray(data.refills)) {
        try {
          window.localStorage.setItem('huda_refills_v1', JSON.stringify(data.refills));
        } catch {
          // ignore storage errors
        }
      } else if (data.type === 'huda-scroll-dir' && activeHub === 'medical') {
        if (data.dir === 'up') {
          setHeaderHidden(false);
        } else if (data.dir === 'down' && !anyOverlayOpen) {
          setHeaderHidden(true);
        }
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === ADDR_STORAGE_KEY || event.key === null) {
        setLocSummary(getActiveLocationSummary());
      }
    };
    window.addEventListener('message', onMessage);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('storage', onStorage);
    };
  }, [handleSignIn, handleSignOut, user, postToMedical, notify, activeHub, anyOverlayOpen]);

  // Measure header height so hiding collapses cleanly with zero dead gap
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const measure = () => {
      const h = el.offsetHeight;
      if (h > 0) setHeaderHeight(h);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [activeHub, view]);

  // Always show header when an overlay/menu is open or when switching tabs
  useEffect(() => {
    if (anyOverlayOpen) setHeaderHidden(false);
  }, [anyOverlayOpen]);

  useEffect(() => {
    setHeaderHidden(false);
  }, [activeHub, view]);

  // Smoothly hide header on scroll down for non-medical tabs
  useEffect(() => {
    if (activeHub === 'medical') return;
    const el = scrollContainerRef.current;
    if (!el) return;
    let lastY = el.scrollTop;
    const onScroll = () => {
      const y = el.scrollTop;
      const dy = y - lastY;
      if (y <= 24) {
        setHeaderHidden(false);
        lastY = y;
      } else if (dy < -8) {
        setHeaderHidden(false);
        lastY = y;
      } else if (dy > 8 && y > 48 && !anyOverlayOpen) {
        setHeaderHidden(true);
        lastY = y;
      } else if (Math.abs(dy) > 25) {
        lastY = y;
      }
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [activeHub, anyOverlayOpen]);

  const handleUpdateJobStatus = async (job: PrintJob, nextStatus: JobStatus) => {
    const jobRef = doc(db, 'shops', DEFAULT_SHOP_ID, 'jobs', job.jobId);
    try {
      await updateDoc(jobRef, {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      notify(`${job.tokenNumber} marked ${nextStatus}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `shops/${DEFAULT_SHOP_ID}/jobs/${job.jobId}`);
    }
  };

  const handleTogglePayment = async (job: PrintJob) => {
    const nextPayment = job.paymentStatus === 'paid' ? 'unpaid' : 'paid';
    const jobRef = doc(db, 'shops', DEFAULT_SHOP_ID, 'jobs', job.jobId);
    try {
      await updateDoc(jobRef, {
        paymentStatus: nextPayment,
        updatedAt: serverTimestamp(),
      });
      notify(`${job.tokenNumber} marked ${nextPayment}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `shops/${DEFAULT_SHOP_ID}/jobs/${job.jobId}`);
    }
  };

  const handleDeleteJob = async (job: PrintJob) => {
    const jobRef = doc(db, 'shops', DEFAULT_SHOP_ID, 'jobs', job.jobId);
    try {
      await deleteDoc(jobRef);
      if (job.fileId && auth.currentUser) {
        void auth.currentUser.getIdToken().then((token) =>
          fetch(`/api/files/${encodeURIComponent(job.fileId)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          }),
        ).catch(() => {
          // Non-blocking cleanup
        });
      }
      if (previewJob?.jobId === job.jobId) setPreviewJob(null);
      notify(`Deleted ${job.tokenNumber}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `shops/${DEFAULT_SHOP_ID}/jobs/${job.jobId}`);
    }
  };

  const navItems: { id: AppView; label: string }[] = [
    { id: 'order', label: 'Order Print' },
    { id: 'my-jobs', label: 'My Jobs' },
    { id: 'queue', label: 'Shop Queue' },
    { id: 'poster', label: 'QR Poster' },
  ];

  const handleNavClick = (next: AppView) => {
    navigateTo('print', next);
  };

  const medicalBuildTag = typeof __HUDA_BUILD_ID__ !== 'undefined' ? __HUDA_BUILD_ID__ : '1';
  const LOCAL_MEDICAL_PATH = `/medical/index.html?v=${encodeURIComponent(medicalBuildTag)}`;

  const loadHubUpdates = useCallback(async () => {
    setHubUpdatesLoading(true);
    setHubUpdatesError(false);
    try {
      const res = await fetch('/medical/updates.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error('bad status');
      const data = (await res.json()) as { updates?: unknown };
      setHubUpdates(cleanUpdates(data?.updates));
    } catch {
      setHubUpdatesError(true);
    } finally {
      setHubUpdatesLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHubUpdates();
  }, [loadHubUpdates]);

  const handleOpenNotifications = useCallback(() => {
    setMedicalMenuOpen(false);
    setHubDropdownOpen(false);
    setProfileMenuOpen(false);
    setNotifOpen((prev) => {
      const next = !prev;
      if (next && activeHub === 'medical') {
        const ids = hubUpdates.map((u) => u.id);
        if (ids.length > 0) {
          saveSeenNotifIds(ids);
          setSeenNotifIds(ids);
        }
      }
      return next;
    });
  }, [activeHub, hubUpdates]);

  const readyPrintJobCount = useMemo(
    () => myJobs.filter((j) => j.status === 'ready').length,
    [myJobs],
  );

  const activePrintJobsCount = useMemo(
    () => myJobs.filter((j) => j.status !== 'completed' && j.status !== 'cancelled').length,
    [myJobs],
  );

  const pendingPharmacyOrdersCount = useMemo(
    () => myPharmacyOrders.filter((o) => o.status === 'pending').length,
    [myPharmacyOrders],
  );

  const hasUnreadNotifs = useMemo(() => {
    if (activeHub === 'medical') {
      return hubUpdates.some((u) => !seenNotifIds.includes(u.id));
    }
    if (activeHub === 'print') {
      return readyPrintJobCount > 0;
    }
    return false;
  }, [activeHub, hubUpdates, seenNotifIds, readyPrintJobCount]);

  const handleSelectHub = (hub: HubTab) => {
    navigateTo(hub, hub === 'print' ? view : 'order');
    setMedicalMenuOpen(false);
    setHubDropdownOpen(false);
    setProfileMenuOpen(false);
    setNotifOpen(false);
    setHeaderHidden(false);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  };

  useEffect(() => {
    applyRootTextSize(loadHudaPrefs().textSize);
  }, []);

  const handleOpenMedicalSection = useCallback(
    (section: 'orders' | 'fav') => {
      if (activeHub !== 'medical') {
        navigateTo('medical', 'order');
        setTimeout(() => {
          postToMedical({ type: 'huda-open-medical-section', section });
        }, 450);
      } else {
        postToMedical({ type: 'huda-open-medical-section', section });
      }
    },
    [activeHub, navigateTo, postToMedical],
  );

  const handleReorderRefill = useCallback(
    (items: Array<{ name: string; qty: number; pack?: string; shopId?: string; p?: number }>) => {
      if (!items.length) return;
      const send = () => {
        postToMedical({ type: 'huda-add-items-to-cart', items, openCart: true });
      };
      if (activeHub !== 'medical') {
        navigateTo('medical', 'order');
        setTimeout(send, 450);
      } else {
        send();
      }
    },
    [activeHub, navigateTo, postToMedical],
  );

  const hubAccentBorder =
    activeHub === 'medical'
      ? 'border-[#0F8B8D]'
      : activeHub === 'groceries'
        ? 'border-[#ea580c]'
        : activeHub === 'lab'
          ? 'border-[#2563eb]'
          : activeHub === 'food'
            ? 'border-[#e11d48]'
            : activeHub === 'parcel'
              ? 'border-[#7c3aed]'
              : activeHub === 'cab'
                ? 'border-[#059669]'
                : activeHub === 'partner'
                  ? 'border-[#5eead4]'
                  : 'border-[#facc15]';

  const activeTabBadge: Record<HubTab, { label: string; badgeClass: string }> = {
    medical: { label: 'Medicals', badgeClass: 'bg-[#0F8B8D] text-white' },
    lab: { label: 'Lab Tests', badgeClass: 'bg-[#2563eb] text-white' },
    groceries: { label: 'Instamart', badgeClass: 'bg-[#ea580c] text-white' },
    food: { label: 'Food', badgeClass: 'bg-[#e11d48] text-white' },
    parcel: { label: 'Courier', badgeClass: 'bg-[#7c3aed] text-white' },
    cab: { label: 'Taxi', badgeClass: 'bg-[#059669] text-white' },
    print: { label: 'Printing', badgeClass: 'bg-[#facc15] text-[#111111]' },
    partner: { label: 'Partners', badgeClass: 'bg-[#063A3D] text-[#facc15]' },
  };

  const activeTabInfo = activeTabBadge[activeHub];
  const firstName = user?.displayName?.trim().split(/\s+/)[0] || user?.email?.split('@')[0] || '';

  const isHeaderHidden = headerHidden && !anyOverlayOpen;

  return (
    <div className="h-[100dvh] print:h-auto flex flex-col overflow-hidden print:overflow-visible bg-[#f7f6f2] text-[#111111]">
      {/* Redesigned Unified Huda Brand Header */}
      <header
        ref={headerRef}
        style={{
          marginTop: isHeaderHidden ? -headerHeight : 0,
          transform: isHeaderHidden ? 'translateY(-100%)' : 'translateY(0)',
          opacity: isHeaderHidden ? 0 : 1,
        }}
        className={`no-print relative z-40 shrink-0 shadow-sm border-b-2 transition-[margin-top,transform,opacity] duration-200 ease-out will-change-[transform,margin-top] ${
          isHeaderHidden ? 'pointer-events-none' : ''
        } ${hubAccentBorder}`}
      >
        {/* Unified Responsive Top Bar: compact dropdown on mobile, single-row e-commerce nav on md+ */}
        <div className="bg-white text-[#111111] border-b border-neutral-200">
          <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-2 md:gap-6">
            {/* Left Zone: Huda logo (taps open ShopInfoMenu) + mobile-only section dropdown */}
            <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setHubDropdownOpen(false);
                  setProfileMenuOpen(false);
                  setNotifOpen(false);
                  setMedicalMenuOpen((prev) => !prev);
                }}
                aria-expanded={medicalMenuOpen}
                aria-haspopup="dialog"
                className="pl-0 pr-1 py-1 leading-none whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-90 active:scale-[0.98] flex items-center bg-transparent border-0"
                title="Huda — About, Partners & Contact"
              >
                <span className="sm:hidden">
                  <HudaLogo compact />
                </span>
                <span className="hidden sm:inline-flex">
                  <HudaLogo />
                </span>
              </button>

              {/* Mobile-only active sub-section dropdown (section info tucked inside menu to prevent crowding) */}
              <div className="flex items-center shrink-0 md:hidden">
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setMedicalMenuOpen(false);
                      setProfileMenuOpen(false);
                      setNotifOpen(false);
                      setSectionInfoTab(null);
                      setHubDropdownOpen((prev) => !prev);
                    }}
                    aria-expanded={hubDropdownOpen}
                    aria-haspopup="menu"
                    title="Switch section"
                    className={`inline-flex items-center gap-1 overflow-hidden whitespace-nowrap shrink-0 rounded-md font-bold text-xs transition-colors duration-150 cursor-pointer ${
                      activeTabInfo.badgeClass
                    } px-2.5 py-1.5`}
                  >
                    <span>{activeTabInfo.label}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                        hubDropdownOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  <HubDropdownMenu
                    open={hubDropdownOpen}
                    activeHub={activeHub}
                    onClose={() => setHubDropdownOpen(false)}
                    onSelectHub={handleSelectHub}
                    onOpenSectionInfo={(hub) => {
                      setMedicalMenuOpen(false);
                      setHubDropdownOpen(false);
                      setProfileMenuOpen(false);
                      setNotifOpen(false);
                      setSectionInfoTab(hub);
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Center Zone (Desktop md+): clean single-line section links with right-side info button */}
            <nav
              aria-label="Huda services"
              className="hidden md:flex items-center gap-0.5 lg:gap-1 min-w-0 overflow-x-auto"
            >
              {(
                [
                  { id: 'medical', label: 'Medicals', active: 'text-[#0B5B5D] border-[#0F8B8D] bg-teal-50/60 font-bold', idle: 'text-neutral-700 border-transparent hover:text-[#111111] hover:bg-neutral-100' },
                  { id: 'lab', label: 'Lab Tests', active: 'text-blue-700 border-[#2563eb] bg-blue-50/60 font-bold', idle: 'text-neutral-700 border-transparent hover:text-[#111111] hover:bg-neutral-100' },
                  { id: 'groceries', label: 'Instamart', active: 'text-orange-700 border-[#ea580c] bg-orange-50/60 font-bold', idle: 'text-neutral-700 border-transparent hover:text-[#111111] hover:bg-neutral-100' },
                  { id: 'food', label: 'Food', active: 'text-rose-700 border-[#e11d48] bg-rose-50/60 font-bold', idle: 'text-neutral-700 border-transparent hover:text-[#111111] hover:bg-neutral-100' },
                  { id: 'parcel', label: 'Courier', active: 'text-violet-700 border-[#7c3aed] bg-violet-50/60 font-bold', idle: 'text-neutral-700 border-transparent hover:text-[#111111] hover:bg-neutral-100' },
                  { id: 'cab', label: 'Taxi', active: 'text-emerald-700 border-[#059669] bg-emerald-50/60 font-bold', idle: 'text-neutral-700 border-transparent hover:text-[#111111] hover:bg-neutral-100' },
                  { id: 'print', label: 'Printing', active: 'text-amber-800 border-[#ca8a04] bg-amber-50/60 font-bold', idle: 'text-neutral-700 border-transparent hover:text-[#111111] hover:bg-neutral-100' },
                ] as { id: InfoSectionTab; label: string; active: string; idle: string }[]
              ).map((item) => {
                const isActive = activeHub === item.id;
                return (
                  <div
                    key={item.id}
                    className={`flex items-center shrink-0 rounded-t-md border-b-2 transition-colors duration-150 ${
                      isActive ? item.active : item.idle
                    }`}
                  >
                    <button
                      type="button"
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => handleSelectHub(item.id)}
                      className="pl-2.5 lg:pl-3 pr-1 py-2 text-xs lg:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {item.label}
                    </button>
                    <button
                      type="button"
                      aria-label={`${item.label} info`}
                      title={`${item.label} info`}
                      onClick={() => {
                        setMedicalMenuOpen(false);
                        setHubDropdownOpen(false);
                        setProfileMenuOpen(false);
                        setSectionInfoTab(item.id);
                      }}
                      className={`pr-2 pl-1 py-2 flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                        isActive
                          ? 'text-current opacity-75 hover:opacity-100'
                          : 'text-neutral-400 hover:text-neutral-900'
                      }`}
                    >
                      <Info className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </nav>

            {/* Right Zone: Owner Orders Portal (sm+), Location, Notifications + Single Profile button */}
            <div className="flex items-center gap-1 sm:gap-2 lg:gap-2.5 shrink-0">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setMedicalMenuOpen(false);
                    setHubDropdownOpen(false);
                    setProfileMenuOpen(false);
                    setNotifOpen(false);
                    setPharmacyPortalOpen(true);
                  }}
                  title="Open Medicals Orders & Cashback Portal"
                  aria-label="Open Medicals Orders & Cashback Portal"
                  className="hidden sm:flex h-9 px-2.5 lg:px-3 rounded-full bg-[#facc15] text-[#111111] hover:bg-[#eab308] font-bold text-xs items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                >
                  <ClipboardList className="w-4 h-4 shrink-0" />
                  <span>Orders</span>
                  {ownerPharmacyOrders.filter((o) => o.status === 'pending').length > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#111111] text-[#facc15] text-[10px] leading-none font-extrabold tabular-nums">
                      {ownerPharmacyOrders.filter((o) => o.status === 'pending').length}
                    </span>
                  )}
                </button>
              )}

              {/* Location Button: clean icon on mobile/tablet, inline trigger on lg+ */}
              <button
                type="button"
                onClick={() => {
                  setMedicalMenuOpen(false);
                  setHubDropdownOpen(false);
                  setProfileMenuOpen(false);
                  setNotifOpen(false);
                  setLocationModalOpen(true);
                }}
                aria-label={`Delivery location: ${locSummary.title}. Tap to change`}
                title={`Deliver to: ${locSummary.title}`}
                className="h-9 w-9 lg:w-auto lg:px-3 rounded-full lg:rounded-xl bg-transparent lg:bg-neutral-100 border border-transparent lg:border-neutral-300 hover:bg-neutral-100 lg:hover:bg-neutral-200 flex items-center justify-center lg:justify-start gap-2 shrink-0 transition-colors duration-150 cursor-pointer max-w-[210px]"
              >
                <MapPin className="w-[19px] h-[19px] lg:w-4 lg:h-4 text-[#0F8B8D] shrink-0" />
                <span className="hidden lg:inline text-xs font-semibold text-neutral-800 truncate">
                  {locSummary.title}
                </span>
                <ChevronDown className="hidden lg:inline w-3.5 h-3.5 text-neutral-500 shrink-0" />
              </button>

              {/* Top-Right Notifications Bell Button */}
              <button
                type="button"
                onClick={handleOpenNotifications}
                aria-expanded={notifOpen}
                aria-haspopup="dialog"
                aria-label={hasUnreadNotifs ? 'Notifications (new updates available)' : 'Notifications'}
                title="Updates & notifications"
                className="relative h-9 w-9 rounded-full bg-transparent lg:bg-neutral-100 border border-transparent lg:border-neutral-300 hover:bg-neutral-100 lg:hover:bg-neutral-200 flex items-center justify-center shrink-0 transition-colors duration-150 cursor-pointer text-neutral-700"
              >
                <Bell className="w-[19px] h-[19px] lg:w-4 lg:h-4" />
                {hasUnreadNotifs && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#c1272d] ring-2 ring-white"
                  />
                )}
              </button>

              {/* Top-Right Single Profile Button: clean avatar on mobile, avatar + name/Sign in on lg+ */}
              <button
                type="button"
                onClick={() => {
                  setMedicalMenuOpen(false);
                  setHubDropdownOpen(false);
                  setNotifOpen(false);
                  setProfileMenuOpen((prev) => !prev);
                }}
                aria-expanded={profileMenuOpen}
                aria-haspopup="dialog"
                aria-label={user ? `Profile menu for ${firstName || 'account'}` : 'Account menu'}
                title={user ? (firstName || 'Profile') : 'Sign in / Profile'}
                className="h-9 w-9 lg:w-auto lg:pl-1.5 lg:pr-3 rounded-full bg-transparent lg:bg-neutral-100 border border-transparent lg:border-neutral-300 hover:bg-neutral-100 lg:hover:bg-neutral-200 flex items-center justify-center gap-2 shrink-0 transition-colors duration-150 cursor-pointer"
              >
                <span className="w-7 h-7 lg:w-6 lg:h-6 rounded-full flex items-center justify-center overflow-hidden shrink-0">
                  {user ? (
                    user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="w-full h-full bg-[#0F8B8D] text-white text-xs font-bold flex items-center justify-center">
                        {(firstName || 'U').charAt(0).toUpperCase()}
                      </span>
                    )
                  ) : (
                    <UserIcon className="w-4 h-4 text-neutral-700" />
                  )}
                </span>
                <span className="hidden lg:inline text-xs font-semibold text-neutral-800 whitespace-nowrap max-w-[100px] truncate">
                  {user ? (firstName || 'Profile') : 'Sign in'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Row 2: Print Desk Sub-Tabs (only shown inside Print Desk) */}
        {activeHub === 'print' && (
          <nav
            className="bg-white border-t border-neutral-200"
            aria-label="Print Desk navigation"
          >
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-5 sm:gap-7 overflow-x-auto">
              {navItems.map((item) => {
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`py-2.5 text-xs sm:text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                      active
                        ? 'text-[#111111] font-bold border-[#facc15]'
                        : 'text-neutral-500 font-medium border-transparent hover:text-[#111111]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </header>

      {/* Main Content */}
      {activeHub === 'medical' ? (
        <main className="relative flex-1 min-h-0 w-full bg-white">
          <iframe
            ref={medicalIframeRef}
            src={LOCAL_MEDICAL_PATH}
            title="Huda Medicals"
            onLoad={() => {
              postToMedical({ type: 'huda-auth-state', user: toUniversalAuthUser(user) });
              postToMedical({ type: 'huda-location-sync' });
              pushPharmacySyncToMedical();
            }}
            className="absolute inset-0 w-full h-full border-0 bg-white"
          />
        </main>
      ) : (
        <div
          ref={scrollContainerRef}
          className="flex-1 min-h-0 overflow-y-auto print:overflow-visible flex flex-col"
        >
          {activeHub === 'print' && (
            <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-9">
              {view === 'order' && (
                <OrderView
                  shop={shop}
                  userUid={user?.uid || null}
                  userDisplayName={user?.displayName || ''}
                  onRequireSignIn={handleSignIn}
                  onJobCreated={(job) => {
                    setReceiptJob(job);
                    notify(`Order ${job.tokenNumber} sent to counter queue.`);
                  }}
                  onOpenPoster={() => handleNavClick('poster')}
                />
              )}

              {view === 'my-jobs' && (
                <MyJobsView
                  jobs={myJobs}
                  shop={shop}
                  loading={myJobsLoading}
                  userUid={user?.uid || null}
                  onRequireSignIn={handleSignIn}
                  onStartOrder={() => handleNavClick('order')}
                  onOpenReceipt={(job) => setReceiptJob(job)}
                  onCancelJob={(job) => handleUpdateJobStatus(job, 'cancelled')}
                />
              )}

              {view === 'queue' && (
                <ShopQueueView
                  jobs={queueJobs}
                  shop={shop}
                  loading={queueLoading}
                  userUid={user?.uid || null}
                  userEmail={user?.email || null}
                  isAdmin={isAdmin}
                  onRequireSignIn={handleSignIn}
                  onSelectJob={(job) => setPreviewJob(job)}
                  onUpdateStatus={handleUpdateJobStatus}
                  onTogglePayment={handleTogglePayment}
                  onDeleteJob={handleDeleteJob}
                  onOpenSettings={() => handleNavClick('poster')}
                  onNotify={notify}
                />
              )}

              {view === 'poster' && (
                <QrPosterView
                  shop={shop}
                  shopExists={shopExists}
                  userUid={user?.uid || null}
                  isAdmin={isAdmin}
                  onRequireSignIn={handleSignIn}
                  onShopUpdated={(next) => {
                    setShop(next);
                    setShopExists(true);
                  }}
                  onNotify={notify}
                  initialSection={posterSection}
                />
              )}
            </main>
          )}

          {activeHub === 'groceries' && (
            <GroceriesView
              onOpenLocation={() => setLocationModalOpen(true)}
              onGoToMedical={() => handleSelectHub('medical')}
              onGoToPrint={() => handleSelectHub('print')}
              onGoToPartner={() => handleSelectHub('partner')}
              onOpenCompliance={(tab) => setComplianceTab(tab)}
            />
          )}

          {activeHub === 'lab' && (
            <LabTestView
              onOpenLocation={() => setLocationModalOpen(true)}
              onGoToMedical={() => handleSelectHub('medical')}
              onGoToPrint={() => handleSelectHub('print')}
              onGoToPartner={() => handleSelectHub('partner')}
              onOpenCompliance={(tab) => setComplianceTab(tab)}
            />
          )}

          {activeHub === 'food' && (
            <FoodView
              onOpenLocation={() => setLocationModalOpen(true)}
              onGoToGroceries={() => handleSelectHub('groceries')}
              onGoToParcel={() => handleSelectHub('parcel')}
              onGoToPartner={() => handleSelectHub('partner')}
              onOpenCompliance={(tab) => setComplianceTab(tab)}
            />
          )}

          {activeHub === 'parcel' && (
            <ParcelView
              onOpenLocation={() => setLocationModalOpen(true)}
              onGoToCab={() => handleSelectHub('cab')}
              onGoToGroceries={() => handleSelectHub('groceries')}
              onGoToPartner={() => handleSelectHub('partner')}
              onOpenCompliance={(tab) => setComplianceTab(tab)}
            />
          )}

          {activeHub === 'cab' && (
            <CabView
              onOpenLocation={() => setLocationModalOpen(true)}
              onGoToParcel={() => handleSelectHub('parcel')}
              onGoToMedical={() => handleSelectHub('medical')}
              onGoToPartner={() => handleSelectHub('partner')}
              onOpenCompliance={(tab) => setComplianceTab(tab)}
            />
          )}

          {activeHub === 'partner' && (
            <PartnerPortalView
              userUid={user?.uid || null}
              userEmail={user?.email || null}
              userDisplayName={user?.displayName || ''}
              isAdmin={isAdmin}
              onRequireSignIn={handleSignIn}
              onNavigateHub={(hub) => handleSelectHub(hub)}
              onOpenAdminPartners={() => {
                setPosterSection('partners');
                navigateTo('print', 'poster');
              }}
              onOpenCompliance={(tab) => setComplianceTab(tab)}
              onNotify={notify}
            />
          )}

          {/* Quiet General Footer with Indian Law Compliance & Emergency Helpline */}
          <footer className="no-print border-t border-neutral-800 bg-[#111111] text-neutral-300 shrink-0">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-3 text-xs">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
                {activeHub === 'print' ? (
                  <>
                    <span>Huda Print Desk · {shop.address}</span>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="text-neutral-400">{shop.hours}</span>
                      {shop.phone && (
                        <>
                          <span aria-hidden="true" className="text-neutral-600">·</span>
                          <a
                            href={`tel:${shop.phone.replace(/[^0-9+]/g, '')}`}
                            className="text-white hover:text-[#facc15] font-medium tabular-nums"
                          >
                            {shop.phone}
                          </a>
                        </>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <span>Huda Local Hub · 109(52), St. Xavier St., Seven Wells, George Town, Chennai – 600001</span>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="text-neutral-400">Local directory · Hours &amp; billing vary by partner</span>
                      <span aria-hidden="true" className="text-neutral-600">·</span>
                      <a
                        href="tel:+919962269992"
                        className="text-white hover:text-[#facc15] font-medium tabular-nums"
                      >
                        +91 99622 69992
                      </a>
                    </div>
                  </>
                )}
              </div>

              <p className="text-[11px] text-neutral-400 leading-relaxed">
                <strong>Disclaimer:</strong> Huda is a local intermediary directory operating with a
                minimum platform rent / minimum service commission strictly to build, host, and
                maintain the app. All third-party partner products, food, lab tests, parcel
                deliveries, and rides are used at the customer&apos;s own care, inspection, and risk.
              </p>

              <div className="border-t border-neutral-800/90 pt-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11.5px] text-neutral-400">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <button
                    type="button"
                    onClick={() => setComplianceTab('terms')}
                    className="hover:text-white transition-colors cursor-pointer font-medium text-neutral-300"
                  >
                    Terms &amp; Intermediary Disclaimer
                  </button>
                  <span aria-hidden="true" className="text-neutral-700">·</span>
                  <button
                    type="button"
                    onClick={() => setComplianceTab('returns')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Returns &amp; MRP
                  </button>
                  <span aria-hidden="true" className="text-neutral-700">·</span>
                  <button
                    type="button"
                    onClick={() => setComplianceTab('privacy')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Privacy (DPDP)
                  </button>
                  <span aria-hidden="true" className="text-neutral-700">·</span>
                  <button
                    type="button"
                    onClick={() => setComplianceTab('services')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Services &amp; Safety
                  </button>
                  <span aria-hidden="true" className="text-neutral-700">·</span>
                  <button
                    type="button"
                    onClick={() => setComplianceTab('grievance')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Grievance &amp; Contact
                  </button>
                  <span aria-hidden="true" className="text-neutral-700">·</span>
                  <button
                    type="button"
                    onClick={() => handleSelectHub('partner')}
                    className="text-[#facc15] hover:underline transition-colors cursor-pointer font-medium"
                  >
                    Partner / Driver Sign In
                  </button>
                </div>

                <span className="text-neutral-300 tabular-nums shrink-0">
                  Emergency:{' '}
                  <a href="tel:108" className="text-white hover:text-[#facc15] font-semibold">
                    108
                  </a>{' '}
                  /{' '}
                  <a href="tel:112" className="text-white hover:text-[#facc15] font-semibold">
                    112
                  </a>
                </span>
              </div>
            </div>
          </footer>
        </div>
      )}

      {/* Modals */}
      {receiptJob && (
        <JobReceiptModal
          job={receiptJob}
          shop={shop}
          onClose={() => setReceiptJob(null)}
          onTrackJobs={
            view === 'order'
              ? () => {
                  setReceiptJob(null);
                  handleNavClick('my-jobs');
                }
              : undefined
          }
        />
      )}

      {previewJob && (
        <PrintPreviewModal
          job={previewJob}
          shop={shop}
          isAdmin={isAdmin}
          onClose={() => setPreviewJob(null)}
          onUpdateStatus={handleUpdateJobStatus}
          onTogglePayment={handleTogglePayment}
        />
      )}

      <LocationModal
        open={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
        onLocationUpdated={handleLocationChanged}
      />

      <ShopInfoMenu
        open={medicalMenuOpen}
        onClose={() => setMedicalMenuOpen(false)}
        onOpenCompliance={(tab) => setComplianceTab(tab)}
        onOpenPartners={() => {
          setPosterSection('partners');
          navigateTo('print', 'poster');
        }}
        onOpenPartnerPortal={() => handleSelectHub('partner')}
        isAdmin={isAdmin}
        onOpenPharmacyOrders={() => setPharmacyPortalOpen(true)}
      />

      <ProfileDrawer
        open={profileMenuOpen}
        activeHub={activeHub}
        onClose={() => setProfileMenuOpen(false)}
        user={
          user
            ? {
                displayName: user.displayName,
                email: user.email,
                photoURL: user.photoURL,
              }
            : null
        }
        printJobCount={myJobs.length}
        readyPrintJobCount={readyPrintJobCount}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        onOpenLocation={() => setLocationModalOpen(true)}
        onOpenPrintJobs={() => navigateTo('print', 'my-jobs')}
        onOpenPrintOrder={() => navigateTo('print', 'order')}
        onOpenPrintQueue={() => navigateTo('print', 'queue')}
        onOpenMedicalSection={handleOpenMedicalSection}
        onProfileChanged={(nextProfile) => {
          postToMedical({ type: 'huda-profile-updated' });
          if (user && user.emailVerified) {
            void syncCustomerDataToCloud({ user, profile: nextProfile });
          }
        }}
        onPrefsChanged={(nextPrefs) => {
          postToMedical({ type: 'huda-prefs-updated', prefs: nextPrefs });
        }}
        onLocalDataCleared={() => {
          setLocSummary(getActiveLocationSummary());
          postToMedical({ type: 'huda-location-sync' });
          postToMedical({ type: 'huda-profile-updated' });
        }}
        onNotify={notify}
        isInstalled={pwa.isInstalled}
        isIOS={pwa.isIOS}
        canNativeInstall={pwa.canNativeInstall}
        onInstallApp={pwa.install}
        onOpenCompliance={(tab) => setComplianceTab(tab)}
        onOpenPartnerPortal={() => handleSelectHub('partner')}
        customerRecord={customerRecord}
        pharmacyOrderCount={myPharmacyOrders.length}
        pharmacyOrders={myPharmacyOrders}
        onReorderRefill={handleReorderRefill}
        isAdmin={isAdmin}
        onOpenPharmacyOrders={() => setPharmacyPortalOpen(true)}
      />

      <NotificationsModal
        open={notifOpen}
        activeHub={activeHub}
        updates={hubUpdates}
        loading={hubUpdatesLoading}
        error={hubUpdatesError}
        seenIds={seenNotifIds}
        readyPrintJobsCount={readyPrintJobCount}
        activePrintJobsCount={activePrintJobsCount}
        pendingPharmacyOrdersCount={pendingPharmacyOrdersCount}
        onRetry={() => void loadHubUpdates()}
        onClose={() => setNotifOpen(false)}
        onOpenPharmacy={() => handleSelectHub('medical')}
        onOpenPrintJobs={() => navigateTo('print', 'my-jobs')}
      />

      <RxUploadModal
        open={rxUploadModal.open}
        mode={rxUploadModal.mode}
        user={user}
        onClose={() => setRxUploadModal((prev) => ({ ...prev, open: false }))}
        onRequireSignIn={() => void handleSignIn()}
        onAttached={(rxFileId, rxFileName) => {
          postToMedical({ type: 'huda-rx-attached', rxFileId, rxFileName });
          notify('Prescription photo attached to cart.');
        }}
        onStandaloneOrderCreated={() => {
          handleOpenMedicalSection('orders');
        }}
        onNotify={notify}
      />

      <PharmacyOrdersView
        open={pharmacyPortalOpen}
        onClose={() => setPharmacyPortalOpen(false)}
        orders={ownerPharmacyOrders}
        customers={ownerCustomers}
        loading={ownerPharmacyLoading}
        isAdmin={isAdmin}
        onNotify={notify}
      />

      <ComplianceModal
        openTab={complianceTab}
        onChangeTab={(tab) => setComplianceTab(tab)}
        onClose={() => setComplianceTab(null)}
        onOpenProfile={() => setProfileMenuOpen(true)}
      />

      <SectionInfoModal
        openHub={sectionInfoTab}
        shop={shop}
        onClose={() => setSectionInfoTab(null)}
        onOpenCompliance={(tab) => setComplianceTab(tab)}
        onOpenPartnerPortal={() => handleSelectHub('partner')}
      />

      <OfflineIndicator isOnline={pwa.isOnline} />

      <SignInPromptModal
        open={isSignInPromptOpen}
        onSignIn={() => void handleSignIn()}
        onDismiss={() => {
          setSignInPromptDismissed(true);
          try {
            window.sessionStorage.setItem('huda_signin_prompt_dismissed_v1', '1');
          } catch {
            // ignore
          }
        }}
        onOpenPartnerPortal={() => handleSelectHub('partner')}
      />

      <InstallAppModal
        open={isInstallPromptOpen}
        isIOS={pwa.isIOS}
        canNativeInstall={pwa.canNativeInstall}
        onInstall={pwa.install}
        onDismiss={() => {
          setInstallPromptDismissed(true);
          try {
            window.sessionStorage.setItem('huda_install_prompt_dismissed_v1', '1');
          } catch {
            // ignore
          }
        }}
      />

      {/* Subtle Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="no-print fixed bottom-5 right-5 z-50 bg-[#111111] text-[#facc15] border border-[#facc15]/40 text-xs font-semibold px-4 py-2.5 rounded-lg shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PrintDeskApp />
    </ErrorBoundary>
  );
}
