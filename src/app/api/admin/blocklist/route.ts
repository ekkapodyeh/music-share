import { NextResponse, type NextRequest } from "next/server";
import { isSuperAdmin } from "@/lib/session";
import {
  addGlobalBlockedArtist,
  getGlobalBlockedArtists,
  removeGlobalBlockedArtist
} from "@/lib/rooms";

export async function GET() {
  const artists = await getGlobalBlockedArtists();
  return NextResponse.json({ artists });
}

export async function POST(req: NextRequest) {
  if (!isSuperAdmin()) {
    return NextResponse.json({ error: "Not authorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => null)) as { artist?: unknown } | null;
  const artist = typeof body?.artist === "string" ? body.artist : "";
  try {
    await addGlobalBlockedArtist(artist);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  if (!isSuperAdmin()) {
    return NextResponse.json({ error: "Not authorized" }, { status: 401 });
  }
  const url = new URL(req.url);
  const artist = url.searchParams.get("artist") ?? "";
  await removeGlobalBlockedArtist(artist);
  return NextResponse.json({ ok: true });
}

export const dynamic = "force-dynamic";
