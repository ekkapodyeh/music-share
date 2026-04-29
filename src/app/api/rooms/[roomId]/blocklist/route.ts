import { NextResponse, type NextRequest } from "next/server";
import { addBlockedArtist, getBlockedArtists, removeBlockedArtist } from "@/lib/rooms";

export async function GET(_req: Request, { params }: { params: { roomId: string } }) {
  const artists = await getBlockedArtists(params.roomId);
  return NextResponse.json({ artists });
}

export async function POST(req: NextRequest, { params }: { params: { roomId: string } }) {
  const body = (await req.json().catch(() => null)) as { artist?: unknown } | null;
  const artist = typeof body?.artist === "string" ? body.artist : "";
  try {
    await addBlockedArtist(params.roomId, artist);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { roomId: string } }) {
  const url = new URL(req.url);
  const artist = url.searchParams.get("artist") ?? "";
  await removeBlockedArtist(params.roomId, artist);
  return NextResponse.json({ ok: true });
}

export const dynamic = "force-dynamic";
