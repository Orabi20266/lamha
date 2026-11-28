"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CarFront,
  Crosshair,
  ExternalLink,
  Flag,
  Maximize2,
  UserRound,
} from "lucide-react";
import {
  GOOGLE_MAPS_MAIN_LINK,
  MAIN_MAP_CENTER,
  MAIN_MAP_ZOOM,
  googleEmbedUrl,
  isGoogleMapsConfigured,
  reverseGeocode,
  loadGoogleMaps,
} from "@/lib/google-maps";
import {
  UNIVERSITY_LOCATION,
  UNIVERSITY_NAME,
  formatDistance,
  distanceMeters,
  getCurrentPosition,
} from "@/lib/geo";
import type { GeoPoint } from "@/lib/types";
import { useLamha } from "@/store/lamha-store";
import { MapControls } from "./MapControls";
import { OsmPickerMap } from "./OsmPickerMap";
import { cn } from "./ui";

type MarkerKind = "driver" | "student" | "pickup" | "destination";

interface MapMarker {
  id: string;
  kind: MarkerKind;
  point: GeoPoint;
  label: string;
  sublabel?: string;
  onClick?: () => void;
}

function useMarkers(): MapMarker[] {
  const { role, drivers, students, bookings, pickup, destination, selectedDriverId, selectDriver, currentDriverId } = useLamha();

  return useMemo(() => {
    const markers: MapMarker[] = [];
    if (role === "student") {
      drivers
        .filter((driver) => driver.status === "approved" && driver.isOnline && driver.availableSeats > 0)
        .forEach((driver) =>
          markers.push({
            id: driver.id,
            kind: "driver",
            point: driver.location,
            label: driver.name,
            sublabel: `${formatDistance(distanceMeters(pickup ?? driver.location, driver.location))} · ${driver.availableSeats} مقعد متاح`,
            onClick: () => selectDriver(driver.id),
          }),
        );
      if (pickup)
        markers.push({ id: "pickup", kind: "pickup", point: pickup, label: "موقع الانطلاق" });
      if (destination)
        markers.push({ id: "destination", kind: "destination", point: destination, label: "الوجهة" });
    } else if (role === "driver") {
      const driver = drivers.find((item) => item.id === currentDriverId);
      if (driver)
        markers.push({
          id: driver.id,
          kind: "driver",
          point: driver.location,
          label: "موقعك الحالي",
          sublabel: driver.plate,
        });
      bookings
        .filter((booking) => booking.driverId === currentDriverId && booking.status === "accepted")
        .forEach((booking) => {
          const student = students.find((item) => item.id === booking.studentId);
          markers.push({
            id: `student-${booking.id}`,
            kind: "student",
            point: booking.pickup,
            label: student?.name ?? "طالب محجوز",
            sublabel: booking.pickupLabel,
          });
        });
    } else {
      drivers
        .filter((driver) => driver.status === "approved")
        .forEach((driver) =>
          markers.push({
            id: driver.id,
            kind: "driver",
            point: driver.location,
            label: driver.name,
            sublabel: driver.isOnline ? "متصل الآن" : "غير متاح",
          }),
        );
    }
    void selectedDriverId;
    return markers;
  }, [role, drivers, students, bookings, pickup, destination, selectDriver, selectedDriverId, currentDriverId]);
}

/** الخريطة الرئيسية: تضمين Google Maps مع إبراز الموقع المختار أو الموقع المباشر للسائق في المنتصف. */
function GoogleEmbedMap() {
  const { mapExpanded, setMapExpanded, mapFocus, clearMapFocus } = useLamha();
  const src = useMemo(
    () => googleEmbedUrl(mapFocus?.point ?? MAIN_MAP_CENTER, MAIN_MAP_ZOOM),
    [mapFocus],
  );
  const focusConfig = {
    driver: { icon: CarFront, bg: "bg-emerald-500" },
    destination: { icon: Flag, bg: "bg-amber-500" },
    pickup: { icon: UserRound, bg: "bg-sky-600" },
  }[mapFocus?.kind ?? "pickup"];
  const FocusIcon = focusConfig.icon;

  return (
    <div className="absolute inset-0">
      <iframe
        key={src}
        title="خارطة Google الرئيسية"
        src={src}
        className="h-full w-full border-0"
        loading="eager"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
      {mapFocus && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-full">
          <div className="flex flex-col items-center">
            <span className={cn("caption-3 mb-2 max-w-[70vw] truncate rounded-lg px-3 py-1.5 text-white shadow-lg", focusConfig.bg)}>
              {mapFocus.label}
            </span>
            <span className={cn("relative grid h-12 w-12 place-items-center rounded-full text-white shadow-xl ring-4 ring-white", focusConfig.bg)}>
              {mapFocus.kind === "driver" && (
                <span className="absolute inset-0 animate-ping rounded-full bg-emerald-400 opacity-60" />
              )}
              <FocusIcon size={21} strokeWidth={2.3} className="relative" />
            </span>
            <span className="h-3 w-3 -translate-y-1 rotate-45 bg-white/80" />
          </div>
        </div>
      )}
      <div className="absolute right-4 top-4 z-30 flex items-center gap-2">
        <a
          href={GOOGLE_MAPS_MAIN_LINK}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 rounded-xl bg-white/95 px-3 py-2 text-xs font-medium text-navy-800 shadow-md backdrop-blur transition-colors hover:bg-emerald-50 hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          فتح في خرائط Google
          <ExternalLink size={14} />
        </a>
        {mapFocus && (
          <button
            type="button"
            onClick={clearMapFocus}
            aria-label="العودة إلى الخريطة الرئيسية"
            title="العودة إلى الخريطة الرئيسية"
            className="grid h-9 w-9 place-items-center rounded-xl bg-white/95 text-navy-800 shadow-md backdrop-blur transition-colors hover:bg-emerald-50 hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 md:h-10 md:w-10"
          >
            <Crosshair size={17} />
          </button>
        )}
        <button
          type="button"
          onClick={() => setMapExpanded(!mapExpanded)}
          aria-label={mapExpanded ? "العودة للعرض المقسّم" : "توسيع الخريطة"}
          className="grid h-9 w-9 place-items-center rounded-xl bg-white/95 text-navy-800 shadow-md backdrop-blur transition-colors hover:bg-emerald-50 hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 md:h-10 md:w-10"
        >
          <Maximize2 size={18} />
        </button>
      </div>
    </div>
  );
}

function GoogleMapView({ markers, route }: { markers: MapMarker[]; route: [GeoPoint, GeoPoint] | null }) {
  const { mapExpanded, setMapExpanded, pickingTarget, setPickup, setDestination, pushToast, mapFocus } = useLamha();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const routeRef = useRef<any>(null);
  const focusCircleRef = useRef<any>(null);
  const pickingTargetRef = useRef(pickingTarget);
  pickingTargetRef.current = pickingTarget;
  const [error, setError] = useState("");

  const zoomBy = (delta: number) => {
    const map = mapRef.current;
    if (!map) return;
    map.setZoom(Math.min(20, Math.max(3, (map.getZoom() ?? 13) + delta)));
  };
  const recenter = () => mapRef.current?.panTo(mapFocus?.point ?? MAIN_MAP_CENTER);
  const locate = () => {
    void getCurrentPosition()
      .then((point) => {
        mapRef.current?.panTo(point);
        const atUniversity = distanceMeters(point, UNIVERSITY_LOCATION) < 100;
        setPickup(point, atUniversity ? `موقعي الحالي، ${UNIVERSITY_NAME}` : "موقعي الحالي عبر GPS");
        pushToast("تم تحديد موقعك", "اعتمدنا موقع GPS الحالي كنقطة انطلاق.", "success");
      })
      .catch(() => pushToast("تعذّر تحديد الموقع", "تحقق من صلاحية الموقع في المتصفح.", "error"));
  };

  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps()
      .then(() => {
        if (cancelled || !containerRef.current || mapRef.current) return;
        mapRef.current = new (window as any).google.maps.Map(containerRef.current, {
          center: MAIN_MAP_CENTER,
          zoom: MAIN_MAP_ZOOM,
          region: "PS",
          language: "ar",
          mapTypeId: "roadmap",
          // على الهاتف تُوجَّه إيماءات الخريطة للخريطة نفسها بدل تمرير الصفحة.
          gestureHandling: "greedy",
          zoomControl: false,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          clickableIcons: false,
        });
        mapRef.current.addListener("click", async (event: any) => {
          const target = pickingTargetRef.current;
          if (!target || !event.latLng) return;
          const point = { lat: event.latLng.lat(), lng: event.latLng.lng() };
          const fallback = target === "pickup" ? "الموقع المحدد على الخريطة" : "الوجهة المحددة على الخريطة";
          const label = (await reverseGeocode(point)) ?? fallback;
          if (target === "pickup") setPickup(point, label);
          else setDestination(point, label);
        });
      })
      .catch(() => setError("تعذّر تحميل خريطة Google. تحقق من المفتاح والإنترنت، أو استخدم الوضع التجريبي."));
    return () => {
      cancelled = true;
    };
  }, [setPickup, setDestination]);

  useEffect(() => {
    if (mapFocus && mapRef.current) mapRef.current.panTo(mapFocus.point);
  }, [mapFocus]);

  useEffect(() => {
    const map = mapRef.current;
    const google = (window as any).google;
    if (!map || !google) return;
    markersRef.current.forEach((marker) => marker.setMap(null));
    markersRef.current = markers.map((marker) => {
      const pins: Record<MarkerKind, string> = {
        driver: "#10B981",
        student: "#0284C7",
        pickup: "#0284C7",
        destination: "#F59E0B",
      };
      const focused =
        mapFocus?.kind === "driver"
          ? marker.id === mapFocus.id
          : mapFocus !== null && mapFocus.kind === marker.kind && marker.id === mapFocus.kind;
      const instance = new google.maps.Marker({
        position: marker.point,
        map,
        title: marker.label,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: focused ? 13 : 9,
          fillColor: pins[marker.kind],
          fillOpacity: 1,
          strokeColor: focused ? "#0F172A" : "#ffffff",
          strokeWeight: focused ? 4 : 3,
        },
      });
      if (marker.onClick) instance.addListener("click", marker.onClick);
      return instance;
    });
    focusCircleRef.current?.setMap(null);
    if (mapFocus?.kind === "driver") {
      const focusedDriver = markers.find((marker) => marker.id === mapFocus.id);
      if (focusedDriver) {
        focusCircleRef.current = new google.maps.Circle({
          map,
          center: focusedDriver.point,
          radius: 140,
          fillColor: "#10B981",
          fillOpacity: 0.15,
          strokeColor: "#10B981",
          strokeOpacity: 0.55,
          strokeWeight: 2,
        });
      }
    }
    routeRef.current?.setMap(null);
    if (route) {
      routeRef.current = new google.maps.Polyline({
        path: route,
        map,
        strokeColor: "#059669",
        strokeOpacity: 0.9,
        strokeWeight: 4,
        icons: [{ icon: { path: "M 0,-1 0,1", strokeOpacity: 1 }, offset: "0", repeat: "14px" }],
      });
    }
  }, [markers, route, mapFocus]);

  return (
    <div className="absolute inset-0">
      <div ref={containerRef} className="h-full w-full" />
      {error && (
        <div className="absolute inset-x-4 top-4 rounded-xl bg-white p-4 text-sm text-rose-700 shadow-md">{error}</div>
      )}
      {pickingTarget && (
        <div className="absolute right-4 top-4 z-20 rounded-xl bg-navy-900 px-4 py-3 text-sm text-white shadow-lg">
          انقر على الخريطة لتحديد {pickingTarget === "pickup" ? "موقع الانطلاق" : "الوجهة"}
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

export function MapView() {
  const {
    role,
    pickup,
    destination,
    drivers,
    selectedDriverId,
    bookings,
    currentDriverId,
    pickingTarget,
  } = useLamha();
  const markers = useMarkers();
  const googleEnabled = isGoogleMapsConfigured();

  const route = useMemo<[GeoPoint, GeoPoint] | null>(() => {
    if (role === "student") {
      // المسار الذي يختاره الراكب دائماً: من مكانه إلى الوجهة التي حددها.
      if (pickup && destination) return [pickup, destination];
    }
    if (role === "driver") {
      const driver = drivers.find((item) => item.id === currentDriverId);
      const booking = bookings.find(
        (item) => item.driverId === currentDriverId && item.status === "accepted",
      );
      if (driver && booking) return [driver.location, booking.pickup];
    }
    return null;
  }, [role, drivers, selectedDriverId, pickup, destination, bookings, currentDriverId]);

  if (googleEnabled) return <GoogleMapView markers={markers} route={route} />;

  // أثناء اختيار نقطة نستخدم خريطة OpenStreetMap الحقيقية المجانية، ثم نعود إلى تضمين Google Maps.
  if (pickingTarget) return <OsmPickerMap markers={markers} route={route} />;

  return <GoogleEmbedMap />;
}
