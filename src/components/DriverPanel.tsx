"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownUp,
  CarFront,
  Check,
  CircleUserRound,
  Clock3,
  MapPin,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  Route,
  Sparkles,
  UserCheck,
  UsersRound,
  Wallet,
  X,
} from "lucide-react";
import { conditionIcon, conditionLabel } from "@/lib/conditions";
import { formatDistance, formatFare } from "@/lib/geo";
import { useLamha } from "@/store/lamha-store";
import { RelativeTime } from "./RelativeTime";
import { Badge, Button, EmptyState, SectionTitle, Toggle, cn } from "./ui";

type DriverTab = "requests" | "passengers";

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

export function DriverPanel() {
  const {
    drivers,
    students,
    bookings,
    setDriverOnline,
    setAvailableSeats,
    acceptBooking,
    rejectBooking,
    completeTripForDriver,
    addDemoRequest,
    fillDriverSeats,
    setPickup,
    pushToast,
    currentDriverId,
    openConversation,
  } = useLamha();
  const [tab, setTab] = useState<DriverTab>("requests");
  const driver = drivers.find((item) => item.id === currentDriverId);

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
              {incoming.map((booking) => {
                const student = students.find((item) => item.id === booking.studentId);
                return (
                  <article key={booking.id} className="surface-card border-emerald-200 p-4">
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
                      <Badge tone="success"><Wallet size={13} /> {formatFare(booking.fare)}</Badge>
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
              })}
            </div>
          )}
        </section>
      ) : (
        <section>
          <SectionTitle title="الطلاب المحجوزون" subtitle="قائمة الركاب الذين قبلت طلباتهم." />
          {passengers.length === 0 ? (
            <EmptyState
              icon={<UsersRound size={28} />}
              title="لا يوجد ركاب بعد"
              detail="اقبل أول طلب وارد ليظهر الطالب هنا مع شروطه وتفاصيل التواصل."
            />
          ) : (
            <div className="space-y-3">
              {passengers.map((booking) => {
                const student = students.find((item) => item.id === booking.studentId);
                return (
                  <article key={booking.id} className="surface-card p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="title-3 text-ink">{student?.name ?? "طالب"}</p>
                        <p className="caption-2 mt-1 text-ink-muted">{student?.phone}</p>
                      </div>
                      <Badge tone="success"><Check size={13} /> محجوز</Badge>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <Badge tone="info"><Route size={13} /> {formatDistance(booking.distanceMeters)}</Badge>
                      <Badge tone="success"><Wallet size={13} /> {formatFare(booking.fare)}</Badge>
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
                      <a
                        href={`tel:${student?.phone.replace(/\s/g, "") ?? ""}`}
                        className="btn-pill h-9 text-sm"
                      >
                        <Phone size={15} /> اتصال
                      </a>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setPickup(booking.pickup, booking.pickupLabel);
                          pushToast("تم تحديد موقع الطالب", `انتقلت الخريطة إلى موقع ${student?.name ?? "الطالب"}.`, "info");
                        }}
                      >
                        <MapPin size={15} /> تحديد الموقع
                      </Button>
                    </div>
                  </article>
                );
              })}
              <Button className="w-full" variant="dark" onClick={() => completeTripForDriver(driver.id)}>
                <Check size={17} /> إنهاء الرحلة
              </Button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
