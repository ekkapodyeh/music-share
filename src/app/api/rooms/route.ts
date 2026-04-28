import { NextResponse, type NextRequest } from "next/server";
import { isAdmin } from "@/lib/session";
import { createRoom, isKvConfigured, listRooms, getRoomTokens } from "@/lib/rooms";

export async function GET() {
  if (!isAdmin()) return NextResponse.json({ error: "Not admin" }, { status: 401 });
  if (!isKvConfigured()) {
    return NextResponse.json({ error: "kv_not_configured" }, { status: 503 });
  }
  try {
    const rooms = await listRooms();
    const enriched = await Promise.all(
      rooms.map(async (r) => ({ ...r, connected: !!(await getRoomTokens(r.id)) }))
    );
    return NextResponse.json({ rooms: enriched });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "kv_error" },
      { status: 503 }
    );
  }
}

export async function POST(req: NextRequest) {
  if (!isAdmin()) return NextResponse.json({ error: "Not admin" }, { status: 401 });
  if (!isKvConfigured()) {
    return NextResponse.json({ error: "kv_not_configured" }, { status: 503 });
  }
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
