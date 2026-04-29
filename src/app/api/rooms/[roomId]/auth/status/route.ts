import { NextResponse } from "next/server";
import { isSpotifyConfigured, spotifyApi } from "@/lib/spotify";
import { getRoom, getRoomTokens, toRoomPublic } from "@/lib/rooms";
import { isRoomAdmin } from "@/lib/session";

type SpotifyMe = { display_name?: string; id: string; product?: string };

export async function GET(_req: Request, { params }: { params: { roomId: string } }) {
  const roomId = params.roomId;
  const room = await getRoom(roomId);
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });

  const configured = isSpotifyConfigured();
  const tokens = await getRoomTokens(roomId);
  const roomPublic = toRoomPublic(room);
  const isAdmin = isRoomAdmin(roomId);

  if (!tokens) {
    return NextResponse.json({ configured, connected: false, room: roomPublic, isAdmin });
  }
  const me = await spotifyApi<SpotifyMe>(roomId, "/me");
  if (!me.ok) {
    return NextResponse.json({
      configured, connected: true, profile: null, error: me.error, room: roomPublic, isAdmin
    });
  }
  return NextResponse.json({
    configured, connected: true, room: roomPublic, isAdmin,
    profile: {
      id: me.data.id,
      display_name: me.data.display_name ?? me.data.id,
      product: me.data.product ?? null
    }
  });
}

export const dynamic = "force-dynamic";
