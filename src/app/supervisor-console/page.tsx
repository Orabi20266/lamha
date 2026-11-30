"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, KeyRound, LockKeyhole, ShieldCheck } from "lucide-react";
import { AdminPanel } from "@/components/AdminPanel";
import { Button, Field, TextInput } from "@/components/ui";
import { adminConsoleDisabled } from "@/lib/admin-access";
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
    if (adminConsoleDisabled || !adminUnlocked || mode !== "live") return;
    return subscribeLiveSync("admin", null, (snapshot) => setLiveData(snapshot), true);
  }, [adminUnlocked, mode, setLiveData]);

  if (adminConsoleDisabled) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-canvas p-4">
        <div className="request-card w-full max-w-md text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-xl bg-soft text-navy-900">
            <LockKeyhole size={26} />
          </span>
          <h1 className="heading-5 mt-5 text-ink">لوحة الإشراف متاحة على جهاز المشرف فقط</h1>
          <p className="body-6 mt-2 text-ink-muted">
            لا تُنشر هذه الصفحة على السيرفر. شغّل التطبيق محلياً باستخدام <code>npm run dev</code> ثم افتح{" "}
            <code dir="ltr">http://127.0.0.1:3100/supervisor-console</code>.
          </p>
          <Link href="/" className="btn-primary mt-6">
            العودة إلى التطبيق الرئيسي <ArrowRight size={18} />
          </Link>
        </div>
      </main>
    );
  }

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
      <main className="flex h-dvh flex-col overflow-hidden bg-canvas">
        <header className="nav-shell">
          <ShieldCheck size={21} className="text-navy-900" />
          <div className="min-w-0 flex-1">
            <p className="heading-6 text-ink">لوحة الإشراف</p>
            <p className="caption-2 text-ink-muted">رابط خاص منفصل عن تطبيق الطلاب والسائقين</p>
          </div>
          <Link href="/" className="btn-pill">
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
    <main className="flex min-h-dvh items-center justify-center bg-canvas p-4">
      <form
        onSubmit={unlock}
        className="request-card w-full max-w-md"
      >
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-xl bg-soft text-navy-900">
          <LockKeyhole size={26} />
        </span>
        <h1 className="heading-5 mt-5 text-center text-ink">دخول المشرف</h1>
        <p className="body-6 mt-2 text-center text-ink-muted">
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
        {mode === "live" && error && <p className="caption-2 mt-6 text-center text-rose-700">{error}</p>}
        <Button type="submit" className="btn-primary mt-6" disabled={checking}>
          <KeyRound size={18} /> {checking ? "جارٍ التحقق..." : "فتح لوحة الإشراف"}
        </Button>
        <Link href="/" className="caption-2 mt-5 block text-center text-ink-muted hover:text-ink">
          العودة إلى التطبيق الرئيسي
        </Link>
      </form>
    </main>
  );
}
