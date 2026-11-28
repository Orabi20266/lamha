import type { ReactNode } from "react";
import { demoDrivers } from "@/lib/demo-data";

/** يولّد صفحات ثابتة لملفات السائقين التجريبية عند تصدير GitHub Pages. */
export function generateStaticParams() {
  return demoDrivers.map((driver) => ({ id: driver.id }));
}

export default function DriverProfileLayout({ children }: { children: ReactNode }) {
  return children;
}
