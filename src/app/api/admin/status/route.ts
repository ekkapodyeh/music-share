import { NextResponse } from "next/server";
import { isSuperAdmin } from "@/lib/session";

export async function GET() {
  const configured = !!process.env.ADMIN_PASSWORD;
  return NextResponse.json({ admin: isSuperAdmin(), configured });
}

export const dynamic = "force-dynamic";
