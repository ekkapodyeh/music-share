"use client";

import { useEffect, useState } from "react";

type RoomStatusInfo = {
  open: boolean;
  reason?: "manually_closed" | "out_of_hours";
  enabled?: boolean;
  opensAt?: string;
  closesAt?: string;
};

type Status = {
  admin: boolean;
  configured: boolean;
  connected: boolean;
  profile?: { id: string; display_name: string; product: string | null } | null;
  room: { id: string; name: string; hasPassword: boolean; status: RoomStatusInfo };
  error?: string;
};

export default function RoomAdminPage({ params }: { params: { roomId: string } }) {
  const roomId = params.roomId;
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [loginErr, setLoginErr] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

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
    setStatus(await res.json());
  }

  // Best-effort clear of the room cookie when the admin leaves /admin/[id]
  // so the modal asks for the password again on the next visit.
  useEffect(() => {
    function clearRoomCookie() {
      try {
        fetch(`/api/rooms/${roomId}/login`, {
          method: "DELETE",
          keepalive: true
        }).catch(() => {});
      } catch {}
    }
    window.addEventListener("pagehide", clearRoomCookie);
    return () => {
      window.removeEventListener("pagehide", clearRoomCookie);
      clearRoomCookie();
    };
  }, [roomId]);

  useEffect(() => {
    const url = new URL(window.location.href);
    const connected = url.searchParams.get("connected");
    const err = url.searchParams.get("error");
    if (connected) setMessage("Spotify connected ✓");
    if (err) {
      setError(
        err === "missing_spotify_credentials"
          ? "ยังไม่ได้ตั้งค่า SPOTIFY_CLIENT_ID/SECRET ใน Vercel env"
          : err === "room_login_required"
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
      const res = await fetch(`/api/rooms/${roomId}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLoginErr(json.error ?? "Login failed");
        return;
      }
      setPassword("");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function logoutRoom() {
    setBusy(true);
    try {
      await fetch(`/api/rooms/${roomId}/login`, { method: "DELETE" });
      await refresh();
    } finally { setBusy(false); }
  }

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
        <header className="topbar"><div className="brand"><span className="brand-dot" /><span>Not found</span></div></header>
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

  // Password gate — only show admin tools after entering room password
  if (!status.admin) {
    return (
      <div className="container">
        <header className="topbar">
          <div className="brand"><span className="brand-dot" /><span>{status.room.name}</span></div>
          <a href="/admin" className="pill">← Dashboard</a>
        </header>
        <section className="admin-card">
          <h2>🔒 ใส่รหัสผ่านห้องนี้</h2>
          <p>ห้อง: <strong>{status.room.name}</strong> · ID: <code>{status.room.id}</code></p>
          {status.room.hasPassword === false ? (
            <p className="pill warn" style={{ display: "inline-flex" }}>
              ห้องนี้ไม่มีรหัสผ่าน (legacy) — กดเข้าได้เลย
            </p>
          ) : null}
          <form className="admin-row" onSubmit={login} style={{ marginTop: 12 }}>
            <input
              type="password"
              className="input"
              placeholder="Room password"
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
        {error ? <div className="toast error">{error}</div> : null}
      </div>
    );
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
          <button className="btn" onClick={logoutRoom} disabled={busy}>ออกจากห้อง</button>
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
                Spotify Premium จำเป็นสำหรับเพิ่มเข้าคิว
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

      <ScheduleSection
        roomId={roomId}
        initial={status.room.status}
        onSaved={refresh}
      />

      <BlocklistSection roomId={roomId} />

      <ChangePasswordSection roomId={roomId} />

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

function ScheduleSection({
  roomId,
  initial,
  onSaved
}: {
  roomId: string;
  initial: RoomStatusInfo;
  onSaved: () => Promise<void> | void;
}) {
  const [enabled, setEnabled] = useState(initial.enabled !== false);
  const [opensAt, setOpensAt] = useState<string>(initial.opensAt ?? "");
  const [closesAt, setClosesAt] = useState<string>(initial.closesAt ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function save(payload: { enabled?: boolean; opensAt?: string; closesAt?: string }) {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const r = await fetch(`/api/rooms/${roomId}/schedule`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErr(j.error ?? "Failed");
        return;
      }
      setMsg("บันทึกแล้ว ✓");
      setTimeout(() => setMsg(null), 2500);
      await onSaved();
    } finally {
      setBusy(false);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    save({
      enabled,
      opensAt: opensAt || undefined,
      closesAt: closesAt || undefined
    });
  }

  const statusBadge = initial.open
    ? <span className="pill ok">🟢 ระบบเปิดอยู่</span>
    : <span className="pill warn">🔴 ระบบปิด — {
        initial.reason === "out_of_hours" ? "นอกเวลาทำการ" : "ปิดด้วยตนเอง"
      }</span>;

  return (
    <section className="admin-card">
      <h2>⏰ เวลาเปิด-ปิดระบบขอเพลง (รายวัน)</h2>
      <p>
        กำหนดช่วงเวลาที่เปิดให้ขอเพลงในแต่ละวัน — นอกช่วงนี้หน้าแขกจะแสดง "หมดเวลาทำการ"
        และเพิ่มเข้าคิวไม่ได้ (ทำงานทุกวันซ้ำๆ; เวลาตามโซน Asia/Bangkok)
      </p>
      <p style={{ marginTop: 4 }}>{statusBadge}</p>

      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 8 }}>
        <label className="modal-label" style={{ flexDirection: "row", alignItems: "center", gap: 10, color: "var(--text)", fontSize: 14 }}>
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            style={{ width: 18, height: 18, accentColor: "var(--accent)" }}
          />
          เปิดระบบ (Master switch — ถ้าปิด ทุกคนจะเห็น "หมดเวลาทำการ")
        </label>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <label className="modal-label">
            เวลาเริ่มเปิด
            <input
              type="time"
              className="input"
              value={opensAt}
              onChange={(e) => setOpensAt(e.target.value)}
              step={60}
            />
          </label>
          <label className="modal-label">
            เวลาปิด
            <input
              type="time"
              className="input"
              value={closesAt}
              onChange={(e) => setClosesAt(e.target.value)}
              step={60}
            />
          </label>
        </div>

        <p style={{ color: "var(--muted)", fontSize: 12, margin: 0 }}>
          ถ้าเวลาปิดน้อยกว่าเวลาเปิด (เช่น เปิด 22:00 ปิด 02:00) ระบบจะข้ามเที่ยงคืนให้
        </p>

        <div className="admin-row">
          <button className="btn primary" disabled={busy}>
            {busy ? "บันทึก…" : "บันทึก"}
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() => {
              setOpensAt("");
              setClosesAt("");
              save({ enabled, opensAt: undefined, closesAt: undefined });
            }}
          >
            ล้างเวลา (ตามสวิตช์อย่างเดียว)
          </button>
        </div>
      </form>
      {err ? <p style={{ color: "var(--danger)", marginTop: 8 }}>{err}</p> : null}
      {msg ? <p className="pill ok" style={{ display: "inline-flex", marginTop: 8 }}>{msg}</p> : null}
    </section>
  );
}

function ChangePasswordSection({ roomId }: { roomId: string }) {
  const [newPwd, setNewPwd] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    if (newPwd.length < 4) { setErr("รหัสผ่านต้องอย่างน้อย 4 ตัวอักษร"); return; }
    if (newPwd !== confirm) { setErr("รหัสผ่านยืนยันไม่ตรงกัน"); return; }
    setBusy(true);
    try {
      const r = await fetch(`/api/rooms/${roomId}/login`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: newPwd })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErr(j.error ?? "Failed");
        return;
      }
      setMsg("เปลี่ยนรหัสผ่านแล้ว ✓");
      setNewPwd("");
      setConfirm("");
      setTimeout(() => setMsg(null), 3000);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-card">
      <h2>🔑 เปลี่ยนรหัสผ่านห้อง</h2>
      <p>รหัสใหม่จะใช้สำหรับเข้าหน้าจัดการห้องนี้ครั้งถัดไป — session ปัจจุบันยังคงทำงานต่อ</p>
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <input
          type="password"
          className="input"
          placeholder="รหัสผ่านใหม่ (อย่างน้อย 4 ตัวอักษร)"
          value={newPwd}
          onChange={(e) => setNewPwd(e.target.value)}
        />
        <input
          type="password"
          className="input"
          placeholder="ยืนยันรหัสผ่านใหม่"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
        <div className="admin-row">
          <button className="btn primary" disabled={busy || !newPwd || !confirm}>
            {busy ? "…" : "เปลี่ยนรหัสผ่าน"}
          </button>
        </div>
      </form>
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
        เมื่อเพลงของศิลปินในรายการนี้กำลังเล่น <strong>ปุ่ม Next / Previous / Pause / Play จะถูกซ่อนทั้งหมด</strong> —
        ทั้ง UI และ server side ป้องกัน (เทียบชื่อแบบไม่สนตัวพิมพ์ใหญ่/เล็ก)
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
