"use client";

import { useEffect, useState } from "react";

type Status = {
  admin: boolean;
  configured: boolean;
  connected: boolean;
  profile?: { id: string; display_name: string; product: string | null } | null;
  room: { id: string; name: string };
  error?: string;
};

export default function RoomAdminPage({ params }: { params: { roomId: string } }) {
  const roomId = params.roomId;
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    const res = await fetch(`/api/rooms/${roomId}/auth/status`, { cache: "no-store" });
    if (!res.ok) {
      setError("ไม่พบห้องนี้");
      return;
    }
    setStatus(await res.json());
  }

  useEffect(() => {
    const url = new URL(window.location.href);
    const connected = url.searchParams.get("connected");
    const err = url.searchParams.get("error");
    if (connected) setMessage("Spotify connected ✓");
    if (err) {
      setError(
        err === "missing_spotify_credentials"
          ? "ยังไม่ได้ตั้งค่า SPOTIFY_CLIENT_ID/SECRET ใน Vercel env"
          : err === "not_admin"
            ? "ต้อง login admin ก่อน — กลับไปที่ /admin"
            : err === "state_mismatch"
              ? "OAuth state ไม่ตรง ลองใหม่อีกครั้ง"
              : `Error: ${err}`
      );
    }
    if (connected || err) {
      url.searchParams.delete("connected");
      url.searchParams.delete("error");
      window.history.replaceState({}, "", url.pathname);
    }
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  function connect() {
    window.location.href = `/api/rooms/${roomId}/auth/login`;
  }

  async function disconnect() {
    if (!confirm("Disconnect Spotify จากห้องนี้?")) return;
    setBusy(true);
    try {
      await fetch(`/api/rooms/${roomId}/auth/logout`, { method: "POST" });
      setMessage("Disconnected");
      await refresh();
    } finally { setBusy(false); }
  }

  if (!status) {
    return <div className="container"><div className="empty">{error ?? "Loading…"}</div></div>;
  }

  return (
    <div className="container">
      <header className="topbar">
        <div className="brand">
          <span className="brand-dot" />
          <span>{status.room.name}</span>
        </div>
        <a href="/admin" className="pill">← Dashboard</a>
      </header>

      <section className="admin-card">
        <h2>ห้อง: {status.room.name}</h2>
        <p>ID: <code>{status.room.id}</code></p>
        <div className="admin-row" style={{ marginTop: 8 }}>
          <a className="btn" href={`/r/${roomId}`} target="_blank" rel="noreferrer">เปิดหน้าแขก ↗</a>
          <a className="btn" href={`/r/${roomId}/request`} target="_blank" rel="noreferrer">เปิดหน้าขอเพลง ↗</a>
        </div>
      </section>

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
                Spotify Premium จำเป็นสำหรับเพิ่มเข้าคิว — ค้นหาใช้ได้แต่ Add to queue จะ 403
              </p>
            ) : null}
            <div className="admin-row">
              <button className="btn danger" onClick={disconnect} disabled={busy}>
                Disconnect Spotify
              </button>
              <button className="btn" onClick={connect} disabled={busy}>
                Reconnect (เปลี่ยนบัญชี)
              </button>
            </div>
          </>
        ) : (
          <>
            <p>กดปุ่มด้านล่างเพื่อเชื่อม Spotify ให้ห้องนี้ — สามารถใช้บัญชีอื่นจากห้องอื่นได้</p>
            {!status.configured ? (
              <p className="pill warn" style={{ display: "inline-flex" }}>
                ⚠️ ยังไม่ได้ตั้ง SPOTIFY_CLIENT_ID/SECRET
              </p>
            ) : null}
            <div className="admin-row">
              <button
                className="btn primary"
                onClick={connect}
                disabled={busy || !status.configured}
              >
                Connect Spotify
              </button>
            </div>
          </>
        )}
      </section>

      {message ? <div className="toast success">{message}</div> : null}
      {error ? <div className="toast error">{error}</div> : null}
    </div>
  );
}
