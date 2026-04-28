import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "sr_admin";
const ONE_DAY = 60 * 60 * 24;

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) {
    throw new Error("SESSION_SECRET is missing or too short (>=16 chars). Set it in .env.local");
  }
  return s;
}

function sign(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("hex");
}

export function makeAdminCookieValue(): string {
  const issued = Date.now().toString();
  return `${issued}.${sign(issued)}`;
}

export function isAdminCookieValid(raw: string | undefined): boolean {
  if (!raw) return false;
  const [issued, sig] = raw.split(".");
  if (!issued || !sig) return false;
  const expected = sign(issued);
  if (sig.length !== expected.length) return false;
  if (!timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(expected, "hex"))) return false;
  const issuedMs = Number(issued);
  if (!Number.isFinite(issuedMs)) return false;
  return Date.now() - issuedMs < 7 * ONE_DAY * 1000;
}

export function setAdminCookie() {
  cookies().set(COOKIE_NAME, makeAdminCookieValue(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 7 * ONE_DAY
  });
}

export function clearAdminCookie() {
  cookies().delete(COOKIE_NAME);
}

// Public mode: admin login removed — everyone is treated as admin.
// To re-enable password protection, restore the cookie check below.
export function isAdmin(): boolean {
  return true;
  // const raw = cookies().get(COOKIE_NAME)?.value;
  // return isAdminCookieValid(raw);
}

export const OAUTH_STATE_COOKIE = "sr_oauth_state";
