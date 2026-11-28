import { NextResponse, type NextRequest } from "next/server";
import { getSupabase, getSupabaseAdmin } from "@/lib/supabase";
import { isSupabaseConfigured } from "@/lib/supabase";

/**
 * روابط مؤقتة آمنة لوثائق السائقين الخاصة.
 * يتحقق من جلسة المشرف ثم يستخدم مفتاح الخدمة لتوقيع الرابط لمدة دقيقتين.
 * في تصدير GitHub Pages يُجمّد كاستجابة ثابتة؛ الوضع الفعلي يحتاج استضافة Node.
 */
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const path = request.nextUrl.searchParams.get("path");
  if (!path || !isSupabaseConfigured()) {
    return NextResponse.json({ error: "invalid request" }, { status: 400 });
  }

  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const anon = getSupabase();
  const admin = getSupabaseAdmin();
  if (!anon || !admin) return NextResponse.json({ error: "not configured" }, { status: 503 });

  const { data: userData, error: userError } = await anon.auth.getUser(token);
  if (userError || !userData.user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { data: profile } = await admin
    .from("users")
    .select("role")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (profile?.role !== "admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { data, error } = await admin.storage
    .from("private-docs")
    .createSignedUrl(path, 120);
  if (error || !data) {
    return NextResponse.json({ error: "signing failed" }, { status: 500 });
  }
  return NextResponse.json({ url: data.signedUrl });
}
