"use client";

import { useEffect, useMemo, useState } from "react";
import { LoaderCircle, MapPin, Search, X } from "lucide-react";
import { searchPlaces, type PlaceResult } from "@/lib/free-geocode";
import { distanceMeters, formatDistance, UNIVERSITY_LOCATION } from "@/lib/geo";
import { nearbyLandmarks } from "@/lib/landmarks";
import { useLamha } from "@/store/lamha-store";
import { cn } from "./ui";

/** بحث مباشر فوق الخريطة، يحدّد نقطة الانطلاق أو الوجهة دون مفتاح API. */
export function MapSearch() {
  const {
    pickingTarget,
    pickup,
    destination,
    myLocation,
    setPickup,
    setDestination,
    pushToast,
  } = useLamha();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);

  const target = pickingTarget ?? "destination";
  const anchor =
    target === "destination"
      ? (pickup ?? myLocation ?? UNIVERSITY_LOCATION)
      : (myLocation ?? pickup ?? UNIVERSITY_LOCATION);

  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSearching(true);
      void searchPlaces(text, controller.signal, anchor)
        .then((places) => {
          if (!controller.signal.aborted) setResults(places);
        })
        .catch(() => {
          if (!controller.signal.aborted) setResults([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, anchor]);

  const suggestions = useMemo(() => {
    if (!open) return [];
    const text = query.trim().toLowerCase();
    const local = nearbyLandmarks(anchor, 8)
      .filter((item) => !text || item.label.toLowerCase().includes(text))
      .map<PlaceResult & { distance: number }>((item) => ({
        label: item.label,
        point: item.point,
        distance: distanceMeters(anchor, item.point),
      }));
    if (text.length < 2) return local.slice(0, 5);
    const seen = new Set(local.map((item) => item.label));
    const remote = results
      .filter((item) => !seen.has(item.label))
      .map<PlaceResult & { distance: number }>((item) => ({
        ...item,
        distance: distanceMeters(anchor, item.point),
      }))
      .filter((item) => item.distance <= 150_000);
    return [...local, ...remote]
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 7);
  }, [open, query, results, anchor]);

  const applyPlace = (place: PlaceResult) => {
    if (target === "pickup") setPickup(place.point, place.label);
    else setDestination(place.point, place.label);
    setQuery("");
    setResults([]);
    setOpen(false);
    pushToast(
      target === "pickup" ? "تم تحديد نقطة الانطلاق" : "تم تحديد الوجهة",
      `${place.label} · ${place.point.lat.toFixed(5)}, ${place.point.lng.toFixed(5)}`,
      "success",
    );
  };

  return (
    <div className="surface-card absolute right-4 top-28 z-30 w-[min(22rem,calc(100%-2rem))] p-2 shadow-pop">
      <div className="flex items-center gap-2 rounded-lg border border-line bg-white px-2">
        <Search size={16} className="shrink-0 text-emerald-700" />
        <input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="ابحث عن موقع على الخريطة"
          aria-label="البحث عن موقع على الخريطة"
          className="h-9 min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted"
        />
        {searching && <LoaderCircle size={15} className="animate-spin text-emerald-700" />}
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setResults([]);
            }}
            aria-label="مسح البحث"
            className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-ink-muted hover:bg-soft"
          >
            <X size={14} />
          </button>
        )}
      </div>
      <p className="caption-5 mt-1 px-1 text-ink-muted">
        النتيجة تطبّق على {target === "pickup" ? "نقطة الانطلاق" : "الوجهة"}
        {pickingTarget ? "" : " (الافتراضي)"} · أو انقر على الخريطة بعد اختيار النقطة.
      </p>
      {open && suggestions.length > 0 && (
        <ul className="mt-2 max-h-56 overflow-y-auto rounded-lg border border-line bg-white" role="listbox">
          {suggestions.map((item) => (
            <li key={`${item.label}-${item.point.lat}-${item.point.lng}`}>
              <button
                type="button"
                onClick={() => applyPlace(item)}
                className={cn(
                  "flex w-full items-start gap-2 border-b border-line px-2 py-2 text-right transition-colors last:border-0 hover:bg-soft",
                )}
              >
                <MapPin size={15} className="mt-0.5 shrink-0 text-emerald-700" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">{item.label}</span>
                  <span className="caption-5 block text-ink-muted">
                    {formatDistance(item.distance)} من نقطة البحث
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && query.trim().length >= 2 && searching && suggestions.length === 0 && (
        <p className="caption-2 px-1 py-2 text-ink-muted">جارٍ البحث عن المواقع القريبة...</p>
      )}
    </div>
  );
}
