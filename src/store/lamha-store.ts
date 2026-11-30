"use client";

import { create } from "zustand";
import {
  LOW_RATING_THRESHOLD,
  LOW_RATING_WARNING_MESSAGE,
} from "@/lib/driver-feedback";
import { MAP_BOUNDS, distanceMeters, fareFromMeters, UNIVERSITY_LOCATION } from "@/lib/geo";
import { SUBSCRIPTION_PLANS, makeSubscription, planEndDate } from "@/lib/subscriptions";
import {
  liveAcceptBooking,
  liveAcknowledgeDriverWarning,
  liveAddDriverReport,
  liveCancelBooking,
  liveCompleteTrip,
  liveGrantAdminAccess,
  liveInsertBooking,
  liveInsertMessage,
  liveInsertRating,
  liveRejectBooking,
  liveSetDriverAccountStatus,
  liveSetDriverReportStatus,
  liveSetDriverSubscription,
  liveSetOnline,
  liveSetSeats,
  liveUpdateApplication,
  liveUpdateBookingTrip,
  liveUpdateDriverLocation,
  liveMarkBookingBoarded,
} from "@/lib/live-actions";
import {
  demoAcceptedBooking,
  demoApplications,
  demoDriverReports,
  demoDrivers,
  demoDriverWarnings,
  demoMessages,
  demoRatings,
  demoTemporaryBooking,
  demoTrips,
  demoStudents,
} from "@/lib/demo-data";
import type {
  AppMode,
  AuthSession,
  Booking,
  Driver,
  DriverApplication,
  DriverReport,
  DriverReportCategory,
  DriverReportStatus,
  DriverSubscription,
  DriverVerification,
  DriverWarning,
  GeoPoint,
  MapFocus,
  Message,
  QuickConditionKey,
  Rating,
  Role,
  Student,
  SubscriptionPlan,
  Toast,
  Trip,
} from "@/lib/types";

export const CURRENT_STUDENT_ID = "stu-1";
export const CURRENT_DRIVER_ID = "drv-1";

let idCounter = 0;
const makeId = (prefix: string) => `${prefix}-${Date.now()}-${++idCounter}`;

interface LamhaStore {
  mode: AppMode;
  role: Role;
  session: AuthSession | null;
  adminUnlocked: boolean;
  students: Student[];
  drivers: Driver[];
  bookings: Booking[];
  messages: Message[];
  trips: Trip[];
  ratings: Rating[];
  warnings: DriverWarning[];
  reports: DriverReport[];
  applications: DriverApplication[];
  toasts: Toast[];
  currentStudentId: string;
  currentDriverId: string;
  myLocation: GeoPoint | null;
  myLocationAccurate: boolean;
  pickup: GeoPoint | null;
  pickupLabel: string;
  destination: GeoPoint | null;
  destinationLabel: string;
  selectedDriverId: string | null;
  activeConversationId: string | null;
  pickingTarget: "pickup" | "destination" | null;
  mapExpanded: boolean;
  mapFocus: MapFocus | null;

  setMode: (mode: AppMode) => void;
  setRole: (role: Role) => void;
  setSession: (session: AuthSession | null) => void;
  setAdminUnlocked: (unlocked: boolean) => void;
  setMyLocation: (point: GeoPoint, accurate: boolean) => void;
  setPickup: (point: GeoPoint, label?: string) => void;
  setDestination: (point: GeoPoint, label?: string) => void;
  setPickupLabel: (label: string) => void;
  setDestinationLabel: (label: string) => void;
  setPickingTarget: (target: "pickup" | "destination" | null) => void;
  focusOnMap: (kind: "pickup" | "destination") => void;
  focusDriverOnMap: (driverId: string) => void;
  focusStudentOnMap: (bookingId: string) => void;
  clearMapFocus: () => void;
  selectDriver: (driverId: string | null) => void;
  setMapExpanded: (expanded: boolean) => void;
  setDriverLocation: (driverId: string, point: GeoPoint) => void;
  publishDriverLocation: (driverId: string, point: GeoPoint) => void;
  tickDemoLocations: () => void;

  setActorIds: (studentId?: string, driverId?: string) => void;
  setLiveData: (data: {
    drivers?: Driver[];
    bookings?: Booking[];
    students?: Student[];
    ratings?: Rating[];
    warnings?: DriverWarning[];
    reports?: DriverReport[];
    trips?: Trip[];
    applications?: DriverApplication[];
    messages?: Message[];
    studentId?: string;
    driverId?: string;
  }) => void;

  bookDriver: (
    driverId: string,
    conditions: QuickConditionKey[],
    customNote: string,
    fare: number,
  ) => string | null;
  sendMessage: (bookingId: string, body: string) => boolean;
  grantAdminAccess: (bookingId: string) => void;
  openConversation: (bookingId: string) => void;
  acceptBooking: (bookingId: string) => boolean;
  setBookingFare: (bookingId: string, fare: number) => void;
  setBookingSchedule: (bookingId: string, timestamp: number) => void;
  markBoarded: (bookingId: string) => void;
  rejectBooking: (bookingId: string) => boolean;
  cancelBooking: (bookingId: string) => void;
  completeTripForDriver: (driverId: string) => void;
  rateBooking: (bookingId: string, score: number, comment: string) => void;
  setDriverOnline: (driverId: string, online: boolean) => void;
  setAvailableSeats: (driverId: string, seats: number) => void;
  addDemoRequest: () => void;
  fillDriverSeats: (driverId: string) => void;

  addApplication: (application: DriverApplication) => void;
  approveApplication: (applicationId: string) => void;
  rejectApplication: (applicationId: string, reason: string) => void;
  setDriverAccountStatus: (driverId: string, status: DriverVerification) => void;
  updateDriverSubscription: (
    driverId: string,
    patch: Partial<DriverSubscription> & { plan?: SubscriptionPlan },
  ) => void;
  acknowledgeDriverWarning: (warningId: string) => void;
  addDriverReport: (input: {
    driverId: string;
    category: DriverReportCategory;
    details: string;
    reporterName?: string;
  }) => void;
  setDriverReportStatus: (
    reportId: string,
    status: DriverReportStatus,
    adminNote?: string,
  ) => void;

  pushToast: (title: string, detail: string | undefined, tone: Toast["tone"]) => void;
  dismissToast: (id: string) => void;
}

const initialState = {
  mode: (process.env.NEXT_PUBLIC_LAMHA_MODE === "live" ? "live" : "demo") as AppMode,
  role: "student" as Role,
  // جلسة تجريبية موثّقة مسبقاً حتى يمكن اختبار الحجز فوراً دون المرور بالبريد وOTP.
  session: {
    name: "نورة العتيبي",
    email: "noura@birzeit.edu",
    phone: "059 412 4567",
    role: "student" as Role,
    studentNumber: "24115",
    emailVerified: true,
    phoneVerified: true,
  } satisfies AuthSession | null,
  adminUnlocked: false,
  students: demoStudents,
  drivers: demoDrivers,
  bookings: [demoTemporaryBooking, demoAcceptedBooking],
  messages: demoMessages,
  trips: demoTrips,
  ratings: demoRatings,
  warnings: demoDriverWarnings,
  reports: demoDriverReports,
  applications: demoApplications,
  toasts: [] as Toast[],
  currentStudentId: CURRENT_STUDENT_ID,
  currentDriverId: CURRENT_DRIVER_ID,
  myLocation: null as GeoPoint | null,
  myLocationAccurate: false,
  pickup: demoStudents.find((item) => item.id === CURRENT_STUDENT_ID)?.location ?? demoStudents[0].location,
  pickupLabel: "موقعي الحالي",
  destination: UNIVERSITY_LOCATION as GeoPoint | null,
  destinationLabel: "جامعة بيرزيت، المبنى الأكاديمي",
  selectedDriverId: null as string | null,
  activeConversationId: null as string | null,
  pickingTarget: null as "pickup" | "destination" | null,
  mapExpanded: false,
  mapFocus: null as MapFocus | null,
};

export const useLamha = create<LamhaStore>((set, get) => ({
  ...initialState,

  setMode: (mode) => set({ mode }),
  // الدور مقفل بعد التسجيل: لا يمكن تبديل لوحة الطالب بلوحة السائق من الواجهة.
  setRole: (role) =>
    set((current) => ({
      role: current.session?.role ?? role,
      mapExpanded: false,
      pickingTarget: null,
      mapFocus: null,
    })),
  setSession: (session) =>
    set({
      session,
      role: session?.role ?? "student",
      adminUnlocked: false,
      mapExpanded: false,
      pickingTarget: null,
      mapFocus: null,
    }),
  setAdminUnlocked: (adminUnlocked) => set({ adminUnlocked }),
  setMyLocation: (myLocation, myLocationAccurate) => set({ myLocation, myLocationAccurate }),
  setPickup: (point, label) => {
    const finalLabel = label ?? "الموقع المحدد على الخريطة";
    set({
      pickup: point,
      pickupLabel: finalLabel,
      pickingTarget: null,
      mapFocus: { kind: "pickup", point, label: finalLabel },
    });
  },
  setDestination: (point, label) => {
    const finalLabel = label ?? "الوجهة المحددة على الخريطة";
    set({
      destination: point,
      destinationLabel: finalLabel,
      pickingTarget: null,
      mapFocus: { kind: "destination", point, label: finalLabel },
    });
  },
  setPickupLabel: (pickupLabel) => set({ pickupLabel }),
  setDestinationLabel: (destinationLabel) => set({ destinationLabel }),
  setPickingTarget: (target) => set({ pickingTarget: target }),
  focusOnMap: (kind) =>
    set((current) => {
      const point = kind === "pickup" ? current.pickup : current.destination;
      const label = kind === "pickup" ? current.pickupLabel : current.destinationLabel;
      if (!point) return {};
      return { mapFocus: { kind, point, label } };
    }),
  focusDriverOnMap: (driverId) => {
    const driver = get().drivers.find((item) => item.id === driverId);
    if (!driver) return;
    set({
      selectedDriverId: driverId,
      mapFocus: {
        kind: "driver",
        id: driverId,
        point: driver.location,
        label: `${driver.name} · الموقع المباشر`,
      },
    });
  },
  focusStudentOnMap: (bookingId) => {
    const state = get();
    const booking = state.bookings.find((item) => item.id === bookingId);
    if (!booking) return;
    const student = state.students.find((item) => item.id === booking.studentId);
    const boarded = Boolean(booking.boardedAt);
    set({
      mapFocus: {
        kind: "student",
        id: bookingId,
        point: boarded ? booking.pickup : (student?.location ?? booking.pickup),
        label: `${student?.name ?? "الطالب"} · ${boarded ? "صعد المركبة" : "الموقع المباشر"}`,
      },
    });
  },
  clearMapFocus: () => set({ mapFocus: null }),
  setDriverLocation: (driverId, point) =>
    set((current) => {
      const drivers = current.drivers.map((driver) =>
        driver.id === driverId ? { ...driver, location: point } : driver,
      );
      const focused = current.mapFocus?.kind === "driver" && current.mapFocus.id === driverId;
      return {
        drivers,
        mapFocus: focused && current.mapFocus ? { ...current.mapFocus, point } : current.mapFocus,
      };
    }),
  publishDriverLocation: (driverId, point) => {
    get().setDriverLocation(driverId, point);
    if (get().mode === "live") void liveUpdateDriverLocation(driverId, point);
  },
  tickDemoLocations: () =>
    set((current) => {
      if (current.mode !== "demo") return {};
      const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
      const drivers = current.drivers.map((driver) => {
        if (!driver.isOnline || driver.status !== "approved") return driver;
        return {
          ...driver,
          location: {
            lat: clamp(driver.location.lat + (Math.random() - 0.5) * 0.00045, MAP_BOUNDS.minLat, MAP_BOUNDS.maxLat),
            lng: clamp(driver.location.lng + (Math.random() - 0.5) * 0.00045, MAP_BOUNDS.minLng, MAP_BOUNDS.maxLng),
          },
        };
      });
      // الطلاب المحجوزون يبثّون موقعاً متحركاً حتى لحظة صعودهم؛ بعدها يتوقف التتبّع.
      const tracked = new Set(
        current.bookings
          .filter((booking) => booking.status === "accepted" && !booking.boardedAt)
          .map((booking) => booking.studentId),
      );
      const students = current.students.map((student) => {
        if (!tracked.has(student.id)) return student;
        return {
          ...student,
          location: {
            lat: clamp(student.location.lat + (Math.random() - 0.5) * 0.00025, MAP_BOUNDS.minLat, MAP_BOUNDS.maxLat),
            lng: clamp(student.location.lng + (Math.random() - 0.5) * 0.00025, MAP_BOUNDS.minLng, MAP_BOUNDS.maxLng),
          },
        };
      });
      const focusedId = current.mapFocus?.kind === "driver" ? current.mapFocus.id : null;
      const focusedDriver = focusedId ? drivers.find((driver) => driver.id === focusedId) : null;
      const focusedBooking =
        current.mapFocus?.kind === "student"
          ? current.bookings.find((booking) => booking.id === current.mapFocus?.id)
          : null;
      const focusedStudent = focusedBooking
        ? students.find((student) => student.id === focusedBooking.studentId)
        : null;
      let mapFocus = current.mapFocus;
      if (focusedDriver && mapFocus) mapFocus = { ...mapFocus, point: focusedDriver.location };
      if (focusedStudent && focusedBooking && !focusedBooking.boardedAt && mapFocus) {
        mapFocus = { ...mapFocus, point: focusedStudent.location };
      }
      return { drivers, students, mapFocus };
    }),
  selectDriver: (driverId) => set({ selectedDriverId: driverId }),
  setMapExpanded: (mapExpanded) => set({ mapExpanded, pickingTarget: null }),
  setActorIds: (studentId, driverId) => {
    const next: Partial<LamhaStore> = {};
    if (studentId) next.currentStudentId = studentId;
    if (driverId) next.currentDriverId = driverId;
    set(next);
  },
  setLiveData: (data) =>
    set((current) => {
      const next = { ...current, ...data };
      // الوضع الفعلي: موقع الطالب القادم من الخلفية هو نقطة الانطلاق الافتراضية
      // ما دام الطالب لم يختر موقعاً آخر ولم يُطبّق موقعه عبر GPS بعد.
      if (current.pickupLabel === "موقعي الحالي" && !current.myLocationAccurate && data.students) {
        const me = data.students.find((item) => item.id === next.currentStudentId);
        if (me) next.pickup = me.location;
      }
      return next;
    }),

  pushToast: (title, detail, tone) => {
    const toast: Toast = { id: makeId("toast"), title, detail, tone, createdAt: Date.now() };
    set((state) => ({ toasts: [...state.toasts.slice(-3), toast] }));
  },
  dismissToast: (id) =>
    set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),

  bookDriver: (driverId, conditions, customNote, fare) => {
    const state = get();
    const driver = state.drivers.find((item) => item.id === driverId);
    if (!driver || driver.availableSeats <= 0 || !driver.isOnline || driver.status !== "approved") {
      state.pushToast("تعذّر إرسال الطلب", "السائق غير متاح حالياً. اختر سائقاً آخر.", "error");
      return null;
    }
    if (!state.pickup || !state.destination) {
      state.pushToast("حدّد المسار أولاً", "اختر موقع الانطلاق والوجهة قبل الحجز.", "error");
      return null;
    }
    const proposedFare = Math.round(Number(fare) * 100) / 100;
    if (!Number.isFinite(proposedFare) || proposedFare <= 0) {
      state.pushToast("تحقق من السعر", "أدخل سعراً صحيحاً أكبر من صفر قبل الحجز.", "error");
      return null;
    }
    const bookingId = makeId("booking");
    const tripDistance = distanceMeters(state.pickup, state.destination);
    const booking: Booking = {
      id: bookingId,
      driverId,
      studentId: state.currentStudentId,
      pickup: state.pickup,
      destination: state.destination,
      pickupLabel: state.pickupLabel,
      destinationLabel: state.destinationLabel,
      conditions,
      customNote: customNote.trim(),
      distanceMeters: tripDistance,
      proposedFare,
      fare: proposedFare,
      status: "pending_approval",
      createdAt: Date.now(),
    };
    set((current) => ({
      bookings: [booking, ...current.bookings],
      selectedDriverId: driverId,
      activeConversationId: bookingId,
    }));
    if (state.mode === "live") {
      void liveInsertBooking({
        driverId,
        studentId: state.currentStudentId,
        pickup: state.pickup,
        destination: state.destination,
        conditions,
        customNote,
        distanceMeters: tripDistance,
        fare: booking.fare,
        pickupLabel: state.pickupLabel,
        destinationLabel: state.destinationLabel,
      });
    }
    state.pushToast("تم إرسال الطلب", `انتظر موافقة ${driver.name} على طلبك.`, "info");
    return bookingId;
  },

  sendMessage: (bookingId, body) => {
    const state = get();
    const text = body.trim();
    if (!text) return false;
    const booking = state.bookings.find((item) => item.id === bookingId);
    if (!booking) return false;
    const isDriver = state.role === "driver";
    const senderId = isDriver ? state.currentDriverId : state.currentStudentId;
    const recipientId = isDriver ? booking.studentId : booking.driverId;
    const message: Message = {
      id: makeId("message"),
      bookingId,
      senderId,
      recipientId,
      body: text,
      createdAt: Date.now(),
    };
    set((current) => ({ messages: [...current.messages, message] }));
    if (state.mode === "live") {
      void liveInsertMessage({ bookingId, senderId, recipientId, body: text });
    }
    return true;
  },

  grantAdminAccess: (bookingId) => {
    const state = get();
    const booking = state.bookings.find((item) => item.id === bookingId);
    if (!booking || state.role !== "student") return;
    set((current) => ({
      bookings: current.bookings.map((item) =>
        item.id === bookingId ? { ...item, adminAccessGranted: true } : item,
      ),
    }));
    if (state.mode === "live") void liveGrantAdminAccess(bookingId);
    state.pushToast("تم منح الصلاحية", "يمكن للمشرف الاطلاع على هذه المحادثة فقط.", "success");
  },

  openConversation: (bookingId) => set({ activeConversationId: bookingId }),

  acceptBooking: (bookingId) => {
    const state = get();
    const booking = state.bookings.find((item) => item.id === bookingId);
    if (!booking || booking.status !== "pending_approval") return false;
    const driver = state.drivers.find((item) => item.id === booking.driverId);
    if (!driver || driver.availableSeats <= 0) {
      state.pushToast("لا توجد مقاعد كافية", "زّد عدد المقاعد المتاحة قبل قبول الطلب.", "error");
      return false;
    }
    const tripId = makeId("trip");
    set((current) => ({
      drivers: current.drivers.map((item) =>
        item.id === booking.driverId
          ? { ...item, availableSeats: item.availableSeats - 1 }
          : item,
      ),
      bookings: current.bookings.map((item) =>
        item.id === bookingId
          ? {
              ...item,
              status: "accepted" as const,
              respondedAt: Date.now(),
              tripId,
              scheduledAt: item.scheduledAt ?? Date.now() + 30 * 60 * 1000,
            }
          : item,
      ),
      trips: [
        ...current.trips,
        { id: tripId, driverId: booking.driverId, status: "scheduled" as const, startedAt: Date.now() },
      ],
    }));
    if (state.mode === "live") void liveAcceptBooking(bookingId);
    const student = state.students.find((item) => item.id === booking.studentId);
    state.pushToast("تم قبول الطلب", `أُضيف ${student?.name ?? "الطالب"} إلى ركابك.`, "success");
    return true;
  },

  setBookingFare: (bookingId, fare) => {
    const state = get();
    const booking = state.bookings.find((item) => item.id === bookingId);
    if (!booking || (booking.status !== "pending_approval" && booking.status !== "accepted")) return;
    const value = Math.round(Number(fare) * 100) / 100;
    if (!Number.isFinite(value) || value < 0 || value === booking.fare) return;
    set((current) => ({
      bookings: current.bookings.map((item) =>
        item.id === bookingId ? { ...item, fare: value } : item,
      ),
    }));
    if (state.mode === "live") void liveUpdateBookingTrip(bookingId, { fare: value });
    state.pushToast("تم تحديث سعر الرحلة", `السعر الجديد ${value.toFixed(2)} ₪.`, "success");
  },

  setBookingSchedule: (bookingId, timestamp) => {
    const state = get();
    const booking = state.bookings.find((item) => item.id === bookingId);
    if (!booking || booking.status !== "accepted" || !Number.isFinite(timestamp) || timestamp <= 0) return;
    set((current) => ({
      bookings: current.bookings.map((item) =>
        item.id === bookingId ? { ...item, scheduledAt: timestamp } : item,
      ),
    }));
    if (state.mode === "live") void liveUpdateBookingTrip(bookingId, { scheduledAt: timestamp });
    state.pushToast(
      "تم تحديد الموعد",
      new Intl.DateTimeFormat("ar", { dateStyle: "medium", timeStyle: "short" }).format(timestamp),
      "success",
    );
  },

  markBoarded: (bookingId) => {
    const state = get();
    const booking = state.bookings.find((item) => item.id === bookingId);
    if (!booking || booking.status !== "accepted" || booking.boardedAt) return;
    const now = Date.now();
    set((current) => ({
      bookings: current.bookings.map((item) =>
        item.id === bookingId ? { ...item, boardedAt: now } : item,
      ),
    }));
    if (state.mode === "live") void liveMarkBookingBoarded(bookingId);
    const student = state.students.find((item) => item.id === booking.studentId);
    state.pushToast(
      "تم تسجيل الصعود",
      `${student?.name ?? "الطالب"} صعد المركبة. توقف عرض موقعه المباشر.`,
      "success",
    );
  },

  rejectBooking: (bookingId) => {
    const state = get();
    const booking = state.bookings.find((item) => item.id === bookingId);
    if (!booking || booking.status !== "pending_approval") return false;
    set((current) => ({
      bookings: current.bookings.map((item) =>
        item.id === bookingId
          ? { ...item, status: "rejected" as const, respondedAt: Date.now() }
          : item,
      ),
    }));
    if (state.mode === "live") void liveRejectBooking(bookingId);
    state.pushToast("تم رفض الطلب", "يمكن للطالب الآن اختيار سائق آخر.", "info");
    return true;
  },

  cancelBooking: (bookingId) => {
    const state = get();
    const booking = state.bookings.find((item) => item.id === bookingId);
    if (!booking || !["pending_approval", "accepted"].includes(booking.status)) return;
    set((current) => ({
      bookings: current.bookings.map((item) =>
        item.id === bookingId ? { ...item, status: "cancelled" as const } : item,
      ),
      drivers:
        booking.status === "accepted"
          ? current.drivers.map((item) =>
              item.id === booking.driverId
                ? {
                    ...item,
                    availableSeats: Math.min(item.totalSeats, item.availableSeats + 1),
                  }
                : item,
            )
          : current.drivers,
    }));
    if (state.mode === "live") void liveCancelBooking(bookingId);
    state.pushToast("تم إلغاء الحجز", "أُخلي الطلب من قائمة السائق.", "info");
  },

  completeTripForDriver: (driverId) => {
    const state = get();
    const accepted = state.bookings.filter(
      (booking) => booking.driverId === driverId && booking.status === "accepted",
    );
    if (accepted.length === 0) {
      state.pushToast("لا توجد رحلة نشطة", "قبول طلب واحد على الأقل قبل إنهاء الرحلة.", "error");
      return;
    }
    const now = Date.now();
    set((current) => ({
      bookings: current.bookings.map((booking) =>
        booking.driverId === driverId && booking.status === "accepted"
          ? { ...booking, status: "completed" as const, completedAt: now }
          : booking,
      ),
      trips: current.trips.map((trip) =>
        trip.driverId === driverId && trip.status !== "completed"
          ? { ...trip, status: "completed" as const, completedAt: now }
          : trip,
      ),
    }));
    if (state.mode === "live") {
      const trip = state.trips.find(
        (item) => item.driverId === driverId && item.status !== "completed",
      );
      if (trip) void liveCompleteTrip(trip.id);
    }
    state.pushToast("انتهت الرحلة", "يمكن للطلاب الآن تقييم رحلتهم.", "success");
  },

  rateBooking: (bookingId, score, comment) => {
    const state = get();
    const booking = state.bookings.find((item) => item.id === bookingId);
    if (!booking || booking.status !== "completed") return;
    const rating: Rating = {
      id: makeId("rating"),
      bookingId,
      driverId: booking.driverId,
      studentId: booking.studentId,
      score,
      comment: comment.trim(),
      createdAt: Date.now(),
    };
    const driver = state.drivers.find((item) => item.id === booking.driverId);
    const alreadyRated = state.ratings.some(
      (item) => item.bookingId === bookingId && item.driverId === booking.driverId,
    );
    const previousCount = driver?.ratingCount ?? 0;
    const previousAverage = driver?.ratingAverage ?? 0;
    const count = previousCount + (alreadyRated ? 0 : 1);
    const sum = previousAverage * previousCount + (alreadyRated ? 0 : score);
    const average = count > 0 ? Number((sum / count).toFixed(1)) : 0;
    const needsWarning =
      !alreadyRated &&
      average > 0 &&
      average < LOW_RATING_THRESHOLD &&
      !state.warnings.some(
        (item) => item.driverId === booking.driverId && !item.acknowledgedAt,
      );
    const warning: DriverWarning | null = needsWarning
      ? {
          id: `warn-${rating.id}`,
          driverId: booking.driverId,
          message: LOW_RATING_WARNING_MESSAGE,
          ratingId: rating.id,
          createdAt: Date.now(),
        }
      : null;
    set((current) => ({
      ratings: [rating, ...current.ratings],
      warnings: warning ? [warning, ...current.warnings] : current.warnings,
      drivers: current.drivers.map((item) =>
        item.id === booking.driverId
          ? { ...item, ratingCount: count, ratingAverage: average }
          : item,
      ),
      bookings: current.bookings.map((item) =>
        item.id === bookingId ? { ...item, status: "completed" as const } : item,
      ),
    }));
    if (state.mode === "live") {
      void liveInsertRating({
        bookingId,
        driverId: booking.driverId,
        studentId: booking.studentId,
        score,
        comment,
      });
    }
    state.pushToast("شكراً لتقييمك", "ظهر التقييم فوراً في ملف السائق وبطاقته.", "success");
    if (warning) {
      state.pushToast("تم إرسال تحذير إلى السائق", LOW_RATING_WARNING_MESSAGE, "info");
    }
  },

  setDriverOnline: (driverId, online) => {
    set((current) => ({
      drivers: current.drivers.map((driver) =>
        driver.id === driverId ? { ...driver, isOnline: online } : driver,
      ),
    }));
    if (get().mode === "live") void liveSetOnline(driverId, online);
  },

  setAvailableSeats: (driverId, seats) => {
    set((current) => ({
      drivers: current.drivers.map((driver) =>
        driver.id === driverId
          ? {
              ...driver,
              availableSeats: Math.max(0, Math.min(driver.totalSeats, Math.round(seats))),
            }
          : driver,
      ),
    }));
    if (get().mode === "live") void liveSetSeats(driverId, seats);
  },

  fillDriverSeats: (driverId) => {
    const driver = get().drivers.find((item) => item.id === driverId);
    if (!driver) return;
    set((current) => ({
      drivers: current.drivers.map((item) =>
        item.id === driverId ? { ...item, availableSeats: 0 } : item,
      ),
    }));
    get().pushToast("امتلأت السيارة", "اختفت السيارة فوراً من قائمة الطلاب والخريطة.", "info");
  },

  addDemoRequest: () => {
    const state = get();
    const student = state.students.find((item) => item.id !== state.currentStudentId);
    if (!student) return;
    const demoDistance = distanceMeters(student.location, UNIVERSITY_LOCATION);
    const request: Booking = {
      id: makeId("booking"),
      driverId: state.currentDriverId,
      studentId: student.id,
      pickup: student.location,
      destination: UNIVERSITY_LOCATION,
      pickupLabel: `موقع ${student.name}`,
      destinationLabel: "جامعة بيرزيت، المبنى الأكاديمي",
      conditions: ["ac_on", "quiet_ride"],
      customNote: "هل يمكنك الانتظار عشر دقائق عند بوابة السكن؟",
      distanceMeters: demoDistance,
      proposedFare: fareFromMeters(demoDistance),
      fare: fareFromMeters(demoDistance),
      status: "pending_approval",
      createdAt: Date.now(),
    };
    set((current) => ({ bookings: [request, ...current.bookings] }));
    state.pushToast("طلب جديد", `وصل طلب من ${student.name}.`, "info");
  },

  addApplication: (application) => {
    set((current) => ({ applications: [application, ...current.applications] }));
    get().pushToast("تم إرسال الطلب", "ستظهر الوثائق للمراجعة في لوحة المشرف.", "success");
  },

  approveApplication: (applicationId) => {
    const state = get();
    const application = state.applications.find((item) => item.id === applicationId);
    if (!application) return;
    const driver: Driver = {
      id: `drv-${application.id}`,
      name: application.name,
      email: application.email,
      phone: application.phone,
      vehicleType: application.vehicleType,
      vehicleModel: application.vehicleModel,
      plate: application.plate,
      vehicleColor: "#0F766E",
      vehiclePhoto: application.documents.vehiclePhoto,
      totalSeats: application.totalSeats,
      availableSeats: application.totalSeats,
      ratingAverage: 0,
      ratingCount: 0,
      registeredAt: Date.now(),
      status: "approved",
      isOnline: true,
      location: {
        lat: UNIVERSITY_LOCATION.lat + (Math.random() - 0.5) * 0.03,
        lng: UNIVERSITY_LOCATION.lng + (Math.random() - 0.5) * 0.04,
      },
      completedTrips: 0,
      about: "سائق جديد في لمحة، مرحباً بك في أول رحلة.",
      subscription: makeSubscription("free"),
    };
    set((current) => ({
      applications: current.applications.map((item) =>
        item.id === applicationId ? { ...item, status: "approved" as const } : item,
      ),
      drivers: [driver, ...current.drivers],
    }));
    if (state.mode === "live") void liveUpdateApplication(applicationId, "approved");
    state.pushToast("تم اعتماد السائق", `أصبح ${application.name} ظاهراً للطلاب.`, "success");
  },

  rejectApplication: (applicationId, reason) => {
    const state = get();
    set((current) => ({
      applications: current.applications.map((item) =>
        item.id === applicationId
          ? { ...item, status: "rejected" as const, rejectionReason: reason }
          : item,
      ),
    }));
    if (state.mode === "live") void liveUpdateApplication(applicationId, "rejected", reason);
    state.pushToast("تم رفض الطلب", "أُرسل سبب الرفض إلى السائق.", "info");
  },

  setDriverAccountStatus: (driverId, status) => {
    const state = get();
    const driver = state.drivers.find((item) => item.id === driverId);
    if (!driver || driver.status === status) return;
    set((current) => ({
      drivers: current.drivers.map((item) =>
        item.id === driverId
          ? { ...item, status, isOnline: status === "suspended" ? false : item.isOnline }
          : item,
      ),
    }));
    if (state.mode === "live") void liveSetDriverAccountStatus(driverId, status);
    const labels: Record<DriverVerification, string> = {
      pending: "قيد المراجعة",
      approved: "معتمد وظاهر للطلاب",
      rejected: "مرفوض",
      suspended: "موقوف عن العمل",
    };
    state.pushToast("تم تحديث حساب السائق", `${driver.name}: ${labels[status]}.`, "success");
  },

  updateDriverSubscription: (driverId, patch) => {
    const state = get();
    const driver = state.drivers.find((item) => item.id === driverId);
    if (!driver) return;
    const base = driver.subscription ?? makeSubscription("free");
    const plan = patch.plan ?? base.plan;
    const now = Date.now();
    const startDate = patch.startDate ?? (patch.plan ? now : base.startDate);
    const endDate = patch.endDate ?? (patch.plan ? planEndDate(plan, now) : base.endDate);
    const status =
      patch.status ??
      (endDate <= now ? "expired" : base.status === "suspended" ? "suspended" : plan === "free" ? "trial" : "active");
    const next: DriverSubscription = {
      ...base,
      plan,
      status,
      startDate,
      endDate,
      amount: patch.amount ?? (patch.plan ? SUBSCRIPTION_PLANS[plan].amount : base.amount),
      autoRenew: patch.autoRenew ?? base.autoRenew,
      note: patch.note ?? base.note,
      updatedAt: now,
    };
    set((current) => ({
      drivers: current.drivers.map((item) =>
        item.id === driverId ? { ...item, subscription: next } : item,
      ),
    }));
    if (state.mode === "live") void liveSetDriverSubscription(driverId, next);
    state.pushToast(
      "تم تحديث الاشتراك",
      `${driver.name} · ${SUBSCRIPTION_PLANS[plan].label} · ${new Intl.DateTimeFormat("ar", { dateStyle: "medium" }).format(endDate)}`,
      "success",
    );
  },

  acknowledgeDriverWarning: (warningId) => {
    const state = get();
    const warning = state.warnings.find((item) => item.id === warningId);
    if (!warning || warning.acknowledgedAt) return;
    const now = Date.now();
    set((current) => ({
      warnings: current.warnings.map((item) =>
        item.id === warningId ? { ...item, acknowledgedAt: now } : item,
      ),
    }));
    if (state.mode === "live") void liveAcknowledgeDriverWarning(warningId);
    state.pushToast("تمت قراءة التحذير", "اطّلعت على ملاحظة انخفاض التقييم.", "success");
  },

  addDriverReport: ({ driverId, category, details, reporterName }) => {
    const state = get();
    const driver = state.drivers.find((item) => item.id === driverId);
    const text = details.trim();
    if (!driver || text.length < 3) return;
    const now = Date.now();
    const report: DriverReport = {
      id: makeId("report"),
      driverId,
      category,
      details: text,
      reporterName: reporterName?.trim() || undefined,
      status: "open",
      createdAt: now,
      updatedAt: now,
    };
    set((current) => ({ reports: [report, ...current.reports] }));
    if (state.mode === "live") {
      void liveAddDriverReport({
        driverId,
        category,
        details: text,
        reporterName: report.reporterName,
      });
    }
    state.pushToast("تم تسجيل البلاغ", `أُضيف بلاغ جديد إلى ملف ${driver.name}.`, "success");
  },

  setDriverReportStatus: (reportId, status, adminNote) => {
    const state = get();
    const report = state.reports.find((item) => item.id === reportId);
    if (!report) return;
    const now = Date.now();
    const resolved = status === "resolved" || status === "dismissed";
    set((current) => ({
      reports: current.reports.map((item) =>
        item.id === reportId
          ? {
              ...item,
              status,
              adminNote: adminNote === undefined ? item.adminNote : adminNote.trim() || undefined,
              updatedAt: now,
              resolvedAt: resolved ? now : undefined,
            }
          : item,
      ),
    }));
    if (state.mode === "live") {
      void liveSetDriverReportStatus(reportId, status, adminNote);
    }
    state.pushToast("تم تحديث حالة البلاغ", "ظهرت الحالة الجديدة للسائق فوراً.", "success");
  },
}));
