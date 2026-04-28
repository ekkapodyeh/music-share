import { NextResponse, type NextRequest } from "next/server";
import { isRoomAdmin } from "@/lib/session";
import { updateRoomSchedule, type Schedule } from "@/lib/rooms";

export async function POST(req: NextRequest, { params }: { params: { roomId: string } }) {
  if (!isRoomAdmin(params.roomId)) {
    return NextResponse.json({ error: "Wrong room password" }, { status: 401 });
  }
  const body = (await req.json().catch(() => null)) as Partial<Schedule> | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  try {
    await updateRoomSchedule(params.roomId, body);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed" },
      { status: 400 }
    );
  }
}

export const dynamic = "force-dynamic";
