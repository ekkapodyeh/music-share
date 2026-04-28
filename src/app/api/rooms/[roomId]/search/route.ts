import { NextResponse, type NextRequest } from "next/server";
import { spotifyApi } from "@/lib/spotify";
import { getRoom, isRoomOpen } from "@/lib/rooms";

type SpotifySearchResponse = {
  tracks: {
    items: Array<{
      id: string;
      uri: string;
      name: string;
      duration_ms: number;
      explicit: boolean;
      popularity: number;
      preview_url: string | null;
      artists: Array<{ name: string }>;
      album: { name: string; images: Array<{ url: string; width: number; height: number }> };
    }>;
  };
};

export async function GET(req: NextRequest, { params }: { params: { roomId: string } }) {
  const room = await getRoom(params.roomId);
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
  const status = isRoomOpen(room);
  if (!status.open) {
    return NextResponse.json({ error: "Room is closed", closed: true, status }, { status: 403 });
  }

  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (!q) return NextResponse.json({ items: [] });

  const sp = new URLSearchParams({ q, type: "track", limit: "10" });
  const result = await spotifyApi<SpotifySearchResponse>(params.roomId, `/search?${sp.toString()}`);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  const items = result.data.tracks.items.map((t) => ({
    id: t.id,
    uri: t.uri,
    name: t.name,
    duration_ms: t.duration_ms,
    explicit: t.explicit,
    popularity: t.popularity ?? 0,
    preview_url: t.preview_url,
    artists: t.artists.map((a) => a.name).join(", "),
    album: t.album.name,
    image: t.album.images[1]?.url ?? t.album.images[0]?.url ?? null,
    image_lg: t.album.images[0]?.url ?? null
  }));
  return NextResponse.json({ items });
}

export const dynamic = "force-dynamic";
