import { NextResponse, type NextRequest } from "next/server";
import { setRoomAdminCookie, clearRoomAdminCookie } from "@/lib/session";
import { verifyRoomPassword, getRoom } from "@/lib/rooms";

export async function POST(req: NextRequest, { params }: { params: { roomId: string } }) {
  const room = await getRoom(params.roomId);
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });

  const body = (await req.json().catch(() => null)) as { password?: unknown } | null;
  const password = typeof body?.password === "string" ? body.password : "";

  const ok = await verifyRoomPassword(params.roomId, password);
  if (!ok) return NextResponse.json({ error: "Wrong password" }, { status: 401 });

  setRoomAdminCookie(params.roomId);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: { params: { roomId: string } }) {
  clearRoomAdminCookie(params.roomId);
  return NextResponse.json({ ok: true });
}

export const dynamic = "force-dynamic";
