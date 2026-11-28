"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, KeyRound, LockKeyhole, ShieldCheck } from "lucide-react";
import { AdminPanel } from "@/components/AdminPanel";
import { Button, Field, TextInput } from "@/components/ui";
import { liveCheckAdminRole } from "@/lib/live-actions";
import { subscribeLiveSync } from "@/lib/live-sync";
import { useLamha } from "@/store/lamha-store";

/** صفحة منفصلة تماماً عن التطبيق الأساسي؛ لا يوجد رابط إليها من واجهة الطالب أو السائق. */
export default function SupervisorConsolePage() {
  const { mode, adminUnlocked, setAdminUnlocked, setLiveData } = useLamha();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!adminUnlocked || mode !== "live") return;
    return subscribeLiveSync("admin", null, (snapshot) => setLiveData(snapshot), true);
  }, [adminUnlocked, mode, setLiveData]);

  const unlock = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (mode === "live") {
      setChecking(true);
      const allowed = await liveCheckAdminRole();
      setChecking(false);
      if (!allowed) {
        setError("هذا الحساب غير مصرّح له بالدخول إلى لوحة الإشراف.");
        return;
      }
      setAdminUnlocked(true);
      return;
    }
    const expected = process.env.NEXT_PUBLIC_ADMIN_DEMO_CODE ?? "lamha-admin-2026";
    if (code.trim() !== expected) {
      setError("رمز الدخول غير صحيح.");
      return;
    }
    setAdminUnlocked(true);
  };

  if (adminUnlocked) {
    return (
      <main className="flex h-dvh flex-col overflow-hidden bg-slate-50">
        <header className="flex shrink-0 items-center gap-3 border-b border-slate-200 bg-navy-900 px-4 py-3 text-white md:px-6">
          <ShieldCheck size={21} className="text-emerald-400" />
          <div className="flex-1">
            <p className="heading-6">لوحة الإشراف</p>
            <p className="caption-2 text-slate-300">رابط خاص منفصل عن تطبيق الطلاب والسائقين</p>
          </div>
          <Link href="/" className="inline-flex h-10 items-center gap-2 rounded-xl bg-white/10 px-4 text-sm font-medium hover:bg-white/20">
            خروج <ArrowRight size={16} />
          </Link>
        </header>
        <div className="min-h-0 flex-1 overflow-hidden">
          <AdminPanel />
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 p-4">
      <form
        onSubmit={unlock}
        className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-xl"
      >
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
          <LockKeyhole size={26} />
        </span>
        <h1 className="heading-5 mt-5 text-center text-navy-900">دخول المشرف</h1>
        <p className="body-6 mt-2 text-center text-slate-500">
          {mode === "live"
            ? "سيُتحقق من صلاحية المشرف عبر حساب Supabase المرتبط قبل عرض أي بيانات."
            : "هذه بوابة منفصلة عن تسجيل الطلاب والسائقين."}
        </p>
        {mode === "demo" && (
          <Field
            label="رمز دخول المشرف"
            error={error}
            hint="رمز الوضع التجريبي: lamha-admin-2026"
            className="mt-6"
          >
            <TextInput
              type="password"
              dir="ltr"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="••••••••"
            />
          </Field>
        )}
        {mode === "live" && error && <p className="caption-2 mt-6 text-center text-rose-600">{error}</p>}
        <Button type="submit" size="lg" className="mt-6 w-full" disabled={checking}>
          <KeyRound size={18} /> {checking ? "جارٍ التحقق..." : "فتح لوحة الإشراف"}
        </Button>
        <Link href="/" className="caption-2 mt-5 block text-center text-slate-500 hover:text-navy-900">
          العودة إلى التطبيق الرئيسي
        </Link>
      </form>
    </main>
  );
}
