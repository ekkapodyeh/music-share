import { NextResponse, type NextRequest } from "next/server";
import { setAdminCookie } from "@/lib/session";
import { timingSafeEqual } from "node:crypto";

export async function POST(req: NextRequest) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) {
    return NextResponse.json(
      { error: "ADMIN_PASSWORD is not configured on the server" },
      { status: 500 }
    );
  }
  const body = (await req.json().catch(() => null)) as { password?: unknown } | null;
  const supplied = typeof body?.password === "string" ? body.password : "";

  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  const ok = a.length === b.length && timingSafeEqual(a, b);
  if (!ok) {
    return NextResponse.json({ error: "Wrong password" }, { status: 401 });
  }
  setAdminCookie();
  return NextResponse.json({ ok: true });
}
