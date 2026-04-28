import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/session";
import { readTokens } from "@/lib/tokenStore";

export async function GET() {
  if (!isAdmin()) {
    return NextResponse.json({ error: "Not admin" }, { status: 401 });
  }
  const tokens = await readTokens();
  if (!tokens?.refresh_token) {
    return NextResponse.json(
      { error: "No refresh token in memory. Connect Spotify first (this Lambda invocation)." },
      { status: 404 }
    );
  }
  return NextResponse.json({
    refresh_token: tokens.refresh_token,
    scope: tokens.scope || null,
    fromEnv: !!process.env.SPOTIFY_REFRESH_TOKEN
  });
}

export const dynamic = "force-dynamic";
