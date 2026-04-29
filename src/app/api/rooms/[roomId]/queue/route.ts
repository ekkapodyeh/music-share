import { NextResponse, type NextRequest } from "next/server";
import { spotifyApi } from "@/lib/spotify";
import { getUserQueueUris, recordUserQueueAdd } from "@/lib/rooms";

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
  context: { uri: string; type: string } | null;
};

type PlaylistTracksResponse = {
  items: Array<{ track: { uri: string } | null }>;
  next: string | null;
};

type AlbumTracksResponse = {
  items: Array<{ uri: string }>;
  next: string | null;
};

function trim(t: SpotifyTrackLite, source: "manual" | "auto") {
  return {
    id: t.id,
    uri: t.uri,
    name: t.name,
    duration_ms: t.duration_ms,
    artists: t.artists.map((a) => a.name).join(", "),
    album: t.album.name,
    image: t.album.images[0]?.url ?? null,
    source
  };
}

async function fetchContextTrackUris(
  roomId: string,
  context: { uri: string; type: string }
): Promise<string[]> {
  const [, type, id] = context.uri.split(":"); // e.g. spotify:playlist:abc
  if (!id) return [];

  if (type === "playlist") {
    // Pull up to 200 tracks across two pages (covers most playlists).
    const uris: string[] = [];
    for (let offset = 0; offset < 200; offset += 100) {
      const r = await spotifyApi<PlaylistTracksResponse>(
        roomId,
        `/playlists/${id}/tracks?fields=items(track(uri)),next&limit=100&offset=${offset}`
      );
      if (!r.ok) break;
      r.data.items.forEach((i) => {
        const u = i.track?.uri;
        if (u) uris.push(u);
      });
      if (!r.data.next) break;
    }
    return uris;
  }

  if (type === "album") {
    const uris: string[] = [];
    for (let offset = 0; offset < 100; offset += 50) {
      const r = await spotifyApi<AlbumTracksResponse>(
        roomId,
        `/albums/${id}/tracks?limit=50&offset=${offset}`
      );
      if (!r.ok) break;
      r.data.items.forEach((i) => i.uri && uris.push(i.uri));
      if (!r.data.next) break;
    }
    return uris;
  }

  // artist / show / episode contexts: skip — Spotify auto-fill there is
  // hard to enumerate. Treat everything as manual.
  return [];
}

export async function GET(_req: Request, { params }: { params: { roomId: string } }) {
  const roomId = params.roomId;
  const [queueResult, stateResult, userUris] = await Promise.all([
    spotifyApi<SpotifyQueueResponse>(roomId, "/me/player/queue"),
    spotifyApi<SpotifyPlaybackState>(roomId, "/me/player"),
    getUserQueueUris(roomId)
  ]);

  if (!queueResult.ok) {
    return NextResponse.json({ error: queueResult.error }, { status: queueResult.status });
  }

  const data = queueResult.data;
  const playing = stateResult.ok && stateResult.status !== 204 ? stateResult.data : null;

  // Build set of "auto-fill" URIs: any track present in the active
  // playlist/album context. We don't restrict to "after current" because
  // Spotify shuffles / repeats / fetches tracks out of order during
  // auto-fill, so position-based filtering misses too many.
  const autoUriSet = new Set<string>();
  if (playing?.context) {
    const ctxTracks = await fetchContextTrackUris(roomId, playing.context);
    ctxTracks.forEach((u) => autoUriSet.add(u));
  }

  const consumedUserWeb = new Set<string>();
  const consumedAuto = new Set<string>();

  const queue = (data?.queue ?? []).slice(0, 30).map((t) => {
    // Priority 1: tracks added through our web app
    if (!consumedUserWeb.has(t.uri) && userUris.has(t.uri)) {
      consumedUserWeb.add(t.uri);
      return trim(t, "manual");
    }
    // Priority 2: tracks already lined up by playlist/album context
    if (!consumedAuto.has(t.uri) && autoUriSet.has(t.uri)) {
      consumedAuto.add(t.uri);
      return trim(t, "auto");
    }
    // Default: host queued it manually inside the Spotify app
    return trim(t, "manual");
  });

  return NextResponse.json({
    is_playing: playing?.is_playing ?? false,
    progress_ms: playing?.progress_ms ?? 0,
    current: data?.currently_playing ? trim(data.currently_playing, "manual") : null,
    queue,
    debug: {
      contextUri: playing?.context?.uri ?? null,
      contextType: playing?.context?.type ?? null,
      currentUri: playing?.item?.uri ?? null,
      autoSetSize: autoUriSet.size,
      userQueueSize: userUris.size
    }
  });
}

export async function POST(req: NextRequest, { params }: { params: { roomId: string } }) {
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

  await recordUserQueueAdd(params.roomId, uri);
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
