import { NextResponse, type NextRequest } from "next/server";
import { isRoomAdmin } from "@/lib/session";
import { addBlockedArtist, getBlockedArtists, removeBlockedArtist } from "@/lib/rooms";

// GET is public so the playback UI can know which artists are protected
// even when the visitor isn't a room admin. Adding/removing entries
// (POST/DELETE) still requires the room password.
export async function GET(_req: Request, { params }: { params: { roomId: string } }) {
  const artists = await getBlockedArtists(params.roomId);
  return NextResponse.json({ artists });
}

export async function POST(req: NextRequest, { params }: { params: { roomId: string } }) {
  if (!isRoomAdmin(params.roomId)) return NextResponse.json({ error: "Wrong room password" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { artist?: unknown } | null;
  const artist = typeof body?.artist === "string" ? body.artist : "";
  try {
    await addBlockedArtist(params.roomId, artist);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { roomId: string } }) {
  if (!isRoomAdmin(params.roomId)) return NextResponse.json({ error: "Wrong room password" }, { status: 401 });
  const url = new URL(req.url);
  const artist = url.searchParams.get("artist") ?? "";
  await removeBlockedArtist(params.roomId, artist);
  return NextResponse.json({ ok: true });
}

export const dynamic = "force-dynamic";
