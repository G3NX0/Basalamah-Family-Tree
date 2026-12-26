import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { STORAGE_BUCKET } from "@/lib/constants/design-tokens";
import { assertEditAuthorized } from "@/lib/auth/edit-pin";
import { getSupabaseAdminClient, isSupabaseAdminConfigured } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/utils/rate-limit";

const ALLOWED_MIME = new Set(["image/webp", "image/jpeg", "image/png"]);
const MAX_BYTES = 512 * 1024; // 512 KB

export async function POST(request: Request) {
  const pinErr = await assertEditAuthorized();
  if (pinErr) {
    return NextResponse.json({ error: pinErr }, { status: 401 });
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local-client";

  const limit = checkRateLimit(`upload:${ip}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Batas unggah foto tercapai. Coba lagi dalam ${limit.retryAfterSeconds} detik.` },
      { status: 429 }
    );
  }

  let body: { contentType?: string; size?: number };
  try {
    body = (await request.json()) as { contentType?: string; size?: number };
  } catch {
    return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
  }

  const contentType = body.contentType || "";
  const size = Number(body.size ?? 0);

  if (!ALLOWED_MIME.has(contentType)) {
    return NextResponse.json(
      { error: "Format foto harus WebP, JPG, atau PNG." },
      { status: 400 }
    );
  }

  if (!Number.isFinite(size) || size <= 0 || size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Ukuran foto setelah kompresi maksimal 512 KB." },
      { status: 400 }
    );
  }

  const ext = contentType === "image/webp" ? "webp" : contentType === "image/png" ? "png" : "jpg";
  const fileName = `${crypto.randomUUID()}.${ext}`;

  // Supabase Signed Upload URL mode
  if (isSupabaseAdminConfigured()) {
    const admin = getSupabaseAdminClient()!;
    const { data, error } = await admin.storage
      .from(STORAGE_BUCKET)
      .createSignedUploadUrl(fileName);

    if (error || !data) {
      return NextResponse.json(
        { error: "Gagal membuat tautan unggah foto." },
        { status: 500 }
      );
    }

    const { data: pub } = admin.storage.from(STORAGE_BUCKET).getPublicUrl(fileName);

    return NextResponse.json({
      mode: "supabase",
      uploadUrl: data.signedUrl,
      token: data.token,
      publicUrl: pub.publicUrl,
      path: fileName,
    });
  }

  // Local dev fallback upload endpoint
  return NextResponse.json({
    mode: "local",
    uploadUrl: `/api/upload-local?file=${encodeURIComponent(fileName)}`,
    publicUrl: `/uploads/${fileName}`,
    path: fileName,
  });
}
