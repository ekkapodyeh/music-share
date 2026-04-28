import { NextResponse } from "next/server";
import { readTokens } from "@/lib/tokenStore";
import { isAdmin } from "@/lib/session";
import { isSpotifyConfigured, spotifyApi } from "@/lib/spotify";

type SpotifyMe = { display_name?: string; id: string; product?: string };

export async function GET() {
  const admin = isAdmin();
  const configured = isSpotifyConfigured();
  const tokens = await readTokens();
  if (!tokens) {
    return NextResponse.json({ admin, configured, connected: false });
  }
  const me = await spotifyApi<SpotifyMe>("/me");
  if (!me.ok) {
    return NextResponse.json({
      admin,
      configured,
      connected: true,
      profile: null,
      error: me.error
    });
  }
  return NextResponse.json({
    admin,
    configured,
    connected: true,
    profile: {
      id: me.data.id,
      display_name: me.data.display_name ?? me.data.id,
      product: me.data.product ?? null
    }
  });
}

export const dynamic = "force-dynamic";
