"use client";

import { useMemo } from "react";
import { distanceMeters, formatDistance } from "@/lib/geo";
import type { GeoPoint } from "@/lib/types";
import { useLamha } from "@/store/lamha-store";
import { OsmMap, type MapMarker } from "./OsmMap";

function useMarkers(): MapMarker[] {
  const { role, drivers, students, bookings, pickup, destination, selectedDriverId, selectDriver, currentDriverId, focusStudentOnMap } = useLamha();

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
          const boarded = Boolean(booking.boardedAt);
          markers.push({
            id: `student-${booking.id}`,
            kind: "student",
            point: boarded ? booking.pickup : (student?.location ?? booking.pickup),
            label: student?.name ?? "طالب محجوز",
            sublabel: boarded
              ? "صعد المركبة · توقف التتبّع"
              : `موقع مباشر · ${booking.pickupLabel}`,
            onClick: () => focusStudentOnMap(booking.id),
          });
          markers.push({
            id: `booking-destination-${booking.id}`,
            kind: "destination",
            point: booking.destination,
            label: booking.destinationLabel,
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
  }, [role, drivers, students, bookings, pickup, destination, selectDriver, selectedDriverId, currentDriverId, focusStudentOnMap]);
}

export function MapView() {
  const {
    role,
    pickup,
    destination,
    drivers,
    students,
    selectedDriverId,
    bookings,
    currentDriverId,
  } = useLamha();
  const markers = useMarkers();

  const route = useMemo<[GeoPoint, GeoPoint] | null>(() => {
    if (role === "student") {
      // المسار الذي يختاره الراكب دائماً: من مكانه إلى الوجهة التي حددها.
      if (pickup && destination) return [pickup, destination];
    }
    if (role === "driver") {
      const driver = drivers.find((item) => item.id === currentDriverId);
      const booking = bookings.find(
        (item) => item.driverId === currentDriverId && item.status === "accepted" && !item.boardedAt,
      );
      if (driver && booking) {
        const student = students.find((item) => item.id === booking.studentId);
        return [driver.location, student?.location ?? booking.pickup];
      }
    }
    return null;
  }, [role, drivers, students, selectedDriverId, pickup, destination, bookings, currentDriverId]);

  // الخريطة الأساسية تعتمد على OpenStreetMap دائماً: بلا مفتاح API، وبكل العلامات والتحكم.
  return <OsmMap markers={markers} route={route} />;
}
