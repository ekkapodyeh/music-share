import { NextResponse } from "next/server";
import { isRoomAdmin } from "@/lib/session";
import { clearRoomTokens } from "@/lib/rooms";

export async function POST(_req: Request, { params }: { params: { roomId: string } }) {
  if (!isRoomAdmin(params.roomId)) {
    return NextResponse.json({ error: "Wrong room password" }, { status: 401 });
  }
  await clearRoomTokens(params.roomId);
  return NextResponse.json({ ok: true });
}
