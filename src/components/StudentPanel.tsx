"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  CarFront,
  Check,
  Clock3,
  Crosshair,
  ExternalLink,
  LoaderCircle,
  MapPin,
  MessageCircle,
  Navigation,
  Route,
  ShieldAlert,
  ShieldCheck,
  Star,
  Wallet,
  XCircle,
} from "lucide-react";
import { CONDITION_OPTIONS, conditionIcon, conditionLabel } from "@/lib/conditions";
import { searchPlaces, type PlaceResult } from "@/lib/free-geocode";
import {
  MAP_BOUNDS,
  QUICK_LOCATIONS,
  distanceMeters,
  fareFromMeters,
  formatDistance,
  formatFare,
  getCurrentPosition,
  remainingSeatsPhrase,
} from "@/lib/geo";
import {
  googleDirectionsUrl,
  isGoogleMapsConfigured,
  loadGoogleMaps,
} from "@/lib/google-maps";
import type { Booking, Driver, QuickConditionKey } from "@/lib/types";
import { useLamha } from "@/store/lamha-store";
import { RelativeTime } from "./RelativeTime";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Modal,
  SkeletonList,
  SectionTitle,
  Stars,
  TextArea,
  cn,
} from "./ui";

function RoutePicker() {
  const {
    pickup,
    pickupLabel,
    destination,
    destinationLabel,
    pickingTarget,
    setPickingTarget,
    setPickup,
    setDestination,
    setPickupLabel,
    setDestinationLabel,
    focusOnMap,
    pushToast,
  } = useLamha();
  const pickupRef = useRef<HTMLInputElement>(null);
  const destinationRef = useRef<HTMLInputElement>(null);
  const googleEnabled = isGoogleMapsConfigured();
  const [quickTarget, setQuickTarget] = useState<"pickup" | "destination">("pickup");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!googleEnabled || !pickupRef.current || !destinationRef.current) return;
    let cancelled = false;
    loadGoogleMaps()
      .then(() => {
        if (cancelled || !pickupRef.current || !destinationRef.current) return;
        const google = (window as any).google;
        const bounds = new google.maps.LatLngBounds(
          { lat: MAP_BOUNDS.minLat, lng: MAP_BOUNDS.minLng },
          { lat: MAP_BOUNDS.maxLat, lng: MAP_BOUNDS.maxLng },
        );
        const bind = (
          input: HTMLInputElement,
          onSelect: (point: { lat: number; lng: number }, label: string) => void,
        ) => {
          const autocomplete = new google.maps.places.Autocomplete(input, {
            fields: ["name", "formatted_address", "geometry"],
            bounds,
            language: "ar",
            region: "PS",
          });
          autocomplete.addListener("place_changed", () => {
            const place = autocomplete.getPlace();
            if (!place.geometry?.location) return;
            onSelect(
              { lat: place.geometry.location.lat(), lng: place.geometry.location.lng() },
              place.formatted_address || place.name || "المكان المختار",
            );
          });
        };
        bind(pickupRef.current, setPickup);
        bind(destinationRef.current, setDestination);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [googleEnabled, setPickup, setDestination]);

  // بحث مجاني بلا مفتاح، يعمل حتى على GitHub Pages.
  useEffect(() => {
    const query = searchQuery.trim();
    if (query.length < 2) {
      setSearchResults([]);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSearching(true);
      void searchPlaces(query, controller.signal)
        .then((results) => {
          if (!controller.signal.aborted) setSearchResults(results);
        })
        .catch(() => {
          if (!controller.signal.aborted) setSearchResults([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 350);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  const useMyLocation = () => {
    void getCurrentPosition().then((point) => {
      setPickup(point, "موقعي الحالي عبر GPS");
      pushToast("تم تحديد موقعك", "أصبح بإمكانك اختيار الوجهة واستعراض السائقين الأقرب.", "success");
    });
  };

  const applyQuick = (item: (typeof QUICK_LOCATIONS)[number]) => {
    if (quickTarget === "pickup") setPickup(item.point, item.label);
    else setDestination(item.point, item.label);
    pushToast("تم تحديد الموقع", `${item.label} · ظهر الآن على خريطة Google.`, "success");
  };

  const applySearchResult = (item: PlaceResult) => {
    if (quickTarget === "pickup") setPickup(item.point, item.label);
    else setDestination(item.point, item.label);
    setSearchQuery("");
    setSearchResults([]);
    pushToast("تم تحديد الموقع", `${item.label} · ${item.point.lat.toFixed(5)}, ${item.point.lng.toFixed(5)}`, "success");
  };

  const tripDistance = pickup && destination ? distanceMeters(pickup, destination) : 0;

  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-3 shadow-sm">
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-2">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-sky-100 text-sky-700">
            <Navigation size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <span className="caption-5 block text-slate-500">موقعك الحالي (نقطة الانطلاق)</span>
            <input
              ref={pickupRef}
              value={pickupLabel}
              readOnly={!googleEnabled}
              onChange={(event) => setPickupLabel(event.target.value)}
              className="w-full truncate bg-transparent text-sm font-medium text-navy-900 outline-none"
              aria-label="موقع الانطلاق"
              placeholder="ابحث عن موقعك أو حدّده بالخريطة"
            />
          </div>
          <button
            onClick={() => focusOnMap("pickup")}
            disabled={!pickup}
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-white hover:text-emerald-700 disabled:opacity-40"
            title="إظهار نقطة الانطلاق على خريطة Google"
            aria-label="إظهار نقطة الانطلاق على خريطة Google"
          >
            <Crosshair size={16} />
          </button>
          <button
            onClick={() => setPickingTarget(pickingTarget === "pickup" ? null : "pickup")}
            className={cn(
              "rounded-lg p-2 transition-colors hover:bg-white",
              pickingTarget === "pickup" ? "bg-emerald-100 text-emerald-700" : "text-slate-500",
            )}
            title="اختيار الموقع من الخريطة"
            aria-label="اختيار موقع الانطلاق من الخريطة"
          >
            <MapPin size={17} />
          </button>
          <button
            onClick={useMyLocation}
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-white hover:text-emerald-700"
            title="استخدام GPS"
            aria-label="استخدام موقع GPS الحالي"
          >
            <LocateIcon />
          </button>
        </div>

        <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-2">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-700">
            <MapPin size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <span className="caption-5 block text-slate-500">المكان المطلوب الوصول إليه</span>
            <input
              ref={destinationRef}
              value={destinationLabel}
              readOnly={!googleEnabled}
              onChange={(event) => setDestinationLabel(event.target.value)}
              className="w-full truncate bg-transparent text-sm font-medium text-navy-900 outline-none"
              aria-label="الوجهة القادمة"
              placeholder="ابحث عن وجهتك أو حدّدها بالخريطة"
            />
          </div>
          <button
            onClick={() => focusOnMap("destination")}
            disabled={!destination}
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-white hover:text-emerald-700 disabled:opacity-40"
            title="إظهار الوجهة على خريطة Google"
            aria-label="إظهار الوجهة على خريطة Google"
          >
            <Crosshair size={16} />
          </button>
          <button
            onClick={() => setPickingTarget(pickingTarget === "destination" ? null : "destination")}
            className={cn(
              "rounded-lg p-2 transition-colors hover:bg-white",
              pickingTarget === "destination" ? "bg-emerald-100 text-emerald-700" : "text-slate-500",
            )}
            title="اختيار الوجهة من الخريطة"
            aria-label="اختيار الوجهة من الخريطة"
          >
            <MapPin size={17} />
          </button>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2">
        <div className="flex shrink-0 rounded-lg bg-slate-100 p-0.5" role="group" aria-label="تطبيق الاختيار السريع على">
          {(["pickup", "destination"] as const).map((target) => (
            <button
              key={target}
              type="button"
              onClick={() => setQuickTarget(target)}
              aria-pressed={quickTarget === target}
              className={cn(
                "rounded-md px-2 py-1 text-xs font-medium transition-colors",
                quickTarget === target ? "bg-white text-navy-900 shadow-sm" : "text-slate-500",
              )}
            >
              {target === "pickup" ? "الانطلاق" : "الوجهة"}
            </button>
          ))}
        </div>
        <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto pb-0.5">
          {QUICK_LOCATIONS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => applyQuick(item)}
              className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-2 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
        <Navigation size={15} className="shrink-0 text-slate-400" />
        <input
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          aria-label="بحث عن مكان أو عنوان"
          placeholder={`ابحث عن ${quickTarget === "pickup" ? "موقع الانطلاق" : "الوجهة"} بالاسم (بدون مفتاح)`}
          className="min-w-0 flex-1 bg-transparent text-sm text-navy-900 outline-none placeholder:text-slate-400"
        />
        {searching && <LoaderCircle size={16} className="animate-spin text-emerald-600" />}
      </div>
      {searchResults.length > 0 && (
        <div className="mt-1 max-h-40 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          {searchResults.map((item, index) => (
            <button
              key={`${item.label}-${index}`}
              type="button"
              onClick={() => applySearchResult(item)}
              className="flex w-full items-start gap-2 border-b border-slate-100 px-3 py-2 text-right text-sm text-navy-800 last:border-0 hover:bg-emerald-50"
            >
              <MapPin size={15} className="mt-0.5 shrink-0 text-emerald-600" />
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              <span dir="ltr" className="caption-5 shrink-0 text-slate-400">
                {item.point.lat.toFixed(4)}, {item.point.lng.toFixed(4)}
              </span>
            </button>
          ))}
        </div>
      )}
      {searchQuery.trim().length >= 2 && !searching && searchResults.length === 0 && (
        <p className="caption-2 mt-1 text-slate-500">لا توجد نتائج مطابقة. جرّب اسماً أقصر أو استخدم الخريطة.</p>
      )}
      {!pickup || !destination ? (
        <p className="caption-2 mt-2 text-amber-700">حدّد موقعك والوجهة لعرض السائقين القريبين.</p>
      ) : (
        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2">
          <Badge tone="info"><Route size={13} /> المسافة المقدّرة: {formatDistance(tripDistance)}</Badge>
          <Badge tone="success"><Wallet size={13} /> الأجرة التقديرية: {formatFare(fareFromMeters(tripDistance))}</Badge>
        </div>
      )}
    </div>
  );
}

function LocateIcon() {
  return <CrosshairIcon />;
}

function CrosshairIcon() {
  return <Navigation size={17} className="rotate-45" />;
}

function DriverCard({
  driver,
  distance,
  onBook,
}: {
  driver: Driver;
  distance: number;
  onBook: () => void;
}) {
  const { selectDriver, selectedDriverId, focusDriverOnMap } = useLamha();
  const selected = selectedDriverId === driver.id;
  const etaMinutes = Math.max(2, Math.round(distance / 250));
  return (
    <article
      className={cn(
        "group rounded-2xl border bg-white p-3 transition-[transform,border-color,box-shadow] duration-500 ease-lamha hover:-translate-y-0.5 hover:shadow-lg",
        selected ? "border-emerald-500 shadow-md" : "border-slate-100",
      )}
    >
      <div className="flex gap-3">
        <Link
          href={`/driver/${driver.id}`}
          className="h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-100"
          aria-label={`ملف ${driver.name}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={driver.vehiclePhoto} alt={`سيارة ${driver.vehicleModel}`} className="h-full w-full object-cover" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <Link href={`/driver/${driver.id}`} className="title-2 block truncate text-navy-900 hover:text-emerald-700">
                {driver.name}
              </Link>
              <p className="caption-2 truncate text-slate-500">{driver.vehicleModel}</p>
            </div>
            <Badge tone="success" className="shrink-0">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> متصل
            </Badge>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            <Stars value={driver.ratingAverage} count={driver.ratingCount} size={14} />
            <span className="caption-2 inline-flex items-center gap-1 text-slate-600">
              <MapPin size={13} /> {formatDistance(distance)}
            </span>
          </div>
          <p className="caption-2 mt-2 text-navy-800">{remainingSeatsPhrase(driver.availableSeats, driver.totalSeats)}</p>
          <button
            type="button"
            onClick={() => focusDriverOnMap(driver.id)}
            className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-100"
            aria-label={`تتبع الموقع المباشر لـ ${driver.name}`}
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            موقع مباشر · {etaMinutes} دقائق للوصول
            <Crosshair size={13} />
          </button>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
        <Button
          size="sm"
          className="flex-1"
          onClick={() => {
            selectDriver(driver.id);
            onBook();
          }}
        >
          <CarFront size={16} /> تفاصيل وحجز
        </Button>
        <Button size="sm" variant="secondary" onClick={() => selectDriver(selected ? null : driver.id)}>
          {selected ? "إخفاء المسار" : "عرض المسار"}
        </Button>
      </div>
    </article>
  );
}

function BookingModal({
  driver,
  onClose,
  onConfirmed,
}: {
  driver: Driver;
  onClose: () => void;
  onConfirmed: (booking: Booking) => void;
}) {
  const {
    bookDriver,
    pickupLabel,
    destinationLabel,
    pickup,
    destination,
    focusDriverOnMap,
  } = useLamha();
  const [conditions, setConditions] = useState<QuickConditionKey[]>([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [step, setStep] = useState<"details" | "review">("details");
  const tripDistance = pickup && destination ? distanceMeters(pickup, destination) : 0;
  const etaMinutes = Math.max(2, Math.round(tripDistance / 250));

  const toggleCondition = (key: QuickConditionKey) => {
    setConditions((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );
  };

  const confirmBooking = () => {
    const id = bookDriver(driver.id, conditions, note);
    if (!id) {
      setError("لم يتم تأكيد الحجز. تحقق من توفر المقاعد وتحديد المسار.");
      return;
    }
    const created = useLamha.getState().bookings.find((item) => item.id === id);
    onClose();
    if (created) onConfirmed(created);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={step === "details" ? "تفاصيل الرحلة مع السائق" : "مراجعة وتأكيد الحجز"}
      wide
    >
      <div className="mb-5 flex items-center gap-2" aria-label="مراحل الحجز">
        {(["تفاصيل الرحلة", "مراجعة وتأكيد"] as const).map((label, index) => {
          const active = (step === "details" ? 0 : 1) === index;
          const done = (step === "details" ? 0 : 1) > index;
          return (
            <div key={label} className="flex flex-1 items-center gap-2">
              <span
                className={cn(
                  "grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold",
                  active || done ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-500",
                )}
              >
                {done ? <Check size={14} /> : index + 1}
              </span>
              <span className={cn("caption-2 hidden sm:inline", active ? "font-semibold text-navy-900" : "text-slate-500")}>
                {label}
              </span>
              {index === 0 && <span className="h-0.5 flex-1 rounded-full bg-slate-200" />}
            </div>
          );
        })}
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl bg-slate-50 p-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={driver.vehiclePhoto} alt="" className="h-16 w-20 rounded-xl object-cover" />
        <div className="min-w-0 flex-1">
          <p className="title-2 text-navy-900">{driver.name}</p>
          <p className="caption-2 mt-0.5 text-slate-500">{driver.vehicleModel} · {driver.plate}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <Stars value={driver.ratingAverage} count={driver.ratingCount} size={13} />
            <button
              type="button"
              onClick={() => focusDriverOnMap(driver.id)}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-200"
            >
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-600" />
              </span>
              الموقع المباشر
              <Crosshair size={12} />
            </button>
          </div>
        </div>
        <Badge tone="success"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> متصل الآن</Badge>
      </div>

      {step === "details" ? (
        <>
          <div className="mb-5 grid gap-2 rounded-2xl border border-slate-100 p-3">
            <p className="caption-2 flex items-center gap-2 text-slate-600">
              <Navigation size={15} className="text-sky-600" /> {pickupLabel}
            </p>
            <p className="caption-2 flex items-center gap-2 text-slate-600">
              <MapPin size={15} className="text-amber-600" /> {destinationLabel}
            </p>
            <div className="mt-1 flex flex-wrap gap-2 border-t border-slate-100 pt-2">
              <Badge tone="info"><Route size={13} /> {formatDistance(tripDistance)}</Badge>
              <Badge tone="success"><Wallet size={13} /> {formatFare(fareFromMeters(tripDistance))}</Badge>
              <Badge tone="neutral"><Clock3 size={13} /> وصول خلال ≈ {etaMinutes} دقيقة</Badge>
            </div>
          </div>

          <p className="caption-1 mb-3 text-navy-800">شروط الرحلة</p>
          <div className="mb-5 grid grid-cols-2 gap-2">
            {CONDITION_OPTIONS.map((option) => {
              const active = conditions.includes(option.key);
              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => toggleCondition(option.key)}
                  aria-pressed={active}
                  className={cn(
                    "flex items-center justify-between rounded-xl border p-3 text-right text-sm transition-[border-color,background-color,transform] duration-300 ease-lamha active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500",
                    active ? "border-emerald-500 bg-emerald-50 text-emerald-900" : "border-slate-200 bg-white text-slate-700 hover:border-emerald-300",
                  )}
                >
                  <span>
                    <span className="ml-1">{option.icon}</span> {option.label}
                  </span>
                  {active && <Check size={16} className="text-emerald-600" />}
                </button>
              );
            })}
          </div>

          <Field label="شرط إضافي (اختياري)">
            <TextArea
              rows={3}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="اكتب أي تفصيل تريد إيصاله إلى السائق"
            />
          </Field>
          {error && <p className="caption-2 mt-2 text-rose-600">{error}</p>}

          <div className="mt-6 flex gap-2">
            <Button
              className="flex-1"
              onClick={() => {
                if (!pickup || !destination) {
                  setError("حدّد موقع الانطلاق والوجهة قبل متابعة الحجز.");
                  return;
                }
                setError("");
                setStep("review");
              }}
            >
              متابعة إلى المراجعة <Check size={16} />
            </Button>
            <Button variant="secondary" onClick={onClose}>إلغاء</Button>
          </div>
        </>
      ) : (
        <>
          <div className="mb-4 grid gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 sm:grid-cols-2">
            <div>
              <p className="caption-2 text-slate-500">من</p>
              <p className="body-6 mt-1 font-medium text-navy-900">{pickupLabel}</p>
            </div>
            <div>
              <p className="caption-2 text-slate-500">إلى</p>
              <p className="body-6 mt-1 font-medium text-navy-900">{destinationLabel}</p>
            </div>
            <div>
              <p className="caption-2 text-slate-500">المسافة والوقت</p>
              <p className="body-6 mt-1 text-navy-900">{formatDistance(tripDistance)} · ≈ {etaMinutes} دقيقة</p>
            </div>
            <div>
              <p className="caption-2 text-slate-500">الأجرة المتوقعة</p>
              <p className="heading-6 mt-1 text-emerald-800">{formatFare(fareFromMeters(tripDistance))}</p>
            </div>
          </div>

          <div className="mb-4 rounded-2xl border border-slate-100 p-4">
            <p className="caption-1 mb-2 text-navy-800">الشروط والملاحظة</p>
            {conditions.length === 0 && !note ? (
              <p className="caption-2 text-slate-500">لا توجد شروط إضافية.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {conditions.map((key) => (
                  <Badge key={key} tone="neutral">{conditionIcon(key)} {conditionLabel(key)}</Badge>
                ))}
                {note && <Badge tone="neutral">{note}</Badge>}
              </div>
            )}
          </div>

          <div className="mb-4 flex items-start gap-2 rounded-xl bg-navy-900 p-3 text-slate-300">
            <ShieldCheck size={17} className="mt-0.5 shrink-0 text-emerald-400" />
            <p className="caption-2 leading-relaxed">
              سيُرسل الطلب إلى السائق بانتظار موافقته. يمكنك متابعة الحالة ومراسلته من داخل المنصة فقط.
            </p>
          </div>
          {error && <p className="caption-2 mb-2 text-rose-600">{error}</p>}

          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button className="flex-1" onClick={confirmBooking}>
              <Check size={16} /> تأكيد الحجز
            </Button>
            <Button variant="secondary" onClick={() => setStep("details")}>تعديل التفاصيل</Button>
            <Button variant="ghost" onClick={onClose}>إلغاء</Button>
          </div>
        </>
      )}
    </Modal>
  );
}

function BookingDetailsModal({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const { drivers, openConversation } = useLamha();
  const driver = drivers.find((item) => item.id === booking.driverId);
  const statusLabels: Record<Booking["status"], string> = {
    pending_approval: "بانتظار موافقة السائق",
    accepted: "مقبول",
    rejected: "مرفوض",
    cancelled: "ملغي",
    completed: "مكتمل",
  };

  return (
    <Modal open onClose={onClose} title="تفاصيل الرحلة كاملة" wide>
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 p-4">
          <div>
            <p className="caption-2 text-slate-500">السائق</p>
            <p className="title-2 mt-1 text-navy-900">{driver?.name ?? "سائق"}</p>
            <p className="caption-2 mt-1 text-slate-500">{driver?.vehicleModel} · {driver?.plate}</p>
          </div>
          <Badge tone={booking.status === "accepted" ? "success" : booking.status === "pending_approval" ? "warning" : "neutral"}>
            {statusLabels[booking.status]}
          </Badge>
        </div>

        <div className="grid gap-2 rounded-2xl border border-slate-100 p-4 sm:grid-cols-2">
          <div>
            <p className="caption-2 text-slate-500">من</p>
            <p className="body-6 mt-1 text-navy-900">{booking.pickupLabel}</p>
          </div>
          <div>
            <p className="caption-2 text-slate-500">إلى</p>
            <p className="body-6 mt-1 text-navy-900">{booking.destinationLabel}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-sky-50 p-4 text-center">
            <Route size={20} className="mx-auto text-sky-700" />
            <p className="heading-6 mt-2 text-navy-900">{formatDistance(booking.distanceMeters)}</p>
            <p className="caption-2 mt-1 text-slate-600">المسافة المقطوعة</p>
          </div>
          <div className="rounded-2xl bg-emerald-50 p-4 text-center">
            <Wallet size={20} className="mx-auto text-emerald-700" />
            <p className="heading-6 mt-2 text-navy-900">{formatFare(booking.fare)}</p>
            <p className="caption-2 mt-1 text-slate-600">سعر الرحلة</p>
          </div>
        </div>

        {(booking.conditions.length > 0 || booking.customNote) && (
          <div className="rounded-2xl bg-amber-50 p-4">
            <p className="caption-1 mb-2 text-amber-900">الشروط والملاحظة</p>
            <div className="flex flex-wrap gap-1.5">
              {booking.conditions.map((key) => (
                <Badge key={key} tone="neutral">{conditionIcon(key)} {conditionLabel(key)}</Badge>
              ))}
              {booking.customNote && <Badge tone="neutral">{booking.customNote}</Badge>}
            </div>
          </div>
        )}

        <p className="caption-2 text-slate-500">وقت إنشاء الطلب: {new Intl.DateTimeFormat("ar", { dateStyle: "medium", timeStyle: "short" }).format(booking.createdAt)}</p>

        <div className="flex flex-wrap gap-2 pt-2">
          <a
            href={googleDirectionsUrl(booking.pickup, booking.destination)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 text-sm font-semibold text-white hover:bg-navy-800"
          >
            <ExternalLink size={16} /> فتح المسار في Google Maps
          </a>
          <Link
            href="/messages"
            onClick={() => openConversation(booking.id)}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-navy-800 hover:border-emerald-400 hover:bg-emerald-50"
          >
            <MessageCircle size={16} /> مراسلة السائق
          </Link>
        </div>
      </div>
    </Modal>
  );
}

function RatingModal({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const { drivers, rateBooking } = useLamha();
  const driver = drivers.find((item) => item.id === booking.driverId);
  const [score, setScore] = useState(5);
  const [comment, setComment] = useState("");

  return (
    <Modal open onClose={onClose} title="قيّم رحلتك">
      <p className="body-4 mb-5 text-slate-600">كيف كانت رحلتك مع {driver?.name ?? "السائق"}؟</p>
      <div className="mb-5 flex items-center justify-center gap-2" dir="ltr">
        {Array.from({ length: 5 }).map((_, index) => (
          <button
            key={index}
            onClick={() => setScore(index + 1)}
            aria-label={`${index + 1} نجوم`}
            className="transition-transform duration-300 ease-lamha hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <Star
              size={38}
              className={index < score ? "fill-amber-400 text-amber-400" : "text-slate-300"}
            />
          </button>
        ))}
      </div>
      <Field label="تعليق (اختياري)">
        <TextArea rows={3} value={comment} onChange={(event) => setComment(event.target.value)} placeholder="شارك تجربتك مع بقية الطلاب" />
      </Field>
      <Button
        className="mt-6 w-full"
        onClick={() => {
          rateBooking(booking.id, score, comment);
          onClose();
        }}
      >
        إرسال التقييم
      </Button>
    </Modal>
  );
}

function BookingStatusCard({
  booking,
  onRate,
  onDetails,
}: {
  booking: Booking;
  onRate: () => void;
  onDetails: () => void;
}) {
  const { drivers, cancelBooking, ratings, openConversation } = useLamha();
  const driver = drivers.find((item) => item.id === booking.driverId);
  const alreadyRated = ratings.some((item) => item.bookingId === booking.id);
  const config = {
    pending_approval: {
      tone: "warning" as const,
      label: "بانتظار موافقة السائق",
      icon: <LoaderCircle size={16} className="animate-spin" />,
    },
    accepted: { tone: "success" as const, label: "تم قبول طلبك", icon: <Check size={16} /> },
    rejected: { tone: "danger" as const, label: "رفض السائق الطلب", icon: <XCircle size={16} /> },
    cancelled: { tone: "neutral" as const, label: "ألغيت الرحلة", icon: <XCircle size={16} /> },
    completed: { tone: "info" as const, label: "انتهت الرحلة", icon: <Clock3 size={16} /> },
  }[booking.status];

  return (
    <article className="rounded-2xl border border-slate-100 bg-white p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="title-3 text-navy-900">{driver?.name ?? "سائق"}</p>
          <p className="caption-2 mt-1 text-slate-500"><RelativeTime timestamp={booking.createdAt} /></p>
        </div>
        <Badge tone={config.tone}>
          {config.icon} {config.label}
        </Badge>
      </div>
      {booking.conditions.length > 0 || booking.customNote ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {booking.conditions.map((key) => (
            <Badge key={key} tone="neutral">
              {conditionIcon(key)} {conditionLabel(key)}
            </Badge>
          ))}
          {booking.customNote && <Badge tone="neutral">{booking.customNote}</Badge>}
        </div>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Badge tone="info"><Route size={13} /> {formatDistance(booking.distanceMeters)}</Badge>
        <Badge tone="success"><Wallet size={13} /> {formatFare(booking.fare)}</Badge>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={onDetails}>
          عرض التفاصيل
        </Button>
        <Link
          href="/messages"
          onClick={() => openConversation(booking.id)}
          className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-medium text-navy-800 transition-colors hover:border-emerald-400 hover:bg-emerald-50"
        >
          <MessageCircle size={15} /> الرسائل
        </Link>
        {booking.status === "pending_approval" && (
          <Button size="sm" variant="secondary" onClick={() => cancelBooking(booking.id)}>
            إلغاء الطلب
          </Button>
        )}
        {booking.status === "completed" && (
          alreadyRated ? (
            <Badge tone="success"><Check size={14} /> تم التقييم، شكراً لك</Badge>
          ) : (
            <Button size="sm" onClick={onRate}><Star size={15} /> قيّم السائق</Button>
          )
        )}
      </div>
    </article>
  );
}

export function StudentPanel() {
  const {
    pickup,
    drivers,
    bookings,
    selectedDriverId,
    setPickingTarget,
    session,
    currentStudentId,
  } = useLamha();
  const [bookingDriver, setBookingDriver] = useState<Driver | null>(null);
  const [confirmation, setConfirmation] = useState<Booking | null>(null);
  const [detailsBooking, setDetailsBooking] = useState<Booking | null>(null);
  const [ratingBooking, setRatingBooking] = useState<Booking | null>(null);
  const [sort, setSort] = useState<"distance" | "rating">("distance");
  const [listLoading, setListLoading] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setListLoading(false), 550);
    return () => window.clearTimeout(timer);
  }, []);

  const nearby = useMemo(() => {
    return drivers
      .filter((driver) => driver.status === "approved" && driver.isOnline && driver.availableSeats > 0)
      .map((driver) => ({ driver, distance: pickup ? distanceMeters(pickup, driver.location) : 0 }))
      .sort((a, b) =>
        sort === "distance"
          ? a.distance - b.distance
          : b.driver.ratingAverage - a.driver.ratingAverage,
      );
  }, [drivers, pickup, sort]);

  const myBookings = bookings.filter((booking) => booking.studentId === currentStudentId);
  const selectedDriver = drivers.find((driver) => driver.id === selectedDriverId);

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-4 md:p-6">
      <header>
        <p className="caption-2 text-emerald-700">مرحباً {session?.name ?? "بك"}</p>
        <h1 className="mt-1 text-xl font-semibold leading-7 text-navy-900 md:text-2xl md:leading-8">حدد مكانك ووجهتك، ثم اختر أقرب سائق</h1>
        <p className="body-6 mt-1 text-slate-500">
          رقمك الجامعي: <span dir="ltr" className="font-semibold text-navy-900">{session?.studentNumber ?? "-----"}</span>
          {' · '}السائقون المتصلون والمتاحون فقط، مرتّبون حسب المسافة.
        </p>
      </header>

      <div role="alert" className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
        <ShieldAlert size={19} className="mt-0.5 shrink-0 text-amber-600" />
        <p className="caption-2 leading-relaxed">
          <strong className="font-bold">حافظ على حقوقك:</strong> لا تتواصل مع السائق خارج المنصة ولا تشاركه رقم جوالك مباشرة.
          كل الرسائل والاتفاقات محفوظة هنا ويمكن الرجوع إليها عند الحاجة.
        </p>
      </div>

      <RoutePicker />

      {myBookings.length > 0 && (
        <section>
          <SectionTitle title="طلباتك" subtitle="تتحدّث الحالة فوراً عند ردّ السائق." />
          <div className="space-y-2">
            {myBookings.slice(0, 4).map((booking) => (
              <BookingStatusCard
                key={booking.id}
                booking={booking}
                onRate={() => setRatingBooking(booking)}
                onDetails={() => setDetailsBooking(booking)}
              />
            ))}
          </div>
        </section>
      )}

      <section className="flex-1">
        <div className="mb-4 flex items-center justify-between gap-2">
          <SectionTitle title={`السائقون القريبون (${nearby.length})`} />
          <button
            onClick={() => setSort(sort === "distance" ? "rating" : "distance")}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-navy-800 transition-colors hover:border-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <ArrowUpDown size={15} /> {sort === "distance" ? "الأقرب أولاً" : "الأعلى تقييماً"}
          </button>
        </div>
        {listLoading ? (
          <SkeletonList rows={4} />
        ) : nearby.length === 0 ? (
          <EmptyState
            icon={<CarFront size={28} />}
            title="لا يوجد سائقون متاحون الآن"
            detail="كل السيارات القريبة ممتلئة أو غير متصلة. جرّب تحديد وجهة أخرى أو انتظر قليلاً."
            action={<Button variant="secondary" onClick={() => setPickingTarget("pickup")}>تغيير موقع الانطلاق</Button>}
          />
        ) : (
          <div className="space-y-3">
            {nearby.map(({ driver, distance }) => (
              <DriverCard
                key={driver.id}
                driver={driver}
                distance={distance}
                onBook={() => setBookingDriver(driver)}
              />
            ))}
          </div>
        )}
      </section>

      <div className="flex items-center gap-2 rounded-xl bg-navy-900 p-3 text-slate-300">
        <ShieldCheck size={18} className="shrink-0 text-emerald-400" />
        <p className="caption-2">وثائق السائقين مراجَعة من المشرف، ورقم الجوال لا يظهر إلا بعد قبول طلبك.</p>
      </div>

      {selectedDriver && !bookingDriver && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
          <p className="caption-2 flex-1 text-emerald-900">تم عرض مسار {selectedDriver.name} على الخريطة.</p>
          <Button size="sm" onClick={() => setBookingDriver(selectedDriver)}>احجز الآن</Button>
        </div>
      )}

      {bookingDriver && (
        <BookingModal
          driver={bookingDriver}
          onClose={() => setBookingDriver(null)}
          onConfirmed={setConfirmation}
        />
      )}
      {confirmation && (
        <BookingDetailsModal booking={confirmation} onClose={() => setConfirmation(null)} />
      )}
      {detailsBooking && (
        <BookingDetailsModal booking={detailsBooking} onClose={() => setDetailsBooking(null)} />
      )}
      {ratingBooking && <RatingModal booking={ratingBooking} onClose={() => setRatingBooking(null)} />}
    </div>
  );
}
