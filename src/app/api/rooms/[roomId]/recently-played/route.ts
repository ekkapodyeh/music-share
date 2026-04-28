import { NextResponse } from "next/server";
import { spotifyApi } from "@/lib/spotify";
import { getRoom, isRoomOpen } from "@/lib/rooms";

type SpotifyRecentlyPlayed = {
  items: Array<{
    track: {
      id: string;
      uri: string;
      name: string;
      duration_ms: number;
      explicit: boolean;
      popularity: number;
      preview_url: string | null;
      artists: Array<{ name: string }>;
      album: { name: string; images: Array<{ url: string }> };
    };
  }>;
};

export async function GET(_req: Request, { params }: { params: { roomId: string } }) {
  const room = await getRoom(params.roomId);
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
  if (!isRoomOpen(room).open) {
    return NextResponse.json({ items: [], closed: true });
  }
  const result = await spotifyApi<SpotifyRecentlyPlayed>(
    params.roomId,
    "/me/player/recently-played?limit=20"
  );
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  const seen = new Set<string>();
  const items = result.data.items
    .filter((it) => {
      if (!it.track?.id || seen.has(it.track.id)) return false;
      seen.add(it.track.id);
      return true;
    })
    .slice(0, 12)
    .map((it) => ({
      id: it.track.id,
      uri: it.track.uri,
      name: it.track.name,
      duration_ms: it.track.duration_ms,
      explicit: it.track.explicit,
      popularity: it.track.popularity ?? 0,
      preview_url: it.track.preview_url,
      artists: it.track.artists.map((a) => a.name).join(", "),
      album: it.track.album.name,
      image: it.track.album.images[1]?.url ?? it.track.album.images[0]?.url ?? null,
      image_lg: it.track.album.images[0]?.url ?? null
    }));
  return NextResponse.json({ items });
}

export const dynamic = "force-dynamic";
