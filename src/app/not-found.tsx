import Link from "next/link";
import { MapPinOff } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas p-6">
      <div className="request-card w-full max-w-md p-6 text-center md:p-8">
        <span className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-xl bg-navy-900 text-emerald-400">
          <MapPinOff size={26} />
        </span>
        <h1 className="heading-5 text-ink">الصفحة غير موجودة</h1>
        <p className="body-6 mt-2 text-ink-muted">ربما نُقل الرابط أو أن العنوان غير صحيح. عد إلى الخريطة وتابع من حيث توقفت.</p>
        <Link href="/" className="btn-primary mt-6">
          العودة إلى لمحة
        </Link>
      </div>
    </main>
  );
}
