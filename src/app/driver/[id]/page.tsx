"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, BadgeCheck, CarFront, MapPin, Phone, Star } from "lucide-react";
import { remainingSeatsPhrase } from "@/lib/geo";
import { useLamha } from "@/store/lamha-store";
import { RelativeTime } from "@/components/RelativeTime";
import { Badge, EmptyState, Stars, cn } from "@/components/ui";

export default function DriverProfilePage() {
  const params = useParams<{ id: string }>();
  const { drivers, ratings } = useLamha();
  const driver = drivers.find((item) => item.id === params.id);
  const driverRatings = ratings.filter((item) => item.driverId === params.id);

  if (!driver) {
    return (
      <main className="min-h-dvh p-6">
        <EmptyState
          icon={<CarFront size={28} />}
          title="لم نعثر على هذا السائق"
          detail="ربما تم إيقاف الحساب أو أن الرابط غير صحيح."
          action={<Link href="/" className="rounded-xl bg-navy-900 px-4 py-2 text-sm text-white">العودة للخريطة</Link>}
        />
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-slate-50">
      <header className="bg-navy-900 px-4 py-5 text-white md:px-8">
        <div className="mx-auto max-w-4xl">
          <Link href="/" className="caption-2 inline-flex items-center gap-1 text-slate-300 hover:text-white">
            العودة للخريطة <ArrowRight size={15} />
          </Link>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald-500 text-navy-950">
              <CarFront size={26} />
            </span>
            <div>
              <h1 className="heading-5">{driver.name}</h1>
              <p className="caption-2 mt-1 text-slate-300">{driver.vehicleModel} · {driver.plate}</p>
            </div>
            <div className="mr-auto flex flex-wrap items-center gap-2">
              <Badge tone={driver.status === "approved" ? "success" : "warning"}>
                <BadgeCheck size={14} /> سائق موثّق
              </Badge>
              <Badge tone={driver.isOnline ? "success" : "neutral"}>
                {driver.isOnline ? "متصل الآن" : "غير متاح"}
              </Badge>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-4xl gap-6 p-4 md:grid-cols-3 md:p-8">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white md:col-span-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={driver.vehiclePhoto} alt={`صورة ${driver.vehicleModel}`} className="h-56 w-full object-cover" />
          <div className="p-4">
            <p className="caption-1 text-navy-900">عن السائق</p>
            <p className="body-6 mt-2 text-slate-600">{driver.about}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge tone="neutral"><MapPin size={14} /> قريب من حرم الجامعة</Badge>
              <Badge tone="neutral"><CarFront size={14} /> {remainingSeatsPhrase(driver.availableSeats, driver.totalSeats)}</Badge>
            </div>
          </div>
        </section>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center">
            <p className="heading-5 text-navy-900">{driver.ratingAverage.toFixed(1)}</p>
            <div className="mt-2 flex justify-center"><Stars value={driver.ratingAverage} /></div>
            <p className="caption-2 mt-2 text-slate-500">{driver.ratingCount} تقييم · {driver.completedTrips} رحلة مكتملة</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="caption-2 mb-3 rounded-lg bg-amber-50 p-2 text-amber-900">
              لا تتواصل مع السائق خارج المنصة؛ المحادثة هنا تحفظ حقوقك.
            </p>
            <p className="title-4 text-navy-900">تواصل سريع</p>
            <p className="caption-2 mt-1 text-slate-500" dir="ltr">{driver.phone}</p>
            <a
              href={`tel:${driver.phone.replace(/\s/g, "")}`}
              className="mt-3 flex h-10 items-center justify-center gap-2 rounded-xl bg-emerald-500 text-sm font-semibold text-navy-950 hover:bg-emerald-400"
            >
              <Phone size={16} /> اتصال بالسائق
            </a>
            <Link
              href="/"
              className={cn("mt-2 flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm font-medium text-navy-800 hover:border-emerald-400")}
            >
              <Star size={16} /> احجز معه من الخريطة
            </Link>
          </div>
        </aside>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 md:col-span-3">
          <h2 className="heading-6 text-navy-900">آراء الطلاب</h2>
          {driverRatings.length === 0 ? (
            <p className="body-6 mt-3 text-slate-500">لا توجد تقييمات بعد. كن أول من يقيّم رحلته مع هذا السائق.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {driverRatings.map((rating) => (
                <article key={rating.id} className="rounded-xl bg-slate-50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <Stars value={rating.score} size={14} />
                    <RelativeTime timestamp={rating.createdAt} className="caption-5 text-slate-500" />
                  </div>
                  {rating.comment && <p className="body-6 mt-2 text-slate-700">{rating.comment}</p>}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
