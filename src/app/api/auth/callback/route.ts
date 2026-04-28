import { NextResponse, type NextRequest } from "next/server";
import { exchangeCodeForTokens } from "@/lib/spotify";
import { writeTokens } from "@/lib/tokenStore";
import { isAdmin, OAUTH_STATE_COOKIE } from "@/lib/session";

export async function GET(req: NextRequest) {
  if (!isAdmin()) {
    return NextResponse.redirect(new URL("/admin?error=not_admin", req.url));
  }

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieState = req.cookies.get(OAUTH_STATE_COOKIE)?.value;
  const errorParam = url.searchParams.get("error");

  if (errorParam) {
    return NextResponse.redirect(new URL(`/admin?error=${encodeURIComponent(errorParam)}`, req.url));
  }
  if (!code || !state || !cookieState || state !== cookieState) {
    return NextResponse.redirect(new URL("/admin?error=state_mismatch", req.url));
  }

  try {
    const tokens = await exchangeCodeForTokens(code);
    await writeTokens(tokens);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "exchange_failed";
    return NextResponse.redirect(new URL(`/admin?error=${encodeURIComponent(msg)}`, req.url));
  }

  const res = NextResponse.redirect(new URL("/admin?connected=1", req.url));
  res.cookies.delete(OAUTH_STATE_COOKIE);
  return res;
}
