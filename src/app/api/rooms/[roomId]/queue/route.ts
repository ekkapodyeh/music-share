import { NextResponse, type NextRequest } from "next/server";
import { spotifyApi } from "@/lib/spotify";
import { getRoom, isRoomOpen } from "@/lib/rooms";

type SpotifyTrackLite = {
  id: string;
  uri: string;
  name: string;
  duration_ms: number;
  artists: Array<{ name: string }>;
  album: { name: string; images: Array<{ url: string }> };
};

type SpotifyQueueResponse = {
  currently_playing: SpotifyTrackLite | null;
  queue: SpotifyTrackLite[];
};

type SpotifyPlaybackState = {
  is_playing: boolean;
  progress_ms: number | null;
  item: SpotifyTrackLite | null;
};

function trim(t: SpotifyTrackLite) {
  return {
    id: t.id,
    uri: t.uri,
    name: t.name,
    duration_ms: t.duration_ms,
    artists: t.artists.map((a) => a.name).join(", "),
    album: t.album.name,
    image: t.album.images[0]?.url ?? null
  };
}

export async function GET(_req: Request, { params }: { params: { roomId: string } }) {
  const roomId = params.roomId;
  const room = await getRoom(roomId);
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
  const openStatus = isRoomOpen(room);

  const [queueResult, stateResult] = await Promise.all([
    spotifyApi<SpotifyQueueResponse>(roomId, "/me/player/queue"),
    spotifyApi<SpotifyPlaybackState>(roomId, "/me/player")
  ]);

  if (!queueResult.ok) {
    return NextResponse.json({ error: queueResult.error, closed: !openStatus.open }, { status: queueResult.status });
  }

  const data = queueResult.data;
  const playing = stateResult.ok && stateResult.status !== 204 ? stateResult.data : null;

  return NextResponse.json({
    is_playing: playing?.is_playing ?? false,
    progress_ms: playing?.progress_ms ?? 0,
    current: data?.currently_playing ? trim(data.currently_playing) : null,
    queue: (data?.queue ?? []).slice(0, 20).map(trim),
    closed: !openStatus.open,
    status: openStatus
  });
}

export async function POST(req: NextRequest, { params }: { params: { roomId: string } }) {
  const room = await getRoom(params.roomId);
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
  const openStatus = isRoomOpen(room);
  if (!openStatus.open) {
    return NextResponse.json(
      { error: "หมดเวลาทำการ ไม่สามารถเพิ่มเข้าคิวได้", closed: true, status: openStatus },
      { status: 403 }
    );
  }

  const body = (await req.json().catch(() => null)) as { uri?: unknown } | null;
  const uri = typeof body?.uri === "string" ? body.uri : "";
  if (!/^spotify:track:[A-Za-z0-9]+$/.test(uri)) {
    return NextResponse.json({ error: "Invalid Spotify track URI" }, { status: 400 });
  }

  const sp = new URLSearchParams({ uri });
  const result = await spotifyApi<unknown>(params.roomId, `/me/player/queue?${sp.toString()}`, {
    method: "POST"
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: describeQueueError(result.status, result.error), raw: result.error },
      { status: result.status }
    );
  }
  return NextResponse.json({ ok: true });
}

function describeQueueError(status: number, message: string): string {
  if (status === 401) return "Room is not connected to Spotify";
  if (status === 403) {
    if (/premium/i.test(message)) return "Spotify Premium is required to add to queue";
    return "Spotify refused the request (403). Premium required";
  }
  if (status === 404) {
    return "No active Spotify device. Open Spotify and start playing something";
  }
  if (status === 429) return "Rate limited by Spotify";
  return message || `Spotify error (${status})`;
}

export const dynamic = "force-dynamic";
