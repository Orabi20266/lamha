import type { DriverReportCategory, DriverReportStatus } from "./types";

export const LOW_RATING_THRESHOLD = 2;

export const LOW_RATING_WARNING_MESSAGE =
  "انخفض متوسط تقييمك إلى أقل من نجمتين من ٥. راجع ملاحظات الطلاب وحسّن جودة الرحلة.";

export const DRIVER_REPORT_CATEGORIES: { value: DriverReportCategory; label: string }[] = [
  { value: "late", label: "تأخر عن الموعد" },
  { value: "unsafe", label: "قيادة غير آمنة" },
  { value: "behavior", label: "سلوك غير لائق" },
  { value: "cleanliness", label: "نظافة المركبة" },
  { value: "other", label: "أخرى" },
];

export const DRIVER_REPORT_STATUS_LABELS: Record<DriverReportStatus, string> = {
  open: "مفتوحة",
  reviewing: "قيد المراجعة",
  resolved: "تمت المعالجة",
  dismissed: "مرفوضة",
};

export function driverReportCategoryLabel(category: DriverReportCategory) {
  return DRIVER_REPORT_CATEGORIES.find((item) => item.value === category)?.label ?? "أخرى";
}
