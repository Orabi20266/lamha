"use client";

import { useEffect, useState } from "react";
import {
  BadgeCheck,
  Ban,
  CalendarDays,
  Check,
  CircleDollarSign,
  Clock3,
  CreditCard,
  Eye,
  EyeOff,
  FileImage,
  FileText,
  Flag,
  MessageCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  TriangleAlert,
  UserCog,
  UsersRound,
  X,
} from "lucide-react";

import {
  DAY_MS,
  SUBSCRIPTION_PLAN_KEYS,
  SUBSCRIPTION_PLANS,
  SUBSCRIPTION_STATUS_LABELS,
  effectiveSubscriptionStatus,
  formatAmount,
  formatRemainingDuration,
  formatSubscriptionDate,
  remainingSubscriptionMs,
} from "@/lib/subscriptions";
import { getSupabase } from "@/lib/supabase";
import type { Driver, DriverApplication, SubscriptionPlan } from "@/lib/types";
import { useLamha } from "@/store/lamha-store";
import { DriverReportsPanel } from "./DriverReports";
import { RelativeTime } from "./RelativeTime";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Modal,
  SectionTitle,
  Stars,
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

/** بطاقة سائق واحدة: البيانات العامة والمدة المتبقية أولاً، ثم باقي التفاصيل عند الطلب. */
function DriverAccountCard({
  driver,
  onOpenReports,
}: {
  driver: Driver;
  onOpenReports: (driverId: string) => void;
}) {
  const { setDriverAccountStatus, updateDriverSubscription, reports, warnings } = useLamha();
  const [expanded, setExpanded] = useState(false);
  const [plan, setPlan] = useState<SubscriptionPlan>(driver.subscription?.plan ?? "free");
  const [amountInput, setAmountInput] = useState(
    String(driver.subscription?.amount ?? SUBSCRIPTION_PLANS[driver.subscription?.plan ?? "free"].amount),
  );
  const [durationInput, setDurationInput] = useState(
    String(SUBSCRIPTION_PLANS[driver.subscription?.plan ?? "free"].days),
  );
  const [note, setNote] = useState(driver.subscription?.note ?? "");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);
  useEffect(() => {
    const currentPlan = driver.subscription?.plan ?? "free";
    setPlan(currentPlan);
    setNote(driver.subscription?.note ?? "");
    setAmountInput(
      String(driver.subscription?.amount ?? SUBSCRIPTION_PLANS[currentPlan].amount),
    );
    const remaining = remainingSubscriptionMs(driver.subscription);
    setDurationInput(
      String(remaining > 0 ? Math.ceil(remaining / DAY_MS) : SUBSCRIPTION_PLANS[currentPlan].days),
    );
  }, [
    driver.subscription?.plan,
    driver.subscription?.amount,
    driver.subscription?.note,
    driver.subscription?.endDate,
  ]);

  const changePlan = (next: SubscriptionPlan) => {
    setPlan(next);
    setAmountInput(String(SUBSCRIPTION_PLANS[next].amount));
    setDurationInput(String(SUBSCRIPTION_PLANS[next].days));
  };

  const subscription = driver.subscription;
  const status = effectiveSubscriptionStatus(subscription);
  const remaining = remainingSubscriptionMs(subscription);
  const endDate = subscription?.endDate ?? Date.now();
  const suspendedAccount = driver.status === "suspended";
  const reportCount = reports.filter((item) => item.driverId === driver.id).length;
  const warningCount = warnings.filter(
    (item) => item.driverId === driver.id && !item.acknowledgedAt,
  ).length;
  const statusTone =
    status === "active" ? "success" : status === "trial" ? "info" : status === "expired" ? "danger" : "warning";

  const extend = (days: number) => {
    const base = Math.max(Date.now(), subscription?.endDate ?? Date.now());
    const nextStatus =
      subscription?.status === "suspended"
        ? "suspended"
        : subscription?.plan === "free"
          ? "trial"
          : "active";
    updateDriverSubscription(driver.id, {
      endDate: base + days * DAY_MS,
      status: nextStatus,
    });
  };

  const applyPriceAndDuration = () => {
    const days = Math.max(1, Math.round(Number(durationInput) || 0));
    const nextStatus =
      status === "suspended" ? "suspended" : plan === "free" ? "trial" : "active";
    updateDriverSubscription(driver.id, {
      plan,
      note,
      amount: Math.max(0, Number(amountInput) || 0),
      endDate: Date.now() + days * DAY_MS,
      status: nextStatus,
    });
  };

  return (
    <article className="surface-card overflow-hidden">
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-navy-900 text-lg text-white">
              {driver.name.charAt(0)}
            </span>
            <div className="min-w-0">
              <p className="title-3 truncate text-navy-900">{driver.name}</p>
              <p className="caption-2 mt-1 truncate text-ink-muted">
                {driver.vehicleModel} · <span dir="ltr">{driver.plate}</span>
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <Badge tone={suspendedAccount ? "danger" : driver.status === "approved" ? "success" : "warning"}>
              {suspendedAccount ? "حساب موقوف" : driver.status === "approved" ? "حساب معتمد" : driver.status}
            </Badge>
            <Badge tone={statusTone as "success" | "info" | "danger" | "warning"}>
              <CreditCard size={13} /> {mounted ? SUBSCRIPTION_STATUS_LABELS[status] : SUBSCRIPTION_STATUS_LABELS[subscription?.status ?? "none"]}
            </Badge>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl bg-soft p-3">
            <p className="caption-3 text-ink-muted">المتبقي من الاشتراك</p>
            <p className="caption-1 mt-1 font-semibold text-navy-900">
              {mounted ? formatRemainingDuration(remaining) : "—"}
            </p>
          </div>
          <div className="rounded-xl bg-soft p-3">
            <p className="caption-3 text-ink-muted">تاريخ التسجيل</p>
            <p className="caption-2 mt-1 text-ink">
              {driver.registeredAt ? formatSubscriptionDate(driver.registeredAt) : "—"}
            </p>
          </div>
          <div className="rounded-xl bg-soft p-3">
            <p className="caption-3 text-ink-muted">التقييم</p>
            <div className="mt-1">
              <Stars value={driver.ratingAverage} count={driver.ratingCount} size={13} />
            </div>
          </div>
          <div className="rounded-xl bg-soft p-3">
            <p className="caption-3 text-ink-muted">الخطة</p>
            <p className="caption-1 mt-1 text-ink">
              {SUBSCRIPTION_PLANS[subscription?.plan ?? "free"].label}
            </p>
          </div>
        </div>

        {warningCount > 0 && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3">
            <TriangleAlert size={17} className="mt-0.5 shrink-0 text-rose-700" />
            <p className="caption-2 text-rose-900">
              أُرسل تحذير إلى السائق لأن تقييمه أقل من نجمتين · {warningCount} تحذير غير مقروء.
            </p>
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => setExpanded((value) => !value)}>
            {expanded ? <EyeOff size={14} /> : <Eye size={14} />}
            {expanded ? "إخفاء التفاصيل" : "الاطلاع على التفاصيل"}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => onOpenReports(driver.id)}>
            <Flag size={14} /> الإبلاغات والشكاوى ({reportCount})
          </Button>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-line bg-soft/40 p-4">
          <div className="mb-3 grid gap-2 rounded-xl bg-white p-3 sm:grid-cols-2">
            <p className="caption-2 text-ink-muted" dir="ltr">{driver.email}</p>
            <p className="caption-2 text-ink-muted" dir="ltr">{driver.phone}</p>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <label className="flex flex-col gap-2">
              <span className="caption-2 text-ink-muted">تغيير الخطة</span>
              <select
                value={plan}
                onChange={(event) => changePlan(event.target.value as SubscriptionPlan)}
                className="h-10 w-full rounded-lg border border-line bg-white px-2 text-sm text-ink outline-none focus:border-emerald-600"
              >
                {SUBSCRIPTION_PLAN_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {SUBSCRIPTION_PLANS[key].label} · {formatAmount(SUBSCRIPTION_PLANS[key].amount)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-2">
              <span className="caption-2 text-ink-muted">المدة (يوم)</span>
              <input
                type="number"
                min="1"
                step="1"
                dir="ltr"
                value={durationInput}
                onChange={(event) => setDurationInput(event.target.value)}
                className="h-10 w-full rounded-lg border border-line bg-white px-2 text-sm text-ink outline-none focus:border-emerald-600"
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="caption-2 text-ink-muted">المبلغ (₪)</span>
              <input
                type="number"
                min="0"
                step="1"
                dir="ltr"
                value={amountInput}
                onChange={(event) => setAmountInput(event.target.value)}
                className="h-10 w-full rounded-lg border border-line bg-white px-2 text-sm text-ink outline-none focus:border-emerald-600"
              />
            </label>
            <label className="flex flex-col gap-2 sm:col-span-3">
              <span className="caption-2 text-ink-muted">ملاحظة إدارية</span>
              <input
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="مثال: خصم أو سبب الإيقاف"
                className="h-10 w-full rounded-lg border border-line bg-white px-2 text-sm text-ink outline-none focus:border-emerald-600"
              />
            </label>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={applyPriceAndDuration}>
              <CreditCard size={14} /> تطبيق السعر والمدة
            </Button>
            <Button size="sm" variant="secondary" onClick={() => extend(30)}>
              <CalendarDays size={14} /> +30 يوم
            </Button>
            <Button size="sm" variant="secondary" onClick={() => extend(365)}>
              <CalendarDays size={14} /> +سنة
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                updateDriverSubscription(driver.id, {
                  autoRenew: !subscription?.autoRenew,
                })
              }
            >
              <RefreshCw size={14} /> تجديد تلقائي: {subscription?.autoRenew ? "نعم" : "لا"}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                updateDriverSubscription(driver.id, {
                  status: status === "suspended" ? (subscription?.plan === "free" ? "trial" : "active") : "suspended",
                })
              }
            >
              {status === "suspended" ? <Check size={14} /> : <Ban size={14} />}
              {status === "suspended" ? "تفعيل الاشتراك" : "إيقاف الاشتراك"}
            </Button>
            <Button
              size="sm"
              variant={suspendedAccount ? "primary" : "danger"}
              onClick={() => setDriverAccountStatus(driver.id, suspendedAccount ? "approved" : "suspended")}
            >
              <UserCog size={14} /> {suspendedAccount ? "إعادة الحساب للعمل" : "إيقاف الحساب"}
            </Button>
          </div>

          <p className="caption-2 mt-3 text-ink-muted">
            انتهاء الاشتراك الحالي: {subscription ? formatSubscriptionDate(endDate) : "—"} · المبلغ الحالي: {formatAmount(subscription?.amount ?? 0)}
          </p>
          {subscription?.note && (
            <p className="caption-2 mt-2 rounded-lg bg-amber-50 p-2 text-amber-900">{subscription.note}</p>
          )}
        </div>
      )}
    </article>
  );
}

export function AdminPanel() {
  const {
    applications,
    drivers,
    ratings,
    trips,
    bookings,
    messages,
    students,
    reports,
    warnings,
  } = useLamha();
  const [selected, setSelected] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [reportDriverId, setReportDriverId] = useState<string | null>(drivers[0]?.id ?? null);
  const [reportsModalDriverId, setReportsModalDriverId] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const now = Date.now();
  const pending = applications.filter((item) => item.status === "pending");
  const activeApplication = applications.find((item) => item.id === selected);
  const averageRating =
    ratings.length === 0 ? 0 : ratings.reduce((sum, item) => sum + item.score, 0) / ratings.length;
  const grantedBookings = bookings.filter((booking) => booking.adminAccessGranted);

  const normalizedQuery = query.trim().toLowerCase();
  const filteredDrivers = drivers
    .filter((driver) =>
      [driver.name, driver.email, driver.phone, driver.plate].some((value) =>
        value.toLowerCase().includes(normalizedQuery),
      ),
    )
    .sort((a, b) => remainingSubscriptionMs(b.subscription, now) - remainingSubscriptionMs(a.subscription, now));
  const unreadWarnings = warnings.filter((item) => !item.acknowledgedAt).length;

  const subscriptionStates = drivers.map((driver) => ({
    status: effectiveSubscriptionStatus(driver.subscription),
    endDate: driver.subscription?.endDate ?? 0,
    amount: driver.subscription?.amount ?? 0,
  }));
  const activeSubscriptions = subscriptionStates.filter((item) => item.status === "active").length;
  const expiringSoon = subscriptionStates.filter(
    (item) =>
      (item.status === "active" || item.status === "trial") &&
      item.endDate > now &&
      item.endDate - now <= 7 * DAY_MS,
  ).length;
  const expiredSubscriptions = subscriptionStates.filter((item) => item.status === "expired").length;
  const subscriptionRevenue = subscriptionStates.reduce(
    (sum, item) => sum + (item.status === "active" ? item.amount : 0),
    0,
  );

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
        <h1 className="heading-5 mt-1 text-ink">إدارة السائقين والاشتراكات</h1>
        <p className="body-6 mt-1 text-ink-muted">اعتماد الحسابات وإيقافها، وضبط خطط الاشتراك ومواعيد التجديد من مكان واحد.</p>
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
          title="حسابات السائقين والاشتراكات"
          subtitle={
            `البيانات العامة والمدة المتبقية تظهر أولاً، والسائقون مرتبون من الأطول مدةً إلى الأقصر.` +
            (unreadWarnings > 0 ? ` هناك ${unreadWarnings} تحذير منخفض التقييم بانتظار المراجعة.` : "")
          }
        />

        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {[
            { label: "اشتراكات نشطة", value: mounted ? activeSubscriptions : "—", icon: CreditCard, tone: "bg-emerald-50 text-emerald-700" },
            { label: "تنتهي خلال 7 أيام", value: mounted ? expiringSoon : "—", icon: Clock3, tone: "bg-amber-50 text-amber-700" },
            { label: "اشتراكات منتهية", value: mounted ? expiredSubscriptions : "—", icon: Ban, tone: "bg-rose-50 text-rose-700" },
            { label: "إيراد الاشتراكات النشطة", value: mounted ? formatAmount(subscriptionRevenue) : "—", icon: CircleDollarSign, tone: "bg-sky-50 text-sky-700" },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="surface-card p-3">
                <span className={cn("grid h-9 w-9 place-items-center rounded-xl", item.tone)}><Icon size={17} /></span>
                <p className="heading-6 mt-3 text-navy-900">{item.value}</p>
                <p className="caption-2 mt-1 text-ink-muted">{item.label}</p>
              </div>
            );
          })}
        </div>

        <label className="field-row mt-3">
          <Search size={16} className="text-ink-muted" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ابحث بالاسم أو الجوال أو اللوحة"
            className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted"
          />
        </label>

        {filteredDrivers.length === 0 ? (
          <EmptyState
            icon={<UsersRound size={28} />}
            title="لا يوجد سائق مطابق"
            detail="جرّب اسماً أو لوحة مختلفة، أو امسح كلمة البحث لعرض كل السائقين."
          />
        ) : (
          <div className="mt-3 space-y-3">
            {filteredDrivers.map((driver) => (
              <DriverAccountCard
                key={driver.id}
                driver={driver}
                onOpenReports={setReportsModalDriverId}
              />
            ))}
          </div>
        )}
      </section>

      <section>
        <SectionTitle
          title="الإبلاغات والشكاوى"
          subtitle="صفحة لكل سائق: سجّل بلاغاً أو شكوى، تابع حالتها، واطّلع على ما يصله السائق."
        />
        <label className="field-row mt-3">
          <Flag size={16} className="text-ink-muted" />
          <select
            value={reportDriverId ?? ""}
            onChange={(event) => setReportDriverId(event.target.value || null)}
            className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none"
          >
            <option value="">اختر سائقاً</option>
            {drivers.map((driver) => (
              <option key={driver.id} value={driver.id}>
                {driver.name} ({reports.filter((item) => item.driverId === driver.id).length} بلاغ)
              </option>
            ))}
          </select>
        </label>
        <div className="mt-3">
          {reportDriverId ? (
            <DriverReportsPanel driverId={reportDriverId} />
          ) : (
            <EmptyState
              icon={<Flag size={28} />}
              title="اختر سائقاً لعرض صفحته"
              detail="تظهر بعد الاختيار كل البلاغات المسجّلة ضده ونموذج إضافة بلاغ جديد."
            />
          )}
        </div>
      </section>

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

      {reportsModalDriverId && (
        <Modal
          open
          onClose={() => setReportsModalDriverId(null)}
          title={`الإبلاغات والشكاوى · ${drivers.find((item) => item.id === reportsModalDriverId)?.name ?? "سائق"}`}
          wide
        >
          <DriverReportsPanel driverId={reportsModalDriverId} />
        </Modal>
      )}
    </div>
  );
}
