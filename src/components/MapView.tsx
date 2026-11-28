"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CarFront,
  Crosshair,
  ExternalLink,
  Flag,
  LocateFixed,
  Maximize2,
  Minus,
  Plus,
  ShieldCheck,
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
  fromWorld,
  getCurrentPosition,
  toWorld,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from "@/lib/geo";
import type { GeoPoint } from "@/lib/types";
import { useLamha } from "@/store/lamha-store";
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

function MapControls({
  onZoomIn,
  onZoomOut,
  onRecenter,
  onLocate,
  onExpand,
  expanded,
}: {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onRecenter: () => void;
  onLocate: () => void;
  onExpand: () => void;
  expanded: boolean;
}) {
  const controlClass =
    "grid h-9 w-9 place-items-center bg-white text-navy-800 shadow-sm transition-[transform,background-color] duration-300 ease-lamha hover:bg-emerald-50 hover:text-emerald-700 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 md:h-10 md:w-10";
  return (
    <div className="absolute left-4 top-4 z-20 flex flex-col gap-2">
      <div className="overflow-hidden rounded-xl">
        <button className={controlClass} onClick={onZoomIn} aria-label="تكبير الخريطة">
          <Plus size={18} />
        </button>
        <div className="h-px bg-slate-200" />
        <button className={controlClass} onClick={onZoomOut} aria-label="تصغير الخريطة">
          <Minus size={18} />
        </button>
      </div>
      <button className={cn(controlClass, "rounded-xl")} onClick={onRecenter} aria-label="إعادة توسيط الخريطة">
        <Crosshair size={18} />
      </button>
      <button className={cn(controlClass, "rounded-xl")} onClick={onLocate} aria-label="تحديد موقعي عبر GPS">
        <LocateFixed size={18} />
      </button>
      <button className={cn(controlClass, "rounded-xl")} onClick={onExpand} aria-label={expanded ? "العودة للعرض المقسّم" : "توسيع الخريطة"}>
        <Maximize2 size={18} />
      </button>
    </div>
  );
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

function MarkerPin({ marker, zoom }: { marker: MapMarker; zoom: number }) {
  const { x, y } = toWorld(marker.point);
  const config = {
    driver: { icon: CarFront, bg: "bg-emerald-500", ring: "ring-emerald-200" },
    student: { icon: UserRound, bg: "bg-sky-500", ring: "ring-sky-200" },
    pickup: { icon: UserRound, bg: "bg-sky-600", ring: "ring-sky-200" },
    destination: { icon: Flag, bg: "bg-amber-500", ring: "ring-amber-200" },
  }[marker.kind];
  const Icon = config.icon;
  return (
    <div
      className="group absolute z-10"
      style={{
        left: x,
        top: y,
        transform: `translate(-50%, -100%) scale(${1 / zoom})`,
        transformOrigin: "bottom center",
      }}
    >
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          marker.onClick?.();
        }}
        className="flex flex-col items-center focus-visible:outline-none"
        aria-label={marker.label}
      >
        <span className="caption-3 mb-1 whitespace-nowrap rounded-lg bg-navy-900 px-2 py-1 text-white opacity-0 transition-opacity duration-300 ease-lamha group-hover:opacity-100">
          {marker.label}
          {marker.sublabel && <span className="mr-2 font-normal text-slate-300">{marker.sublabel}</span>}
        </span>
        <span className={cn("grid h-10 w-10 place-items-center rounded-full text-white shadow-lg ring-4", config.bg, config.ring)}>
          <Icon size={18} strokeWidth={2.2} />
        </span>
        <span className="h-2 w-2 -translate-y-1 rotate-45 bg-white/70" />
      </button>
    </div>
  );
}

function DemoMap({ markers, route }: { markers: MapMarker[]; route: [GeoPoint, GeoPoint] | null }) {
  const {
    role,
    pickingTarget,
    setPickup,
    setDestination,
    setMapExpanded,
    mapExpanded,
    setDriverOnline,
    pushToast,
    currentDriverId,
  } = useLamha();
  const containerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ x: number; y: number; panX: number; panY: number; moved: boolean } | null>(null);
  const [zoom, setZoom] = useState(0.7);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  const fitMap = useCallback(() => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const nextZoom = Math.max(rect.width / WORLD_WIDTH, rect.height / WORLD_HEIGHT) * 1.02;
    setZoom(nextZoom);
    setPan({
      x: (rect.width - WORLD_WIDTH * nextZoom) / 2,
      y: (rect.height - WORLD_HEIGHT * nextZoom) / 2,
    });
  }, []);

  useEffect(() => {
    fitMap();
    const observer = new ResizeObserver(fitMap);
    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [fitMap]);

  const zoomBy = (factor: number, clientX?: number, clientY?: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nextZoom = Math.min(3, Math.max(0.35, zoom * factor));
    const anchorX = clientX === undefined ? rect.width / 2 : clientX - rect.left;
    const anchorY = clientY === undefined ? rect.height / 2 : clientY - rect.top;
    const worldX = (anchorX - pan.x) / zoom;
    const worldY = (anchorY - pan.y) / zoom;
    setPan({ x: anchorX - worldX * nextZoom, y: anchorY - worldY * nextZoom });
    setZoom(nextZoom);
  };

  // React 19 يربط onWheel كمستمع passive، لذا نضيف مستمعاً أصلياً حتى نمنع تمرير الصفحة.
  const zoomByRef = useRef(zoomBy);
  zoomByRef.current = zoomBy;
  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      zoomByRef.current(event.deltaY < 0 ? 1.1 : 0.9, event.clientX, event.clientY);
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, []);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("[data-marker]")) return;
    dragRef.current = { x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) drag.moved = true;
    setPan({ x: drag.panX + dx, y: drag.panY + dy });
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag || drag.moved || !pickingTarget) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const worldX = (event.clientX - rect.left - pan.x) / zoom;
    const worldY = (event.clientY - rect.top - pan.y) / zoom;
    if (worldX < 0 || worldY < 0 || worldX > WORLD_WIDTH || worldY > WORLD_HEIGHT) return;
    const point = fromWorld(worldX, worldY);
    if (pickingTarget === "pickup") setPickup(point, "الموقع المحدد على الخريطة");
    else setDestination(point, "الوجهة المحددة على الخريطة");
  };

  const routePath = route
    ? (() => {
        const a = toWorld(route[0]);
        const b = toWorld(route[1]);
        return `M ${a.x} ${a.y} Q ${(a.x + b.x) / 2 + 60} ${(a.y + b.y) / 2 - 60} ${b.x} ${b.y}`;
      })()
    : null;

  return (
    <div
      ref={containerRef}
      className={cn(
        "absolute inset-0 touch-none overflow-hidden bg-[#EDF2F7]",
        pickingTarget ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing",
      )}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => (dragRef.current = null)}
    >
      <div
        className="absolute left-0 top-0"
        style={{
          width: WORLD_WIDTH,
          height: WORLD_HEIGHT,
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: "0 0",
        }}
      >
        <svg viewBox={`0 0 ${WORLD_WIDTH} ${WORLD_HEIGHT}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          <rect width={WORLD_WIDTH} height={WORLD_HEIGHT} fill="#EDF2F7" />
          {Array.from({ length: 9 }).map((_, i) => (
            <rect key={`block-a-${i}`} x={40 + i * 135} y={60 + (i % 3) * 180} width={92} height={110} rx={8} fill="#DFE7F0" />
          ))}
          {Array.from({ length: 8 }).map((_, i) => (
            <rect key={`block-b-${i}`} x={85 + i * 145} y={330 + (i % 2) * 210} width={105} height={96} rx={8} fill="#E2E9F2" />
          ))}
          <rect x={450} y={330} width={250} height={190} rx={20} fill="#D5EAD9" />
          <rect x={890} y={70} width={210} height={150} rx={18} fill="#DCE8F5" />
          {[150, 320, 500, 680, 830, 1010].map((y) => (
            <path key={`h-${y}`} d={`M0 ${y} H${WORLD_WIDTH}`} stroke="#FFFFFF" strokeWidth={y === 500 ? 26 : 14} />
          ))}
          {[120, 290, 470, 640, 800, 1000, 1120].map((x) => (
            <path key={`v-${x}`} d={`M${x} 0 V${WORLD_HEIGHT}`} stroke="#FFFFFF" strokeWidth={x === 640 ? 26 : 14} />
          ))}
          <path d="M120 900 C 320 760, 480 740, 640 500 S 980 260, 1200 140" stroke="#F8FAFC" strokeWidth={22} fill="none" />
          <path d="M0 680 C 260 620, 420 500, 720 460 S 1000 400, 1200 300" stroke="#F8FAFC" strokeWidth={18} fill="none" />
          {routePath && (
            <>
              <path d={routePath} stroke="#10B981" strokeWidth={14} strokeOpacity={0.22} fill="none" />
              <path d={routePath} stroke="#059669" strokeWidth={5} strokeLinecap="round" strokeDasharray="14 12" fill="none" />
            </>
          )}
          <text x={565} y={430} textAnchor="middle" fontSize={24} fill="#3F7C55" fontFamily="Cairo, sans-serif">{UNIVERSITY_NAME}</text>
          <text x={957} y={150} textAnchor="middle" fontSize={21} fill="#6B7C93" fontFamily="Cairo, sans-serif">رام الله</text>
          <text x={210} y={120} textAnchor="middle" fontSize={21} fill="#6B7C93" fontFamily="Cairo, sans-serif">البيرة</text>
          <text x={1000} y={760} textAnchor="middle" fontSize={21} fill="#6B7C93" fontFamily="Cairo, sans-serif">دير غسانة</text>
        </svg>
        {markers.map((marker) => (
          <div key={marker.id} data-marker>
            <MarkerPin marker={marker} zoom={zoom} />
          </div>
        ))}
      </div>

      {pickingTarget && (
        <div className="absolute right-4 top-4 z-20 rounded-xl bg-navy-900 px-4 py-3 text-sm text-white shadow-lg">
          انقر على أي نقطة في الخريطة لتحديد {pickingTarget === "pickup" ? "موقع الانطلاق" : "الوجهة"}
        </div>
      )}

      {role === "driver" && (
        <button
          onClick={() => setDriverOnline(currentDriverId, false)}
          className="absolute bottom-4 right-4 z-20 hidden items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-medium text-navy-800 shadow-md hover:bg-emerald-50 md:flex"
        >
          <ShieldCheck size={16} className="text-emerald-600" />
          موقعك مُحدّث لحظياً
        </button>
      )}

      <MapControls
        onZoomIn={() => zoomBy(1.25)}
        onZoomOut={() => zoomBy(0.8)}
        onRecenter={fitMap}
        onLocate={() => {
          void getCurrentPosition().then((point) => {
            const atUniversity =
              distanceMeters(point, UNIVERSITY_LOCATION) < 100;
            setPickup(point, atUniversity ? `موقعي الحالي، ${UNIVERSITY_NAME}` : "موقعي الحالي عبر GPS");
            pushToast(
              "تم تحديد موقعك",
              atUniversity ? "اعتمدنا موقع الجامعة كموقع حالي." : "اعتمدنا موقع GPS الحالي كنقطة انطلاق.",
              "success",
            );
          });
        }}
        onExpand={() => setMapExpanded(!mapExpanded)}
        expanded={mapExpanded}
      />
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

  // أثناء اختيار نقطة على الخريطة نُظهر الخريطة التفاعلية، ثم نعود إلى تضمين Google Maps.
  if (pickingTarget) return <DemoMap markers={markers} route={route} />;

  return <GoogleEmbedMap />;
}
