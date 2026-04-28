import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "sr_admin";
const ROOM_COOKIE = (id: string) => `sr_room_${id}`;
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

// Public mode: legacy global admin gate is bypassed — per-room cookies are
// the real auth now.
export function isAdmin(): boolean {
  return true;
}

// Room admin cookie is intentionally short-lived so admins must re-enter
// the password every time they come back to /admin/[id].
const ROOM_ADMIN_TTL_SECONDS = 30 * 60; // 30 minutes

export function setRoomAdminCookie(roomId: string) {
  const issued = Date.now().toString();
  const sig = createHmac("sha256", secret()).update(`${roomId}.${issued}`).digest("hex");
  cookies().set(ROOM_COOKIE(roomId), `${issued}.${sig}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ROOM_ADMIN_TTL_SECONDS
  });
}

export function clearRoomAdminCookie(roomId: string) {
  cookies().delete(ROOM_COOKIE(roomId));
}

export function isRoomAdmin(roomId: string): boolean {
  const raw = cookies().get(ROOM_COOKIE(roomId))?.value;
  if (!raw) return false;
  const [issued, sig] = raw.split(".");
  if (!issued || !sig) return false;
  const expected = createHmac("sha256", secret()).update(`${roomId}.${issued}`).digest("hex");
  if (sig.length !== expected.length) return false;
  if (!timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(expected, "hex"))) return false;
  const issuedMs = Number(issued);
  if (!Number.isFinite(issuedMs)) return false;
  return Date.now() - issuedMs < ROOM_ADMIN_TTL_SECONDS * 1000;
}

export const OAUTH_STATE_COOKIE = "sr_oauth_state";
