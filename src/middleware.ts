import { NextResponse, type NextRequest } from "next/server";

// Force the dev server onto a single host (127.0.0.1) so admin cookies stay
// consistent with the Spotify OAuth callback host. Without this, accessing
// the app via `localhost` sets a cookie that is NOT sent to `127.0.0.1`
// (different origins), and the callback fails with `not_admin`.
//
// Next.js normalises absolute Location URLs that point at the dev server's
// bind address (127.0.0.1:port) back to relative paths, which means a 307
// redirect can't actually move the browser between localhost and 127.0.0.1.
// We work around that by serving a tiny HTML page that uses `<meta refresh>`
// + a JS fallback to do the cross-host navigation client-side.
export function middleware(req: NextRequest) {
  const host = req.headers.get("host") ?? "";
  if (!(host.startsWith("localhost") || host.startsWith("0.0.0.0"))) {
    return NextResponse.next();
  }
  const newHost = host.replace(/^(localhost|0\.0\.0\.0)/, "127.0.0.1");
  const target = `http://${newHost}${req.nextUrl.pathname}${req.nextUrl.search}`;
  const escaped = target.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Redirecting…</title><meta http-equiv="refresh" content="0; url=${escaped}"><script>location.replace(${JSON.stringify(target)});</script></head><body style="font-family:sans-serif;background:#0e0e10;color:#f5f5f7;padding:24px"><p>Redirecting to <a href="${escaped}">${escaped}</a>…</p><p style="color:#a1a1aa;font-size:14px">เพื่อให้ Spotify OAuth callback ทำงาน เว็บนี้ต้องเข้าผ่าน <code>127.0.0.1</code> เท่านั้น (ไม่ใช่ <code>localhost</code>)</p></body></html>`;
  return new NextResponse(html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}

export const config = {
  matcher: ["/((?!_next/|favicon).*)"]
};
