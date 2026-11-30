"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { PALESTINE_CENTER, UNIVERSITY_LOCATION } from "./geo";
import { getSupabase } from "./supabase";
import type {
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
  Message,
  QuickConditionKey,
  Rating,
  Role,
  Student,
  SubscriptionPlan,
  SubscriptionStatus,
  Trip,
} from "./types";

export interface LiveSnapshot {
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
}

/** PostGIS يُعاد عبر REST كـ EWKB سداسي أو GeoJSON. نقرأ النقطة بأي صيغة. */
export function parsePostgisPoint(value: unknown): GeoPoint | null {
  if (!value) return null;
  if (typeof value === "object" && value !== null && "coordinates" in value) {
    const coords = (value as { coordinates: number[] }).coordinates;
    return coords.length >= 2 ? { lng: coords[0], lat: coords[1] } : null;
  }
  if (typeof value !== "string") return null;
  const raw = value.trim();

  const wkt = raw.match(/POINT\s*\(\s*([-+0-9.]+)\s+([-+0-9.]+)\s*\)/i);
  if (wkt) return { lng: Number(wkt[1]), lat: Number(wkt[2]) };

  if (!/^[0-9a-f]+$/i.test(raw) || raw.length < 42) return null;
  try {
    const bytes = new Uint8Array(raw.length / 2);
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Number.parseInt(raw.slice(i * 2, i * 2 + 2), 16);
    }
    const view = new DataView(bytes.buffer);
    const littleEndian = view.getUint8(0) === 1;
    const type = view.getUint32(5, littleEndian);
    const sridFlag = (type & 0x20000000) !== 0;
    const shape = type & 0x0fffffff;
    if (shape !== 1) return null;
    const offset = sridFlag ? 13 : 9;
    return { lng: view.getFloat64(offset, littleEndian), lat: view.getFloat64(offset + 8, littleEndian) };
  } catch {
    return null;
  }
}

function publicPhoto(supabase: SupabaseClient, path: string | null | undefined) {
  if (!path) return "";
  if (path.startsWith("data:") || path.startsWith("http")) return path;
  return supabase.storage.from("vehicle-photos").getPublicUrl(path).data.publicUrl;
}

function toMillis(value: unknown) {
  const parsed = Date.parse(String(value ?? ""));
  return Number.isFinite(parsed) ? parsed : Date.now();
}

function mapDriver(
  supabase: SupabaseClient,
  row: Record<string, unknown>,
): Driver {
  return {
    id: String(row.driver_id),
    name: String(row.full_name ?? "سائق"),
    email: "",
    phone: "",
    vehicleType: String(row.vehicle_type ?? "سيارة"),
    vehicleModel: String(row.vehicle_model ?? ""),
    plate: String(row.plate_number ?? ""),
    vehicleColor: "#0F766E",
    vehiclePhoto: publicPhoto(supabase, row.vehicle_photo_path as string | null),
    totalSeats: Number(row.total_seats ?? 4),
    availableSeats: Number(row.available_seats ?? 0),
    ratingAverage: Number(row.rating_average ?? 0),
    ratingCount: Number(row.rating_count ?? 0),
    registeredAt: row.created_at ? toMillis(row.created_at) : undefined,
    status: "approved",
    isOnline: true,
    location: {
      lat: Number(row.location_lat ?? PALESTINE_CENTER.lat),
      lng: Number(row.location_lng ?? PALESTINE_CENTER.lng),
    },
    completedTrips: 0,
    about: "",
  };
}

/** لوحة الإشراف ترى كل السائقين واشتراكاتهم، لا فقط المتاحين من nearby_drivers. */
function mapAdminDriver(row: Record<string, unknown>): Driver {
  const plan = String(row.subscription_plan ?? "free") as SubscriptionPlan;
  const subscription: DriverSubscription | undefined = row.subscription_start
    ? {
        plan,
        status: String(row.subscription_status ?? "trial") as SubscriptionStatus,
        startDate: toMillis(row.subscription_start),
        endDate: toMillis(row.subscription_end),
        amount: Number(row.subscription_amount ?? 0),
        autoRenew: row.subscription_auto_renew === true,
        note: row.subscription_note ? String(row.subscription_note) : undefined,
        updatedAt: Date.now(),
      }
    : undefined;
  return {
    id: String(row.driver_id),
    name: String(row.full_name ?? "سائق"),
    email: String(row.email ?? ""),
    phone: String(row.phone ?? ""),
    vehicleType: "سيارة",
    vehicleModel: String(row.vehicle_model ?? ""),
    plate: String(row.plate_number ?? ""),
    vehicleColor: "#0F766E",
    vehiclePhoto: "",
    totalSeats: Number(row.total_seats ?? 4),
    availableSeats: Number(row.available_seats ?? 0),
    ratingAverage: Number(row.rating_average ?? 0),
    ratingCount: Number(row.rating_count ?? 0),
    registeredAt: row.registered_at
      ? toMillis(row.registered_at)
      : row.created_at
        ? toMillis(row.created_at)
        : undefined,
    status: String(row.status ?? "pending") as DriverVerification,
    subscription,
    isOnline: row.is_online === true,
    location: PALESTINE_CENTER,
    completedTrips: 0,
    about: "",
  };
}

function mapBooking(
  row: Record<string, unknown>,
  conditions: Map<string, { condition_key: string; custom_note: string | null }[]>,
): Booking {
  const bookingConditions = conditions.get(String(row.id)) ?? [];
  return {
    id: String(row.id),
    driverId: String(row.driver_id),
    studentId: String(row.student_id),
    pickup: parsePostgisPoint(row.pickup_location) ?? PALESTINE_CENTER,
    destination: parsePostgisPoint(row.dropoff_location) ?? UNIVERSITY_LOCATION,
    pickupLabel: String(row.pickup_label ?? "موقع الانطلاق"),
    destinationLabel: String(row.destination_label ?? "الوجهة"),
    conditions: bookingConditions
      .filter((item) => item.condition_key !== "custom")
      .map((item) => item.condition_key as QuickConditionKey),
    customNote: bookingConditions.find((item) => item.condition_key === "custom")?.custom_note ?? "",
    distanceMeters: Number(row.distance_meters ?? 0),
    proposedFare: row.proposed_fare
      ? Number(row.proposed_fare)
      : Number(row.fare ?? 0),
    fare: Number(row.fare ?? 0),
    scheduledAt: row.scheduled_at ? toMillis(row.scheduled_at) : undefined,
    boardedAt: row.boarded_at ? toMillis(row.boarded_at) : undefined,
    adminAccessGranted: row.admin_access_granted === true,
    status: row.status as Booking["status"],
    createdAt: toMillis(row.created_at),
    respondedAt: row.responded_at ? toMillis(row.responded_at) : undefined,
    completedAt: row.completed_at ? toMillis(row.completed_at) : undefined,
    tripId: row.trip_id ? String(row.trip_id) : undefined,
  };
}

function mapRating(row: Record<string, unknown>): Rating {
  return {
    id: String(row.id),
    bookingId: String(row.booking_id),
    driverId: String(row.driver_id),
    studentId: String(row.student_id),
    score: Number(row.score),
    comment: String(row.comment ?? ""),
    createdAt: toMillis(row.created_at),
  };
}

function mapWarning(row: Record<string, unknown>): DriverWarning {
  return {
    id: String(row.id),
    driverId: String(row.driver_id),
    message: String(row.message ?? ""),
    ratingId: row.rating_id ? String(row.rating_id) : undefined,
    createdAt: toMillis(row.created_at),
    acknowledgedAt: row.acknowledged_at ? toMillis(row.acknowledged_at) : undefined,
  };
}

function mapReport(row: Record<string, unknown>): DriverReport {
  return {
    id: String(row.id),
    driverId: String(row.driver_id),
    category: String(row.category ?? "other") as DriverReportCategory,
    details: String(row.details ?? ""),
    reporterName: row.reporter_name ? String(row.reporter_name) : undefined,
    bookingId: row.booking_id ? String(row.booking_id) : undefined,
    status: String(row.status ?? "open") as DriverReportStatus,
    adminNote: row.admin_note ? String(row.admin_note) : undefined,
    createdAt: toMillis(row.created_at),
    updatedAt: row.updated_at ? toMillis(row.updated_at) : toMillis(row.created_at),
    resolvedAt: row.resolved_at ? toMillis(row.resolved_at) : undefined,
  };
}

function mapMessage(row: Record<string, unknown>): Message {
  return {
    id: String(row.id),
    bookingId: String(row.booking_id),
    senderId: String(row.sender_id),
    recipientId: String(row.recipient_id),
    body: String(row.body ?? ""),
    createdAt: toMillis(row.created_at),
  };
}

function mapApplication(
  row: Record<string, unknown>,
  user: Record<string, unknown> | undefined,
): DriverApplication {
  return {
    id: String(row.user_id),
    name: String(user?.full_name ?? "سائق جديد"),
    email: String(user?.email ?? ""),
    phone: String(user?.phone ?? ""),
    vehicleType: String(row.vehicle_type ?? "سيارة"),
    vehicleModel: String(row.vehicle_model ?? ""),
    plate: String(row.plate_number ?? ""),
    totalSeats: Number(row.total_seats ?? 4),
    documents: {
      idDocument: String(row.id_document_path ?? ""),
      drivingLicense: String(row.license_document_path ?? ""),
      vehicleRegistration: String(row.vehicle_registration_path ?? ""),
      vehiclePhoto: publicPhotoForApplication(row.vehicle_photo_path as string | null),
    },
    status: row.status === "approved" || row.status === "rejected" ? row.status : "pending",
    rejectionReason: row.rejection_reason ? String(row.rejection_reason) : undefined,
    submittedAt: toMillis(row.created_at),
  };
}

function publicPhotoForApplication(path: string | null | undefined) {
  if (!path) return "";
  if (path.startsWith("data:") || path.startsWith("http")) return path;
  const supabase = getSupabase();
  return supabase ? publicPhoto(supabase, path) : path;
}

export async function fetchLiveSnapshot(
  role: Role,
  center?: GeoPoint | null,
  includeAdminMessages = false,
): Promise<LiveSnapshot> {
  const supabase = getSupabase();
  if (!supabase) return {};
  const { data: authData } = await supabase.auth.getUser();
  const user = authData.user;
  if (!user) return {};

  const snapshot: LiveSnapshot = {};
  if (role === "student" || role === "driver") {
    snapshot.studentId = role === "student" ? user.id : undefined;
    snapshot.driverId = role === "driver" ? user.id : undefined;
  }

  // السائقون المتاحون قرب موقع الطالب الحالي.
  const { data: nearby } = await supabase.rpc("nearby_drivers", {
    p_lat: center?.lat ?? PALESTINE_CENTER.lat,
    p_lng: center?.lng ?? PALESTINE_CENTER.lng,
    p_radius_meters: 12000,
  });
  if (Array.isArray(nearby)) {
    snapshot.drivers = (nearby as Record<string, unknown>[]).map((row) => mapDriver(supabase, row));
  }

  // حجوزات المستخدم الحالي (كطالب أو كسائق).
  const bookingQuery = supabase
    .from("bookings")
    .select("*")
    .or(`student_id.eq.${user.id},driver_id.eq.${user.id}`)
    .order("created_at", { ascending: false });
  const { data: bookingRows } = await bookingQuery;
  const bookings = (bookingRows ?? []) as Record<string, unknown>[];
  const conditionMap = new Map<string, { condition_key: string; custom_note: string | null }[]>();
  if (bookings.length > 0) {
    const ids = bookings.map((row) => String(row.id));
    const { data: conditionRows } = await supabase
      .from("booking_conditions")
      .select("booking_id, condition_key, custom_note")
      .in("booking_id", ids);
    (conditionRows ?? []).forEach((row) => {
      const key = String(row.booking_id);
      const list = conditionMap.get(key) ?? [];
      list.push(row as { condition_key: string; custom_note: string | null });
      conditionMap.set(key, list);
    });
  }
  snapshot.bookings = bookings.map((row) => mapBooking(row, conditionMap));

  const { data: ratingRows } = await supabase.from("ratings").select("*").order("created_at", { ascending: false });
  snapshot.ratings = ((ratingRows ?? []) as Record<string, unknown>[]).map(mapRating);

  if (role === "driver" || role === "admin") {
    const warningQuery = supabase
      .from("driver_warnings")
      .select("*")
      .order("created_at", { ascending: false });
    const reportQuery = supabase
      .from("driver_reports")
      .select("*")
      .order("created_at", { ascending: false });
    if (role === "driver") {
      warningQuery.eq("driver_id", user.id);
      reportQuery.eq("driver_id", user.id);
    }
    const [{ data: warningRows }, { data: reportRows }] = await Promise.all([
      warningQuery,
      reportQuery,
    ]);
    snapshot.warnings = ((warningRows ?? []) as Record<string, unknown>[]).map(mapWarning);
    snapshot.reports = ((reportRows ?? []) as Record<string, unknown>[]).map(mapReport);
  }

  if (role === "driver") {
    const { data: studentRows } = await supabase.rpc("driver_booking_students", { p_driver_id: user.id });
    snapshot.students = ((studentRows ?? []) as Record<string, unknown>[]).map(
      (row, index) =>
        ({
          id: String(row.student_id),
          name: String(row.full_name ?? "طالب"),
          email: "",
          phone: String(row.phone ?? ""),
          college: String(row.college ?? "كلية الهندسة"),
          studentNumber: String(row.student_number ?? "-----"),
          studentCard: "", // البطاقة الجامعية لا تُرسل إلى السائق.
          location: {
            lat: Number(row.pickup_lat ?? PALESTINE_CENTER.lat + index * 0.001),
            lng: Number(row.pickup_lng ?? PALESTINE_CENTER.lng + index * 0.001),
          },
          verified: true,
        }) satisfies Student,
    );
  }

  if (role === "admin") {
    const { data: accountRows } = await supabase.rpc("admin_driver_accounts");
    if (Array.isArray(accountRows)) {
      snapshot.drivers = (accountRows as Record<string, unknown>[]).map(mapAdminDriver);
    }
    const { data: profileRows } = await supabase
      .from("driver_profiles")
      .select("*")
      .eq("status", "pending")
      .order("created_at", { ascending: false });
    const profiles = (profileRows ?? []) as Record<string, unknown>[];
    const userIds = profiles.map((row) => String(row.user_id));
    const { data: userRows } = userIds.length
      ? await supabase.from("users").select("id, full_name, email, phone").in("id", userIds)
      : { data: [] };
    const users = new Map(
      ((userRows ?? []) as Record<string, unknown>[]).map((row) => [String(row.id), row]),
    );
    snapshot.applications = profiles.map((row) => mapApplication(row, users.get(String(row.user_id))));
  }

  // المحادثات الخاصة: الطرفان فقط، أو المشرف للرسائل التي منح الطالب صلاحيتها صراحةً.
  const messageQuery = supabase
    .from("messages")
    .select("*")
    .order("created_at", { ascending: true });
  if (!includeAdminMessages) messageQuery.or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`);
  const { data: messageRows } = await messageQuery;
  snapshot.messages = ((messageRows ?? []) as Record<string, unknown>[]).map(mapMessage);

  return snapshot;
}

/** الاشتراك في تحديثات Realtime وإعادة جلب اللقطة عند أي تغيير مؤثر. */
export function subscribeLiveSync(
  role: Role,
  center: GeoPoint | null,
  onChange: (snapshot: LiveSnapshot) => void,
  includeAdminMessages = false,
) {
  const supabase = getSupabase();
  if (!supabase) return () => undefined;

  let cancelled = false;
  const refresh = () => {
    if (cancelled) return;
    void fetchLiveSnapshot(role, center, includeAdminMessages).then((snapshot) => {
      if (!cancelled) onChange(snapshot);
    });
  };
  refresh();

  const channel = supabase
    .channel(`lamha:${role}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, refresh)
    .on("postgres_changes", { event: "*", schema: "public", table: "driver_profiles" }, refresh)
    .on("postgres_changes", { event: "*", schema: "public", table: "driver_locations" }, refresh)
    .on("postgres_changes", { event: "*", schema: "public", table: "ratings" }, refresh)
    .on("postgres_changes", { event: "*", schema: "public", table: "driver_warnings" }, refresh)
    .on("postgres_changes", { event: "*", schema: "public", table: "driver_reports" }, refresh)
    .on("postgres_changes", { event: "*", schema: "public", table: "booking_conditions" }, refresh)
    .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, refresh)
    .subscribe();

  return () => {
    cancelled = true;
    void supabase.removeChannel(channel);
  };
}
