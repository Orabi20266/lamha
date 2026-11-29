import { distanceMeters } from "./geo";
import type { GeoPoint } from "./types";

/**
 * معالم مشهورة موثّقة في المنطقة التي تغطيها الخريطة (بيرزيت / رام الله / الخليل).
 * تُعرض كاقتراحات فورية عند اختيار نقطة الانطلاق أو الوجهة، مرتّبة حسب القرب،
 * وتعمل بلا اتصال بخدمة بحث أو مفتاح API.
 */
export interface Landmark {
  label: string;
  point: GeoPoint;
}

export const LANDMARKS: Landmark[] = [
  { label: "جامعة بيرزيت", point: { lat: 31.9589, lng: 35.1886 } },
  { label: "المتحف الفلسطيني - بيرزيت", point: { lat: 31.9634427, lng: 35.1827916 } },
  { label: "بيرزيت البلدة القديمة", point: { lat: 31.9698291, lng: 35.2009388 } },
  { label: "ميدان المنارة - رام الله", point: { lat: 31.9049627, lng: 35.2044298 } },
  { label: "مستشفى رام الله الحكومي", point: { lat: 31.8993034, lng: 35.2053447 } },
  { label: "بلدية رام الله والبيرة", point: { lat: 31.9220552, lng: 35.2117399 } },
  { label: "جامعة بوليتكنك فلسطين", point: { lat: 31.5336282, lng: 35.0979762 } },
  { label: "البلدة القديمة في الخليل", point: { lat: 31.5236277, lng: 35.1093484 } },
  { label: "شارع الحرم الإبراهيمي - الخليل", point: { lat: 31.524881, lng: 35.1104258 } },
  { label: "مدينة الخليل", point: { lat: 31.528902, lng: 35.0944873 } },
  { label: "جامعة القدس - أبو ديس", point: { lat: 31.7550896, lng: 35.2610704 } },
  { label: "مدينة رام الله", point: { lat: 31.9025, lng: 35.2045 } },
  { label: "مدينة البيرة", point: { lat: 31.9167, lng: 35.2 } },
];

/** أقرب المعالم إلى نقطة ما، مرتّبة تصاعدياً حسب المسافة. */
export type NearbyLandmark = Landmark & { distance: number };

export function nearbyLandmarks(origin: GeoPoint, limit = 8): NearbyLandmark[] {
  return [...LANDMARKS]
    .map<NearbyLandmark>((item) => ({ ...item, distance: distanceMeters(origin, item.point) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit);
}

/** أقرب معلم إلى نقطة مختارة على الخريطة، إذا كانت قريبة جداً منه. */
export function nearestLandmark(point: GeoPoint, maxMeters = 500): Landmark | null {
  const nearest = nearbyLandmarks(point, 1)[0];
  return nearest && nearest.distance <= maxMeters ? nearest : null;
}
