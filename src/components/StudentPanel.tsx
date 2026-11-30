"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  CarFront,
  Check,
  ChevronDown,
  Clock3,
  Crosshair,
  ExternalLink,
  LoaderCircle,
  MapPin,
  MessageCircle,
  Navigation,
  Route,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  UserRound,
  Wallet,
  XCircle,
} from "lucide-react";
import { CONDITION_OPTIONS, conditionIcon, conditionLabel } from "@/lib/conditions";
import { searchPlaces, type PlaceResult } from "@/lib/free-geocode";
import { nearbyLandmarks } from "@/lib/landmarks";
import {
  MAP_BOUNDS,
  QUICK_LOCATIONS,
  UNIVERSITY_LOCATION,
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
import { wazeDirectionsUrl } from "@/lib/waze";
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
    myLocation,
    myLocationAccurate,
  } = useLamha();
  const pickupRef = useRef<HTMLInputElement>(null);
  const destinationRef = useRef<HTMLInputElement>(null);
  const googleEnabled = isGoogleMapsConfigured();
  const [quickTarget, setQuickTarget] = useState<"pickup" | "destination">("destination");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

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
      const near = quickTarget === "destination" ? pickup : (myLocation ?? pickup);
      void searchPlaces(query, controller.signal, near ?? undefined)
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
  }, [searchQuery, quickTarget, pickup, myLocation]);

  // المعالم القريبة هي الخيار الأول دائماً؛ البحث النصي يضيف نتائج Photon القريبة من نقطة البداية.
  const searchOrigin = quickTarget === "destination" ? (pickup ?? myLocation) : (myLocation ?? pickup);
  const suggestions = useMemo<Array<PlaceResult & { distance?: number }>>(() => {
    if (!searchOpen) return [];
    const query = searchQuery.trim().toLowerCase();
    const anchor = searchOrigin ?? UNIVERSITY_LOCATION;
    const local: Array<PlaceResult & { distance?: number }> = nearbyLandmarks(anchor, 12)
      .filter((item) => !query || item.label.toLowerCase().includes(query))
      .map((item) => ({
        label: item.label,
        point: item.point,
        distance: distanceMeters(anchor, item.point),
      }));
    if (query.length < 2) return local.slice(0, 8);
    const seen = new Set(local.map((item) => item.label));
    const remote = searchResults
      .filter((item) => !seen.has(item.label))
      .map((item) => ({ ...item, distance: distanceMeters(anchor, item.point) }))
      .filter((item) => item.distance <= 150_000);
    return [...local, ...remote]
      .sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0))
      .slice(0, 10);
  }, [searchOpen, searchQuery, searchResults, searchOrigin]);

  const applySuggestion = (item: PlaceResult) => {
    if (quickTarget === "pickup") setPickup(item.point, item.label);
    else setDestination(item.point, item.label);
    setSearchQuery("");
    setSearchResults([]);
    setSearchOpen(false);
    pushToast("تم تحديد الموقع", `${item.label} · ${item.point.lat.toFixed(5)}, ${item.point.lng.toFixed(5)}`, "success");
  };

  const useMyLocation = () => {
    void getCurrentPosition().then((point) => {
      setPickup(point, "موقعي الحالي عبر GPS");
      pushToast("تم تحديد موقعك", "أصبح بإمكانك اختيار الوجهة واستعراض السائقين الأقرب.", "success");
    });
  };

  const applyQuick = (item: (typeof QUICK_LOCATIONS)[number]) => {
    if (quickTarget === "pickup") setPickup(item.point, item.label);
    else setDestination(item.point, item.label);
    pushToast("تم تحديد الموقع", `${item.label} · ظهر الآن على الخريطة.`, "success");
  };

  const tripDistance = pickup && destination ? distanceMeters(pickup, destination) : 0;

  return (
    <section className="request-card" aria-labelledby="ride-request-title">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="caption-2 text-emerald-700">احجز رحلتك الجامعية</p>
          <h2 id="ride-request-title" className="title-2 mt-1 text-ink">إلى أين تريد الذهاب؟</h2>
        </div>
        <Badge tone="neutral" className="shrink-0">جامعة بيرزيت</Badge>
      </div>

      <div className="relative">
        <span className="absolute right-[15px] top-10 h-8 w-px bg-line" aria-hidden="true" />
        <div className="space-y-2">
          <div className="field-row">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-emerald-50">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
            </span>
            <div className="min-w-0 flex-1">
              <span className="caption-5 block text-ink-muted">نقطة الانطلاق</span>
              <input
                ref={pickupRef}
                value={pickupLabel}
                readOnly={!googleEnabled}
                onChange={(event) => setPickupLabel(event.target.value)}
                className="w-full truncate bg-transparent text-sm font-medium text-ink outline-none"
                aria-label="موقع الانطلاق"
                placeholder="ابحث عن موقعك أو حدّده بالخريطة"
              />
            </div>
            <button
              onClick={() => focusOnMap("pickup")}
              disabled={!pickup}
              className="icon-button disabled:opacity-40"
              title="إظهار نقطة الانطلاق على الخريطة"
              aria-label="إظهار نقطة الانطلاق على الخريطة"
            >
              <Crosshair size={16} />
            </button>
            <button
              data-active={pickingTarget === "pickup"}
              onClick={() => setPickingTarget(pickingTarget === "pickup" ? null : "pickup")}
              className="icon-button"
              title="اختيار الموقع من الخريطة"
              aria-label="اختيار موقع الانطلاق من الخريطة"
            >
              <MapPin size={17} />
            </button>
            <button
              onClick={useMyLocation}
              className="icon-button"
              title="استخدام GPS"
              aria-label="استخدام موقع GPS الحالي"
            >
              <LocateIcon />
            </button>
          </div>

          <div className="field-row">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-amber-50">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-600" />
            </span>
            <div className="min-w-0 flex-1">
              <span className="caption-5 block text-ink-muted">الوجهة</span>
              <input
                ref={destinationRef}
                value={destinationLabel}
                readOnly={!googleEnabled}
                onChange={(event) => setDestinationLabel(event.target.value)}
                className="w-full truncate bg-transparent text-sm font-medium text-ink outline-none"
                aria-label="الوجهة القادمة"
                placeholder="ابحث عن وجهتك أو حدّدها بالخريطة"
              />
            </div>
            <button
              onClick={() => focusOnMap("destination")}
              disabled={!destination}
              className="icon-button disabled:opacity-40"
              title="إظهار الوجهة على الخريطة"
              aria-label="إظهار الوجهة على الخريطة"
            >
              <Crosshair size={16} />
            </button>
            <button
              data-active={pickingTarget === "destination"}
              onClick={() => setPickingTarget(pickingTarget === "destination" ? null : "destination")}
              className="icon-button"
              title="اختيار الوجهة من الخريطة"
              aria-label="اختيار الوجهة من الخريطة"
            >
              <MapPin size={17} />
            </button>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="chip"><Clock3 size={14} /> الآن</span>
        <span className="chip"><UserRound size={14} /> لنفسك</span>
        <span className="chip">جامعة بيرزيت · فلسطين</span>
      </div>

      {!myLocationAccurate && (
        <button
          type="button"
          onClick={() => setPickingTarget("pickup")}
          className="mt-3 flex w-full items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-right text-xs text-amber-900"
        >
          <LocateIcon />
          <span className="flex-1">لم نتمكّن من قراءة موقعك بدقة — اضغط هنا ثم حدّد موقعك على الخريطة.</span>
        </button>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          data-active={pickingTarget === "pickup"}
          onClick={() => setPickingTarget(pickingTarget === "pickup" ? null : "pickup")}
          className={cn(
            "btn-pill h-10 justify-center gap-1.5 text-xs",
            pickingTarget === "pickup" && "bg-emerald-700 text-white",
          )}
        >
          <MapPin size={14} /> {pickingTarget === "pickup" ? "انقر على الخريطة…" : "تحديد الانطلاق بالخريطة"}
        </button>
        <button
          type="button"
          data-active={pickingTarget === "destination"}
          onClick={() => setPickingTarget(pickingTarget === "destination" ? null : "destination")}
          className={cn(
            "btn-pill h-10 justify-center gap-1.5 text-xs",
            pickingTarget === "destination" && "bg-amber-600 text-white",
          )}
        >
          <MapPin size={14} /> {pickingTarget === "destination" ? "انقر على الخريطة…" : "تحديد الوجهة بالخريطة"}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
        <div className="flex shrink-0 rounded-full bg-soft p-0.5" role="group" aria-label="تطبيق الاختيار السريع على">
          {(["pickup", "destination"] as const).map((target) => (
            <button
              key={target}
              type="button"
              onClick={() => setQuickTarget(target)}
              aria-pressed={quickTarget === target}
              className={cn(
                "rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                quickTarget === target ? "bg-navy-900 text-on-accent" : "text-ink-muted hover:text-ink",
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
              className="chip shrink-0 whitespace-nowrap"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="field-row mt-3">
        <Search size={16} className="shrink-0 text-ink-muted" />
        <input
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          onFocus={() => setSearchOpen(true)}
          aria-label="بحث عن مكان أو معلم مشهور"
          placeholder={`ابحث عن ${quickTarget === "pickup" ? "موقع الانطلاق" : "الوجهة"} أو اختر معلماً قريباً`}
          className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted"
        />
        {searching && <LoaderCircle size={16} className="animate-spin text-emerald-700" />}
      </div>
      {suggestions.length > 0 && (
        <div className="surface-card mt-1 max-h-56 overflow-y-auto p-1 shadow-pop" role="listbox" aria-label="المعالم القريبة ونتائج البحث">
          <p className="caption-5 px-2 py-1.5 text-ink-muted">
            {searchQuery.trim().length >= 2 ? "نتائج البحث والمعالم القريبة" : "معالم مشهورة قريبة"}
          </p>
          {suggestions.map((item, index) => (
            <button
              key={`${item.label}-${index}`}
              type="button"
              role="option"
              aria-selected={false}
              onClick={() => applySuggestion(item)}
              className="flex w-full items-center gap-2 rounded-lg border-b border-line px-3 py-2 text-right text-sm text-ink last:border-0 hover:bg-soft"
            >
              <MapPin size={15} className="shrink-0 text-emerald-700" />
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              <span dir="ltr" className="caption-5 shrink-0 text-ink-muted">
                {item.distance !== undefined ? formatDistance(item.distance) : `${item.point.lat.toFixed(4)}, ${item.point.lng.toFixed(4)}`}
              </span>
            </button>
          ))}
        </div>
      )}
      {searchQuery.trim().length >= 2 && !searching && suggestions.length === 0 && (
        <p className="caption-2 mt-1 text-ink-muted">لا توجد نتائج مطابقة. جرّب اسماً أقصر أو استخدم الخريطة.</p>
      )}
      {!pickup || !destination ? (
        <p className="caption-2 mt-2 text-amber-800">حدّد موقعك والوجهة لعرض السائقين القريبين.</p>
      ) : (
        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-line pt-2">
          <Badge tone="info"><Route size={13} /> المسافة المقدّرة: {formatDistance(tripDistance)}</Badge>
          <Badge tone="success"><Wallet size={13} /> الأجرة التقديرية: {formatFare(fareFromMeters(tripDistance))}</Badge>
          <a
            href={wazeDirectionsUrl(pickup, destination)}
            target="_blank"
            rel="noreferrer"
            className="chip"
          >
            <ExternalLink size={13} /> الاتجاهات في Waze
          </a>
        </div>
      )}
      <button
        type="button"
        className="btn-primary mt-4"
        onClick={() => document.getElementById("nearby-drivers")?.scrollIntoView({ behavior: "smooth", block: "start" })}
      >
        <Search size={17} /> ابحث عن سائق قريب
      </button>
    </section>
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
        "surface-card group p-4 transition-[transform,border-color,box-shadow] duration-500 ease-lamha hover:-translate-y-0.5 hover:shadow-pop",
        selected && "border-navy-900 ring-1 ring-navy-900/10",
      )}
    >
      <div className="flex gap-3">
        <Link
          href={`/driver/${driver.id}`}
          className="h-20 w-24 shrink-0 overflow-hidden rounded-lg bg-soft"
          aria-label={`ملف ${driver.name}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={driver.vehiclePhoto} alt={`سيارة ${driver.vehicleModel}`} className="h-full w-full object-cover" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <Link href={`/driver/${driver.id}`} className="title-2 block truncate text-ink hover:text-emerald-700">
                {driver.name}
              </Link>
              <p className="caption-2 truncate text-ink-muted">{driver.vehicleModel}</p>
            </div>
            <Badge tone="success" className="shrink-0">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> متصل
            </Badge>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            <Stars value={driver.ratingAverage} count={driver.ratingCount} size={14} />
            <span className="caption-2 inline-flex items-center gap-1 text-ink-muted">
              <MapPin size={13} /> {formatDistance(distance)}
            </span>
          </div>
          <p className="caption-2 mt-2 text-ink">{remainingSeatsPhrase(driver.availableSeats, driver.totalSeats)}</p>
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
      <div className="mt-3 flex items-center gap-2 border-t border-line pt-3">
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
  const tripDistance = pickup && destination ? distanceMeters(pickup, destination) : 0;
  const etaMinutes = Math.max(2, Math.round(tripDistance / 250));
  const [conditions, setConditions] = useState<QuickConditionKey[]>([]);
  const [note, setNote] = useState("");
  const [showNote, setShowNote] = useState(false);
  const [fareText, setFareText] = useState(String(fareFromMeters(tripDistance)));
  const [step, setStep] = useState<"details" | "confirm">("details");
  const [error, setError] = useState("");
  const parsedFare = Math.round(Number(fareText) * 100) / 100;

  const toggleCondition = (key: QuickConditionKey) => {
    setConditions((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );
  };

  const continueToConfirm = () => {
    if (!pickup || !destination) {
      setError("حدّد موقع الانطلاق والوجهة قبل الحجز.");
      return;
    }
    if (!Number.isFinite(parsedFare) || parsedFare <= 0) {
      setError("أدخل سعراً صحيحاً أكبر من صفر قبل الحجز.");
      return;
    }
    setError("");
    setStep("confirm");
  };

  const sendBooking = () => {
    const id = bookDriver(driver.id, conditions, note, parsedFare);
    if (!id) {
      setError("لم يتم إرسال الطلب. تحقق من توفر المقاعد وتحديد المسار والسعر.");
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
      title={step === "confirm" ? "تأكيد إرسال الطلب" : "تفاصيل الرحلة والحجز"}
      wide
      footer={
        step === "details" ? (
          <div className="flex gap-2">
            <Button className="flex-1" onClick={continueToConfirm}>
              <Check size={16} /> تأكيد الحجز
            </Button>
            <Button variant="secondary" onClick={onClose}>إلغاء</Button>
          </div>
        ) : (
          <div className="flex gap-2">
            <Button className="flex-1" onClick={sendBooking}>
              <Check size={16} /> إرسال الطلب إلى {driver.name}
            </Button>
            <Button variant="secondary" onClick={() => setStep("details")}>رجوع</Button>
          </div>
        )
      }
    >
      <div className={cn(step === "confirm" && "hidden")}>
      <div className="mb-4 flex items-center gap-3 rounded-xl bg-soft p-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={driver.vehiclePhoto} alt="" className="h-14 w-16 shrink-0 rounded-lg object-cover" />
        <div className="min-w-0 flex-1">
          <p className="title-3 truncate text-ink">{driver.name}</p>
          <p className="caption-2 mt-0.5 truncate text-ink-muted">{driver.vehicleModel} · {driver.plate}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <Stars value={driver.ratingAverage} count={driver.ratingCount} size={12} />
            <button
              type="button"
              onClick={() => focusDriverOnMap(driver.id)}
              className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-1 text-xs font-medium text-emerald-800 shadow-card"
            >
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-600" />
              </span>
              الموقع المباشر <Crosshair size={12} />
            </button>
          </div>
        </div>
        <Badge tone="success">متصل الآن</Badge>
      </div>

      <div className="mb-4 space-y-2 rounded-xl border border-line p-3">
        <p className="caption-2 flex items-center gap-2 text-ink">
          <Navigation size={15} className="shrink-0 text-sky-600" /> {pickupLabel}
        </p>
        <p className="caption-2 flex items-center gap-2 text-ink">
          <MapPin size={15} className="shrink-0 text-amber-600" /> {destinationLabel}
        </p>
        <div className="flex flex-wrap gap-2 border-t border-line pt-2">
          <Badge tone="info"><Route size={13} /> {formatDistance(tripDistance)}</Badge>
          <Badge tone="success"><Wallet size={13} /> {formatFare(Number.isFinite(parsedFare) ? parsedFare : 0)}</Badge>
          <Badge tone="neutral"><Clock3 size={13} /> ≈ {etaMinutes} دقيقة</Badge>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
          <div className="min-w-0">
            <p className="caption-2 font-medium text-emerald-900">سعر الرحلة المقترح</p>
            <p className="caption-3 mt-0.5 text-emerald-800">
              يمكنك تحديد السعر قبل الإرسال، وللسائق قبوله أو تعديله بعد وصول الطلب.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2" dir="ltr">
            <input
              type="number"
              min="0"
              step="0.5"
              value={fareText}
              onChange={(event) => setFareText(event.target.value)}
              aria-label="سعر الرحلة المقترح بالشواكل"
              className="h-10 w-24 rounded-lg border border-line bg-white px-2 text-sm text-ink outline-none focus:border-emerald-600"
            />
            <span className="text-sm font-semibold text-emerald-900">₪</span>
          </div>
        </div>
      </div>

      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="caption-1 text-ink">شروط الرحلة (اختياري)</p>
        <button
          type="button"
          onClick={() => setShowNote((current) => !current)}
          className="caption-2 inline-flex items-center gap-1 text-ink-muted hover:text-ink"
        >
          {showNote ? "إخفاء الملاحظة" : "إضافة ملاحظة"}
          <ChevronDown size={14} className={cn("transition-transform", showNote && "rotate-180")} />
        </button>
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        {CONDITION_OPTIONS.map((option) => {
          const active = conditions.includes(option.key);
          return (
            <button
              key={option.key}
              type="button"
              onClick={() => toggleCondition(option.key)}
              aria-pressed={active}
              data-active={active}
              className="chip"
            >
              {option.icon} {option.label} {active && <Check size={13} />}
            </button>
          );
        })}
      </div>
      {showNote && (
        <Field label="شرط إضافي (اختياري)">
          <TextArea
            rows={2}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="اكتب أي تفصيل تريد إيصاله إلى السائق"
          />
        </Field>
      )}

      <div className="mb-3 flex items-start gap-2 rounded-xl bg-navy-900 p-3 text-slate-300">
        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-emerald-400" />
        <p className="caption-2 leading-relaxed">
          سيُرسل الطلب إلى السائق بانتظار موافقته. يمكنك متابعة الحالة ومراسلته من داخل المنصة فقط.
        </p>
      </div>
      </div>
      {step === "confirm" && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-white text-emerald-700 shadow-card">
            <ShieldCheck size={26} />
          </span>
          <p className="title-2 mt-3 text-ink">تأكيد الحجز مع {driver.name}</p>
          <p className="body-6 mx-auto mt-2 max-w-lg leading-relaxed text-ink-muted">
            هل تريد إرسال طلب الرحلة إلى {driver.name} بسعر {formatFare(parsedFare)}؟ سيبقى الطلب بانتظار موافقته، وله تعديل السعر قبل قبوله أو رفضه.
          </p>
          <div className="mt-4 grid gap-2 text-right sm:grid-cols-2">
            <div className="rounded-xl bg-white p-3">
              <p className="caption-3 text-ink-muted">نقطة الانطلاق</p>
              <p className="caption-2 mt-1 truncate text-ink">{pickupLabel}</p>
            </div>
            <div className="rounded-xl bg-white p-3">
              <p className="caption-3 text-ink-muted">الوجهة</p>
              <p className="caption-2 mt-1 truncate text-ink">{destinationLabel}</p>
            </div>
          </div>
        </div>
      )}
      {error && <p className="caption-2 mb-2 text-rose-700">{error}</p>}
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
    <Modal
      open
      onClose={onClose}
      title="تفاصيل الرحلة كاملة"
      wide
      footer={
        <div className="flex flex-wrap gap-2">
          <a href={wazeDirectionsUrl(booking.pickup, booking.destination)} target="_blank" rel="noreferrer" className="btn-primary">
            <ExternalLink size={16} /> فتح المسار في Waze
          </a>
          <a href={googleDirectionsUrl(booking.pickup, booking.destination)} target="_blank" rel="noreferrer" className="btn-pill h-11">
            <ExternalLink size={16} /> Google Maps
          </a>
          <Link href="/messages" onClick={() => openConversation(booking.id)} className="btn-pill h-11">
            <MessageCircle size={16} /> مراسلة السائق
          </Link>
        </div>
      }
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-soft p-4">
          <div>
            <p className="caption-2 text-ink-muted">السائق</p>
            <p className="title-2 mt-1 text-ink">{driver?.name ?? "سائق"}</p>
            <p className="caption-2 mt-1 text-ink-muted">{driver?.vehicleModel} · {driver?.plate}</p>
          </div>
          <Badge tone={booking.status === "accepted" ? "success" : booking.status === "pending_approval" ? "warning" : "neutral"}>
            {statusLabels[booking.status]}
          </Badge>
        </div>

        <div className="grid gap-2 rounded-2xl border border-line p-4 sm:grid-cols-2">
          <div>
            <p className="caption-2 text-ink-muted">من</p>
            <p className="body-6 mt-1 text-ink">{booking.pickupLabel}</p>
          </div>
          <div>
            <p className="caption-2 text-ink-muted">إلى</p>
            <p className="body-6 mt-1 text-ink">{booking.destinationLabel}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-sky-50 p-4 text-center">
            <Route size={20} className="mx-auto text-sky-700" />
            <p className="heading-6 mt-2 text-ink">{formatDistance(booking.distanceMeters)}</p>
            <p className="caption-2 mt-1 text-ink-muted">المسافة المقطوعة</p>
          </div>
          <div className="rounded-2xl bg-emerald-50 p-4 text-center">
            <Wallet size={20} className="mx-auto text-emerald-700" />
            <p className="heading-6 mt-2 text-ink">{formatFare(booking.fare)}</p>
            <p className="caption-2 mt-1 text-ink-muted">سعر الرحلة</p>
            {booking.proposedFare && Math.abs(booking.proposedFare - booking.fare) > 0.001 && (
              <p className="caption-3 mt-1 text-emerald-800">
                مقترح الطالب: {formatFare(booking.proposedFare)}
              </p>
            )}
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

        <p className="caption-2 text-ink-muted">وقت إنشاء الطلب: {new Intl.DateTimeFormat("ar", { dateStyle: "medium", timeStyle: "short" }).format(booking.createdAt)}</p>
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
      <p className="body-4 mb-5 text-ink-muted">كيف كانت رحلتك مع {driver?.name ?? "السائق"}؟</p>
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
    <article className="surface-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="title-3 text-ink">{driver?.name ?? "سائق"}</p>
          <p className="caption-2 mt-1 text-ink-muted"><RelativeTime timestamp={booking.createdAt} /></p>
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
          className="btn-pill h-9 text-sm"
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
    <div className="flex h-full flex-col gap-4 overflow-y-auto bg-canvas p-4 md:p-6">
      <header>
        <p className="caption-2 text-emerald-700">مرحباً {session?.name ?? "بك"}</p>
        <h1 className="heading-5 mt-1 text-ink">حدد مكانك ووجهتك، ثم اختر أقرب سائق</h1>
        <p className="body-6 mt-1 text-ink-muted">
          رقمك الجامعي: <span dir="ltr" className="font-semibold text-ink">{session?.studentNumber ?? "-----"}</span>
          {' · '}السائقون المتصلون والمتاحون فقط، مرتّبون حسب المسافة.
        </p>
      </header>

      <div role="alert" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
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

      <section id="nearby-drivers" className="flex-1 scroll-mt-4">
        <div className="mb-4 flex items-center justify-between gap-2">
          <SectionTitle title={`السائقون القريبون (${nearby.length})`} subtitle="اختر السائق ثم راجع تفاصيل الرحلة قبل التأكيد." />
          <button
            onClick={() => setSort(sort === "distance" ? "rating" : "distance")}
            className="chip whitespace-nowrap"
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
