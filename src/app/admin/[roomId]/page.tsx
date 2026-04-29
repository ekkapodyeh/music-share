"use client";

import { useEffect, useRef, useState } from "react";

type Status = {
  configured: boolean;
  connected: boolean;
  isAdmin: boolean;
  profile?: { id: string; display_name: string; product: string | null } | null;
  room: { id: string; name: string; hasPassword: boolean };
  error?: string;
};

export default function RoomAdminPage({ params }: { params: { roomId: string } }) {
  const roomId = params.roomId;
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [password, setPassword] = useState("");
  const [loginErr, setLoginErr] = useState<string | null>(null);
  // Skip the cookie auto-clear when going through Spotify OAuth so the
  // round-trip /admin/[id] -> Spotify -> /api/auth/callback -> /admin/[id]
  // keeps the room cookie alive.
  const skipCleanupRef = useRef(false);

  async function refresh() {
    const res = await fetch(`/api/rooms/${roomId}/auth/status`, { cache: "no-store" });
    if (res.status === 404) {
      setNotFound(true);
      return;
    }
    if (!res.ok) {
      setError("ไม่สามารถโหลดข้อมูลห้องได้");
      return;
    }
    const j = (await res.json()) as Status;
    setStatus(j);
    setNeedsLogin(j.room.hasPassword && !j.isAdmin);
  }

  // Auto-clear the room admin cookie when leaving /admin/[id] so the
  // ManageRoomModal asks for the password again on every "จัดการ" click
  // (only fires when room.hasPassword — see effect below).
  useEffect(() => {
    if (!status?.room.hasPassword) return;
    function clearRoomCookie() {
      if (skipCleanupRef.current) return;
      try {
        fetch(`/api/rooms/${roomId}/security`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "logout" }),
          keepalive: true
        }).catch(() => {});
      } catch {}
    }
    window.addEventListener("pagehide", clearRoomCookie);
    return () => {
      window.removeEventListener("pagehide", clearRoomCookie);
      clearRoomCookie();
    };
  }, [roomId, status?.room.hasPassword]);

  useEffect(() => {
    const url = new URL(window.location.href);
    const connected = url.searchParams.get("connected");
    const err = url.searchParams.get("error");
    if (connected) setMessage("Spotify connected ✓");
    if (err) {
      setError(
        err === "missing_spotify_credentials"
          ? "ยังไม่ได้ตั้งค่า SPOTIFY_CLIENT_ID/SECRET ใน Vercel env"
          : err === "password_required"
            ? "ต้องใส่รหัสผ่านห้องก่อน"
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

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setLoginErr(null);
    try {
      const r = await fetch(`/api/rooms/${roomId}/security`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "login", password })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setLoginErr(j.error ?? "Wrong password");
        return;
      }
      setPassword("");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  function connect() {
    skipCleanupRef.current = true;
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

  async function deleteRoom() {
    if (!confirm("ลบห้องนี้ถาวร? token Spotify + ข้อมูลทั้งหมดจะหาย")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/rooms/${roomId}`, { method: "DELETE" });
      if (res.ok) window.location.href = "/admin";
      else setError("ลบไม่สำเร็จ");
    } finally { setBusy(false); }
  }

  if (notFound) {
    return (
      <div className="container">
        <header className="topbar">
          <div className="brand">
            <span className="brand-dot" />
            <div className="brand-text">
              <span className="brand-name"><span className="brand-name-accent">Spot</span>deeploy</span>
              <span className="brand-sub">Not found</span>
            </div>
          </div>
        </header>
        <section className="admin-card">
          <h2>ไม่พบห้องนี้</h2>
          <p>ห้อง <code>{roomId}</code> ไม่มีอยู่ในระบบ</p>
          <a className="btn" href="/admin">← Dashboard</a>
        </section>
      </div>
    );
  }

  if (!status) {
    return <div className="container"><div className="empty">{error ?? "Loading…"}</div></div>;
  }

  if (needsLogin) {
    return (
      <div className="container">
        <header className="topbar">
          <div className="brand">
            <span className="brand-dot" />
            <div className="brand-text">
              <span className="brand-name"><span className="brand-name-accent">Spot</span>deeploy</span>
              <span className="brand-sub">{status.room.name}</span>
            </div>
          </div>
          <a href="/admin" className="pill">← Dashboard</a>
        </header>
        <section className="admin-card">
          <h2>🔒 ใส่รหัสผ่านห้องนี้</h2>
          <p>ห้อง <strong>{status.room.name}</strong> เปิดโหมดรักษาความปลอดภัยอยู่ — ใส่รหัสผ่านเพื่อเข้าจัดการ</p>
          <form className="admin-row" onSubmit={login} style={{ marginTop: 12 }}>
            <input
              type="password"
              className="input"
              placeholder="รหัสผ่านห้อง"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
              style={{ flex: 1, minWidth: 200 }}
            />
            <button className="btn primary" disabled={busy || !password}>
              {busy ? "…" : "เข้าจัดการ"}
            </button>
          </form>
          {loginErr ? <p style={{ color: "var(--danger)", marginTop: 8 }}>{loginErr}</p> : null}
        </section>
      </div>
    );
  }

  return (
    <div className="container">
      <header className="topbar">
        <div className="brand">
          <span className="brand-dot" />
          <div className="brand-text">
            <span className="brand-name"><span className="brand-name-accent">Spot</span>deeploy</span>
            <span className="brand-sub">{status.room.name}</span>
          </div>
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
        {status.connected ? (
          <>
            {status.profile ? (
              <>
                <p>
                  Connected as <strong>{status.profile.display_name}</strong>{" "}
                  <span className={`pill ${status.profile.product === "premium" ? "ok" : "warn"}`}>
                    {status.profile.product ?? "unknown"}
                  </span>
                </p>
                {status.profile.product !== "premium" ? (
                  <p style={{ color: "var(--danger)" }}>
                    Spotify Premium จำเป็นสำหรับเพิ่มเข้าคิว
                  </p>
                ) : null}
              </>
            ) : (
              <p>
                <span className="pill ok">✓ Connected</span>{" "}
                <span style={{ color: "var(--muted)", fontSize: 13 }}>
                  (กำลังโหลดข้อมูลโปรไฟล์…)
                </span>
              </p>
            )}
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
            <p>กดปุ่มด้านล่างเพื่อเชื่อม Spotify ให้ห้องนี้</p>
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

      <BlocklistSection roomId={roomId} />

      <SecuritySection
        roomId={roomId}
        hasPassword={status.room.hasPassword}
        onChange={refresh}
      />

      <section className="admin-card">
        <h2 style={{ color: "var(--danger)" }}>⚠️ Danger zone</h2>
        <p>ลบห้องนี้พร้อม token, blocklist และข้อมูลทั้งหมด — ไม่สามารถกู้คืนได้</p>
        <button className="btn danger" onClick={deleteRoom} disabled={busy}>
          ลบห้องนี้
        </button>
      </section>

      {message ? <div className="toast success">{message}</div> : null}
      {error ? <div className="toast error">{error}</div> : null}
    </div>
  );
}

function SecuritySection({
  roomId,
  hasPassword,
  onChange
}: {
  roomId: string;
  hasPassword: boolean;
  onChange: () => Promise<void> | void;
}) {
  const [showEnable, setShowEnable] = useState(false);
  const [showChange, setShowChange] = useState(false);
  const [showDisable, setShowDisable] = useState(false);
  const [pwd, setPwd] = useState("");
  const [confirm, setConfirm] = useState("");
  const [disablePwd, setDisablePwd] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function changePwd(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (pwd.length < 4) { setErr("รหัสผ่านต้องอย่างน้อย 4 ตัวอักษร"); return; }
    if (pwd !== confirm) { setErr("รหัสผ่านยืนยันไม่ตรงกัน"); return; }
    setBusy(true);
    try {
      const r = await fetch(`/api/rooms/${roomId}/security`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "change", newPassword: pwd })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErr(j.error ?? "Failed");
        return;
      }
      setPwd("");
      setConfirm("");
      setShowChange(false);
      setMsg("เปลี่ยนรหัสผ่านแล้ว ✓");
      setTimeout(() => setMsg(null), 3000);
    } finally {
      setBusy(false);
    }
  }

  async function enable(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (pwd.length < 4) { setErr("รหัสผ่านต้องอย่างน้อย 4 ตัวอักษร"); return; }
    if (pwd !== confirm) { setErr("รหัสผ่านยืนยันไม่ตรงกัน"); return; }
    setBusy(true);
    try {
      const r = await fetch(`/api/rooms/${roomId}/security`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "enable", password: pwd })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErr(j.error ?? "Failed");
        return;
      }
      setPwd("");
      setConfirm("");
      setShowEnable(false);
      setMsg("เปิดโหมดรักษาความปลอดภัยแล้ว ✓");
      setTimeout(() => setMsg(null), 3000);
      await onChange();
    } finally {
      setBusy(false);
    }
  }

  async function disable(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!disablePwd) { setErr("ใส่รหัสผ่านเพื่อยืนยัน"); return; }
    setBusy(true);
    try {
      const r = await fetch(`/api/rooms/${roomId}/security`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "disable", password: disablePwd })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErr(j.error ?? "Failed");
        return;
      }
      setDisablePwd("");
      setShowDisable(false);
      setMsg("ปิดโหมดรักษาความปลอดภัยแล้ว ✓");
      setTimeout(() => setMsg(null), 3000);
      await onChange();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-card">
      <h2>🔐 ความปลอดภัย</h2>
      {hasPassword ? (
        <>
          <p>
            <span className="pill ok" style={{ display: "inline-flex" }}>
              🔒 เปิดโหมดรักษาความปลอดภัย
            </span>
          </p>
          <p>การเข้าหน้าจัดการห้องนี้ต้องใส่รหัสผ่าน</p>
          {!showChange && !showDisable ? (
            <div className="admin-row">
              <button className="btn" onClick={() => { setShowChange(true); setShowDisable(false); setErr(null); }} disabled={busy}>
                🔑 เปลี่ยนรหัสผ่าน
              </button>
              <button className="btn danger" onClick={() => { setShowDisable(true); setShowChange(false); setErr(null); }} disabled={busy}>
                ปิดโหมดรักษาความปลอดภัย
              </button>
            </div>
          ) : null}

          {showChange ? (
            <form onSubmit={changePwd} style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 8 }}>
              <input
                type="password"
                className="input"
                placeholder="รหัสผ่านใหม่ (อย่างน้อย 4 ตัวอักษร)"
                value={pwd}
                onChange={(e) => setPwd(e.target.value)}
                autoFocus
              />
              <input
                type="password"
                className="input"
                placeholder="ยืนยันรหัสผ่านใหม่"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
              <div className="admin-row">
                <button className="btn primary" disabled={busy}>
                  {busy ? "บันทึก…" : "บันทึกรหัสผ่านใหม่"}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => { setShowChange(false); setPwd(""); setConfirm(""); setErr(null); }}
                  disabled={busy}
                >
                  ยกเลิก
                </button>
              </div>
            </form>
          ) : null}

          {showDisable ? (
            <form onSubmit={disable} style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 8 }}>
              <p style={{ color: "var(--muted)", margin: 0, fontSize: 13 }}>
                ⚠️ ใส่รหัสผ่านห้องเพื่อยืนยันการปิดโหมด — ครั้งหน้าใครก็ตามจะเข้าหน้าจัดการห้องนี้ได้ทันที
              </p>
              <input
                type="password"
                className="input"
                placeholder="รหัสผ่านห้องปัจจุบัน"
                value={disablePwd}
                onChange={(e) => setDisablePwd(e.target.value)}
                autoFocus
              />
              <div className="admin-row">
                <button className="btn danger" disabled={busy || !disablePwd}>
                  {busy ? "ปิด…" : "ยืนยันปิดโหมด"}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => { setShowDisable(false); setDisablePwd(""); setErr(null); }}
                  disabled={busy}
                >
                  ยกเลิก
                </button>
              </div>
            </form>
          ) : null}
        </>
      ) : (
        <>
          <p>
            <span className="pill warn" style={{ display: "inline-flex" }}>
              🔓 ยังไม่ได้เปิดโหมด — ใครก็เข้าจัดการห้องได้
            </span>
          </p>
          {!showEnable ? (
            <button className="btn primary" onClick={() => setShowEnable(true)} disabled={busy}>
              เปิดโหมดรักษาความปลอดภัย
            </button>
          ) : (
            <form onSubmit={enable} style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 8 }}>
              <input
                type="password"
                className="input"
                placeholder="ตั้งรหัสผ่าน (อย่างน้อย 4 ตัวอักษร)"
                value={pwd}
                onChange={(e) => setPwd(e.target.value)}
                autoFocus
              />
              <input
                type="password"
                className="input"
                placeholder="ยืนยันรหัสผ่าน"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
              <div className="admin-row">
                <button className="btn primary" disabled={busy}>
                  {busy ? "กำลังเปิด…" : "บันทึกและเปิดโหมด"}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => { setShowEnable(false); setPwd(""); setConfirm(""); setErr(null); }}
                  disabled={busy}
                >
                  ยกเลิก
                </button>
              </div>
            </form>
          )}
        </>
      )}
      {err ? <p style={{ color: "var(--danger)", marginTop: 8 }}>{err}</p> : null}
      {msg ? <p className="pill ok" style={{ display: "inline-flex", marginTop: 8 }}>{msg}</p> : null}
    </section>
  );
}

function BlocklistSection({ roomId }: { roomId: string }) {
  const [artists, setArtists] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    const r = await fetch(`/api/rooms/${roomId}/blocklist`, { cache: "no-store" });
    if (r.ok) {
      const j = await r.json();
      setArtists(j.artists ?? []);
    }
  }

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [roomId]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const name = input.trim();
    if (!name) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch(`/api/rooms/${roomId}/blocklist`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ artist: name })
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        setErr(j.error ?? "Failed to add");
        return;
      }
      setInput("");
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function remove(name: string) {
    setBusy(true);
    try {
      await fetch(`/api/rooms/${roomId}/blocklist?artist=${encodeURIComponent(name)}`, {
        method: "DELETE"
      });
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-card">
      <h2>🛡️ ศิลปินคุ้มครอง <span className="queue-count">{artists.length}</span></h2>
      <p>
        เมื่อเพลงของศิลปินในรายการนี้กำลังเล่น <strong>ปุ่ม Next / Previous / Pause / Play จะถูกซ่อนทั้งหมด</strong>
      </p>
      <form className="admin-row" onSubmit={add}>
        <input
          type="text"
          className="input"
          placeholder="ชื่อศิลปิน เช่น Some Artist"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={100}
          style={{ flex: 1, minWidth: 200 }}
        />
        <button className="btn primary" disabled={busy || !input.trim()}>
          {busy ? "…" : "เพิ่ม"}
        </button>
      </form>
      {err ? <p style={{ color: "var(--danger)", marginTop: 8 }}>{err}</p> : null}
      {artists.length > 0 ? (
        <ul className="blocklist">
          {artists.map((a) => (
            <li key={a} className="blocklist-item">
              <span>{a}</span>
              <button className="btn-mini" onClick={() => remove(a)} disabled={busy} aria-label={`Remove ${a}`}>×</button>
            </li>
          ))}
        </ul>
      ) : (
        <p style={{ color: "var(--muted)", marginTop: 8, fontSize: 13 }}>
          ยังไม่มีศิลปินที่บล็อก
        </p>
      )}
    </section>
  );
}
