import type { GeoPoint } from "./types";

// حدود الخريطة تغطي رام الله / بيرزيت / البيرة والخليل / بوليتكنك فلسطين.
export const MAP_BOUNDS = {
  minLat: 31.45,
  maxLat: 32.06,
  minLng: 35.02,
  maxLng: 35.32,
};

export const PALESTINE_CENTER = { lat: 31.9589, lng: 35.1886 };
export const UNIVERSITY_LOCATION = { lat: 31.9589, lng: 35.1886 };
export const UNIVERSITY_NAME = "جامعة بيرزيت";

/** أماكن شائعة يمكن اختيارها بضغطة واحدة دون فتح البحث. */
export const QUICK_LOCATIONS = [
  { label: UNIVERSITY_NAME, point: UNIVERSITY_LOCATION },
  { label: "جامعة بوليتكنك فلسطين", point: { lat: 31.5336282, lng: 35.0979762 } },
  { label: "الخليل", point: { lat: 31.528902, lng: 35.0944873 } },
  { label: "رام الله", point: { lat: 31.9025, lng: 35.2045 } },
  { label: "البيرة", point: { lat: 31.9167, lng: 35.2 } },
  // إحداثيات رابط الخريطة الرئيسي الذي حدّده المستخدم.
  { label: "الخريطة الرئيسية", point: { lat: 31.62112, lng: 35.0355456 } },
] as const;

export const WORLD_WIDTH = 1200;
export const WORLD_HEIGHT = 900;

export function toWorld(point: GeoPoint) {
  return {
    x: ((point.lng - MAP_BOUNDS.minLng) / (MAP_BOUNDS.maxLng - MAP_BOUNDS.minLng)) * WORLD_WIDTH,
    y: ((MAP_BOUNDS.maxLat - point.lat) / (MAP_BOUNDS.maxLat - MAP_BOUNDS.minLat)) * WORLD_HEIGHT,
  };
}

export function fromWorld(x: number, y: number): GeoPoint {
  return {
    lng: MAP_BOUNDS.minLng + (x / WORLD_WIDTH) * (MAP_BOUNDS.maxLng - MAP_BOUNDS.minLng),
    lat: MAP_BOUNDS.maxLat - (y / WORLD_HEIGHT) * (MAP_BOUNDS.maxLat - MAP_BOUNDS.minLat),
  };
}

export function distanceMeters(a: GeoPoint, b: GeoPoint) {
  const earthRadius = 6_371_000;
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadius * Math.asin(Math.sqrt(h));
}

export function formatDistance(meters: number) {
  if (meters < 1000) return `${Math.round(meters / 10) * 10} م`;
  return `${(meters / 1000).toFixed(1)} كم`;
}

/** أجرة تقديرية: 3 شواكل + 2.5 شيكل لكل كم بعد أول كيلومترين. */
export function fareFromMeters(meters: number) {
  const kilometers = Math.max(0, meters / 1000);
  return Number((3 + Math.max(0, kilometers - 2) * 2.5).toFixed(2));
}

export function formatFare(amount: number) {
  return `${amount.toFixed(2)} ₪`;
}

/** يقرأ موقع المتصفح، ويعود إلى مركز فلسطين إذا رفض المستخدم أو تعذّر تحديد الموقع. */
export function getCurrentPosition(): Promise<GeoPoint> {
  return requestCurrentLocation().then((result) => result.point);
}

/**
 * نسخة تُخبرنا فيها بما إذا كان الموقع حقيقياً من الجهاز أم أننا استخدمنا الموقع الافتراضي،
 * حتى لا نُظهر مؤشر «موقعك الحالي» أو نغيّر نقطة الانطلاق عند رفض إذن الموقع.
 */
export function requestCurrentLocation(): Promise<{ point: GeoPoint; accurate: boolean }> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return Promise.resolve({ point: UNIVERSITY_LOCATION, accurate: false });
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          point: { lat: position.coords.latitude, lng: position.coords.longitude },
          accurate: true,
        }),
      () => resolve({ point: UNIVERSITY_LOCATION, accurate: false }),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 },
    );
  });
}

/** صياغة عربية طبيعية لعدد المقاعد المتبقية. */
export function remainingSeatsPhrase(remaining: number, total: number) {
  const phrase =
    remaining === 0
      ? "لا مقاعد متبقية"
      : remaining === 1
        ? "متبقٍ مقعد واحد"
        : remaining === 2
          ? "متبقي مقعدان"
          : remaining <= 10
            ? `متبقية ${remaining} مقاعد`
            : `متبقي ${remaining} مقعداً`;
  return `${phrase} من ${total}`;
}

export function formatTime(timestamp: number) {
  return new Intl.DateTimeFormat("ar-SA", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(timestamp);
}

export function formatRelativeTime(timestamp: number) {
  const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (seconds < 60) return "الآن";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `قبل ${minutes} دقيقة`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `قبل ${hours} ساعة`;
  return `قبل ${Math.floor(hours / 24)} يوم`;
}
