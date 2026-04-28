import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/session";
import { clearRoomTokens } from "@/lib/rooms";

export async function POST(_req: Request, { params }: { params: { roomId: string } }) {
  if (!isAdmin()) return NextResponse.json({ error: "Not admin" }, { status: 401 });
  await clearRoomTokens(params.roomId);
  return NextResponse.json({ ok: true });
}
