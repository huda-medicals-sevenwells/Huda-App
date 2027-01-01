import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, Info, MapPin, User as UserIcon } from 'lucide-react';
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
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import {
  DEFAULT_SHOP_CONFIG,
  DEFAULT_SHOP_ID,
  OWNER_EMAIL,
  type AppView,
  type JobStatus,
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
import { ProfileDrawer } from './components/ProfileDrawer';
import { WelcomePromptBanner } from './components/WelcomePromptBanner';
import { OfflineIndicator } from './components/OfflineIndicator';
import { GroceriesView } from './components/GroceriesView';
import { LabTestView } from './components/LabTestView';
import { FoodView } from './components/FoodView';
import { ParcelView } from './components/ParcelView';
import { CabView } from './components/CabView';
import { PartnerPortalView } from './components/PartnerPortalView';
import { ComplianceModal, type ComplianceTab } from './components/ComplianceModal';
import { usePWAInstall } from './hooks/usePWAInstall';
import { applyRootTextSize, loadHudaPrefs, loadHudaProfile, saveHudaProfile } from './lib/profile';

import {
  ADDR_STORAGE_KEY,
  getActiveLocationSummary,
  saveUniversalAuthMirror,
  type UniversalAuthUser,
} from './lib/location';
import {
  buildRoutePath,
  parseLocationRoute,
  type HubTab,
} from './lib/routes';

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
  const [complianceTab, setComplianceTab] = useState<ComplianceTab | null>(null);
  const [sectionInfoTab, setSectionInfoTab] = useState<InfoSectionTab | null>(null);
  const [posterSection, setPosterSection] = useState<'shop' | 'partners'>('shop');
  const [locSummary, setLocSummary] = useState(() => getActiveLocationSummary());
  const [toast, setToast] = useState<string>('');
  const [welcomeDismissed, setWelcomeDismissed] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.sessionStorage.getItem('huda_welcome_dismissed_v1') === '1';
    } catch {
      return false;
    }
  });
  const pwa = usePWAInstall();

  const medicalIframeRef = useRef<HTMLIFrameElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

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
  }, [postToMedical]);

  // Listen for auth, location, or scroll updates from Medical iframe or sibling tabs
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onMessage = (event: MessageEvent) => {
      const orig = window.location.origin;
      if ((orig && orig !== 'null' && event.origin !== orig) || !event.data || typeof event.data !== 'object') {
        return;
      }
      const data = event.data as { type?: string; dir?: 'up' | 'down' };
      if (data.type === 'huda-auth-signin') {
        void handleSignIn();
      } else if (data.type === 'huda-auth-signout') {
        void handleSignOut();
      } else if (data.type === 'huda-open-location') {
        setLocationModalOpen(true);
      } else if (data.type === 'huda-location-updated') {
        setLocSummary(getActiveLocationSummary());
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
  }, [handleSignIn, handleSignOut]);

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

  const handleSelectHub = (hub: HubTab) => {
    navigateTo(hub, hub === 'print' ? view : 'order');
    setMedicalMenuOpen(false);
    setHubDropdownOpen(false);
    setProfileMenuOpen(false);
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
    medical: { label: 'Medical', badgeClass: 'bg-[#0F8B8D] text-white' },
    lab: { label: 'Lab Test', badgeClass: 'bg-[#2563eb] text-white' },
    groceries: { label: 'Groceries', badgeClass: 'bg-[#ea580c] text-white' },
    food: { label: 'Food', badgeClass: 'bg-[#e11d48] text-white' },
    parcel: { label: 'Parcel', badgeClass: 'bg-[#7c3aed] text-white' },
    cab: { label: 'Cab & Auto', badgeClass: 'bg-[#059669] text-white' },
    print: { label: 'Print Desk', badgeClass: 'bg-[#facc15] text-[#111111]' },
    partner: { label: 'Partner', badgeClass: 'bg-[#063A3D] text-[#facc15]' },
  };

  const activeTabInfo = activeTabBadge[activeHub];
  const firstName = user?.displayName?.trim().split(/\s+/)[0] || user?.email?.split('@')[0] || '';

  return (
    <div className="h-[100dvh] print:h-auto flex flex-col overflow-hidden print:overflow-visible bg-[#f7f6f2] text-[#111111]">
      {/* Redesigned Unified Huda Brand Header */}
      <header className={`no-print relative z-40 shrink-0 shadow-sm border-b-2 ${hubAccentBorder}`}>
        {/* Unified Responsive Top Bar: compact dropdown on mobile, single-row e-commerce nav on md+ */}
        <div className="bg-[#0a0a0a] text-white">
          <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-2 md:gap-6">
            {/* Left Zone: Huda wordmark + mobile-only section dropdown */}
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setHubDropdownOpen(false);
                  setProfileMenuOpen(false);
                  setMedicalMenuOpen((prev) => !prev);
                }}
                aria-expanded={medicalMenuOpen}
                aria-haspopup="dialog"
                className="font-display text-lg sm:text-[22px] lg:text-[24px] font-bold tracking-tight bg-[#f7f6f2] text-[#111111] pl-1.5 pr-2.5 sm:pr-3 py-1 rounded-lg leading-none whitespace-nowrap shrink-0 cursor-pointer hover:bg-white transition-colors duration-150 flex items-center gap-1.5"
                title="About Huda & Partner info"
              >
                <img
                  src="/huda-badge.png"
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 sm:w-7 sm:h-7 rounded-full shrink-0 object-contain ring-1 ring-neutral-200/80"
                />
                <span>Huda<span className="text-[#eab308]">.</span></span>
                <ChevronDown
                  className={`w-4 h-4 shrink-0 transition-transform duration-200 text-neutral-600 ${
                    medicalMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {/* Mobile-only active sub-section dropdown + right-side info button (hidden on md+) */}
              <div className="flex items-center gap-1.5 shrink-0 md:hidden">
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setMedicalMenuOpen(false);
                      setProfileMenuOpen(false);
                      setSectionInfoTab(null);
                      setHubDropdownOpen((prev) => !prev);
                    }}
                    aria-expanded={hubDropdownOpen}
                    aria-haspopup="menu"
                    title="Switch section"
                    className={`inline-flex items-center gap-1 overflow-hidden whitespace-nowrap shrink-0 rounded-md font-bold text-xs transition-colors duration-150 cursor-pointer ${
                      activeTabInfo.badgeClass
                    } px-2.5 py-1`}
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
                  />
                </div>

                {activeHub !== 'partner' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMedicalMenuOpen(false);
                      setHubDropdownOpen(false);
                      setProfileMenuOpen(false);
                      setSectionInfoTab(activeHub);
                    }}
                    aria-label={`${activeTabInfo.label} info`}
                    title={`${activeTabInfo.label} info`}
                    className="w-7 h-7 rounded-full bg-neutral-900 border border-neutral-700 text-neutral-200 hover:text-white hover:border-[#facc15]/70 hover:bg-neutral-800 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <Info className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Center Zone (Desktop md+): clean single-line section links with right-side info button */}
            <nav
              aria-label="Huda services"
              className="hidden md:flex items-center gap-0.5 lg:gap-1 min-w-0 overflow-x-auto"
            >
              {(
                [
                  { id: 'medical', label: 'Medical', active: 'text-white border-[#0F8B8D] bg-white/8', idle: 'text-neutral-300 border-transparent hover:text-white hover:bg-white/5' },
                  { id: 'lab', label: 'Lab Test', active: 'text-white border-[#2563eb] bg-white/8', idle: 'text-neutral-300 border-transparent hover:text-white hover:bg-white/5' },
                  { id: 'groceries', label: 'Groceries', active: 'text-white border-[#ea580c] bg-white/8', idle: 'text-neutral-300 border-transparent hover:text-white hover:bg-white/5' },
                  { id: 'food', label: 'Food', active: 'text-white border-[#e11d48] bg-white/8', idle: 'text-neutral-300 border-transparent hover:text-white hover:bg-white/5' },
                  { id: 'parcel', label: 'Parcel', active: 'text-white border-[#7c3aed] bg-white/8', idle: 'text-neutral-300 border-transparent hover:text-white hover:bg-white/5' },
                  { id: 'cab', label: 'Cab', active: 'text-white border-[#059669] bg-white/8', idle: 'text-neutral-300 border-transparent hover:text-white hover:bg-white/5' },
                  { id: 'print', label: 'Print Desk', active: 'text-[#facc15] border-[#facc15] bg-white/8', idle: 'text-neutral-300 border-transparent hover:text-white hover:bg-white/5' },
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
                          : 'text-neutral-500 hover:text-white'
                      }`}
                    >
                      <Info className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </nav>

            {/* Right Zone: Responsive Location control + Profile button */}
            <div className="flex items-center gap-2 lg:gap-2.5 shrink-0">
              {/* Location Button: compact icon on mobile/tablet, Swiggy/Blinkit-style inline trigger on lg+ */}
              <button
                type="button"
                onClick={() => {
                  setMedicalMenuOpen(false);
                  setHubDropdownOpen(false);
                  setProfileMenuOpen(false);
                  setLocationModalOpen(true);
                }}
                aria-label={`Delivery location: ${locSummary.title}. Tap to change`}
                title={`Deliver to: ${locSummary.title}`}
                className="h-9 min-w-[36px] px-0 lg:px-3 rounded-full lg:rounded-xl bg-neutral-900 border border-neutral-800 hover:bg-neutral-800 hover:border-[#facc15]/60 flex items-center justify-center lg:justify-start gap-2 shrink-0 transition-colors duration-150 cursor-pointer max-w-[210px]"
              >
                <MapPin className="w-4 h-4 text-[#facc15] shrink-0" />
                <span className="hidden lg:inline text-xs font-semibold text-neutral-100 truncate">
                  {locSummary.title}
                </span>
                <ChevronDown className="hidden lg:inline w-3.5 h-3.5 text-neutral-400 shrink-0" />
              </button>

              {/* Top-Right Profile Button: avatar icon on mobile, avatar + name/Sign in on lg+ */}
              <button
                type="button"
                onClick={() => {
                  setMedicalMenuOpen(false);
                  setHubDropdownOpen(false);
                  setProfileMenuOpen((prev) => !prev);
                }}
                aria-expanded={profileMenuOpen}
                aria-haspopup="dialog"
                aria-label={user ? `Profile menu for ${firstName || 'account'}` : 'Account menu'}
                title={user ? (firstName || 'Profile') : 'Sign in / Profile'}
                className="h-9 min-w-[36px] px-0 lg:pl-1.5 lg:pr-3 rounded-full bg-neutral-900 border border-neutral-700 hover:border-[#facc15]/70 hover:bg-neutral-800 flex items-center justify-center gap-2 shrink-0 transition-colors duration-150 cursor-pointer"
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
                    <UserIcon className="w-4 h-4 text-neutral-200" />
                  )}
                </span>
                <span className="hidden lg:inline text-xs font-semibold text-neutral-100 whitespace-nowrap max-w-[100px] truncate">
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
      />

      <ProfileDrawer
        open={profileMenuOpen}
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
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        onOpenLocation={() => setLocationModalOpen(true)}
        onOpenPrintJobs={() => navigateTo('print', 'my-jobs')}
        onOpenMedicalSection={handleOpenMedicalSection}
        onProfileChanged={() => {
          postToMedical({ type: 'huda-profile-updated' });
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

      <WelcomePromptBanner
        visible={authReady && !welcomeDismissed && !profileMenuOpen && !medicalMenuOpen && !locationModalOpen && !complianceTab && !sectionInfoTab}
        isSignedIn={Boolean(user)}
        isInstalled={pwa.isInstalled}
        isIOS={pwa.isIOS}
        canNativeInstall={pwa.canNativeInstall}
        onSignIn={() => void handleSignIn()}
        onInstall={pwa.install}
        onOpenPartnerPortal={() => handleSelectHub('partner')}
        onDismiss={() => {
          setWelcomeDismissed(true);
          try {
            window.sessionStorage.setItem('huda_welcome_dismissed_v1', '1');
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
