import { NextResponse } from "next/server";
import {
  PIN_COOKIE_NAME,
  computePinToken,
  isEditPinAuthorized,
  isEditPinEnabled,
  verifyPinValue,
} from "@/lib/auth/edit-pin";
import { checkRateLimit } from "@/lib/utils/rate-limit";

export async function GET() {
  const required = isEditPinEnabled();
  const unlocked = await isEditPinAuthorized();
  return NextResponse.json({ required, unlocked });
}

export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local-client";

  const limit = checkRateLimit(`pin:${ip}`, 10, 300_000);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: `Terlalu banyak percobaan. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
      },
      { status: 429 }
    );
  }

  if (!isEditPinEnabled()) {
    return NextResponse.json({ ok: true });
  }

  let body: { pin?: string };
  try {
    body = (await request.json()) as { pin?: string };
  } catch {
    return NextResponse.json(
      { ok: false, error: "Payload tidak valid." },
      { status: 400 }
    );
  }

  const pin = typeof body.pin === "string" ? body.pin : "";
  if (!verifyPinValue(pin)) {
    return NextResponse.json(
      { ok: false, error: "Kode keluarga tidak sesuai." },
      { status: 401 }
    );
  }

  const expected = (process.env.FAMILY_EDIT_PIN ?? "").trim();
  const response = NextResponse.json({ ok: true });
  response.cookies.set(PIN_COOKIE_NAME, computePinToken(expected), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}
