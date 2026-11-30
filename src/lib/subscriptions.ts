import type { DriverSubscription, SubscriptionPlan, SubscriptionStatus } from "./types";

export const DAY_MS = 24 * 60 * 60 * 1000;

/** خطط الاشتراك المعروضة للمشرف: مجاني/تجريبي، أسبوعي، شهري، ربع سنوي، سنوي. */
export const SUBSCRIPTION_PLANS: Record<
  SubscriptionPlan,
  { label: string; days: number; amount: number }
> = {
  free: { label: "مجاني / تجريبي", days: 30, amount: 0 },
  weekly: { label: "أسبوعي", days: 7, amount: 42 },
  monthly: { label: "شهري", days: 30, amount: 128 },
  quarterly: { label: "ربع سنوي", days: 90, amount: 349 },
  yearly: { label: "سنوي", days: 365, amount: 1180 },
};

export const SUBSCRIPTION_PLAN_KEYS = Object.keys(SUBSCRIPTION_PLANS) as SubscriptionPlan[];

export function planEndDate(plan: SubscriptionPlan, from = Date.now()) {
  return from + SUBSCRIPTION_PLANS[plan].days * DAY_MS;
}

export function makeSubscription(
  plan: SubscriptionPlan,
  overrides: Partial<DriverSubscription> = {},
  now = Date.now(),
): DriverSubscription {
  return {
    plan,
    status: plan === "free" ? "trial" : "active",
    startDate: now,
    endDate: planEndDate(plan, now),
    amount: SUBSCRIPTION_PLANS[plan].amount,
    autoRenew: plan !== "free",
    updatedAt: now,
    ...overrides,
  };
}

/** الحالة الفعلية: الإيقاف يتقدّم على انتهاء المدة، ثم ينتهي الاشتراك تلقائياً بتاريخه. */
export function effectiveSubscriptionStatus(
  subscription: DriverSubscription | undefined,
  now = Date.now(),
): SubscriptionStatus | "none" {
  if (!subscription) return "none";
  if (subscription.status === "suspended") return "suspended";
  if (subscription.endDate <= now) return "expired";
  return subscription.status === "active" ? "active" : "trial";
}

export const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatus | "none", string> = {
  none: "بلا اشتراك",
  trial: "تجريبي",
  active: "نشط",
  expired: "منتهٍ",
  suspended: "موقوف",
};

/** القيمة المتبقية بالمللي ثانية؛ سالبة للاشتراك المنتهي، وتُستخدم للترتيب. */
export function remainingSubscriptionMs(
  subscription: DriverSubscription | undefined,
  now = Date.now(),
) {
  return subscription ? subscription.endDate - now : 0;
}

export function formatRemainingDuration(milliseconds: number) {
  if (milliseconds <= 0) return "منتهية";
  const days = Math.floor(milliseconds / DAY_MS);
  const hours = Math.floor((milliseconds % DAY_MS) / (60 * 60 * 1000));
  if (days > 0) return `${days} يوم${hours > 0 ? ` و${hours} ساعة` : ""}`;
  return `${Math.max(1, hours)} ساعة`;
}

export function formatSubscriptionDate(timestamp: number) {
  return new Intl.DateTimeFormat("ar", { day: "numeric", month: "long", year: "numeric" }).format(
    timestamp,
  );
}

export function formatAmount(amount: number) {
  return `${amount.toFixed(2)} ₪`;
}
