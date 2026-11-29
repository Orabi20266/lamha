import type { GeoPoint } from "./types";

/**
 * روابط Waze تُفتح في تبويب جديد، ولا تُضمّن داخل التطبيق:
 * صفحات Waze ترسل X-Frame-Options: SAMEORIGIN، لذا لا يمكن عرضها في iframe.
 * الصيغة `ll.lat,lng` هي نفس الصيغة التي يستخدمها رابط الاتجاهات في Waze،
 * وتعمل مع أي نقطتين يختارهما الراكب بدل معرّفات الأماكن الثابتة.
 */

export function wazeDirectionsUrl(origin: GeoPoint, destination: GeoPoint) {
  const params = new URLSearchParams({
    from: `ll.${origin.lat},${origin.lng}`,
    to: `ll.${destination.lat},${destination.lng}`,
  });
  return `https://www.waze.com/ar/live-map/directions?${params.toString()}`;
}

export function wazeMapUrl(point: GeoPoint, zoom = 14) {
  const params = new URLSearchParams({
    latlng: `${point.lat},${point.lng}`,
    zoom: String(Math.round(zoom)),
  });
  return `https://www.waze.com/ar/live-map?${params.toString()}`;
}
