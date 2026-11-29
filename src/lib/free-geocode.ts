import type { GeoPoint } from "./types";

/**
 * بحث مجاني بلا مفتاح عبر Photon (بيانات OpenStreetMap).
 * يُستخدم فقط عندما لا يتوفر Google Maps API key، ويسمح CORS من المتصفح.
 */
interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    name?: string;
    street?: string;
    housenumber?: string;
    city?: string;
    state?: string;
    country?: string;
  };
}

export interface PlaceResult {
  label: string;
  point: GeoPoint;
}

function labelFrom(feature: PhotonFeature) {
  const p = feature.properties;
  const street = p.street ? (p.housenumber ? `${p.street} ${p.housenumber}` : p.street) : "";
  const parts = [p.name, street, p.city, p.state, p.country].filter(
    (value, index, all) => Boolean(value) && all.indexOf(value) === index,
  );
  return parts.join("، ") || "المكان المختار";
}

/** الاسم الأقصر والأكثر تحديداً، ويُستخدم في حقول الانطلاق والوجهة. */
export function shortLabelFrom(feature: PhotonFeature) {
  const p = feature.properties;
  return p.name || (p.street ? `${p.street}${p.housenumber ? ` ${p.housenumber}` : ""}` : "") || p.city || "المكان المختار";
}

async function request(url: string, signal?: AbortSignal): Promise<PhotonFeature[]> {
  const response = await fetch(url, { signal, headers: { Accept: "application/json" } });
  if (!response.ok) return [];
  const data = (await response.json()) as { features?: PhotonFeature[] };
  return data.features ?? [];
}

export async function searchPlaces(
  query: string,
  signal?: AbortSignal,
  near?: GeoPoint,
): Promise<PlaceResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const bias = near ? `&lat=${near.lat.toFixed(6)}&lon=${near.lng.toFixed(6)}` : "";
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&limit=8${bias}`;
  const features = await request(url, signal);
  return features
    .map((feature) => ({
      label: shortLabelFrom(feature),
      point: { lng: feature.geometry.coordinates[0], lat: feature.geometry.coordinates[1] },
    }))
    .filter((item, index, all) => all.findIndex((other) => other.label === item.label) === index);
}

export async function reversePlace(point: GeoPoint, signal?: AbortSignal): Promise<string | null> {
  try {
    const url = `https://photon.komoot.io/reverse?lon=${point.lng}&lat=${point.lat}&limit=1`;
    const features = await request(url, signal);
    return features[0] ? shortLabelFrom(features[0]) : null;
  } catch {
    return null;
  }
}
