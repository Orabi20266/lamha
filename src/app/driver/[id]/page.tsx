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
      <main className="flex min-h-dvh items-center justify-center bg-canvas p-6">
        <div className="request-card w-full max-w-md">
          <EmptyState
            icon={<CarFront size={28} />}
            title="لم نعثر على هذا السائق"
            detail="ربما تم إيقاف الحساب أو أن الرابط غير صحيح."
            action={<Link href="/" className="btn-primary">العودة للخريطة</Link>}
          />
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-canvas">
      <header className="nav-shell h-auto min-h-14 flex-wrap py-3 md:h-auto md:min-h-[60px] md:py-4">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center gap-3">
          <Link href="/" className="caption-2 inline-flex items-center gap-1 text-ink-muted hover:text-ink">
            العودة للخريطة <ArrowRight size={15} />
          </Link>
          <div className="flex w-full flex-wrap items-center gap-4">
            <span className="grid h-12 w-12 place-items-center rounded-lg bg-navy-900 text-emerald-400">
              <CarFront size={26} />
            </span>
            <div>
              <h1 className="heading-5 text-ink">{driver.name}</h1>
              <p className="caption-2 mt-1 text-ink-muted">{driver.vehicleModel} · {driver.plate}</p>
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
        <section className="surface-card overflow-hidden md:col-span-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={driver.vehiclePhoto} alt={`صورة ${driver.vehicleModel}`} className="h-56 w-full object-cover" />
          <div className="p-4">
            <p className="caption-1 text-navy-900">عن السائق</p>
            <p className="body-6 mt-2 text-ink-muted">{driver.about}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge tone="neutral"><MapPin size={14} /> قريب من حرم الجامعة</Badge>
              <Badge tone="neutral"><CarFront size={14} /> {remainingSeatsPhrase(driver.availableSeats, driver.totalSeats)}</Badge>
            </div>
          </div>
        </section>

        <aside className="space-y-4">
          <div className="surface-card p-4 text-center">
            <p className="heading-5 text-navy-900">{driver.ratingAverage.toFixed(1)}</p>
            <div className="mt-2 flex justify-center"><Stars value={driver.ratingAverage} /></div>
            <p className="caption-2 mt-2 text-ink-muted">{driver.ratingCount} تقييم · {driver.completedTrips} رحلة مكتملة</p>
          </div>
          <div className="surface-card p-4">
            <p className="caption-2 mb-3 rounded-lg border border-line bg-soft p-2 text-ink-muted">
              لا تتواصل مع السائق خارج المنصة؛ المحادثة هنا تحفظ حقوقك.
            </p>
            <p className="title-4 text-navy-900">تواصل سريع</p>
            <p className="caption-2 mt-1 text-ink-muted" dir="ltr">{driver.phone}</p>
            <a
              href={`tel:${driver.phone.replace(/\s/g, "")}`}
              className="btn-primary mt-3"
            >
              <Phone size={16} /> اتصال بالسائق
            </a>
            <Link
              href="/"
              className={cn("btn-pill mt-2 w-full")}
            >
              <Star size={16} /> احجز معه من الخريطة
            </Link>
          </div>
        </aside>

        <section className="surface-card p-4 md:col-span-3">
          <h2 className="heading-6 text-navy-900">آراء الطلاب</h2>
          {driverRatings.length === 0 ? (
            <p className="body-6 mt-3 text-ink-muted">لا توجد تقييمات بعد. كن أول من يقيّم رحلته مع هذا السائق.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {driverRatings.map((rating) => (
                <article key={rating.id} className="rounded-lg bg-soft p-3">
                  <div className="flex items-center justify-between gap-2">
                    <Stars value={rating.score} size={14} />
                    <RelativeTime timestamp={rating.createdAt} className="caption-5 text-ink-muted" />
                  </div>
                  {rating.comment && <p className="body-6 mt-2 text-ink">{rating.comment}</p>}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
