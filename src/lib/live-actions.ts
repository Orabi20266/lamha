"use client";

import { UNIVERSITY_LOCATION } from "./geo";
import { getSupabase } from "./supabase";
import type {
  DriverReportCategory,
  DriverReportStatus,
  DriverSubscription,
  DriverVerification,
  GeoPoint,
  QuickConditionKey,
} from "./types";

/** تحويل نقطة إلى صيغة WKT المقبولة من عمود geography في PostGIS. */
function wkt(point: GeoPoint) {
  return `SRID=4326;POINT(${point.lng} ${point.lat})`;
}

async function rpc(name: string, args: Record<string, unknown>) {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: new Error("Supabase is not configured") };
  const { error } = await supabase.rpc(name, args);
  return { ok: !error, error };
}

export const liveAcceptBooking = (bookingId: string) => rpc("accept_booking", { p_booking_id: bookingId });
export const liveRejectBooking = (bookingId: string) => rpc("reject_booking", { p_booking_id: bookingId });
export const liveCancelBooking = (bookingId: string) => rpc("cancel_booking", { p_booking_id: bookingId });
export const liveCompleteTrip = (tripId: string) => rpc("complete_trip", { p_trip_id: tripId });

/** المشرف وحده يغيّر حالة حساب السائق (اعتماد، إيقاف، عودة للعمل). */
export const liveSetDriverAccountStatus = (driverId: string, status: DriverVerification) =>
  rpc("admin_set_driver_status", { p_driver_id: driverId, p_status: status });

/** المشرف وحده يحدّث خطة اشتراك السائق ومدتها وحالتها. */
export const liveSetDriverSubscription = (driverId: string, subscription: DriverSubscription) =>
  rpc("admin_set_driver_subscription", {
    p_driver_id: driverId,
    p_plan: subscription.plan,
    p_status: subscription.status,
    p_start_date: new Date(subscription.startDate).toISOString(),
    p_end_date: new Date(subscription.endDate).toISOString(),
    p_amount: subscription.amount,
    p_auto_renew: subscription.autoRenew,
    p_note: subscription.note ?? null,
  });

/** المشرف يسجّل بلاغاً أو شكوى ضد سائق؛ الدالة تتحقق من is_admin(). */
export const liveAddDriverReport = (input: {
  driverId: string;
  category: DriverReportCategory;
  details: string;
  reporterName?: string;
}) =>
  rpc("admin_add_driver_report", {
    p_driver_id: input.driverId,
    p_category: input.category,
    p_details: input.details,
    p_reporter_name: input.reporterName ?? null,
  });

/** المشرف يحدّث حالة البلاغ؛ الدالة تتحقق من is_admin(). */
export const liveSetDriverReportStatus = (
  reportId: string,
  status: DriverReportStatus,
  adminNote?: string,
) =>
  rpc("admin_set_driver_report_status", {
    p_report_id: reportId,
    p_status: status,
    p_admin_note: adminNote ?? null,
  });

/** السائق وحده يعلّم تحذير انخفاض التقييم أنه مقروء. */
export const liveAcknowledgeDriverWarning = (warningId: string) =>
  rpc("acknowledge_driver_warning", { p_warning_id: warningId });

/** السائق مالك الحجز يعدّل السعر والموعد قبل القبول أو بعده. */
export const liveUpdateBookingTrip = (
  bookingId: string,
  update: { fare?: number; scheduledAt?: number },
) =>
  rpc("update_booking_trip", {
    p_booking_id: bookingId,
    p_fare: update.fare ?? null,
    p_scheduled_at: update.scheduledAt ? new Date(update.scheduledAt).toISOString() : null,
  });

/** لحظة صعود الطالب: بعدها يتوقف عرض موقعه المباشر للسائق. */
export const liveMarkBookingBoarded = (bookingId: string) =>
  rpc("mark_booking_boarded", { p_booking_id: bookingId });
export const liveVerifyOtp = (phone: string, code: string) => rpc("verify_phone_otp", { p_phone: phone, p_code: code });
export const liveIssueOtp = (phone: string) => rpc("issue_phone_otp", { p_phone: phone });

export async function liveInsertBooking(input: {
  driverId: string;
  studentId: string;
  pickup: GeoPoint;
  destination: GeoPoint;
  conditions: QuickConditionKey[];
  customNote: string;
  distanceMeters: number;
  fare: number;
  pickupLabel: string;
  destinationLabel: string;
}) {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("bookings")
    .insert({
      driver_id: input.driverId,
      student_id: input.studentId,
      pickup_location: wkt(input.pickup),
      dropoff_location: wkt(input.destination),
      pickup_label: input.pickupLabel,
      destination_label: input.destinationLabel,
      distance_meters: input.distanceMeters,
      proposed_fare: input.fare,
      fare: input.fare,
      status: "pending_approval",
    })
    .select("id")
    .single();
  if (error || !data) return null;

  if (input.conditions.length > 0 || input.customNote) {
    await supabase.from("booking_conditions").insert([
      ...input.conditions.map((key) => ({ booking_id: data.id, condition_key: key })),
      ...(input.customNote
        ? [{ booking_id: data.id, condition_key: "custom", custom_note: input.customNote }]
        : []),
    ]);
  }
  return data.id as string;
}

/** يحدّث موقع السائق المباشر في Supabase ليصل إلى الطلاب عبر Realtime. */
export async function liveUpdateDriverLocation(driverId: string, point: { lat: number; lng: number }) {
  const supabase = getSupabase();
  if (!supabase || !driverId) return;
  await supabase.from("driver_locations").upsert({
    driver_id: driverId,
    location: wkt(point),
    is_online: true,
    updated_at: new Date().toISOString(),
  });
}

export async function liveSetOnline(driverId: string, online: boolean) {
  const supabase = getSupabase();
  if (!supabase || !driverId) return;
  await supabase.from("driver_locations").upsert({
    driver_id: driverId,
    location: wkt(UNIVERSITY_LOCATION),
    is_online: online,
    updated_at: new Date().toISOString(),
  });
}

export async function liveSetSeats(driverId: string, seats: number) {
  const supabase = getSupabase();
  if (!supabase || !driverId) return;
  await supabase.from("driver_profiles").update({ available_seats: seats }).eq("user_id", driverId);
}

export async function liveInsertRating(input: {
  bookingId: string;
  driverId: string;
  studentId: string;
  score: number;
  comment: string;
}) {
  const supabase = getSupabase();
  if (!supabase) return;
  await supabase.from("ratings").insert({
    booking_id: input.bookingId,
    driver_id: input.driverId,
    student_id: input.studentId,
    score: input.score,
    comment: input.comment || null,
  });
}

export async function liveUpdateApplication(applicationId: string, status: "approved" | "rejected", reason?: string) {
  const supabase = getSupabase();
  if (!supabase) return;
  // في الوضع الفعلي معرّف الطلب هو user_id الخاص بالسائق.
  await supabase
    .from("driver_profiles")
    .update({ status, rejection_reason: reason ?? null, reviewed_at: new Date().toISOString() })
    .eq("user_id", applicationId);
}

export async function liveUploadDocument(userId: string, kind: string, dataUrl: string) {
  const supabase = getSupabase();
  if (!supabase) return dataUrl;
  const privateDoc = kind !== "vehiclePhoto";
  const bucket = privateDoc ? "private-docs" : "vehicle-photos";
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  const extension = blob.type.includes("png") ? "png" : blob.type.includes("webp") ? "webp" : "jpg";
  const path = `${userId}/${kind}.${extension}`;
  const { error } = await supabase.storage.from(bucket).upload(path, blob, {
    contentType: blob.type,
    upsert: true,
  });
  if (error) return dataUrl;
  return privateDoc ? path : supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

/** الرسائل مضافة فقط: لا يوجد تحديث ولا حذف من العميل أو من قاعدة البيانات. */
export async function liveInsertMessage(input: {
  bookingId: string;
  senderId: string;
  recipientId: string;
  body: string;
}) {
  const supabase = getSupabase();
  if (!supabase) return false;
  const { error } = await supabase.from("messages").insert({
    booking_id: input.bookingId,
    sender_id: input.senderId,
    recipient_id: input.recipientId,
    body: input.body,
  });
  return !error;
}

/** الطالب وحده يمنح المشرف صلاحية الاطلاع على محادثة محددة عبر RPC محمي. */
export async function liveGrantAdminAccess(bookingId: string) {
  const { ok } = await rpc("grant_admin_message_access", { p_booking_id: bookingId });
  return ok;
}

export async function liveCheckAdminRole() {
  const supabase = getSupabase();
  if (!supabase) return false;
  const { data, error } = await supabase.rpc("is_admin");
  return !error && data === true;
}
