import { NextResponse, type NextRequest } from "next/server";
import { isAdmin } from "@/lib/session";
import { spotifyApi } from "@/lib/spotify";

type Action = "next" | "previous" | "pause" | "play";

const ACTIONS: Record<Action, { method: "POST" | "PUT"; path: string }> = {
  next: { method: "POST", path: "/me/player/next" },
  previous: { method: "POST", path: "/me/player/previous" },
  pause: { method: "PUT", path: "/me/player/pause" },
  play: { method: "PUT", path: "/me/player/play" }
};

export async function POST(req: NextRequest, { params }: { params: { roomId: string } }) {
  if (!isAdmin()) return NextResponse.json({ error: "Not admin" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as { action?: unknown } | null;
  const action = body?.action as Action | undefined;
  if (!action || !(action in ACTIONS)) {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  const { method, path } = ACTIONS[action];
  const result = await spotifyApi(params.roomId, path, { method });

  if (!result.ok) {
    let friendly = result.error;
    if (result.status === 404) {
      friendly = "No active Spotify device — open Spotify and play a track first";
    } else if (result.status === 403) {
      friendly = "Spotify Premium required";
    }
    return NextResponse.json({ error: friendly }, { status: result.status });
  }
  return NextResponse.json({ ok: true });
}

export const dynamic = "force-dynamic";
