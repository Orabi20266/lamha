"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CarFront,
  GraduationCap,
  LayoutPanelLeft,
  LogOut,
  Map as MapIcon,
  MessageCircle,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { requestCurrentLocation } from "@/lib/geo";
import type { Role } from "@/lib/types";
import { useLamha } from "@/store/lamha-store";
import { DriverPanel } from "./DriverPanel";
import { LiveSync } from "./LiveSync";
import { MapView } from "./MapView";
import { StudentPanel } from "./StudentPanel";
import { ToastStack, cn } from "./ui";

function roleLabel(role: Role) {
  return role === "driver" ? "السائق" : role === "admin" ? "المشرف" : "الطالب";
}

function RolePanels({ role }: { role: Role }) {
  if (role === "driver") return <DriverPanel />;
  if (role === "student") return <StudentPanel />;
  return (
    <div className="request-card m-4 flex flex-1 flex-col items-center justify-center text-center">
      <ShieldCheck size={30} className="text-emerald-700" />
      <p className="heading-6 mt-4 text-ink">لوحة المشرف منفصلة</p>
      <p className="body-6 mt-2 text-ink-muted">افتح رابط الإشراف الخاص أو سجّل الدخول بحساب مشرف.</p>
    </div>
  );
}

export function AppShell() {
  const {
    role,
    mode,
    mapExpanded,
    setMapExpanded,
    pickingTarget,
    session,
    setSession,
    currentDriverId,
    tickDemoLocations,
    publishDriverLocation,
  } = useLamha();
  const [sheetOpen, setSheetOpen] = useState(true);
  const touchStart = useRef<number | null>(null);
  const label = roleLabel(role);

  // عند فتح التطبيق نضع موقع الجهاز على الخريطة، ونجعله نقطة الانطلاق الافتراضية للطالب.
  // إذا رفض المستخدم الإذن نبقي الموقع الافتراضي ولا نضع مؤشر «موقعك الحالي».
  useEffect(() => {
    let cancelled = false;
    void requestCurrentLocation().then(({ point, accurate }) => {
      if (cancelled) return;
      const state = useLamha.getState();
      state.setMyLocation(point, accurate);
      if (
        accurate &&
        state.role === "student" &&
        state.pickupLabel === "موقعي الحالي، سكن الطلبة"
      ) {
        state.setPickup(point, "موقعي الحالي عبر GPS");
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // عند بدء التحديد من الخريطة نُخفي اللوحة السفلية على الجوال حتى تصبح الخريطة ظاهرة،
  // ثم نُعيد فتحها تلقائياً بعد أن يضغط الطالب على النقطة المطلوبة.
  useEffect(() => {
    if (pickingTarget) setSheetOpen(false);
    else setSheetOpen(true);
  }, [pickingTarget]);

  // في الوضع التجريبي نُحرّك السائقين قليلاً ليعكسوا موقعاً مباشراً متغيراً.
  useEffect(() => {
    if (mode !== "demo") return;
    const timer = window.setInterval(tickDemoLocations, 6000);
    return () => window.clearInterval(timer);
  }, [mode, tickDemoLocations]);

  // حساب السائق في الوضع الفعلي يبثّ موقعه إلى Supabase، فيصل للطلاب عبر Realtime.
  useEffect(() => {
    if (role !== "driver" || mode !== "live" || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      ({ coords }) => publishDriverLocation(currentDriverId, { lat: coords.latitude, lng: coords.longitude }),
      () => undefined,
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [role, mode, currentDriverId, publishDriverLocation]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-canvas">
      <LiveSync />
      <a
        href="#lamha-main"
        className="sr-only focus:not-sr-only focus:absolute focus:right-4 focus:top-4 focus:z-[110] focus:rounded-xl focus:bg-navy-900 focus:px-4 focus:py-2 focus:text-white"
      >
        تجاوز إلى المحتوى
      </a>
      <header className="nav-shell">
        <Link href="/" className="flex shrink-0 items-center gap-2" aria-label="لمحة، الصفحة الرئيسية">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-navy-900 text-emerald-400 md:h-10 md:w-10">
            <MapIcon size={20} strokeWidth={2.2} />
          </span>
          <span>
            <span className="title-3 block leading-none text-ink">لمحة</span>
            <span className="caption-5 hidden text-ink-muted sm:block">مواصلات الجامعة بلحظة</span>
          </span>
        </Link>

        <nav className="flex min-w-0 items-center gap-1.5 md:mx-auto md:gap-2" aria-label="تبديل طريقة الاستخدام">
          <span className="chip whitespace-nowrap">
            {role === "driver" ? <CarFront size={15} className="text-emerald-700" /> : <GraduationCap size={15} className="text-emerald-700" />}
            لوحة {label}
          </span>
          <span className="chip hidden whitespace-nowrap lg:inline-flex">
            {mode === "demo" ? "الوضع التجريبي" : "متصل بالخدمة"}
          </span>
        </nav>

        <div className="mr-auto flex items-center gap-2">
          {session && (
            <Link
              href="/messages"
              className="btn-pill h-9 px-3 text-xs sm:h-10 sm:text-sm"
              aria-label="الرسائل"
            >
              <MessageCircle size={16} /> <span className="hidden sm:inline">الرسائل</span>
            </Link>
          )}
          {session && (
            <button
              onClick={() => setSession(null)}
              className="icon-button lg:hidden"
              aria-label="تسجيل الخروج"
              title="تسجيل الخروج"
            >
              <LogOut size={16} />
            </button>
          )}
          {session ? (
            <div className="hidden items-center gap-2 lg:flex">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-navy-900 text-on-accent">
                <UserRound size={17} />
              </span>
              <span className="caption-2 max-w-32 truncate text-ink">{session.name}</span>
              <button
                onClick={() => setSession(null)}
                className="icon-button"
                aria-label="تسجيل الخروج"
                title="تسجيل الخروج"
              >
                <LogOut size={17} />
              </button>
            </div>
          ) : (
            <Link
              href="/auth"
              className="btn-primary h-9 w-auto px-3 text-xs sm:h-10 sm:px-4 sm:text-sm"
            >
              <UserRound size={16} /> تسجيل الدخول
            </Link>
          )}
        </div>
      </header>

      <main id="lamha-main" className="relative min-h-0 flex-1 overflow-hidden">
        <div
          className={cn(
            "absolute inset-0 transition-[inset] duration-500 ease-lamha",
            !mapExpanded && "md:inset-y-0 md:left-0 md:right-auto md:w-1/2",
          )}
        >
          <MapView />
        </div>

        {!mapExpanded && (
          <section
            aria-label={`لوحة ${label}`}
            className={cn(
              "sheet-card absolute inset-x-0 bottom-0 z-30 flex h-[70%] max-h-[calc(100dvh-5.5rem)] flex-col pb-[env(safe-area-inset-bottom)] transition-[transform] duration-500 ease-lamha",
              sheetOpen ? "translate-y-0" : "translate-y-[calc(100%-3.5rem)]",
              "md:inset-y-0 md:right-0 md:left-auto md:h-auto md:w-1/2 md:translate-y-0 md:rounded-none md:shadow-none",
            )}
          >
            <button
              className="flex h-14 shrink-0 touch-none items-center justify-center gap-3 md:hidden"
              onClick={() => setSheetOpen(!sheetOpen)}
              onPointerDown={(event) => (touchStart.current = event.clientY)}
              onPointerUp={(event) => {
                if (touchStart.current === null) return;
                const delta = event.clientY - touchStart.current;
                touchStart.current = null;
                if (delta > 40) setSheetOpen(false);
                else if (delta < -40) setSheetOpen(true);
              }}
              aria-expanded={sheetOpen}
            >
              <span className="h-1 w-10 rounded-full bg-line" />
              <span className="caption-2 text-ink">لوحة {label} · اسحب</span>
            </button>
            <div className="min-h-0 flex-1 overflow-hidden">
              <RolePanels role={role} />
            </div>
          </section>
        )}

        {mapExpanded && (
          <>
            <button
              onClick={() => setMapExpanded(false)}
              className="btn-primary absolute right-4 top-4 z-40 w-auto px-4 text-sm"
            >
              <LayoutPanelLeft size={17} /> العودة للعرض المقسّم
            </button>
            <div className="surface-card pointer-events-none absolute bottom-4 right-4 z-30 px-3 py-2 text-xs text-ink">
              الخريطة مكبّرة · استخدم أزرار التحكم بالمقياس
            </div>
          </>
        )}
      </main>
      <ToastStack />
    </div>
  );
}
