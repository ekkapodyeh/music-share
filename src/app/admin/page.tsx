"use client";

import { useEffect, useState } from "react";

type RoomRow = {
  id: string;
  name: string;
  createdAt: number;
  hasPassword: boolean;
  connected: boolean;
};

export default function AdminDashboard() {
  const [loaded, setLoaded] = useState(false);
  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [manageRoom, setManageRoom] = useState<RoomRow | null>(null);

  async function loadRooms() {
    try {
      const res = await fetch("/api/rooms", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (json.error === "kv_not_configured") {
          setError(
            "ยังไม่ได้สร้าง Vercel KV / Upstash Redis — Vercel project → Storage → Create Database → Marketplace → Upstash Redis → Connect to Project"
          );
        } else {
          setError(json.error ?? `Failed to load rooms (${res.status})`);
        }
      } else {
        setRooms(json.rooms);
      }
    } catch {
      setError("Network error");
    } finally {
      setLoaded(true);
    }
  }

  useEffect(() => { loadRooms(); }, []);

  if (!loaded) {
    return <div className="container"><div className="empty">Loading…</div></div>;
  }

  return (
    <div className="container">
      <header className="topbar">
        <div className="brand"><span className="brand-dot" /><span>Admin Dashboard</span></div>
        <button className="btn primary" onClick={() => setShowModal(true)}>+ สร้างห้อง</button>
      </header>

      <section className="admin-card">
        <h2>ห้องทั้งหมด <span className="queue-count">{rooms.length}</span></h2>
        {rooms.length === 0 ? (
          <p style={{ color: "var(--muted)" }}>ยังไม่มีห้อง — กดปุ่ม "+ สร้างห้อง" ด้านบน</p>
        ) : (
          <ul className="rooms-list">
            {rooms.map((r) => (
              <li key={r.id} className="room-row">
                <div className="room-meta">
                  <div className="room-name">{r.name}</div>
                  <div className="room-id">
                    ID: <code>{r.id}</code> · {new Date(r.createdAt).toLocaleString()}
                    {!r.hasPassword ? <span className="pill warn" style={{ marginLeft: 8 }}>no password</span> : null}
                  </div>
                </div>
                <span className={`pill ${r.connected ? "ok" : "warn"}`}>
                  {r.connected ? "✓ Connected" : "Not connected"}
                </span>
                <button className="btn" onClick={() => setManageRoom(r)}>จัดการ</button>
                <a className="btn" href={`/r/${r.id}`} target="_blank" rel="noreferrer">เปิดห้อง ↗</a>
              </li>
            ))}
          </ul>
        )}
      </section>

      {showModal ? (
        <CreateRoomModal
          onClose={() => setShowModal(false)}
          onCreated={async (room) => {
            setMessage(`สร้างห้อง "${room.name}" แล้ว — ID: ${room.id}`);
            setTimeout(() => setMessage(null), 4000);
            setShowModal(false);
            await loadRooms();
          }}
        />
      ) : null}

      {manageRoom ? (
        <ManageRoomModal
          room={manageRoom}
          onClose={() => setManageRoom(null)}
        />
      ) : null}

      {error ? <div className="toast error">{error}</div> : null}
      {message ? <div className="toast success">{message}</div> : null}
    </div>
  );
}

function ManageRoomModal({ room, onClose }: { room: RoomRow; onClose: () => void }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch(`/api/rooms/${room.id}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErr(j.error ?? "Wrong password");
        return;
      }
      window.location.href = `/admin/${room.id}`;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>🔒 จัดการห้อง: {room.name}</h2>
          <button className="btn-mini" onClick={onClose} aria-label="Close">×</button>
        </div>
        <form onSubmit={submit} className="modal-body">
          {!room.hasPassword ? (
            <p className="pill warn" style={{ display: "inline-flex" }}>
              ห้องนี้ไม่มีรหัสผ่าน (legacy) — กดเข้าได้เลย
            </p>
          ) : (
            <p style={{ color: "var(--muted)", margin: 0, fontSize: 14 }}>
              ใส่รหัสผ่านของห้องเพื่อเข้าหน้าจัดการ
            </p>
          )}
          <label className="modal-label">
            รหัสผ่านห้อง
            <input
              type="password"
              className="input"
              placeholder="Room password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
              disabled={!room.hasPassword}
            />
          </label>
          {err ? <p style={{ color: "var(--danger)", margin: 0 }}>{err}</p> : null}
          <div className="modal-actions">
            <button type="button" className="btn" onClick={onClose} disabled={busy}>ยกเลิก</button>
            <button type="submit" className="btn primary" disabled={busy || (room.hasPassword && !password)}>
              {busy ? "…" : "เข้าจัดการ"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

type CreatedRoom = { id: string; name: string };

function CreateRoomModal({
  onClose,
  onCreated
}: {
  onClose: () => void;
  onCreated: (room: CreatedRoom) => void;
}) {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!name.trim()) return setErr("ใส่ชื่อห้องก่อน");
    // Password is optional. Only enforce length + match if user typed one.
    if (password && password.length < 4) return setErr("รหัสผ่านต้องอย่างน้อย 4 ตัวอักษร");
    if (password && password !== confirm) return setErr("รหัสผ่านยืนยันไม่ตรงกัน");
    setBusy(true);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, password: password || undefined })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErr(json.error ?? "Failed to create");
        return;
      }
      onCreated(json.room);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>สร้างห้องใหม่</h2>
          <button className="btn-mini" onClick={onClose} aria-label="Close">×</button>
        </div>
        <form onSubmit={submit} className="modal-body">
          <label className="modal-label">
            ชื่อห้อง
            <input
              type="text"
              className="input"
              placeholder="เช่น Birthday Party"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              autoFocus
            />
          </label>
          <label className="modal-label">
            ตั้งรหัสผ่านสำหรับจัดการห้อง <span style={{ color: "var(--muted)" }}>(ไม่จำเป็น)</span>
            <input
              type="password"
              className="input"
              placeholder="ปล่อยว่างถ้าไม่ต้องการรหัสผ่าน"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {password ? (
            <label className="modal-label">
              ยืนยันรหัสผ่าน
              <input
                type="password"
                className="input"
                placeholder="พิมพ์รหัสผ่านอีกครั้ง"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </label>
          ) : null}
          {err ? <p style={{ color: "var(--danger)", margin: 0 }}>{err}</p> : null}
          <div className="modal-actions">
            <button type="button" className="btn" onClick={onClose} disabled={busy}>ยกเลิก</button>
            <button type="submit" className="btn primary" disabled={busy}>
              {busy ? "กำลังสร้าง…" : "สร้างห้อง"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
