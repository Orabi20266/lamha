import Link from "next/link";
import { MapPinOff } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center">
        <span className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-navy-900 text-emerald-400">
          <MapPinOff size={26} />
        </span>
        <h1 className="heading-5 text-navy-900">الصفحة غير موجودة</h1>
        <p className="body-6 mt-2 text-slate-500">ربما نُقل الرابط أو أن العنوان غير صحيح. عد إلى الخريطة وتابع من حيث توقفت.</p>
        <Link href="/" className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-emerald-500 px-5 font-semibold text-navy-950 hover:bg-emerald-400">
          العودة إلى لمحة
        </Link>
      </div>
    </main>
  );
}
