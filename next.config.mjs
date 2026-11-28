/** @type {import('next').NextConfig} */
const isPagesExport = process.env.LAMHA_STATIC_EXPORT === "1";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // المشروع داخل مستودع يحتوي تطبيقاً آخر في مجلده الأعلى.
  turbopack: { root: process.cwd() },
  // تصدير ثابت اختياري للنشر على GitHub Pages (الوضع التجريبي يعمل بالكامل في المتصفح).
  ...(isPagesExport
    ? {
        output: "export",
        trailingSlash: true,
        images: { unoptimized: true },
        basePath: process.env.NEXT_PUBLIC_BASE_PATH || "",
      }
    : {}),
};

export default nextConfig;
