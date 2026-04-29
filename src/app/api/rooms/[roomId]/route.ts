import { NextResponse } from "next/server";
import { deleteRoom, getRoom, toRoomPublic } from "@/lib/rooms";

export async function GET(_req: Request, { params }: { params: { roomId: string } }) {
  const room = await getRoom(params.roomId);
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
  return NextResponse.json({ room: toRoomPublic(room) });
}

export async function DELETE(_req: Request, { params }: { params: { roomId: string } }) {
  await deleteRoom(params.roomId);
  return NextResponse.json({ ok: true });
}

export const dynamic = "force-dynamic";
