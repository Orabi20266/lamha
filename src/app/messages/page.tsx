"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CarFront,
  LockKeyhole,
  MessageCircle,
  Send,
  ShieldAlert,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { formatDistance, formatFare } from "@/lib/geo";
import { useLamha } from "@/store/lamha-store";
import { LiveSync } from "@/components/LiveSync";
import { RelativeTime } from "@/components/RelativeTime";
import { Badge, Button, EmptyState, TextArea, cn } from "@/components/ui";

export default function MessagesPage() {
  const {
    role,
    session,
    bookings,
    messages,
    drivers,
    students,
    activeConversationId,
    openConversation,
    sendMessage,
    grantAdminAccess,
    currentStudentId,
    currentDriverId,
  } = useLamha();
  const [draft, setDraft] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  const conversations = useMemo(
    () =>
      bookings.filter((booking) =>
        role === "driver"
          ? booking.driverId === currentDriverId
          : booking.studentId === currentStudentId,
      ),
    [bookings, role, currentDriverId, currentStudentId],
  );

  const active = conversations.find((item) => item.id === activeConversationId) ?? conversations[0];
  const thread = messages
    .filter((item) => item.bookingId === active?.id)
    .sort((a, b) => a.createdAt - b.createdAt);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [thread.length, active?.id]);

  if (!session) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-slate-50 p-6 text-center">
        <div>
          <LockKeyhole size={32} className="mx-auto text-amber-600" />
          <h1 className="heading-5 mt-4 text-navy-900">الرسائل خاصة بالمستخدمين المسجّلين</h1>
          <Link href="/auth" className="mt-5 inline-flex rounded-xl bg-navy-900 px-5 py-3 text-sm font-semibold text-white">
            تسجيل الدخول
          </Link>
        </div>
      </main>
    );
  }

  if (role === "admin") {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-slate-50 p-6 text-center">
        <div>
          <ShieldCheck size={32} className="mx-auto text-emerald-600" />
          <h1 className="heading-5 mt-4 text-navy-900">استخدم رابط الإشراف المنفصل</h1>
          <Link href="/supervisor-console" className="mt-5 inline-flex rounded-xl bg-navy-900 px-5 py-3 text-sm font-semibold text-white">
            فتح لوحة المشرف
          </Link>
        </div>
      </main>
    );
  }

  const me = role === "driver" ? currentDriverId : currentStudentId;
  const otherName = (bookingId: string) => {
    const booking = conversations.find((item) => item.id === bookingId);
    if (!booking) return "محادثة";
    if (role === "driver") {
      return students.find((item) => item.id === booking.studentId)?.name ?? "طالب";
    }
    return drivers.find((item) => item.id === booking.driverId)?.name ?? "سائق";
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!active || !draft.trim()) return;
    if (sendMessage(active.id, draft)) setDraft("");
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-slate-50">
      <LiveSync />
      <header className="flex shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 md:px-6">
        <Link href="/" className="grid h-10 w-10 place-items-center rounded-xl bg-navy-900 text-emerald-400" aria-label="العودة للخريطة">
          <ArrowRight size={19} />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="heading-6 text-navy-900">الرسائل الخاصة</h1>
          <p className="caption-2 text-slate-500">محادثات محفوظة بينك وبين الطرف الآخر فقط، دون إمكانية الحذف.</p>
        </div>
        <span className="hidden items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 sm:inline-flex">
          <LockKeyhole size={15} /> محادثات خاصة
        </span>
      </header>

      <div className="mx-auto grid min-h-0 w-full max-w-6xl flex-1 gap-4 overflow-hidden p-4 md:grid-cols-[320px_1fr] md:p-6">
        <aside className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 p-4">
            <p className="caption-1 text-navy-900">المحادثات</p>
            <p className="caption-2 mt-1 text-slate-500">{conversations.length} رحلة مرتبطة بحسابك</p>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            {conversations.length === 0 ? (
              <p className="caption-2 p-4 text-center text-slate-500">لا توجد محادثات بعد. أنشئ حجزاً لتبدأ المحادثة.</p>
            ) : (
              conversations.map((booking) => {
                const last = messages.filter((item) => item.bookingId === booking.id).at(-1);
                const selected = active?.id === booking.id;
                return (
                  <button
                    key={booking.id}
                    onClick={() => openConversation(booking.id)}
                    className={cn(
                      "mb-2 flex w-full items-start gap-3 rounded-xl p-3 text-right transition-colors",
                      selected ? "bg-emerald-50 ring-1 ring-emerald-200" : "hover:bg-slate-50",
                    )}
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-navy-900 text-white">
                      {role === "driver" ? <UserRound size={18} /> : <CarFront size={18} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="title-4 block truncate text-navy-900">{otherName(booking.id)}</span>
                      <span className="caption-2 block truncate text-slate-500">{booking.destinationLabel}</span>
                      <span className="caption-3 mt-1 block truncate text-slate-400">
                        {last?.body ?? "ابدأ المحادثة"}
                      </span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        <section className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {!active ? (
            <div className="grid h-full place-items-center p-6">
              <EmptyState
                icon={<MessageCircle size={28} />}
                title="لا توجد محادثة مفتوحة"
                detail="بعد إرسال طلب رحلة، ستظهر هنا محادثة خاصة مع السائق أو الطالب."
                action={<Link href="/" className="rounded-xl bg-navy-900 px-4 py-2 text-sm font-semibold text-white">العودة للخريطة</Link>}
              />
            </div>
          ) : (
            <>
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-4">
                <div>
                  <p className="title-2 text-navy-900">{otherName(active.id)}</p>
                  <p className="caption-2 mt-1 text-slate-500">
                    {formatDistance(active.distanceMeters)} · {formatFare(active.fare)} · {active.destinationLabel}
                  </p>
                </div>
                {role === "student" && (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={active.adminAccessGranted}
                    onClick={() => grantAdminAccess(active.id)}
                    title="السماح للمشرف بقراءة هذه المحادثة فقط"
                  >
                    <ShieldCheck size={15} />
                    {active.adminAccessGranted ? "المشرف مسموح له" : "السماح للمشرف بالاطلاع"}
                  </Button>
                )}
              </div>

              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4">
                {thread.length === 0 && (
                  <p className="caption-2 text-center text-slate-500">أرسل أول رسالة لبدء المحادثة.</p>
                )}
                {thread.map((message) => {
                  const mine = message.senderId === me;
                  return (
                    <div key={message.id} className={cn("flex", mine ? "justify-start" : "justify-end")}>
                      <div
                        className={cn(
                          "max-w-[82%] rounded-2xl px-4 py-3 shadow-sm",
                          mine ? "rounded-br-sm bg-navy-900 text-white" : "rounded-bl-sm bg-white text-navy-900",
                        )}
                      >
                        <p className="body-6 whitespace-pre-wrap leading-relaxed">{message.body}</p>
                        <p className={cn("caption-3 mt-2", mine ? "text-slate-300" : "text-slate-400")}>
                          <RelativeTime timestamp={message.createdAt} />
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>

              <div className="shrink-0 border-t border-slate-100 p-3">
                <div className="mb-2 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-amber-900">
                  <ShieldAlert size={17} className="mt-0.5 shrink-0" />
                  <p className="caption-2">لا تخرج من المنصة للتواصل: المحادثة هنا موثّقة وتحمّل حقوق الطرفين. لا يمكن حذف الرسائل.</p>
                </div>
                <form onSubmit={submit} className="flex items-end gap-2">
                  <TextArea
                    rows={2}
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder="اكتب رسالتك..."
                    aria-label="نص الرسالة"
                  />
                  <Button type="submit" className="h-11 w-11 px-0" disabled={!draft.trim()} aria-label="إرسال الرسالة">
                    <Send size={18} />
                  </Button>
                </form>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
