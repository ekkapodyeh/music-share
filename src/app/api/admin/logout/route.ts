import { NextResponse } from "next/server";
import { clearSuperAdminCookie } from "@/lib/session";

export async function POST() {
  clearSuperAdminCookie();
  return NextResponse.json({ ok: true });
}
