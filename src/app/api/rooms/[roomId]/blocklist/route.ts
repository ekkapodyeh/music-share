import { NextResponse, type NextRequest } from "next/server";
import {
  addBlockedArtist,
  getBlockedArtists,
  getGlobalBlockedArtists,
  getRoom,
  removeBlockedArtist
} from "@/lib/rooms";
import { isRoomAdmin } from "@/lib/session";

async function requireAdmin(roomId: string): Promise<NextResponse | null> {
  const room = await getRoom(roomId);
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
  if (room.passwordHash && !isRoomAdmin(roomId)) {
    return NextResponse.json({ error: "Not authorized" }, { status: 401 });
  }
  return null;
}

export async function GET(_req: Request, { params }: { params: { roomId: string } }) {
  const [artists, globalArtists] = await Promise.all([
    getBlockedArtists(params.roomId),
    getGlobalBlockedArtists()
  ]);
  return NextResponse.json({ artists, globalArtists });
}

export async function POST(req: NextRequest, { params }: { params: { roomId: string } }) {
  const blocked = await requireAdmin(params.roomId);
  if (blocked) return blocked;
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
  const blocked = await requireAdmin(params.roomId);
  if (blocked) return blocked;
  const url = new URL(req.url);
  const artist = url.searchParams.get("artist") ?? "";
  await removeBlockedArtist(params.roomId, artist);
  return NextResponse.json({ ok: true });
}

export const dynamic = "force-dynamic";
