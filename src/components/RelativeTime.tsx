"use client";

import { useEffect, useState } from "react";
import { formatRelativeTime } from "@/lib/geo";

/**
 * عرض الوقت النسبي بعد التركيب فقط: القيمة الأولى ثابتة في الخادم والعميل،
 * فلا تحدث مطابقة هيدراشن خاطئة عندما تحسب الطوابع الزمنية التجريبية وقت التشغيل.
 */
export function RelativeTime({ timestamp, className }: { timestamp: number; className?: string }) {
  const [label, setLabel] = useState("الآن");

  useEffect(() => {
    const update = () => setLabel(formatRelativeTime(timestamp));
    update();
    const timer = window.setInterval(update, 60_000);
    return () => window.clearInterval(timer);
  }, [timestamp]);

  return <span className={className}>{label}</span>;
}
