import crypto from "node:crypto";
import { cookies } from "next/headers";

export const PIN_COOKIE_NAME = "silsilah_edit_pin";

function getConfiguredPin(): string {
  return (process.env.FAMILY_EDIT_PIN ?? "").trim();
}

export function isEditPinEnabled(): boolean {
  return getConfiguredPin().length > 0;
}

export function computePinToken(pin: string): string {
  return crypto
    .createHmac("sha256", pin)
    .update("basalamah-family-edit-v1")
    .digest("hex");
}

function safeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function verifyPinValue(candidate: string): boolean {
  const expected = getConfiguredPin();
  if (!expected) return true;
  const trimmed = candidate.trim();
  if (!trimmed) return false;
  return safeEqualStrings(trimmed, expected);
}

export async function isEditPinAuthorized(): Promise<boolean> {
  const expected = getConfiguredPin();
  if (!expected) return true;
  const cookieStore = await cookies();
  const token = cookieStore.get(PIN_COOKIE_NAME)?.value;
  if (!token) return false;
  return safeEqualStrings(token, computePinToken(expected));
}

export async function assertEditAuthorized(): Promise<string | null> {
  const ok = await isEditPinAuthorized();
  return ok ? null : "PIN_REQUIRED";
}
