"use client";

import { useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { Crosshair, ExternalLink, MapPin } from "lucide-react";
import { reversePlace } from "@/lib/free-geocode";
import { nearestLandmark } from "@/lib/landmarks";
import {
  googleDirectionsUrl,
  googleMapLink,
  MAIN_MAP_CENTER,
  MAIN_MAP_ZOOM,
} from "@/lib/google-maps";
import { UNIVERSITY_LOCATION, UNIVERSITY_NAME, getCurrentPosition } from "@/lib/geo";
import type { GeoPoint } from "@/lib/types";
import { wazeDirectionsUrl, wazeMapUrl } from "@/lib/waze";
import { useLamha } from "@/store/lamha-store";
import { MapControls } from "./MapControls";

export type MapMarkerKind = "driver" | "student" | "pickup" | "destination";

export interface MapMarker {
  id: string;
  kind: MapMarkerKind;
  point: GeoPoint;
  label: string;
  sublabel?: string;
  onClick?: () => void;
}

const MARKER_COLORS: Record<MapMarkerKind, string> = {
  driver: "#10B981",
  student: "#0284C7",
  pickup: "#0284C7",
  destination: "#F59E0B",
};

/** الخريطة الرئيسية: OpenStreetMap/Leaflet مجانية دائماً، بلا مفتاح API ولا تضمين محجوب. */
export function OsmMap({
  markers,
  route,
}: {
  markers: MapMarker[];
  route: [GeoPoint, GeoPoint] | null;
}) {
  const {
    role,
    pickingTarget,
    setPickingTarget,
    setPickup,
    setDestination,
    setMapExpanded,
    mapExpanded,
    pickup,
    destination,
    pushToast,
    mapFocus,
    clearMapFocus,
    myLocation,
    myLocationAccurate,
  } = useLamha();
  const containerRef = useRef<HTMLDivElement>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const layerRef = useRef<Leaflet.LayerGroup | null>(null);
  const routeRef = useRef<Leaflet.Polyline | null>(null);
  const focusRef = useRef<Leaflet.Circle | null>(null);
  const observerRef = useRef<ResizeObserver | null>(null);
  const centeredOnMeRef = useRef(false);
  const pickingRef = useRef(pickingTarget);
  const setPickupRef = useRef(setPickup);
  const setDestinationRef = useRef(setDestination);
  const toastRef = useRef(pushToast);
  pickingRef.current = pickingTarget;
  setPickupRef.current = setPickup;
  setDestinationRef.current = setDestination;
  toastRef.current = pushToast;
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const L = await import("leaflet");
        if (cancelled || !containerRef.current || mapRef.current) return;
        const start = pickingTarget === "destination" ? destination : pickup;
        const center = start ?? MAIN_MAP_CENTER;
        const zoom = start ? 15 : MAIN_MAP_ZOOM;
        const map = L.map(containerRef.current, {
          zoomControl: false,
          attributionControl: true,
          preferCanvas: true,
          // على اللمس لا نخطف تمرير الصفحة؛ التكبير يتم بأزرار التحكم.
          scrollWheelZoom: window.matchMedia("(pointer: fine)").matches,
        }).setView([center.lat, center.lng], zoom);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        }).addTo(map);
        layerRef.current = L.layerGroup().addTo(map);

        map.on("click", async (event: Leaflet.LeafletMouseEvent) => {
          const target = pickingRef.current;
          if (!target) return;
          const point = { lat: event.latlng.lat, lng: event.latlng.lng };
          const fallback =
            target === "pickup" ? "الموقع المحدد على الخريطة" : "الوجهة المحددة على الخريطة";
          const landmark = nearestLandmark(point);
          const label = landmark?.label ?? (await reversePlace(point)) ?? fallback;
          if (pickingRef.current !== target) return;
          if (target === "pickup") setPickupRef.current(point, label);
          else setDestinationRef.current(point, label);
          toastRef.current(
            target === "pickup" ? "تم تحديد الانطلاق" : "تم تحديد الوجهة",
            `${label} · ${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`,
            "success",
          );
        });

        leafletRef.current = L;
        mapRef.current = map;
        setReady(true);
        observerRef.current = new ResizeObserver(() => map.invalidateSize());
        observerRef.current.observe(containerRef.current);
      } catch {
        if (!cancelled) setError("تعذّر تحميل الخريطة. تحقق من اتصال الإنترنت.");
      }
    })();
    return () => {
      cancelled = true;
      observerRef.current?.disconnect();
      observerRef.current = null;
      focusRef.current?.remove();
      routeRef.current?.remove();
      layerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
      leafletRef.current = null;
    };
    // الخريطة تُنشأ مرة واحدة فقط؛ بقية التحديثات تتم في التأثيرات أدناه.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // أول وصول للموقع الحقيقي: نُوسّط الخريطة عليه مرة واحدة فقط، ثم نترك تحكّم المستخدم.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !myLocation || !myLocationAccurate || centeredOnMeRef.current) return;
    centeredOnMeRef.current = true;
    map.setView([myLocation.lat, myLocation.lng], 15, { animate: true });
  }, [ready, myLocation, myLocationAccurate]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !mapFocus) return;
    map.setView([mapFocus.point.lat, mapFocus.point.lng], Math.max(map.getZoom(), 15), {
      animate: true,
    });
  }, [ready, mapFocus]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !pickingTarget) return;
    const point = pickingTarget === "destination" ? destination : pickup;
    if (point) map.setView([point.lat, point.lng], Math.max(map.getZoom(), 15), { animate: true });
    // لا نُعيد التوسيط عند كل تحديث للموقع، فقط عند تغيير المطلوب اختياره.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, pickingTarget]);

  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!ready || !L || !map || !layer) return;
    layer.clearLayers();
    markers.forEach((marker) => {
      const focused = mapFocus?.kind === "driver" ? mapFocus.id === marker.id : false;
      const circle = L.circleMarker([marker.point.lat, marker.point.lng], {
        radius: focused ? 12 : marker.kind === "driver" ? 9 : 7,
        color: focused ? "#0E1729" : "#ffffff",
        weight: focused ? 4 : 3,
        fillColor: MARKER_COLORS[marker.kind],
        fillOpacity: 1,
      })
        .bindTooltip(marker.sublabel ? `${marker.label} · ${marker.sublabel}` : marker.label, {
          direction: "top",
          offset: [0, -8],
        })
        .addTo(layer);
      if (marker.onClick) circle.on("click", marker.onClick);
    });
    if (myLocation) {
      L.circle([myLocation.lat, myLocation.lng], {
        radius: 70,
        color: "#2563EB",
        weight: 1,
        fillColor: "#2563EB",
        fillOpacity: 0.12,
      }).addTo(layer);
      L.circleMarker([myLocation.lat, myLocation.lng], {
        radius: 8,
        color: "#ffffff",
        weight: 3,
        fillColor: "#2563EB",
        fillOpacity: 1,
      })
        .bindTooltip(myLocationAccurate ? "موقعك الحالي" : "الموقع الافتراضي", {
          direction: "top",
          offset: [0, -8],
        })
        .addTo(layer);
    }
  }, [markers, mapFocus, ready, myLocation, myLocationAccurate]);

  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!ready || !L || !map) return;
    focusRef.current?.remove();
    focusRef.current = null;
    if (mapFocus) {
      focusRef.current = L.circle([mapFocus.point.lat, mapFocus.point.lng], {
        radius: 140,
        color: MARKER_COLORS[mapFocus.kind],
        weight: 2,
        fillColor: MARKER_COLORS[mapFocus.kind],
        fillOpacity: 0.15,
      }).addTo(map);
    }
    routeRef.current?.remove();
    routeRef.current = null;
    if (route) {
      routeRef.current = L.polyline(
        route.map((point) => [point.lat, point.lng] as [number, number]),
        { color: "#059669", weight: 4, dashArray: "12 10" },
      ).addTo(map);
    }
  }, [route, mapFocus, ready]);

  const zoomBy = (delta: number) => {
    const map = mapRef.current;
    if (map) map.setZoom(map.getZoom() + delta);
  };

  const recenter = () => {
    const map = mapRef.current;
    if (!map) return;
    const point = mapFocus?.point ?? (pickingTarget === "destination" ? destination : pickup) ?? MAIN_MAP_CENTER;
    map.setView([point.lat, point.lng], 15);
  };

  const locate = () => {
    void getCurrentPosition()
      .then((point) => {
        const atUniversity =
          Math.abs(point.lat - UNIVERSITY_LOCATION.lat) < 0.002 &&
          Math.abs(point.lng - UNIVERSITY_LOCATION.lng) < 0.002;
        const label = atUniversity ? `موقعي الحالي، ${UNIVERSITY_NAME}` : "موقعي الحالي عبر GPS";
        if (pickingRef.current === "destination") setDestinationRef.current(point, label);
        else setPickupRef.current(point, label);
        mapRef.current?.setView([point.lat, point.lng], 16);
        toastRef.current("تم تحديد موقعك", label, "success");
      })
      .catch(() => pushToast("تعذّر تحديد الموقع", "تحقق من صلاحية الموقع في المتصفح.", "error"));
  };

  const wazeHref =
    pickup && destination
      ? wazeDirectionsUrl(pickup, destination)
      : wazeMapUrl(mapFocus?.point ?? pickup ?? destination ?? MAIN_MAP_CENTER, MAIN_MAP_ZOOM);
  const googleHref =
    pickup && destination
      ? googleDirectionsUrl(pickup, destination)
      : googleMapLink(mapFocus?.point ?? MAIN_MAP_CENTER);

  return (
    <div className="absolute inset-0 bg-[#EDF2F7]">
      <div ref={containerRef} className="absolute inset-0 z-0" />
      {!ready && !error && (
        <div className="absolute inset-0 z-10 grid place-items-center text-sm text-ink-muted">
          جارٍ تحميل الخريطة...
        </div>
      )}
      {error && (
        <div className="surface-card absolute inset-x-4 top-4 z-30 p-4 text-sm text-rose-700">{error}</div>
      )}
      <div className="absolute right-4 top-4 z-30 flex items-center gap-2">
        <a
          href={wazeHref}
          target="_blank"
          rel="noreferrer"
          className="surface-card flex items-center gap-2 px-3 py-2 text-xs font-medium text-ink backdrop-blur transition-colors hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
        >
          الاتجاهات في Waze
          <ExternalLink size={14} />
        </a>
        <a
          href={googleHref}
          target="_blank"
          rel="noreferrer"
          className="surface-card hidden items-center gap-2 px-3 py-2 text-xs font-medium text-ink backdrop-blur transition-colors hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 md:flex"
        >
          Google Maps
          <ExternalLink size={14} />
        </a>
        {mapFocus && (
          <button
            type="button"
            onClick={clearMapFocus}
            aria-label="العودة إلى الخريطة الرئيسية"
            title="العودة إلى الخريطة الرئيسية"
            className="surface-card grid h-9 w-9 place-items-center text-ink backdrop-blur transition-colors hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 md:h-10 md:w-10"
          >
            <Crosshair size={17} />
          </button>
        )}
      </div>
      {role === "student" && !error && (
        <div className="absolute right-4 top-16 z-30 flex gap-2" aria-label="تحديد نقاط الرحلة على الخريطة">
          <button
            type="button"
            data-active={pickingTarget === "pickup"}
            aria-pressed={pickingTarget === "pickup"}
            onClick={() => setPickingTarget(pickingTarget === "pickup" ? null : "pickup")}
            className="chip shadow-card"
          >
            <MapPin size={14} /> تحديد الانطلاق
          </button>
          <button
            type="button"
            data-active={pickingTarget === "destination"}
            aria-pressed={pickingTarget === "destination"}
            onClick={() => setPickingTarget(pickingTarget === "destination" ? null : "destination")}
            className="chip shadow-card"
          >
            <MapPin size={14} /> تحديد الوجهة
          </button>
        </div>
      )}
      {pickingTarget && !error && (
        <div className="absolute right-4 top-28 z-30 rounded-xl bg-navy-900 px-4 py-3 text-sm text-on-accent shadow-pop">
          انقر على أي نقطة في الخريطة لتحديد {pickingTarget === "pickup" ? "موقع الانطلاق" : "الوجهة"}
          <span className="caption-5 mt-1 block text-slate-300">خريطة OpenStreetMap · معالم قريبة · مجاني بلا مفتاح</span>
        </div>
      )}
      <MapControls
        onZoomIn={() => zoomBy(1)}
        onZoomOut={() => zoomBy(-1)}
        onRecenter={recenter}
        onLocate={locate}
        onExpand={() => setMapExpanded(!mapExpanded)}
        expanded={mapExpanded}
      />
    </div>
  );
}
