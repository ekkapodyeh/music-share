import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { buildAuthorizeUrl, isSpotifyConfigured } from "@/lib/spotify";
import { isRoomAdmin, OAUTH_STATE_COOKIE } from "@/lib/session";
import { getRoom } from "@/lib/rooms";

export async function GET(req: NextRequest, { params }: { params: { roomId: string } }) {
  const roomId = params.roomId;
  const room = await getRoom(roomId);
  if (!room) return NextResponse.redirect(new URL("/admin?error=room_not_found", req.url));

  // If security mode is on, require the room cookie before kicking off OAuth.
  if (room.passwordHash && !isRoomAdmin(roomId)) {
    return NextResponse.redirect(new URL(`/admin/${roomId}?error=password_required`, req.url));
  }

  if (!isSpotifyConfigured()) {
    return NextResponse.redirect(new URL(`/admin/${roomId}?error=missing_spotify_credentials`, req.url));
  }
  const state = `${randomBytes(16).toString("hex")}.${roomId}`;
  let url: string;
  try {
    url = buildAuthorizeUrl(state);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "auth_url_failed";
    return NextResponse.redirect(new URL(`/admin/${roomId}?error=${encodeURIComponent(msg)}`, req.url));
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
