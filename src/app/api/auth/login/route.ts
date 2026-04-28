import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { buildAuthorizeUrl, isSpotifyConfigured } from "@/lib/spotify";
import { isAdmin, OAUTH_STATE_COOKIE } from "@/lib/session";

export async function GET(req: NextRequest) {
  if (!isAdmin()) {
    return NextResponse.redirect(new URL("/admin?error=admin_login_required", req.url));
  }
  if (!isSpotifyConfigured()) {
    return NextResponse.redirect(new URL("/admin?error=missing_spotify_credentials", req.url));
  }
  const state = randomBytes(16).toString("hex");
  let url: string;
  try {
    url = buildAuthorizeUrl(state);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "auth_url_failed";
    return NextResponse.redirect(new URL(`/admin?error=${encodeURIComponent(msg)}`, req.url));
  }
  const res = NextResponse.redirect(url);
  res.cookies.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600
  });
  return res;
}
