"use client";

import { useEffect, useState } from "react";
import {
  BadgeCheck,
  Check,
  FileImage,
  FileText,
  MessageCircle,
  ShieldCheck,
  Star,
  UsersRound,
  X,
} from "lucide-react";

import { getSupabase } from "@/lib/supabase";
import type { DriverApplication } from "@/lib/types";
import { useLamha } from "@/store/lamha-store";
import { RelativeTime } from "./RelativeTime";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Modal,
  SectionTitle,
  TextArea,
  cn,
} from "./ui";

const DOCUMENT_LABELS: { key: keyof DriverApplication["documents"]; label: string }[] = [
  { key: "idDocument", label: "صورة الهوية" },
  { key: "drivingLicense", label: "رخصة القيادة" },
  { key: "vehicleRegistration", label: "رخصة المركبة" },
  { key: "vehiclePhoto", label: "صورة المركبة" },
];

function useDocumentUrl() {
  return async (path: string) => {
    if (path.startsWith("data:") || path.startsWith("http")) return path;
    try {
      const sessionResult = await getSupabase()?.auth.getSession();
      const token = sessionResult?.data?.session?.access_token;
      const response = await fetch(`/api/admin/signed-url?path=${encodeURIComponent(path)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!response.ok) return "";
      const payload = (await response.json()) as { url?: string };
      return payload.url ?? "";
    } catch {
      return "";
    }
  };
}

function ApplicationModal({
  application,
  onClose,
}: {
  application: DriverApplication;
  onClose: () => void;
}) {
  const { approveApplication, rejectApplication } = useLamha();
  const getUrl = useDocumentUrl();
  const [reason, setReason] = useState("");
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void Promise.all(
      DOCUMENT_LABELS.map(async ({ key }) => {
        const url = await getUrl(application.documents[key]);
        return [key, url] as const;
      }),
    ).then((entries) => {
      if (!cancelled) setUrls(Object.fromEntries(entries));
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [application.id]);

  if (application.status !== "pending") return null;

  return (
    <>
      <Modal open onClose={onClose} title={`مراجعة طلب ${application.name}`} wide>
        <div className="mb-5 grid gap-3 rounded-lg bg-soft p-4 sm:grid-cols-2">
          <p className="caption-2 text-ink">البريد: {application.email}</p>
          <p className="caption-2 text-ink">الجوال: {application.phone}</p>
          <p className="caption-2 text-ink">المركبة: {application.vehicleModel}</p>
          <p className="caption-2 text-ink">اللوحة: {application.plate} · {application.totalSeats} مقاعد</p>
          <p className="caption-2 text-ink-muted sm:col-span-2">أُرسل الطلب <RelativeTime timestamp={application.submittedAt} /></p>
        </div>

        <p className="caption-1 mb-3 text-ink">الوثائق المرفقة</p>
        <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {DOCUMENT_LABELS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setPreview(key)}
              className="group overflow-hidden rounded-lg border border-line bg-white text-right shadow-card transition-[border-color,transform] duration-300 ease-lamha hover:border-line-input hover:-translate-y-0.5"
            >
              <div className="h-24 bg-soft">
                {urls[key] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={urls[key]} alt={label} className="h-full w-full object-cover" />
                ) : (
                  <div className="grid h-full place-items-center text-ink-muted"><FileImage size={26} /></div>
                )}
              </div>
              <div className="flex items-center justify-between p-2">
                <span className="caption-3 text-ink">{label}</span>
                <FileText size={14} className="text-ink-muted" />
              </div>
            </button>
          ))}
        </div>

        <Field label="سبب الرفض (مطلوب عند الرفض)">
          <TextArea rows={2} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="اكتب سبباً واضحاً ليصله إلى السائق" />
        </Field>

        <div className="mt-6 flex gap-2">
          <Button className="flex-1" onClick={() => { approveApplication(application.id); onClose(); }}>
            <Check size={17} /> قبول واعتماد
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              if (!reason.trim()) return;
              rejectApplication(application.id, reason);
              onClose();
            }}
            disabled={!reason.trim()}
          >
            <X size={16} /> رفض
          </Button>
        </div>
      </Modal>

      <Modal open={!!preview} onClose={() => setPreview(null)} title={DOCUMENT_LABELS.find((item) => item.key === preview)?.label ?? "معاينة الوثيقة"} wide>
        {preview && urls[preview] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={urls[preview]} alt="معاينة الوثيقة" className="w-full rounded-lg border border-line" />
        ) : (
          <p className="body-4 text-ink-muted">تعذّر تحميل المعاينة. تأكد من إعداد مفتاح الخدمة في الخادم.</p>
        )}
      </Modal>
    </>
  );
}

export function AdminPanel() {
  const { applications, drivers, ratings, trips, bookings, messages, students } = useLamha();
  const [selected, setSelected] = useState<string | null>(null);
  const pending = applications.filter((item) => item.status === "pending");
  const activeApplication = applications.find((item) => item.id === selected);
  const averageRating =
    ratings.length === 0 ? 0 : ratings.reduce((sum, item) => sum + item.score, 0) / ratings.length;
  const grantedBookings = bookings.filter((booking) => booking.adminAccessGranted);

  const stats = [
    { label: "طلبات بانتظار المراجعة", value: pending.length, icon: FileText, tone: "bg-amber-50 text-amber-700" },
    { label: "سائقون معتمدون", value: drivers.filter((item) => item.status === "approved").length, icon: BadgeCheck, tone: "bg-emerald-50 text-emerald-700" },
    { label: "رحلات مكتملة", value: trips.filter((item) => item.status === "completed").length + 1, icon: UsersRound, tone: "bg-sky-50 text-sky-700" },
    { label: "متوسط التقييم", value: averageRating.toFixed(1), icon: Star, tone: "bg-violet-50 text-violet-700" },
  ];

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-4 md:p-6">
      <header>
        <p className="caption-2 text-ink-muted">لوحة الإشراف</p>
        <h1 className="heading-5 mt-1 text-ink">مراجعة طلبات السائقين</h1>
        <p className="body-6 mt-1 text-ink-muted">الوثائق الخاصة لا تُعرض للطلاب، وتُفتح بروابط مؤقتة للمشرف فقط.</p>
      </header>

      <div className="grid grid-cols-2 gap-2">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="surface-card p-3">
              <span className={cn("grid h-9 w-9 place-items-center rounded-xl", stat.tone)}><Icon size={17} /></span>
              <p className="heading-6 mt-3 text-navy-900">{stat.value}</p>
              <p className="caption-2 mt-1 text-ink-muted">{stat.label}</p>
            </div>
          );
        })}
      </div>

      <section>
        <SectionTitle title="طلبات جديدة" subtitle="راجع الوثائق الأربع ثم اختر القبول أو الرفض." />
        {pending.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck size={28} />}
            title="كل الطلبات مراجَعة"
            detail="لا توجد طلبات جديدة بانتظار اعتمادك الآن."
          />
        ) : (
          <div className="space-y-3">
            {pending.map((application) => (
              <article key={application.id} className="surface-card p-4">
                <div className="flex items-start gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-navy-900 text-white">
                    {application.name.charAt(0)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="title-3 text-navy-900">{application.name}</p>
                    <p className="caption-2 mt-1 text-ink-muted">{application.vehicleModel} · {application.plate}</p>
                    <p className="caption-2 mt-1 text-ink-muted">أُرسل <RelativeTime timestamp={application.submittedAt} /></p>
                  </div>
                  <Badge tone="warning">قيد المراجعة</Badge>
                </div>
                <div className="mt-3 grid grid-cols-4 gap-2">
                  {DOCUMENT_LABELS.map(({ key, label }) => (
                    <div key={key} className="overflow-hidden rounded-lg border border-line bg-soft">
                      {application.documents[key].startsWith("data:") ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={application.documents[key]} alt={label} className="h-12 w-full object-cover" />
                      ) : (
                        <div className="grid h-12 place-items-center text-ink-muted"><FileText size={16} /></div>
                      )}
                    </div>
                  ))}
                </div>
                <Button size="sm" className="mt-4 w-full" variant="secondary" onClick={() => setSelected(application.id)}>
                  فتح الوثائق واتخاذ القرار
                </Button>
              </article>
            ))}
          </div>
        )}
      </section>

      {applications.some((item) => item.status !== "pending") && (
        <section>
          <SectionTitle title="سجل القرارات" />
          <div className="space-y-2">
            {applications
              .filter((item) => item.status !== "pending")
              .map((application) => (
                <div key={application.id} className="field-row justify-between border border-line py-2">
                  <div className="min-w-0">
                    <p className="title-4 truncate text-ink">{application.name}</p>
                    {application.rejectionReason && <p className="caption-2 truncate text-rose-700">{application.rejectionReason}</p>}
                  </div>
                  <Badge tone={application.status === "approved" ? "success" : "danger"}>
                    {application.status === "approved" ? "معتمد" : "مرفوض"}
                  </Badge>
                </div>
              ))}
          </div>
        </section>
      )}

      <section>
        <SectionTitle
          title="المحادثات المصرّح لها"
          subtitle="تظهر فقط المحادثات التي منح الطالب صلاحية الاطلاع عليها، للقراءة دون تعديل أو حذف."
        />
        {grantedBookings.length === 0 ? (
          <EmptyState
            icon={<MessageCircle size={28} />}
            title="لا توجد محادثات مصرّح لها"
            detail="يمكن للطالب منح الصلاحية من صفحة الرسائل لرحلة محددة فقط."
          />
        ) : (
          <div className="space-y-3">
            {grantedBookings.map((booking) => {
              const student = students.find((item) => item.id === booking.studentId);
              const driver = drivers.find((item) => item.id === booking.driverId);
              const thread = messages
                .filter((message) => message.bookingId === booking.id)
                .sort((a, b) => a.createdAt - b.createdAt);
              return (
                <article key={booking.id} className="surface-card p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="title-3 text-navy-900">
                      {student?.name ?? "طالب"} ←→ {driver?.name ?? "سائق"}
                    </p>
                    <Badge tone="info"><ShieldCheck size={13} /> صلاحية ممنوحة</Badge>
                  </div>
                  <p className="caption-2 mt-1 text-ink-muted">
                    {booking.pickupLabel} ← {booking.destinationLabel}
                  </p>
                  <div className="mt-3 max-h-56 space-y-2 overflow-y-auto rounded-lg bg-soft p-3">
                    {thread.length === 0 ? (
                      <p className="caption-2 text-center text-ink-muted">لا توجد رسائل بعد.</p>
                    ) : (
                      thread.map((message) => (
                        <div key={message.id} className="rounded-lg border border-line bg-white p-2 text-right shadow-card">
                          <p className="caption-3 text-ink-muted">
                            {message.senderId === booking.studentId ? student?.name ?? "الطالب" : driver?.name ?? "السائق"}
                            {' · '}<RelativeTime timestamp={message.createdAt} />
                          </p>
                          <p className="body-6 mt-1 text-ink">{message.body}</p>
                        </div>
                      ))
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {activeApplication && (
        <ApplicationModal application={activeApplication} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}
