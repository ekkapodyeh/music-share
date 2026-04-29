import { NextResponse } from "next/server";
import { clearRoomTokens, getRoom } from "@/lib/rooms";
import { isRoomAdmin } from "@/lib/session";

export async function POST(_req: Request, { params }: { params: { roomId: string } }) {
  const room = await getRoom(params.roomId);
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
  if (room.passwordHash && !isRoomAdmin(params.roomId)) {
    return NextResponse.json({ error: "Not authorized" }, { status: 401 });
  }
  await clearRoomTokens(params.roomId);
  return NextResponse.json({ ok: true });
}
