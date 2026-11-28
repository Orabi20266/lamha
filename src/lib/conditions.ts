import type { QuickConditionKey } from "./types";

export const CONDITION_OPTIONS: {
  key: QuickConditionKey;
  label: string;
  icon: string;
}[] = [
  { key: "ac_on", label: "تشغيل المكيف", icon: "❄️" },
  { key: "radio_off", label: "إطفاء المسجل", icon: "🔇" },
  { key: "no_smoking", label: "عدم التدخين", icon: "🚭" },
  { key: "quiet_ride", label: "رحلة هادئة", icon: "🤫" },
];

export function conditionLabel(key: QuickConditionKey) {
  return CONDITION_OPTIONS.find((option) => option.key === key)?.label ?? key;
}

export function conditionIcon(key: QuickConditionKey) {
  return CONDITION_OPTIONS.find((option) => option.key === key)?.icon ?? "•";
}
