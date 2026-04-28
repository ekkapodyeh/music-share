"use client";

import { useEffect, useState } from "react";

type Status = {
  admin: boolean;
  configured: boolean;
  connected: boolean;
  profile?: { id: string; display_name: string; product: string | null } | null;
  error?: string;
};

export default function AdminPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    const res = await fetch("/api/auth/status", { cache: "no-store" });
    setStatus(await res.json());
  }

  useEffect(() => {
    const url = new URL(window.location.href);
    const connected = url.searchParams.get("connected");
    const err = url.searchParams.get("error");
    if (connected) setMessage("Spotify connected ✓");
    if (err) {
      const friendly =
        err === "missing_spotify_credentials"
          ? "ยังไม่ได้ตั้งค่า SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET ใน .env.local — ดูคำแนะนำด้านล่าง"
          : err === "admin_login_required"
            ? "ต้อง login admin ก่อน"
            : err === "state_mismatch"
              ? "OAuth state ไม่ตรง ลองใหม่อีกครั้ง"
              : `Error: ${err}`;
      setError(friendly);
    }
    if (connected || err) {
      url.searchParams.delete("connected");
      url.searchParams.delete("error");
      window.history.replaceState({}, "", url.pathname);
    }
    refresh();
  }, []);

  async function adminLogin(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password })
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Login failed");
      } else {
        setMessage("Admin session started");
        setPassword("");
        await refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  function connectSpotify() {
    window.location.href = "/api/auth/login";
  }

  async function disconnectSpotify() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout?mode=spotify", { method: "POST" });
      setMessage("Spotify disconnected");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function fullLogout() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setMessage("Logged out");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container">
      <header className="topbar">
        <div className="brand">
          <span className="brand-dot" />
          <span>Song Request — Admin</span>
        </div>
        <a href="/" className="pill">Guest view</a>
      </header>

      {!status ? (
        <div className="empty">Loading…</div>
      ) : !status.admin ? (
        <section className="admin-card">
          <h2>Host login</h2>
          <p>
            Type the admin password (set as <code>ADMIN_PASSWORD</code> in your <code>.env.local</code>)
            to claim host privileges and connect Spotify.
          </p>
          <form className="admin-row" onSubmit={adminLogin}>
            <input
              type="password"
              className="input"
              placeholder="Admin password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
            />
            <button className="btn primary" disabled={busy || !password}>
              {busy ? "…" : "Login"}
            </button>
          </form>
        </section>
      ) : (
        <>
          {!status.configured ? (
            <section className="admin-card warn-card">
              <h2>⚠️ ยังเชื่อม Spotify ไม่ได้</h2>
              <p>
                ระบบยังไม่มี <code>SPOTIFY_CLIENT_ID</code> และ <code>SPOTIFY_CLIENT_SECRET</code>
                — ทำตาม 4 ขั้นตอนนี้แล้วเชื่อมได้เลย:
              </p>
              <ol className="setup-steps">
                <li>
                  เปิด{" "}
                  <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noreferrer">
                    developer.spotify.com/dashboard
                  </a>{" "}
                  → log in ด้วยบัญชี Spotify ของคุณ
                </li>
                <li>
                  กด <strong>Create app</strong> → ใส่ App name → ที่ <strong>Redirect URIs</strong>{" "}
                  ใส่ <code>http://127.0.0.1:3000/api/auth/callback</code> แล้วกด <strong>Save</strong>
                </li>
                <li>
                  ในหน้า app → <strong>Settings</strong> → คัดลอก <code>Client ID</code> และ
                  คลิก <em>View client secret</em> เพื่อคัดลอก <code>Client Secret</code>
                </li>
                <li>
                  เปิดไฟล์ <code>spotify-request/.env.local</code> วางค่า แล้ว{" "}
                  <strong>restart dev server</strong> (Ctrl-C แล้ว <code>npm run dev</code> ใหม่):
                  <pre className="snippet">
SPOTIFY_CLIENT_ID=วางค่าที่คัดลอกมา{"\n"}
SPOTIFY_CLIENT_SECRET=วางค่าที่คัดลอกมา
                  </pre>
                </li>
              </ol>
              <p className="hint">
                ⚠️ Spotify ไม่ยอมรับ <code>localhost</code> ในแอพใหม่ ต้องใช้{" "}
                <code>127.0.0.1</code> เท่านั้น
              </p>
            </section>
          ) : null}

          {status.connected ? <ServerlessTokenExport /> : null}

          <section className="admin-card">
            <h2>Spotify connection</h2>
            {status.connected && status.profile ? (
              <>
                <p>
                  Connected as <strong>{status.profile.display_name}</strong>{" "}
                  <span className={`pill ${status.profile.product === "premium" ? "ok" : "warn"}`}>
                    {status.profile.product ?? "unknown"}
                  </span>
                </p>
                {status.profile.product !== "premium" ? (
                  <p style={{ color: "var(--danger)" }}>
                    Spotify Premium ต้องใช้สำหรับเพิ่มเข้าคิว — search ใช้ได้แต่ Add to queue จะ 403
                  </p>
                ) : null}
                <div className="admin-row">
                  <button className="btn danger" onClick={disconnectSpotify} disabled={busy}>
                    Disconnect Spotify
                  </button>
                  <button className="btn" onClick={fullLogout} disabled={busy}>
                    Log out admin
                  </button>
                </div>
              </>
            ) : (
              <>
                <p>
                  กดปุ่มด้านล่างเพื่ออนุญาตให้แอพอ่านสถานะการเล่นและเพิ่มเพลงเข้าคิว
                </p>
                {status.error ? (
                  <p style={{ color: "var(--danger)" }}>Status error: {status.error}</p>
                ) : null}
                <div className="admin-row">
                  <button
                    className="btn primary"
                    onClick={connectSpotify}
                    disabled={busy || !status.configured}
                    title={!status.configured ? "Set Spotify credentials first" : undefined}
                  >
                    Connect Spotify
                  </button>
                  <button className="btn" onClick={fullLogout} disabled={busy}>
                    Log out admin
                  </button>
                </div>
              </>
            )}
          </section>

          <section className="admin-card">
            <h2>How guests use this</h2>
            <p>
              Share the root URL (eg <code>http://127.0.0.1:3000/</code>) with guests. หน้าแรกจะ
              ตรวจสอบสถานะอัตโนมัติ — เมื่อคุณเชื่อม Spotify เรียบร้อย ทุกคนจะถูกพาเข้า
              <code> /request</code> เพื่อค้นหาเพลงและเพิ่มเข้าคิว
            </p>
            <dl className="kv">
              <dt>Guest entry</dt>
              <dd><code>/</code> (gate) → <code>/request</code> เมื่อเชื่อมต่อแล้ว</dd>
              <dt>Required scopes</dt>
              <dd>user-read-playback-state, user-read-currently-playing, user-modify-playback-state</dd>
              <dt>Active device</dt>
              <dd>เปิด Spotify เล่นเพลงค้างไว้ก่อน</dd>
            </dl>
          </section>
        </>
      )}

      {message ? <div className="toast success">{message}</div> : null}
      {error ? <div className="toast error">{error}</div> : null}
    </div>
  );
}

function ServerlessTokenExport() {
  const [token, setToken] = useState<string | null>(null);
  const [fromEnv, setFromEnv] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function load() {
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/auth/export-token", { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) {
        setErr(j.error ?? "Failed to load");
        return;
      }
      setToken(j.refresh_token);
      setFromEnv(j.fromEnv);
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!token) return;
    await navigator.clipboard.writeText(token);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <section className="admin-card">
      <h2>📦 Deploy to Vercel — copy refresh token</h2>
      <p>
        Vercel filesystem เป็น read-only — ระบบเก็บ token ใน memory ของ Lambda ปัจจุบันเท่านั้น
        ทำให้ <strong>cold start ใหม่จะหาย</strong>{" "}
        วิธีแก้: copy refresh token ด้านล่างไปใส่เป็น env var{" "}
        <code>SPOTIFY_REFRESH_TOKEN</code> บน Vercel แล้ว redeploy ครั้งเดียวจบ
      </p>
      {!token ? (
        <button className="btn" onClick={load} disabled={busy}>
          {busy ? "Loading…" : "Show refresh token"}
        </button>
      ) : (
        <>
          {fromEnv ? (
            <p className="pill ok" style={{ display: "inline-flex" }}>
              ✓ Already loaded from SPOTIFY_REFRESH_TOKEN env — no action needed
            </p>
          ) : null}
          <pre className="snippet" style={{ userSelect: "all", overflowX: "auto" }}>{token}</pre>
          <div className="admin-row">
            <button className="btn primary" onClick={copy}>
              {copied ? "Copied ✓" : "Copy token"}
            </button>
            <button className="btn" onClick={() => setToken(null)}>Hide</button>
          </div>
          <p className="hint" style={{ marginTop: 12 }}>
            ขั้นตอน: Vercel project → Settings → Environment Variables → Add{" "}
            <code>SPOTIFY_REFRESH_TOKEN</code> = วางค่าด้านบน → Save → Deployments → Redeploy
          </p>
        </>
      )}
      {err ? <p style={{ color: "var(--danger)" }}>{err}</p> : null}
    </section>
  );
}
