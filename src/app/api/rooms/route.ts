import { NextResponse, type NextRequest } from "next/server";
import { isAdmin } from "@/lib/session";
import { createRoom, listRooms, getRoomTokens } from "@/lib/rooms";

export async function GET() {
  if (!isAdmin()) return NextResponse.json({ error: "Not admin" }, { status: 401 });
  const rooms = await listRooms();
  const enriched = await Promise.all(
    rooms.map(async (r) => ({ ...r, connected: !!(await getRoomTokens(r.id)) }))
  );
  return NextResponse.json({ rooms: enriched });
}

export async function POST(req: NextRequest) {
  if (!isAdmin()) return NextResponse.json({ error: "Not admin" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { name?: unknown } | null;
  const name = typeof body?.name === "string" ? body.name : "";
  try {
    const room = await createRoom(name);
    return NextResponse.json({ room });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create room" },
      { status: 400 }
    );
  }
}

export const dynamic = "force-dynamic";
