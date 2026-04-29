import { NextResponse } from "next/server";
import { deleteRoom, getRoom, toRoomPublic } from "@/lib/rooms";
import { isRoomAdmin } from "@/lib/session";

export async function GET(_req: Request, { params }: { params: { roomId: string } }) {
  const room = await getRoom(params.roomId);
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
  return NextResponse.json({ room: toRoomPublic(room) });
}

export async function DELETE(_req: Request, { params }: { params: { roomId: string } }) {
  const room = await getRoom(params.roomId);
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
  if (room.passwordHash && !isRoomAdmin(params.roomId)) {
    return NextResponse.json({ error: "Not authorized" }, { status: 401 });
  }
  await deleteRoom(params.roomId);
  return NextResponse.json({ ok: true });
}

export const dynamic = "force-dynamic";
