import { NextResponse, type NextRequest } from "next/server";
import { setRoomAdminCookie, clearRoomAdminCookie, isRoomAdmin } from "@/lib/session";
import { verifyRoomPassword, getRoom, updateRoomPassword } from "@/lib/rooms";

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

export async function PATCH(req: NextRequest, { params }: { params: { roomId: string } }) {
  if (!isRoomAdmin(params.roomId)) {
    return NextResponse.json({ error: "Not logged into this room" }, { status: 401 });
  }
  const body = (await req.json().catch(() => null)) as { newPassword?: unknown } | null;
  const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";
  try {
    await updateRoomPassword(params.roomId, newPassword);
    setRoomAdminCookie(params.roomId); // refresh cookie issuance time
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed" },
      { status: 400 }
    );
  }
}

export const dynamic = "force-dynamic";
