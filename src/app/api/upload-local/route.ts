import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");
const MAX_BYTES = 512 * 1024;
const SAFE_FILE = /^[a-f0-9-]+\.(webp|jpg|png)$/i;

export async function PUT(request: Request) {
  if (process.env.DATABASE_URL) {
    return NextResponse.json({ error: "Endpoint lokal dinonaktifkan di mode produksi." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const file = searchParams.get("file") ?? "";
  if (!SAFE_FILE.test(file)) {
    return NextResponse.json({ error: "Nama file tidak valid." }, { status: 400 });
  }

  const arrayBuffer = await request.arrayBuffer();
  if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > MAX_BYTES) {
    return NextResponse.json({ error: "Ukuran file tidak diizinkan." }, { status: 400 });
  }

  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.writeFile(path.join(UPLOAD_DIR, file), Buffer.from(arrayBuffer));

  return NextResponse.json({ ok: true, publicUrl: `/uploads/${file}` });
}
