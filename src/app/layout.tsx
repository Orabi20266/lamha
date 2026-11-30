import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "لمحة | مواصلات طلاب الجامعة",
  description: "تطبيق عربي فوري يربط طلاب الجامعة بسائقين موثّقين، مع حجز لحظي وخرائط وتقييمات.",
  applicationName: "لمحة",
  keywords: ["مواصلات الجامعة", "كاربول", "فلسطين", "بيرزيت", "طلاب", "رحلات مشتركة"],
  openGraph: {
    title: "لمحة | مواصلات طلاب الجامعة",
    description: "اعثر على أقرب سائق متاح لوجهتك خلال لحظات.",
    locale: "ar_SA",
    type: "website",
  },
  robots: { index: true, follow: true },
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#0e1729",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="antialiased">{children}</body>
    </html>
  );
}
