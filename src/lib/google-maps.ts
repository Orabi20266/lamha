"use client";

let loader: Promise<void> | null = null;

/** الموقع والتكبير مأخوذان من رابط الخريطة الرئيسي الذي حدّده المستخدم. */
export const MAIN_MAP_CENTER = { lat: 31.62112, lng: 35.0355456 };
export const MAIN_MAP_ZOOM = 14;

/** رابط خريطة Google للفتح في تبويب جديد؛ الخريطة داخل التطبيق تعتمد على OpenStreetMap. */
export function googleMapLink(point: { lat: number; lng: number } = MAIN_MAP_CENTER, zoom = MAIN_MAP_ZOOM) {
  return `https://www.google.com/maps/@${point.lat},${point.lng},${Math.round(zoom)}z?entry=ttu`;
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

export function googleMapsKey() {
  return process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";
}

export function isGoogleMapsConfigured() {
  return googleMapsKey().length > 0;
}

/** تحميل Google Maps JS مرة واحدة فقط، عند توفّر المفتاح (لاقتراح العناوين في حقول الإدخال). */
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
