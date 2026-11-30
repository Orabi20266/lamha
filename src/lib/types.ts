export type Role = "student" | "driver" | "admin";
export type AppMode = "demo" | "live";

export type QuickConditionKey =
  | "ac_on"
  | "radio_off"
  | "no_smoking"
  | "quiet_ride";

export type BookingStatus =
  | "pending_approval"
  | "accepted"
  | "rejected"
  | "cancelled"
  | "completed";

export type DriverVerification = "pending" | "approved" | "rejected" | "suspended";
export type SubscriptionPlan = "free" | "weekly" | "monthly" | "quarterly" | "yearly";
export type SubscriptionStatus = "trial" | "active" | "expired" | "suspended";

export interface DriverSubscription {
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  startDate: number;
  endDate: number;
  amount: number;
  autoRenew: boolean;
  note?: string;
  updatedAt: number;
}

export type DriverReportCategory =
  | "late"
  | "unsafe"
  | "behavior"
  | "cleanliness"
  | "other";

export type DriverReportStatus = "open" | "reviewing" | "resolved" | "dismissed";

/** بلاغ أو شكوى تُسجّل ضد سائق وتظهر له وللمشرف. */
export interface DriverReport {
  id: string;
  driverId: string;
  category: DriverReportCategory;
  details: string;
  reporterName?: string;
  bookingId?: string;
  status: DriverReportStatus;
  adminNote?: string;
  createdAt: number;
  updatedAt: number;
  resolvedAt?: number;
}

/** رسالة تحذير تصل إلى السائق عندما يقل متوسط تقييمه عن نجمتين. */
export interface DriverWarning {
  id: string;
  driverId: string;
  message: string;
  ratingId?: string;
  createdAt: number;
  acknowledgedAt?: number;
}

export type TripStatus = "scheduled" | "in_progress" | "completed" | "cancelled";

export interface GeoPoint {
  lat: number;
  lng: number;
}

export type MapFocusKind = "pickup" | "destination" | "driver" | "student";

export interface MapFocus {
  kind: MapFocusKind;
  id?: string;
  point: GeoPoint;
  label: string;
}

export interface Student {
  id: string;
  name: string;
  email: string;
  phone: string;
  college: string;
  studentNumber: string;
  studentCard: string;
  location: GeoPoint;
  verified: boolean;
}

export interface Driver {
  id: string;
  name: string;
  email: string;
  phone: string;
  vehicleType: string;
  vehicleModel: string;
  plate: string;
  vehicleColor: string;
  vehiclePhoto: string;
  totalSeats: number;
  availableSeats: number;
  ratingAverage: number;
  ratingCount: number;
  /** تاريخ تسجيل السائق في لمحة (milliseconds). */
  registeredAt?: number;
  status: DriverVerification;
  /** اشتراك السائق الذي يديره المشرف (الخطة، الانتهاء، الحالة). */
  subscription?: DriverSubscription;
  isOnline: boolean;
  location: GeoPoint;
  completedTrips: number;
  about: string;
}

export interface Booking {
  id: string;
  driverId: string;
  studentId: string;
  pickup: GeoPoint;
  destination: GeoPoint;
  pickupLabel: string;
  destinationLabel: string;
  conditions: QuickConditionKey[];
  customNote: string;
  distanceMeters: number;
  /** السعر المقترح الذي يحدّده الطالب قبل إرسال الطلب. */
  proposedFare?: number;
  /** السعر الحالي للرحلة؛ يبدأ باقتراح الطالب ويمكن للسائق تعديله. */
  fare: number;
  /** الموعد الذي يحدّده السائق للرحلة (وقتياً بالمللي ثانية). */
  scheduledAt?: number;
  /** لحظة صعود الطالب إلى المركبة؛ بعدها يتوقف تتبّع موقعه. */
  boardedAt?: number;
  adminAccessGranted?: boolean;
  status: BookingStatus;
  createdAt: number;
  respondedAt?: number;
  completedAt?: number;
  tripId?: string;
}

export interface Trip {
  id: string;
  driverId: string;
  status: TripStatus;
  startedAt: number;
  completedAt?: number;
}

export interface Message {
  id: string;
  bookingId: string;
  senderId: string;
  recipientId: string;
  body: string;
  createdAt: number;
}

export interface Rating {
  id: string;
  bookingId: string;
  driverId: string;
  studentId: string;
  score: number;
  comment: string;
  createdAt: number;
}

export interface DriverApplication {
  id: string;
  name: string;
  email: string;
  phone: string;
  vehicleType: string;
  vehicleModel: string;
  plate: string;
  totalSeats: number;
  documents: {
    idDocument: string;
    drivingLicense: string;
    vehicleRegistration: string;
    vehiclePhoto: string;
  };
  status: "pending" | "approved" | "rejected";
  rejectionReason?: string;
  submittedAt: number;
}

export interface Toast {
  id: string;
  title: string;
  detail?: string;
  tone: "success" | "info" | "error";
  createdAt: number;
}

export interface AuthSession {
  name: string;
  email: string;
  phone: string;
  role: Role;
  studentNumber?: string;
  emailVerified: boolean;
  phoneVerified: boolean;
}
