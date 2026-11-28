"use client";

let loader: Promise<void> | null = null;

/** الموقع والتكبير مأخوذان من رابط Google Maps الرئيسي الذي حدّده المستخدم. */
export const MAIN_MAP_CENTER = { lat: 31.62112, lng: 35.0355456 };
export const MAIN_MAP_ZOOM = 14;

/** الرابط الأصلي الذي حدّده المستخدم، لفتح الخريطة الكاملة في تبويب جديد. */
export const GOOGLE_MAPS_MAIN_LINK =
  "https://www.google.com/maps/@31.62112,35.0355456,14z?entry=ttu&g_ep=EgoyMDI2MTEyMy4wIKXMDSoASAFQAw%3D%3D";

/** عنوان تضمين بلا مفتاح، مولّد من خيار «مشاركة الخريطة أو تضمينها» في Google Maps. */
const EMBED_PB =
  "!1m10!1m8!1m3!1d27179.718946410103!2d35.0355456!3d31.62112!3m2!1i1024!2i768!4f13.1!5e0!3m2!1sar!2s!4v1795879644708!5m2!1sar!2s";

/** ينشئ رابط تضمين يعرض المركز والتكبير المطلوبين دون API key. */
export function googleEmbedUrl(center: { lat: number; lng: number } = MAIN_MAP_CENTER, zoom = MAIN_MAP_ZOOM) {
  const pb = EMBED_PB.replace(/!2d[^!]*/, `!2d${center.lng}`)
    .replace(/!3d[^!]*/, `!3d${center.lat}`)
    .replace(/!4f[^!]*/, `!4f${Math.round(zoom)}.1`);
  return `https://www.google.com/maps/embed?pb=${pb}`;
}

export function googleMapsKey() {
  return process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";
}

export function isGoogleMapsConfigured() {
  return googleMapsKey().length > 0;
}

/** رابط اتجاهات يعمل دون مفتاح API، لفتح المسار في تطبيق/موقع Google Maps. */
export function googleDirectionsUrl(origin: { lat: number; lng: number }, destination: { lat: number; lng: number }) {
  const params = new URLSearchParams({
    api: "1",
    origin: `${origin.lat},${origin.lng}`,
    destination: `${destination.lat},${destination.lng}`,
    travelmode: "driving",
    dir_action: "navigate",
  });
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/** تحميل Google Maps JS مرة واحدة فقط، مع إعادة استخدام نفس الوعد عند الطلب المتكرر. */
export function loadGoogleMaps(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("client only"));
  if ((window as any).google?.maps) return Promise.resolve();

  if (loader) return loader;

  loader = new Promise<void>((resolve, reject) => {
    const scriptId = "lamha-google-maps-script";
    if (document.getElementById(scriptId)) {
      const wait = window.setInterval(() => {
        if ((window as any).google?.maps) {
          window.clearInterval(wait);
          resolve();
        }
      }, 100);
      window.setTimeout(() => {
        window.clearInterval(wait);
        reject(new Error("Google Maps took too long to load"));
      }, 15000);
      return;
    }
    const script = document.createElement("script");
    script.id = scriptId;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(googleMapsKey())}&loading=async&libraries=places&language=ar&region=PS&v=weekly`;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Google Maps"));
    document.head.appendChild(script);
  });

  return loader;
}

/** تحويل إحداثيات النقر على الخريطة إلى عنوان عربي عند توفّر Google Maps. */
export async function reverseGeocode(point: { lat: number; lng: number }) {
  if (!isGoogleMapsConfigured()) return null;
  try {
    await loadGoogleMaps();
    const google = (window as any).google;
    const geocoder = new google.maps.Geocoder();
    const result = await geocoder.geocode({ location: point, language: "ar", region: "PS" });
    const address = result.results?.[0]?.formatted_address as string | undefined;
    return address || null;
  } catch {
    return null;
  }
}
