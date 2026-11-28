"use client";

import { useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { reversePlace } from "@/lib/free-geocode";
import { MAIN_MAP_CENTER, MAIN_MAP_ZOOM } from "@/lib/google-maps";
import { UNIVERSITY_LOCATION, UNIVERSITY_NAME, getCurrentPosition } from "@/lib/geo";
import type { GeoPoint } from "@/lib/types";
import { useLamha } from "@/store/lamha-store";
import { MapControls } from "./MapControls";

interface PickerMarker {
  id: string;
  kind: "driver" | "student" | "pickup" | "destination";
  point: GeoPoint;
  label: string;
}

const MARKER_COLORS: Record<PickerMarker["kind"], string> = {
  driver: "#10B981",
  student: "#0284C7",
  pickup: "#0284C7",
  destination: "#F59E0B",
};

/**
 * خريطة اختيار النقطة مجانية بالكامل: بلاطات OpenStreetMap + بحث Photon، بلا مفتاح API.
 * تظهر فقط أثناء اختيار الانطلاق أو الوجهة، ثم يعود العرض إلى تضمين Google Maps.
 */
export function OsmPickerMap({
  markers,
  route,
}: {
  markers: PickerMarker[];
  route: [GeoPoint, GeoPoint] | null;
}) {
  const {
    pickingTarget,
    setPickup,
    setDestination,
    setMapExpanded,
    mapExpanded,
    pickup,
    destination,
    pushToast,
  } = useLamha();
  const containerRef = useRef<HTMLDivElement>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const layerRef = useRef<Leaflet.LayerGroup | null>(null);
  const routeRef = useRef<Leaflet.Polyline | null>(null);
  const observerRef = useRef<ResizeObserver | null>(null);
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
          const label = (await reversePlace(point)) ?? fallback;
          if (pickingRef.current !== target) return;
          if (target === "pickup") setPickupRef.current(point, label);
          else setDestinationRef.current(point, label);
          toastRef.current("تم تحديد الموقع", label, "success");
        });

        leafletRef.current = L;
        mapRef.current = map;
        setReady(true);
        observerRef.current = new ResizeObserver(() => map.invalidateSize());
        observerRef.current.observe(containerRef.current);
      } catch {
        if (!cancelled) setError("تعذّر تحميل خريطة الاختيار. تحقق من اتصال الإنترنت.");
      }
    })();
    return () => {
      cancelled = true;
      observerRef.current?.disconnect();
      observerRef.current = null;
      routeRef.current?.remove();
      layerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
      leafletRef.current = null;
    };
    // الخريطة تُنشأ مرة واحدة فقط؛ بقية التحديثات تتم في التأثيرات أدناه.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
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
      L.circleMarker([marker.point.lat, marker.point.lng], {
        radius: marker.kind === "driver" ? 9 : 7,
        color: "#ffffff",
        weight: 3,
        fillColor: MARKER_COLORS[marker.kind],
        fillOpacity: 1,
      })
        .bindTooltip(marker.label, { direction: "top", offset: [0, -8] })
        .addTo(layer);
    });
    routeRef.current?.remove();
    if (route) {
      routeRef.current = L.polyline(
        route.map((point) => [point.lat, point.lng] as [number, number]),
        { color: "#059669", weight: 4, dashArray: "12 10" },
      ).addTo(map);
    }
  }, [markers, route, ready]);

  const zoomBy = (delta: number) => {
    const map = mapRef.current;
    if (map) map.setZoom(map.getZoom() + delta);
  };

  const recenter = () => {
    const map = mapRef.current;
    if (!map) return;
    const point = pickingTarget === "destination" ? destination : pickup;
    map.setView(point ? [point.lat, point.lng] : [MAIN_MAP_CENTER.lat, MAIN_MAP_CENTER.lng], 15);
  };

  const locate = () => {
    void getCurrentPosition().then((point) => {
      const atUniversity =
        Math.abs(point.lat - UNIVERSITY_LOCATION.lat) < 0.002 &&
        Math.abs(point.lng - UNIVERSITY_LOCATION.lng) < 0.002;
      const label = atUniversity ? `موقعي الحالي، ${UNIVERSITY_NAME}` : "موقعي الحالي عبر GPS";
      if (pickingRef.current === "destination") setDestination(point, label);
      else setPickup(point, label);
      mapRef.current?.setView([point.lat, point.lng], 16);
      toastRef.current("تم تحديد موقعك", label, "success");
    });
  };

  return (
    <div className="absolute inset-0 bg-[#EDF2F7]">
      <div ref={containerRef} className="absolute inset-0 z-0" />
      {!ready && !error && (
        <div className="absolute inset-0 z-10 grid place-items-center text-sm text-slate-600">
          جارٍ تحميل الخريطة...
        </div>
      )}
      {error && (
        <div className="absolute inset-x-4 top-4 z-30 rounded-xl bg-white p-4 text-sm text-rose-700 shadow-md">{error}</div>
      )}
      {pickingTarget && !error && (
        <div className="absolute right-4 top-4 z-30 rounded-xl bg-navy-900 px-4 py-3 text-sm text-white shadow-lg">
          انقر على الخريطة لتحديد {pickingTarget === "pickup" ? "موقع الانطلاق" : "الوجهة"}
          <span className="caption-5 mt-1 block text-slate-300">خريطة OpenStreetMap · بحث Photon · مجاني بلا مفتاح</span>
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
