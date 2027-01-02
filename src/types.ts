import type { Timestamp } from 'firebase/firestore';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';
export type ColorMode = 'bw' | 'color';
export type PrintSides = 'single' | 'duplex';
export type PaperSize = 'A4' | 'A3' | 'Legal';
export type PageOrientation = 'portrait' | 'landscape';
export type FinishingOption = 'none' | 'staple' | 'spiral' | 'softbind' | 'laminate';
export type FileKind = 'pdf' | 'image' | 'docx' | 'text' | 'walkin';
export type PaymentMethod = 'upi' | 'cash';
export type PaymentStatus = 'unpaid' | 'paid';
export type JobStatus = 'queued' | 'printing' | 'ready' | 'completed' | 'cancelled';
export type JobSource = 'qr' | 'counter';
export type AppView = 'order' | 'my-jobs' | 'queue' | 'poster';
export type PartnerCategory =
  | 'grocery'
  | 'lab'
  | 'pharmacy'
  | 'print'
  | 'food'
  | 'parcel'
  | 'cab';

export type PartnerServiceCode =
  | PartnerCategory
  | 'auto'
  | 'bike_taxi';

export type VehicleType =
  | 'none'
  | 'bike'
  | 'auto'
  | 'mini'
  | 'sedan'
  | 'suv'
  | 'mini_truck';

export type ServiceApprovalStatus = 'pending' | 'approved' | 'paused';

export const DEFAULT_SHOP_ID = 'main';
export const OWNER_EMAIL = 'hudamedicals.sevenwells@gmail.com';

// Synced verbatim with firebase-blueprint.json constraints
export const FIELD_LIMITS = {
  shopNameMax: 80,
  taglineMax: 120,
  addressMax: 160,
  hoursMax: 80,
  upiIdMax: 80,
  phoneMax: 24,
  websiteMax: 160,
  customerNameMax: 80,
  fileNameMax: 160,
  fileIdMax: 64,
  driveLinkMax: 300,
  pageRangeMax: 40,
  notesMax: 300,
  partnerAreaMax: 80,
  partnerWhatsappMin: 8,
  partnerWhatsappMax: 16,
  partnerDeliveryNoteMax: 120,
  partnerLicenceMax: 80,
  vehicleNumberMax: 24,
  servicesMax: 8,
  itemNameMax: 80,
  itemCategoryMax: 48,
  itemUnitMax: 32,
  itemDescMax: 140,
  itemPriceMax: 100000,
  pageCountMin: 1,
  pageCountMax: 2000,
  copiesMin: 1,
  copiesMax: 500,
  tokenPattern: /^[A-Z0-9\-]+$/,
  otpPattern: /^[0-9]+$/,
  idPattern: /^[a-zA-Z0-9_\-]+$/,
  fileIdPattern: /^[a-zA-Z0-9\-]*$/,
  whatsappPattern: /^[0-9+]+$/,
} as const;

export const DEFAULT_UPI_ID = 'SBIBHIM.INSTANT57645004063241234@sbipay';
export const STATIC_UPI_QR_IMAGE = `${import.meta.env.BASE_URL}assets/aistudio/upi_qr_clean.png`;

export interface ShopConfig {
  shopId: string;
  ownerId: string;
  name: string;
  tagline: string;
  address: string;
  hours: string;
  currency: CurrencyCode;
  upiId: string;
  bwSingleRate: number;
  bwDuplexRate: number;
  colorSingleRate: number;
  colorDuplexRate: number;
  spiralBindRate: number;
  softBindRate: number;
  laminationRate: number;
  a3Multiplier: number;
  minOrderCharge: number;
  colorEnabled: boolean;
  duplexEnabled: boolean;
  a3Enabled: boolean;
  legalEnabled: boolean;
  bindingEnabled: boolean;
  laminationEnabled: boolean;
  phone: string;
  website: string;
  isOpen: boolean;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface PrintJob {
  jobId: string;
  shopId: string;
  tokenNumber: string;
  pickupOtp: string;
  customerId: string;
  customerName: string;
  fileName: string;
  fileType: FileKind;
  fileId: string;
  driveLink: string;
  fileSizeKb: number;
  pageCount: number;
  pageRange: string;
  effectivePages: number;
  copies: number;
  colorMode: ColorMode;
  sides: PrintSides;
  paperSize: PaperSize;
  orientation: PageOrientation;
  finishing: FinishingOption;
  notes: string;
  unitRate: number;
  finishingCost: number;
  totalPrice: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: JobStatus;
  source: JobSource;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface PartnerShop {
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
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export type PartnerItemSection = 'food' | 'grocery';
export type PartnerItemDietary = 'veg' | 'non_veg' | 'egg' | 'none';

export interface PartnerItem {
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
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface ServiceAccount {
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
  approvalStatus: ServiceApprovalStatus;
  linkedPartnerId: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export const PARTNER_CATEGORY_LABEL: Record<PartnerCategory, string> = {
  grocery: 'Instamart Store',
  lab: 'Diagnostic Lab',
  pharmacy: 'Medicals',
  print: 'Print Shop',
  food: 'Food & Restaurant',
  parcel: 'Parcel / Courier',
  cab: 'Auto / Taxi Service',
};

export const PARTNER_SERVICE_LABEL: Record<PartnerServiceCode, string> = {
  ...PARTNER_CATEGORY_LABEL,
  auto: 'Auto Rickshaw (Taxi)',
  bike_taxi: 'Bike Taxi (TN permit notice)',
};

export const VEHICLE_TYPE_LABEL: Record<VehicleType, string> = {
  none: 'Shop / Counter (No vehicle)',
  bike: 'Two-Wheeler / Bike',
  auto: 'Auto Rickshaw (Yellow plate)',
  mini: 'Hatchback / Mini Cab',
  sedan: 'Sedan Cab',
  suv: 'SUV / 6-Seater Cab',
  mini_truck: 'Mini Truck / Goods Carrier',
};

export const DEFAULT_SHOP_CONFIG: ShopConfig = {
  shopId: DEFAULT_SHOP_ID,
  ownerId: '',
  name: 'Huda Medicals (Seven Wells)',
  tagline: 'Fast B&W A4 printing — scan, upload, and collect with OTP.',
  address: '109(52), St. Xavier St, Seven Wells St, George Town, Chennai, Tamil Nadu 600001',
  hours: 'Daily · 3:00 PM – 12:00 AM',
  currency: 'INR',
  upiId: DEFAULT_UPI_ID,
  bwSingleRate: 2,
  bwDuplexRate: 3,
  colorSingleRate: 10,
  colorDuplexRate: 15,
  spiralBindRate: 30,
  softBindRate: 50,
  laminationRate: 25,
  a3Multiplier: 2,
  minOrderCharge: 10,
  colorEnabled: false,
  duplexEnabled: true,
  a3Enabled: false,
  legalEnabled: false,
  bindingEnabled: false,
  laminationEnabled: false,
  phone: '9962269992',
  website: 'https://huda-medicals-sevenwells.github.io/',
  isOpen: true,
};

export const CURRENCY_SYMBOL: Record<CurrencyCode, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
};

export const STATUS_LABEL: Record<JobStatus, string> = {
  queued: 'Queued',
  printing: 'Printing',
  ready: 'Ready for Pickup',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const FINISHING_LABEL: Record<FinishingOption, string> = {
  none: 'No binding',
  staple: 'Corner staple',
  spiral: 'Spiral binding',
  softbind: 'Soft cover binding',
  laminate: 'Lamination',
};

export type PharmacyDeliveryMode = 'delivery' | 'pickup';
export type PharmacyRxHow = 'none' | 'app' | 'store';
export type PharmacyOrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'out_for_delivery'
  | 'completed'
  | 'cancelled';

export interface CustomerRecord {
  uid: string;
  name: string;
  email: string;
  phone: string;
  age: string;
  sex: '' | 'Male' | 'Female' | 'Other';
  defaultAddressLabel: string;
  defaultAddressText: string;
  cashbackBalance: number;
  totalCashbackEarned: number;
  totalCashbackRedeemed: number;
  orderCount: number;
  lastCashbackNote: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface CustomerAddressDoc {
  addrId: string;
  customerId: string;
  label: string;
  text: string;
  hasCoords: boolean;
  lat: number;
  lng: number;
  isDefault: boolean;
  updatedAt?: Timestamp | Date | null;
}

export interface CustomerMedListDoc {
  listId: string;
  customerId: string;
  name: string;
  who: string;
  itemLines: string[];
  updatedAt?: Timestamp | Date | null;
}

export interface PharmacyOrder {
  orderId: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  patientName: string;
  patientMeta: string;
  doctorName: string;
  deliveryMode: PharmacyDeliveryMode;
  addressLabel: string;
  addressText: string;
  addressMapUrl: string;
  itemLines: string[];
  itemCount: number;
  rxNeeded: boolean;
  rxHow: PharmacyRxHow;
  rxFileId: string;
  rxFileName: string;
  notes: string;
  refillMonthly: boolean;
  redeemRequested: boolean;
  status: PharmacyOrderStatus;
  billAmount: number;
  cashbackEarned: number;
  cashbackRedeemed: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  ownerNote: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface PharmacyOrderSubmitPayload {
  localOrderNo?: string;
  itemsSummaryLines: string[];
  itemCount: number;
  deliveryMode: PharmacyDeliveryMode;
  addressLabel?: string;
  addressText?: string;
  addressMapUrl?: string;
  patientName?: string;
  patientMeta?: string;
  doctorName?: string;
  notes?: string;
  refillMonthly?: boolean;
  rxNeeded?: boolean;
  rxHow?: PharmacyRxHow;
  rxFileId?: string;
  rxFileName?: string;
  redeemRequested?: boolean;
}

export const PHARMACY_STATUS_LABEL: Record<PharmacyOrderStatus, string> = {
  pending: 'Pending Review',
  confirmed: 'Confirmed',
  preparing: 'Packing Medicines',
  ready: 'Ready for Pickup',
  out_for_delivery: 'Out for Delivery',
  completed: 'Delivered / Completed',
  cancelled: 'Cancelled',
};

