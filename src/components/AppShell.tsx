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
    <div className="flex h-full items-center justify-center p-6 text-center">
      <div>
        <ShieldCheck size={30} className="mx-auto text-emerald-600" />
        <p className="heading-6 mt-4 text-navy-900">لوحة المشرف منفصلة</p>
        <p className="body-6 mt-2 text-slate-500">افتح رابط الإشراف الخاص أو سجّل الدخول بحساب مشرف.</p>
      </div>
    </div>
  );
}

export function AppShell() {
  const {
    role,
    mode,
    mapExpanded,
    setMapExpanded,
    session,
    setSession,
    currentDriverId,
    tickDemoLocations,
    publishDriverLocation,
  } = useLamha();
  const [sheetOpen, setSheetOpen] = useState(true);
  const touchStart = useRef<number | null>(null);
  const label = roleLabel(role);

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
    <div className="flex h-dvh flex-col overflow-hidden bg-slate-50">
      <LiveSync />
      <a
        href="#lamha-main"
        className="sr-only focus:not-sr-only focus:absolute focus:right-4 focus:top-4 focus:z-[110] focus:rounded-xl focus:bg-navy-900 focus:px-4 focus:py-2 focus:text-white"
      >
        تجاوز إلى المحتوى
      </a>
      <header className="z-40 flex shrink-0 flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-3 py-2 md:gap-3 md:px-6 md:py-3">
        <Link href="/" className="flex items-center gap-2" aria-label="لمحة، الصفحة الرئيسية">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-navy-900 text-emerald-400">
            <MapIcon size={21} strokeWidth={2.2} />
          </span>
          <span>
            <span className="heading-6 block leading-none text-navy-900">لمحة</span>
            <span className="caption-5 hidden text-slate-500 sm:block">مواصلات الجامعة بلحظة</span>
          </span>
        </Link>

        <div className="flex items-center gap-1.5 md:mx-auto md:gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2 py-1.5 text-xs font-medium text-navy-900 sm:rounded-xl sm:px-3 sm:py-2 sm:text-sm">
            {role === "driver" ? <CarFront size={15} className="text-emerald-600" /> : <GraduationCap size={15} className="text-emerald-600" />}
            لوحة {label}
          </span>
          <span className="hidden rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 lg:inline-flex">
            {mode === "demo" ? "الوضع التجريبي" : "متصل بالخدمة"}
          </span>
        </div>

        <div className="mr-auto flex items-center gap-2">
          {session && (
            <Link
              href="/messages"
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 px-2 text-xs font-medium text-navy-800 transition-colors hover:border-emerald-400 hover:bg-emerald-50 sm:h-10 sm:px-3 sm:text-sm"
              aria-label="الرسائل"
            >
              <MessageCircle size={16} /> <span className="hidden sm:inline">الرسائل</span>
            </Link>
          )}
          {session && (
            <button
              onClick={() => setSession(null)}
              className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-rose-600 lg:hidden"
              aria-label="تسجيل الخروج"
              title="تسجيل الخروج"
            >
              <LogOut size={16} />
            </button>
          )}
          {session ? (
            <div className="hidden items-center gap-2 lg:flex">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-navy-900 text-white">
                <UserRound size={17} />
              </span>
              <span className="caption-2 max-w-32 truncate text-navy-800">{session.name}</span>
              <button
                onClick={() => setSession(null)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-rose-600"
                aria-label="تسجيل الخروج"
                title="تسجيل الخروج"
              >
                <LogOut size={17} />
              </button>
            </div>
          ) : (
            <Link
              href="/auth"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-navy-900 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-navy-800 sm:h-10 sm:gap-2 sm:px-4 sm:text-sm"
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
              "absolute inset-x-0 bottom-0 z-30 flex h-[70%] max-h-[calc(100dvh-5.5rem)] flex-col rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl transition-[transform] duration-500 ease-lamha",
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
              <span className="h-1 w-10 rounded-full bg-slate-300" />
              <span className="caption-2 text-navy-800">لوحة {label} · اسحب</span>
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
              className="absolute right-4 top-4 z-40 inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-3 text-sm font-semibold text-white shadow-xl transition-transform duration-300 ease-lamha hover:-translate-y-0.5 active:scale-[0.98]"
            >
              <LayoutPanelLeft size={17} /> العودة للعرض المقسّم
            </button>
            <div className="pointer-events-none absolute bottom-4 right-4 z-30 rounded-xl bg-white/95 px-3 py-2 text-xs text-navy-800 shadow-md">
              الخريطة مكبّرة · استخدم أزرار التحكم بالمقياس
            </div>
          </>
        )}
      </main>
      <ToastStack />
    </div>
  );
}
