"use client";

import { useState, type FormEvent } from "react";
import { Flag, MessageSquareWarning, Save } from "lucide-react";

import {
  DRIVER_REPORT_CATEGORIES,
  DRIVER_REPORT_STATUS_LABELS,
  driverReportCategoryLabel,
} from "@/lib/driver-feedback";
import type { DriverReportCategory, DriverReportStatus } from "@/lib/types";
import { useLamha } from "@/store/lamha-store";
import { RelativeTime } from "./RelativeTime";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  TextArea,
  TextInput,
} from "./ui";

const STATUS_TONES: Record<
  DriverReportStatus,
  "warning" | "info" | "success" | "neutral"
> = {
  open: "warning",
  reviewing: "info",
  resolved: "success",
  dismissed: "neutral",
};

/** سجل الإبلاغات والشكاوى لسائق واحد: المشرف يضيف ويتابع، والسائق يقرأ الحالة. */
export function DriverReportsPanel({
  driverId,
  readOnly = false,
}: {
  driverId: string;
  readOnly?: boolean;
}) {
  const { reports, drivers, addDriverReport, setDriverReportStatus } = useLamha();
  const [category, setCategory] = useState<DriverReportCategory>("late");
  const [details, setDetails] = useState("");
  const [reporterName, setReporterName] = useState("");
  const [statusDraft, setStatusDraft] = useState<Partial<Record<string, DriverReportStatus>>>({});
  const [noteDraft, setNoteDraft] = useState<Partial<Record<string, string>>>({});

  const driver = drivers.find((item) => item.id === driverId);
  const items = reports
    .filter((item) => item.driverId === driverId)
    .sort((a, b) => b.createdAt - a.createdAt);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (details.trim().length < 3) return;
    addDriverReport({ driverId, category, details, reporterName });
    setDetails("");
    setReporterName("");
  };

  return (
    <div className="space-y-4">
      {!readOnly && (
        <form onSubmit={submit} className="rounded-2xl border border-line bg-soft p-4">
          <p className="title-3 text-ink">
            إبلاغ جديد {driver ? `ضد ${driver.name}` : ""}
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="تصنيف الشكوى">
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value as DriverReportCategory)}
                className="h-11 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none focus:border-emerald-600"
              >
                {DRIVER_REPORT_CATEGORIES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="اسم المُبلِّغ (اختياري)">
              <TextInput
                value={reporterName}
                onChange={(event) => setReporterName(event.target.value)}
                placeholder="مثال: طالب في كلية الهندسة"
              />
            </Field>
          </div>
          <Field label="تفاصيل البلاغ" className="mt-3">
            <TextArea
              rows={3}
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              placeholder="اكتب ما حدث بتفصيل واضح ليصل إلى السائق والمشرف."
            />
          </Field>
          <Button type="submit" size="sm" className="mt-3" disabled={details.trim().length < 3}>
            <Flag size={15} /> تسجيل البلاغ
          </Button>
        </form>
      )}

      <div className="flex items-center justify-between gap-2">
        <p className="caption-1 text-ink">سجل البلاغات</p>
        <Badge tone={items.length > 0 ? "warning" : "neutral"}>{items.length} بلاغ</Badge>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<MessageSquareWarning size={28} />}
          title="لا توجد بلاغات بعد"
          detail="تظهر هنا الإبلاغات والشكاوى المسجّلة ضد هذا السائق."
        />
      ) : (
        <div className="space-y-3">
          {items.map((report) => {
            const status = statusDraft[report.id] ?? report.status;
            const note = noteDraft[report.id] ?? report.adminNote ?? "";
            return (
              <article key={report.id} className="rounded-xl border border-line bg-white p-3 shadow-card">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="title-4 text-ink">{driverReportCategoryLabel(report.category)}</p>
                    <p className="caption-3 mt-1 text-ink-muted">
                      {report.reporterName ?? "مُبلِّغ غير مسمّى"} · <RelativeTime timestamp={report.createdAt} />
                    </p>
                  </div>
                  <Badge tone={STATUS_TONES[report.status]}>
                    {DRIVER_REPORT_STATUS_LABELS[report.status]}
                  </Badge>
                </div>
                <p className="body-6 mt-2 text-ink">{report.details}</p>

                {readOnly ? (
                  report.adminNote ? (
                    <p className="caption-2 mt-3 rounded-lg bg-soft p-2 text-ink-muted">
                      ملاحظة المشرف: {report.adminNote}
                    </p>
                  ) : null
                ) : (
                  <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] sm:items-end">
                    <Field label="الحالة">
                      <select
                        value={status}
                        onChange={(event) =>
                          setStatusDraft((current) => ({
                            ...current,
                            [report.id]: event.target.value as DriverReportStatus,
                          }))
                        }
                        className="h-10 w-full rounded-lg border border-line bg-white px-2 text-sm text-ink outline-none focus:border-emerald-600"
                      >
                        {(Object.keys(DRIVER_REPORT_STATUS_LABELS) as DriverReportStatus[]).map((key) => (
                          <option key={key} value={key}>
                            {DRIVER_REPORT_STATUS_LABELS[key]}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="ملاحظة المشرف">
                      <TextInput
                        value={note}
                        onChange={(event) =>
                          setNoteDraft((current) => ({ ...current, [report.id]: event.target.value }))
                        }
                        placeholder="مثال: تم إبلاغ السائق"
                      />
                    </Field>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => setDriverReportStatus(report.id, status, note)}
                    >
                      <Save size={14} /> حفظ
                    </Button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
