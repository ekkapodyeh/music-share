import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const ROOM_COOKIE = (id: string) => `sr_room_${id}`;
const ONE_DAY = 60 * 60 * 24;
const ROOM_ADMIN_TTL_SECONDS = 7 * ONE_DAY;

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) {
    throw new Error("SESSION_SECRET is missing or too short (>=16 chars). Set it in .env.local");
  }
  return s;
}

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

// ── Super admin (global) ─────────────────────────────────────────────
const SUPER_ADMIN_COOKIE = "sr_super_admin";
const SUPER_ADMIN_TTL_SECONDS = 7 * ONE_DAY;

export function setSuperAdminCookie() {
  const issued = Date.now().toString();
  const sig = createHmac("sha256", secret()).update(`super.${issued}`).digest("hex");
  cookies().set(SUPER_ADMIN_COOKIE, `${issued}.${sig}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SUPER_ADMIN_TTL_SECONDS
  });
}

export function clearSuperAdminCookie() {
  cookies().delete(SUPER_ADMIN_COOKIE);
}

export function isSuperAdmin(): boolean {
  const raw = cookies().get(SUPER_ADMIN_COOKIE)?.value;
  if (!raw) return false;
  const [issued, sig] = raw.split(".");
  if (!issued || !sig) return false;
  const expected = createHmac("sha256", secret()).update(`super.${issued}`).digest("hex");
  if (sig.length !== expected.length) return false;
  if (!timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(expected, "hex"))) return false;
  const issuedMs = Number(issued);
  if (!Number.isFinite(issuedMs)) return false;
  return Date.now() - issuedMs < SUPER_ADMIN_TTL_SECONDS * 1000;
}

export const OAUTH_STATE_COOKIE = "sr_oauth_state";
