import { NextResponse, type NextRequest } from "next/server";
import { isRoomAdmin } from "@/lib/session";
import { spotifyApi } from "@/lib/spotify";
import { getBlockedArtists } from "@/lib/rooms";

type Action = "next" | "previous" | "pause" | "play";

const ACTIONS: Record<Action, { method: "POST" | "PUT"; path: string }> = {
  next: { method: "POST", path: "/me/player/next" },
  previous: { method: "POST", path: "/me/player/previous" },
  pause: { method: "PUT", path: "/me/player/pause" },
  play: { method: "PUT", path: "/me/player/play" }
};

type CurrentlyPlaying = {
  item: { artists: Array<{ name: string }>; name: string } | null;
};

export async function POST(req: NextRequest, { params }: { params: { roomId: string } }) {
  if (!isRoomAdmin(params.roomId)) return NextResponse.json({ error: "Wrong room password" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as { action?: unknown } | null;
  const action = body?.action as Action | undefined;
  if (!action || !(action in ACTIONS)) {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  // Protected-artists guard — when the currently playing track is by a
  // protected artist, every playback control (next/previous/pause/play)
  // is rejected.
  const protectedArtists = await getBlockedArtists(params.roomId);
  if (protectedArtists.length > 0) {
    const cp = await spotifyApi<CurrentlyPlaying>(params.roomId, "/me/player/currently-playing");
    if (cp.ok && cp.status !== 204 && cp.data?.item) {
      const artists = cp.data.item.artists.map((a) => a.name.toLowerCase());
      const hit = protectedArtists.find((p) => artists.includes(p));
      if (hit) {
        return NextResponse.json(
          { error: `เพลงของ "${hit}" ถูกคุ้มครอง — ปิดการควบคุมทั้งหมด`, protected: true },
          { status: 403 }
        );
      }
    }
  }

  const { method, path } = ACTIONS[action];
  const result = await spotifyApi(params.roomId, path, { method });

  if (!result.ok) {
    let friendly = result.error;
    if (result.status === 404) friendly = "No active Spotify device";
    else if (result.status === 403) friendly = "Spotify Premium required";
    return NextResponse.json({ error: friendly }, { status: result.status });
  }
  return NextResponse.json({ ok: true });
}

export const dynamic = "force-dynamic";
