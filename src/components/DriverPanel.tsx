"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownUp,
  CalendarClock,
  CarFront,
  Check,
  CircleUserRound,
  Clock3,
  LocateFixed,
  MapPin,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  Route,
  Sparkles,
  TriangleAlert,
  UserCheck,
  UsersRound,
  Wallet,
  X,
} from "lucide-react";
import { conditionIcon, conditionLabel } from "@/lib/conditions";
import { formatDistance, formatFare } from "@/lib/geo";
import type { Booking, Student } from "@/lib/types";
import { useLamha } from "@/store/lamha-store";
import { DriverReportsPanel } from "./DriverReports";
import { RelativeTime } from "./RelativeTime";
import { Badge, Button, EmptyState, SectionTitle, Toggle, cn } from "./ui";

type DriverTab = "requests" | "passengers" | "reports";

function ConditionsBlock({ conditions, note }: { conditions: string[]; note?: string }) {
  if (conditions.length === 0 && !note) {
    return <p className="caption-2 text-ink-muted">لا توجد شروط معلنة.</p>;
  }
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
      <p className="caption-3 mb-2 text-amber-900">شروط الرحلة المطلوبة</p>
      <div className="flex flex-wrap gap-1.5">
        {conditions.map((key) => (
          <span
            key={key}
            className="chip bg-white text-amber-900"
          >
            {conditionIcon(key as never)} {conditionLabel(key as never)}
          </span>
        ))}
        {note && <span className="chip bg-white text-amber-900">{note}</span>}
      </div>
    </div>
  );
}

function toLocalInputValue(timestamp: number) {
  const value = new Date(timestamp);
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`;
}

function readableSchedule(timestamp?: number) {
  if (!timestamp) return "لم يُحدد بعد";
  return new Intl.DateTimeFormat("ar", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "2-digit",
  }).format(timestamp);
}

/** بطاقة راكب واحد: الاسم، موقعه المباشر حتى الصعود، سعر الرحلة وموعدها. */
function PassengerCard({ booking, student }: { booking: Booking; student?: Student }) {
  const { setBookingFare, setBookingSchedule, markBoarded, focusStudentOnMap, openConversation } =
    useLamha();
  const [fareText, setFareText] = useState("");
  const [scheduleText, setScheduleText] = useState("");
  const [scheduleLabel, setScheduleLabel] = useState("—");
  const [boardedLabel, setBoardedLabel] = useState("—");

  // القيم تُملأ بعد التركيب فقط لتفادي اختلاف الخادم والعميل في الطوابع الزمنية التجريبية.
  useEffect(() => {
    setFareText(String(booking.fare));
    setScheduleText(booking.scheduledAt ? toLocalInputValue(booking.scheduledAt) : "");
    setScheduleLabel(readableSchedule(booking.scheduledAt));
    setBoardedLabel(
      booking.boardedAt
        ? new Intl.DateTimeFormat("ar", { hour: "numeric", minute: "2-digit" }).format(booking.boardedAt)
        : "—",
    );
  }, [booking.fare, booking.scheduledAt, booking.boardedAt]);

  const boarded = Boolean(booking.boardedAt);
  const livePoint = boarded ? booking.pickup : (student?.location ?? booking.pickup);

  return (
    <article className="surface-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="title-3 text-ink">{student?.name ?? "طالب"}</p>
          <p className="caption-2 mt-1 text-ink-muted" dir="ltr">
            {student?.phone ?? "—"}
          </p>
          {student?.college && <p className="caption-2 mt-0.5 text-ink-muted">{student.college}</p>}
        </div>
        {boarded ? (
          <Badge tone="success"><Check size={13} /> صعد المركبة</Badge>
        ) : (
          <Badge tone="info"><LocateFixed size={13} /> موقع مباشر</Badge>
        )}
      </div>

      <div className="mt-3 space-y-1.5">
        <p className="caption-2 flex items-start gap-2 text-ink">
          <MapPin size={15} className="mt-0.5 shrink-0 text-sky-600" /> من: {booking.pickupLabel}
        </p>
        <p className="caption-2 flex items-start gap-2 text-ink">
          <MapPin size={15} className="mt-0.5 shrink-0 text-amber-600" /> إلى: {booking.destinationLabel}
        </p>
      </div>

      <div className="mt-3 rounded-xl border border-sky-200 bg-sky-50 p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="caption-2 font-medium text-sky-900">
              {boarded ? `آخر موقع قبل الصعود · ${boardedLabel}` : "موقع الطالب الآن"}
            </p>
            <p dir="ltr" className="caption-5 mt-1 text-sky-800">
              {livePoint.lat.toFixed(5)}, {livePoint.lng.toFixed(5)}
            </p>
            <p className="caption-3 mt-1 text-sky-800">
              {boarded ? "توقف التتبّع عند صعوده إلى المركبة." : "يُحدَّث تلقائياً حتى لحظة صعوده."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => focusStudentOnMap(booking.id)}
            className="btn-pill h-9 shrink-0 text-xs"
          >
            <MapPin size={14} /> إظهار على الخريطة
          </button>
        </div>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl border border-line p-3">
          <label className="caption-2 mb-1.5 flex items-center gap-1.5 text-ink-muted" htmlFor={`fare-${booking.id}`}>
            <Wallet size={14} /> سعر الرحلة (₪)
          </label>
          <div className="flex gap-1.5" dir="ltr">
            <input
              id={`fare-${booking.id}`}
              type="number"
              min="0"
              step="0.5"
              value={fareText}
              onChange={(event) => setFareText(event.target.value)}
              className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-white px-2 text-sm text-ink outline-none focus:border-emerald-600"
            />
            <Button size="sm" onClick={() => setBookingFare(booking.id, Number(fareText))}>
              حفظ
            </Button>
          </div>
        </div>
        <div className="rounded-xl border border-line p-3">
          <label className="caption-2 mb-1.5 flex items-center gap-1.5 text-ink-muted" htmlFor={`schedule-${booking.id}`}>
            <CalendarClock size={14} /> موعد الرحلة
          </label>
          <input
            id={`schedule-${booking.id}`}
            type="datetime-local"
            value={scheduleText}
            onChange={(event) => setScheduleText(event.target.value)}
            className="h-10 w-full rounded-lg border border-line bg-white px-2 text-sm text-ink outline-none focus:border-emerald-600"
          />
          <p className="caption-3 mt-1 text-ink-muted">المحدد: {scheduleLabel}</p>
          <Button
            size="sm"
            className="mt-1.5 w-full"
            onClick={() => setBookingSchedule(booking.id, new Date(scheduleText).getTime())}
          >
            حفظ الموعد
          </Button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <Badge tone="info"><Route size={13} /> {formatDistance(booking.distanceMeters)}</Badge>
        <Badge tone="success"><Wallet size={13} /> {formatFare(booking.fare)}</Badge>
        <Badge tone="warning"><Clock3 size={13} /> {scheduleLabel}</Badge>
      </div>

      <div className="mt-3"><ConditionsBlock conditions={booking.conditions} note={booking.customNote} /></div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href="/messages"
          onClick={() => openConversation(booking.id)}
          className="btn-pill h-9 text-sm"
        >
          <MessageCircle size={15} /> مراسلة الطالب
        </Link>
        <a href={`tel:${student?.phone.replace(/\s/g, "") ?? ""}`} className="btn-pill h-9 text-sm">
          <Phone size={15} /> اتصال
        </a>
        {!boarded && (
          <Button size="sm" onClick={() => markBoarded(booking.id)}>
            <Check size={15} /> تسجيل صعود الطالب
          </Button>
        )}
      </div>
    </article>
  );
}

/** طلب وارد: يعرض سعر الطالب ويسمح للسائق بتعديله قبل قبول الطلب. */
function IncomingRequestCard({ booking, student }: { booking: Booking; student?: Student }) {
  const { setBookingFare, acceptBooking, rejectBooking } = useLamha();
  const [fareText, setFareText] = useState(String(booking.fare));
  useEffect(() => {
    setFareText(String(booking.fare));
  }, [booking.fare]);

  const proposedFare = booking.proposedFare ?? booking.fare;
  const edited = Math.abs(booking.fare - proposedFare) > 0.001;

  return (
    <article className="surface-card border-emerald-200 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="title-3 text-ink">{student?.name ?? "طالب"}</p>
          <p className="caption-2 mt-1 text-ink-muted">{student?.college} · <RelativeTime timestamp={booking.createdAt} /></p>
        </div>
        <Badge tone="warning"><Clock3 size={13} /> بانتظار ردّك</Badge>
      </div>

      <div className="mt-3 space-y-1.5">
        <p className="caption-2 flex items-start gap-2 text-ink"><MapPin size={15} className="mt-0.5 shrink-0 text-sky-600" /> {booking.pickupLabel}</p>
        <p className="caption-2 flex items-start gap-2 text-ink"><MapPin size={15} className="mt-0.5 shrink-0 text-amber-600" /> {booking.destinationLabel}</p>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <Badge tone="info"><Route size={13} /> {formatDistance(booking.distanceMeters)}</Badge>
        <Badge tone="neutral">سعر الطالب: {formatFare(proposedFare)}</Badge>
        {edited && <Badge tone="success">السعر المعدّل: {formatFare(booking.fare)}</Badge>}
      </div>

      <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
        <label className="caption-2 mb-1.5 flex items-center gap-1.5 text-emerald-900" htmlFor={`request-fare-${booking.id}`}>
          <Wallet size={14} /> عدّل السعر قبل القبول (₪)
        </label>
        <div className="flex gap-1.5" dir="ltr">
          <input
            id={`request-fare-${booking.id}`}
            type="number"
            min="0"
            step="0.5"
            value={fareText}
            onChange={(event) => setFareText(event.target.value)}
            className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-white px-2 text-sm text-ink outline-none focus:border-emerald-600"
          />
          <Button size="sm" onClick={() => setBookingFare(booking.id, Number(fareText))}>حفظ</Button>
        </div>
        <p className="caption-3 mt-1.5 text-emerald-800">
          بإمكانك قبول السعر كما أرسله الطالب أو تعديله ثم قبول الطلب.
        </p>
      </div>

      <div className="mt-3"><ConditionsBlock conditions={booking.conditions} note={booking.customNote} /></div>

      <div className="mt-4 flex gap-2">
        <Button size="sm" className="flex-1" onClick={() => acceptBooking(booking.id)}>
          <Check size={16} /> قبول الطلب
        </Button>
        <Button size="sm" variant="secondary" onClick={() => rejectBooking(booking.id)}>
          <X size={16} /> رفض
        </Button>
      </div>
    </article>
  );
}

export function DriverPanel() {
  const {
    drivers,
    students,
    bookings,
    setDriverOnline,
    setAvailableSeats,
    completeTripForDriver,
    addDemoRequest,
    fillDriverSeats,
    currentDriverId,
    warnings,
    reports,
    acknowledgeDriverWarning,
  } = useLamha();
  const [tab, setTab] = useState<DriverTab>("requests");
  const driver = drivers.find((item) => item.id === currentDriverId);
  const activeWarnings = driver
    ? warnings.filter((item) => item.driverId === driver.id && !item.acknowledgedAt)
    : [];
  const reportCount = driver
    ? reports.filter((item) => item.driverId === driver.id).length
    : 0;

  const incoming = useMemo(
    () => bookings.filter((item) => item.driverId === currentDriverId && item.status === "pending_approval"),
    [bookings],
  );
  const passengers = useMemo(
    () => bookings.filter((item) => item.driverId === currentDriverId && item.status === "accepted"),
    [bookings],
  );

  if (!driver) return null;

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto bg-canvas p-4 md:p-6">
      <header>
        <p className="caption-2 text-emerald-700">لوحة السائق</p>
        <h1 className="heading-5 mt-1 text-ink">أهلاً {driver.name}</h1>
        <p className="body-6 mt-1 text-ink-muted">{driver.vehicleModel} · {driver.plate}</p>
      </header>

      {activeWarnings.length > 0 && (
        <section className="surface-card border-rose-200 bg-rose-50 p-4">
          <div className="flex items-start gap-2">
            <TriangleAlert size={19} className="mt-0.5 shrink-0 text-rose-700" />
            <div className="min-w-0 flex-1">
              <p className="title-3 text-rose-900">تحذير بخصوص تقييمك</p>
              {activeWarnings.map((warning) => (
                <div key={warning.id} className="mt-2 rounded-lg bg-white/80 p-2">
                  <p className="caption-2 text-rose-900">{warning.message}</p>
                  <p className="caption-3 mt-1 text-rose-700"><RelativeTime timestamp={warning.createdAt} /></p>
                </div>
              ))}
              <Button
                size="sm"
                variant="secondary"
                className="mt-3"
                onClick={() => {
                  const first = activeWarnings[0];
                  if (first) acknowledgeDriverWarning(first.id);
                }}
              >
                <Check size={14} /> تمت القراءة
              </Button>
            </div>
          </div>
        </section>
      )}

      <section className="surface-card p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className={cn("grid h-11 w-11 place-items-center rounded-xl", driver.isOnline ? "bg-emerald-50 text-emerald-700" : "bg-soft text-ink-muted")}>
              <CarFront size={20} />
            </span>
            <div>
              <p className="title-3 text-ink">{driver.isOnline ? "متاح للطلاب" : "غير متاح حالياً"}</p>
              <p className="caption-2 text-ink-muted">
                {driver.isOnline ? "سيارتك تظهر للطلاب القريبين الآن" : "لن تظهر سيارتك في قائمة الطلاب"}
              </p>
            </div>
          </div>
          <Toggle checked={driver.isOnline} onChange={(value) => setDriverOnline(driver.id, value)} label="حالة التوفر" />
        </div>
        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-soft p-3">
          <div>
            <p className="caption-2 text-ink-muted">المقاعد المتاحة</p>
            <p className="title-2 mt-1 text-ink">{driver.availableSeats} من {driver.totalSeats}</p>
          </div>
          <div className="flex items-center gap-2" dir="ltr">
            <Button
              size="sm"
              variant="secondary"
              className="h-9 w-9 px-0"
              onClick={() => setAvailableSeats(driver.id, driver.availableSeats - 1)}
              aria-label="إنقاص مقعد"
            >
              <Minus size={16} />
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="h-9 w-9 px-0"
              onClick={() => setAvailableSeats(driver.id, driver.availableSeats + 1)}
              aria-label="زيادة مقعد"
            >
              <Plus size={16} />
            </Button>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="ghost" onClick={addDemoRequest}>
            <Sparkles size={15} /> طلب تجريبي جديد
          </Button>
          <Button size="sm" variant="ghost" onClick={() => fillDriverSeats(driver.id)}>
            <UsersRound size={15} /> محاكاة امتلاء المقاعد
          </Button>
        </div>
      </section>

      <div className="flex gap-1 rounded-full bg-soft p-1">
        <button
          onClick={() => setTab("requests")}
          aria-pressed={tab === "requests"}
          className={cn(
            "flex flex-1 items-center justify-center gap-2 rounded-full px-3 py-2 text-sm font-medium transition-[background-color,transform] duration-300 ease-lamha active:scale-[0.98]",
            tab === "requests" ? "bg-navy-900 text-on-accent" : "text-ink-muted hover:text-ink",
          )}
        >
          <ArrowDownUp size={16} /> الطلبات الواردة
          {incoming.length > 0 && <Badge tone="success">{incoming.length}</Badge>}
        </button>
        <button
          onClick={() => setTab("passengers")}
          aria-pressed={tab === "passengers"}
          className={cn(
            "flex flex-1 items-center justify-center gap-2 rounded-full px-3 py-2 text-sm font-medium transition-[background-color,transform] duration-300 ease-lamha active:scale-[0.98]",
            tab === "passengers" ? "bg-navy-900 text-on-accent" : "text-ink-muted hover:text-ink",
          )}
        >
          <UserCheck size={16} /> الركاب المحجوزون
          {passengers.length > 0 && <Badge tone="info">{passengers.length}</Badge>}
        </button>
        <button
          onClick={() => setTab("reports")}
          aria-pressed={tab === "reports"}
          className={cn(
            "flex flex-1 items-center justify-center gap-2 rounded-full px-3 py-2 text-sm font-medium transition-[background-color,transform] duration-300 ease-lamha active:scale-[0.98]",
            tab === "reports" ? "bg-navy-900 text-on-accent" : "text-ink-muted hover:text-ink",
          )}
        >
          <TriangleAlert size={16} /> الإبلاغات
          {reportCount > 0 && <Badge tone="warning">{reportCount}</Badge>}
        </button>
      </div>

      {tab === "requests" ? (
        <section>
          <SectionTitle title="الطلبات الواردة" subtitle="تظهر الشروط بوضوح قبل اتخاذ القرار." />
          {incoming.length === 0 ? (
            <EmptyState
              icon={<CircleUserRound size={28} />}
              title="لا توجد طلبات جديدة"
              detail="عند إرسال طالب لطلب رحلة سيصل إشعار فوري إلى هذه القائمة."
              action={<Button variant="secondary" onClick={addDemoRequest}>تجربة طلب وارد</Button>}
            />
          ) : (
            <div className="space-y-3">
              {incoming.map((booking) => (
                <IncomingRequestCard
                  key={booking.id}
                  booking={booking}
                  student={students.find((item) => item.id === booking.studentId)}
                />
              ))}
            </div>
          )}
        </section>
      ) : tab === "passengers" ? (
        <section>
          <SectionTitle title="الطلاب المحجوزون" subtitle="الأسماء والمواقع المباشرة حتى الصعود، مع تحديد السعر والموعد لكل راكب." />
          {passengers.length === 0 ? (
            <EmptyState
              icon={<UsersRound size={28} />}
              title="لا يوجد ركاب بعد"
              detail="اقبل أول طلب وارد ليظهر الطالب هنا مع شروطه وتفاصيل التواصل."
            />
          ) : (
            <div className="space-y-3">
              {passengers.map((booking) => (
                <PassengerCard
                  key={booking.id}
                  booking={booking}
                  student={students.find((item) => item.id === booking.studentId)}
                />
              ))}
              <Button className="w-full" variant="dark" onClick={() => completeTripForDriver(driver.id)}>
                <Check size={17} /> إنهاء الرحلة
              </Button>
            </div>
          )}
        </section>
      ) : (
        <section>
          <SectionTitle
            title="الإبلاغات والشكاوى"
            subtitle="البلاغات المسجّلة ضدك تظهر هنا مع حالة مراجعة المشرف وملاحظاته."
          />
          <DriverReportsPanel driverId={driver.id} readOnly />
        </section>
      )}
    </div>
  );
}
