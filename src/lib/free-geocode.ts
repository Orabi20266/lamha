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

async function request(url: string, signal?: AbortSignal): Promise<PhotonFeature[]> {
  const response = await fetch(url, { signal, headers: { Accept: "application/json" } });
  if (!response.ok) return [];
  const data = (await response.json()) as { features?: PhotonFeature[] };
  return data.features ?? [];
}

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<PlaceResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&limit=5`;
  const features = await request(url, signal);
  return features
    .map((feature) => ({
      label: labelFrom(feature),
      point: { lng: feature.geometry.coordinates[0], lat: feature.geometry.coordinates[1] },
    }))
    .filter((item, index, all) => all.findIndex((other) => other.label === item.label) === index);
}

export async function reversePlace(point: GeoPoint, signal?: AbortSignal): Promise<string | null> {
  try {
    const url = `https://photon.komoot.io/reverse?lon=${point.lng}&lat=${point.lat}&limit=1`;
    const features = await request(url, signal);
    return features[0] ? labelFrom(features[0]) : null;
  } catch {
    return null;
  }
}
