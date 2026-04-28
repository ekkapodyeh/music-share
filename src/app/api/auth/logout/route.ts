import { NextResponse, type NextRequest } from "next/server";
import { isAdmin, clearAdminCookie } from "@/lib/session";
import { clearTokens } from "@/lib/tokenStore";

export async function POST(req: NextRequest) {
  if (!isAdmin()) {
    return NextResponse.json({ error: "Not admin" }, { status: 401 });
  }
  const url = new URL(req.url);
  const mode = url.searchParams.get("mode");
  if (mode === "spotify") {
    await clearTokens();
    return NextResponse.json({ ok: true });
  }
  await clearTokens();
  clearAdminCookie();
  return NextResponse.json({ ok: true });
}
