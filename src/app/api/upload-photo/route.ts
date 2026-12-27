import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { assertEditAuthorized } from "@/lib/auth/edit-pin";
import { STORAGE_BUCKET } from "@/lib/constants/design-tokens";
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

  const limit = checkRateLimit(`upload:${ip}`, 15, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Batas unggah foto tercapai. Coba lagi dalam ${limit.retryAfterSeconds} detik.` },
      { status: 429 }
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Payload unggah tidak valid." }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "File foto tidak ditemukan." }, { status: 400 });
  }

  const contentType = file.type || "image/jpeg";
  if (!ALLOWED_MIME.has(contentType)) {
    return NextResponse.json(
      { error: "Format foto harus WebP, JPG, atau PNG." },
      { status: 400 }
    );
  }

  if (file.size <= 0 || file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Ukuran foto setelah kompresi maksimal 512 KB." },
      { status: 400 }
    );
  }

  const ext =
    contentType === "image/webp" ? "webp" : contentType === "image/png" ? "png" : "jpg";
  const fileName = `${crypto.randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  if (isSupabaseAdminConfigured()) {
    const admin = getSupabaseAdminClient()!;
    const { error } = await admin.storage
      .from(STORAGE_BUCKET)
      .upload(fileName, buffer, {
        contentType,
        cacheControl: "31536000",
        upsert: false,
      });

    if (error) {
      return NextResponse.json(
        { error: `Gagal menyimpan foto ke Supabase: ${error.message}` },
        { status: 500 }
      );
    }

    const { data: pub } = admin.storage.from(STORAGE_BUCKET).getPublicUrl(fileName);
    return NextResponse.json({
      mode: "supabase",
      publicUrl: pub.publicUrl,
      path: fileName,
      size: buffer.byteLength,
      contentType,
    });
  }

  // Local dev fallback
  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  await fs.mkdir(uploadsDir, { recursive: true });
  await fs.writeFile(path.join(uploadsDir, fileName), buffer);

  return NextResponse.json({
    mode: "local",
    publicUrl: `/uploads/${fileName}`,
    path: fileName,
    size: buffer.byteLength,
    contentType,
  });
}
