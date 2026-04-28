import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/session";
import { isSpotifyConfigured, spotifyApi } from "@/lib/spotify";
import { getRoom, getRoomTokens } from "@/lib/rooms";

type SpotifyMe = { display_name?: string; id: string; product?: string };

export async function GET(_req: Request, { params }: { params: { roomId: string } }) {
  const roomId = params.roomId;
  const room = await getRoom(roomId);
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });

  const admin = isAdmin();
  const configured = isSpotifyConfigured();
  const tokens = await getRoomTokens(roomId);

  if (!tokens) {
    return NextResponse.json({ admin, configured, connected: false, room });
  }
  const me = await spotifyApi<SpotifyMe>(roomId, "/me");
  if (!me.ok) {
    return NextResponse.json({
      admin, configured, connected: true, profile: null, error: me.error, room
    });
  }
  return NextResponse.json({
    admin, configured, connected: true, room,
    profile: {
      id: me.data.id,
      display_name: me.data.display_name ?? me.data.id,
      product: me.data.product ?? null
    }
  });
}

export const dynamic = "force-dynamic";
