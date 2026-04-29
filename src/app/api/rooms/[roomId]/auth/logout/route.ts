import { NextResponse } from "next/server";
import { clearRoomTokens } from "@/lib/rooms";

export async function POST(_req: Request, { params }: { params: { roomId: string } }) {
  await clearRoomTokens(params.roomId);
  return NextResponse.json({ ok: true });
}
