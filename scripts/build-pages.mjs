import { spawnSync } from "node:child_process";
import { existsSync, renameSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const route = resolve(root, "src/app/api/admin/signed-url/route.ts");
const parked = `${route}.node-only`;

if (existsSync(parked)) {
  throw new Error(`ملف مؤقت موجود مسبقاً: ${parked}`);
}

// أنواع Next المولّدة أثناء التطوير تشير إلى مسار التوقيع، لذا نبدأ من مجلد بناء نظيف.
rmSync(resolve(root, ".next"), { recursive: true, force: true });

// GitHub Pages يقدّم ملفات ثابتة فقط، لذا نُبعد مسار التوقيع الذي يحتاج خادم Node أثناء البناء.
renameSync(route, parked);
let status = 1;
try {
  const result = spawnSync(process.execPath, [resolve(root, "node_modules/next/dist/bin/next"), "build"], {
    cwd: root,
    stdio: "inherit",
    env: {
      ...process.env,
      LAMHA_STATIC_EXPORT: "1",
      NEXT_PUBLIC_BASE_PATH: process.env.NEXT_PUBLIC_BASE_PATH || "/lamha",
    },
  });
  status = result.status ?? 1;
} finally {
  renameSync(parked, route);
}

process.exit(status);
