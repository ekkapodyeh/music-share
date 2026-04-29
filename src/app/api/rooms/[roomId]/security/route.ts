import { NextResponse, type NextRequest } from "next/server";
import {
  getRoom,
  setRoomPassword,
  clearRoomPassword,
  verifyRoomPassword
} from "@/lib/rooms";
import { isRoomAdmin, setRoomAdminCookie, clearRoomAdminCookie } from "@/lib/session";

type Body = { action?: unknown; password?: unknown };

export async function POST(req: NextRequest, { params }: { params: { roomId: string } }) {
  const roomId = params.roomId;
  const room = await getRoom(roomId);
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });

  const body = (await req.json().catch(() => null)) as Body | null;
  const action = body?.action;
  const password = typeof body?.password === "string" ? body.password : "";

  if (action === "enable") {
    if (room.passwordHash) {
      return NextResponse.json({ error: "Security already on" }, { status: 400 });
    }
    try {
      await setRoomPassword(roomId, password);
      setRoomAdminCookie(roomId); // grant access immediately
      return NextResponse.json({ ok: true });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Failed" },
        { status: 400 }
      );
    }
  }

  if (action === "disable") {
    if (!room.passwordHash) {
      return NextResponse.json({ ok: true });
    }
    if (!isRoomAdmin(roomId)) {
      return NextResponse.json({ error: "Not authorized" }, { status: 401 });
    }
    await clearRoomPassword(roomId);
    clearRoomAdminCookie(roomId);
    return NextResponse.json({ ok: true });
  }

  if (action === "login") {
    const ok = await verifyRoomPassword(roomId, password);
    if (!ok) return NextResponse.json({ error: "Wrong password" }, { status: 401 });
    setRoomAdminCookie(roomId);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}

export const dynamic = "force-dynamic";
