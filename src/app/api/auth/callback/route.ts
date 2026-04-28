import { NextResponse, type NextRequest } from "next/server";
import { exchangeCodeForTokens } from "@/lib/spotify";
import { setRoomTokens, getRoom } from "@/lib/rooms";
import { OAUTH_STATE_COOKIE } from "@/lib/session";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieState = req.cookies.get(OAUTH_STATE_COOKIE)?.value;
  const errorParam = url.searchParams.get("error");

  if (errorParam) {
    return NextResponse.redirect(new URL(`/admin?error=${encodeURIComponent(errorParam)}`, req.url));
  }
  if (!code || !state || !cookieState || state !== cookieState) {
    return NextResponse.redirect(new URL("/admin?error=state_mismatch", req.url));
  }

  const roomId = state.split(".")[1];
  if (!roomId) return NextResponse.redirect(new URL("/admin?error=invalid_state", req.url));

  // Auth happens at /api/rooms/[id]/auth/login (admin-gated). The matching
  // state cookie set there proves authenticity here — no need to also
  // require the room admin cookie at callback time, which may have been
  // cleared while the user was at Spotify's authorize page.

  const room = await getRoom(roomId);
  if (!room) return NextResponse.redirect(new URL("/admin?error=room_not_found", req.url));

  try {
    const tokens = await exchangeCodeForTokens(code);
    await setRoomTokens(roomId, tokens);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "exchange_failed";
    return NextResponse.redirect(new URL(`/admin/${roomId}?error=${encodeURIComponent(msg)}`, req.url));
  }

  const res = NextResponse.redirect(new URL(`/admin/${roomId}?connected=1`, req.url));
  res.cookies.delete(OAUTH_STATE_COOKIE);
  return res;
}
