"use client";

let loader: Promise<void> | null = null;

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
