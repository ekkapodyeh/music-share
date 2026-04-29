"use client";

import { useEffect, useState } from "react";

type RoomRow = {
  id: string;
  name: string;
  createdAt: number;
  hasPassword: boolean;
  connected: boolean;
};

type AdminStatus = { admin: boolean; configured: boolean };

export default function AdminDashboard() {
  const [loaded, setLoaded] = useState(false);
  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [manageRoom, setManageRoom] = useState<RoomRow | null>(null);
  const [adminStatus, setAdminStatus] = useState<AdminStatus | null>(null);
  const [showAdminLogin, setShowAdminLogin] = useState(false);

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

  async function loadAdminStatus() {
    try {
      const r = await fetch("/api/admin/status", { cache: "no-store" });
      if (r.ok) setAdminStatus(await r.json());
    } catch {}
  }

  useEffect(() => {
    loadRooms();
    loadAdminStatus();
  }, []);

  async function createRoom(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error ?? "Failed to create");
        return;
      }
      setNewName("");
      setMessage(`สร้างห้อง "${json.room.name}" แล้ว — ID: ${json.room.id}`);
      setTimeout(() => setMessage(null), 4000);
      await loadRooms();
    } finally {
      setBusy(false);
    }
  }

  function handleManage(r: RoomRow) {
    if (r.hasPassword && !adminStatus?.admin) {
      setManageRoom(r);
    } else {
      window.location.href = `/admin/${r.id}`;
    }
  }

  async function deleteRoomAdmin(r: RoomRow) {
    if (!window.confirm(`ลบห้อง "${r.name}" ถาวร? ข้อมูล + token Spotify จะหายทั้งหมด`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/rooms/${r.id}`, { method: "DELETE" });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setError(j.error ?? "ลบไม่สำเร็จ");
        return;
      }
      setMessage(`ลบห้อง "${r.name}" แล้ว`);
      setTimeout(() => setMessage(null), 3000);
      await loadRooms();
    } finally {
      setBusy(false);
    }
  }

  async function adminLogout() {
    setBusy(true);
    try {
      await fetch("/api/admin/logout", { method: "POST" });
      await loadAdminStatus();
      setMessage("ออกจากโหมดแอดมินแล้ว");
      setTimeout(() => setMessage(null), 3000);
    } finally {
      setBusy(false);
    }
  }

  if (!loaded) {
    return <div className="container"><div className="empty">Loading…</div></div>;
  }

  const isAdminMode = !!adminStatus?.admin;

  return (
    <div className="container">
      <header className="topbar">
        <div className="brand">
          <span className="brand-dot" />
          <div className="brand-text">
            <span className="brand-name"><span className="brand-name-accent">Spot</span>deeploy</span>
            <span className="brand-sub">Admin Dashboard</span>
          </div>
        </div>
        {isAdminMode ? (
          <div className="admin-row">
            <span className="pill ok">🔓 โหมดแอดมิน</span>
            <button className="btn" onClick={adminLogout} disabled={busy}>ออก</button>
          </div>
        ) : (
          <button className="btn" onClick={() => setShowAdminLogin(true)}>🔐 Admin</button>
        )}
      </header>

      {isAdminMode ? (
        <section className="admin-card warn-card">
          <h2>🔧 เมนูแอดมิน</h2>
          <p>
            คุณกำลังอยู่ในโหมดแอดมินสูงสุด — สามารถลบห้องไหนก็ได้แม้จะมีรหัสผ่าน
            (ปุ่มลบจะเพิ่มขึ้นในรายการห้องด้านล่าง)
          </p>
        </section>
      ) : null}

      <section className="admin-card">
        <h2>สร้างห้องใหม่</h2>
        <p>กรอกชื่อห้องแล้วกด "สร้างห้อง" — แชร์ลิงก์ <code>/r/&lt;id&gt;</code> ให้แขกได้ทันที</p>
        <form className="admin-row" onSubmit={createRoom}>
          <input
            type="text"
            className="input"
            placeholder="ชื่อห้อง เช่น Birthday Party"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={60}
            style={{ flex: 1, minWidth: 200 }}
          />
          <button className="btn primary" disabled={busy || !newName.trim()}>
            {busy ? "…" : "สร้างห้อง"}
          </button>
        </form>
      </section>

      <section className="admin-card">
        <h2>ห้องทั้งหมด <span className="queue-count">{rooms.length}</span></h2>
        {rooms.length === 0 ? (
          <p style={{ color: "var(--muted)" }}>ยังไม่มีห้อง — สร้างห้องแรกด้านบน</p>
        ) : (
          <ul className="rooms-list">
            {rooms.map((r) => (
              <li key={r.id} className="room-row">
                <div className="room-meta">
                  <div className="room-name">
                    {r.name}
                    {r.hasPassword ? <span style={{ marginLeft: 8 }} title="โหมดรักษาความปลอดภัยเปิด">🔒</span> : null}
                  </div>
                  <div className="room-id">
                    ID: <code>{r.id}</code> · {new Date(r.createdAt).toLocaleString()}
                  </div>
                </div>
                <span className={`pill ${r.connected ? "ok" : "warn"}`}>
                  {r.connected ? "✓ Connected" : "Not connected"}
                </span>
                <button className="btn" onClick={() => handleManage(r)}>จัดการ</button>
                <a className="btn" href={`/r/${r.id}/request`} target="_blank" rel="noreferrer">
                  เข้าห้องฟังเพลง ↗
                </a>
                {isAdminMode ? (
                  <button className="btn danger" onClick={() => deleteRoomAdmin(r)} disabled={busy}>
                    ลบ
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {manageRoom ? (
        <ManageRoomModal room={manageRoom} onClose={() => setManageRoom(null)} />
      ) : null}

      {showAdminLogin ? (
        <AdminLoginModal
          onClose={() => setShowAdminLogin(false)}
          onSuccess={async () => {
            setShowAdminLogin(false);
            setMessage("เข้าโหมดแอดมินแล้ว ✓");
            setTimeout(() => setMessage(null), 3000);
            await loadAdminStatus();
          }}
        />
      ) : null}

      {error ? <div className="toast error">{error}</div> : null}
      {message ? <div className="toast success">{message}</div> : null}
    </div>
  );
}

function AdminLoginModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErr(j.error ?? "Wrong password");
        return;
      }
      onSuccess();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>🔐 เข้าโหมดแอดมิน</h2>
          <button className="btn-mini" onClick={onClose} aria-label="Close">×</button>
        </div>
        <form onSubmit={submit} className="modal-body">
          <p style={{ color: "var(--muted)", margin: 0, fontSize: 14 }}>
            ใส่ <code>ADMIN_PASSWORD</code> เพื่อปลดล็อกเมนูจัดการห้องทั้งหมด
            (ลบห้องที่มีรหัสผ่านได้)
          </p>
          <label className="modal-label">
            รหัสผ่านแอดมิน
            <input
              type="password"
              className="input"
              placeholder="ADMIN_PASSWORD"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
            />
          </label>
          {err ? <p style={{ color: "var(--danger)", margin: 0 }}>{err}</p> : null}
          <div className="modal-actions">
            <button type="button" className="btn" onClick={onClose} disabled={busy}>ยกเลิก</button>
            <button type="submit" className="btn primary" disabled={busy || !password}>
              {busy ? "…" : "เข้าโหมดแอดมิน"}
            </button>
          </div>
        </form>
      </div>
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
      const r = await fetch(`/api/rooms/${room.id}/security`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "login", password })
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
          <p style={{ color: "var(--muted)", margin: 0, fontSize: 14 }}>
            ห้องนี้เปิดโหมดรักษาความปลอดภัย — ใส่รหัสผ่านเพื่อเข้าหน้าจัดการ
          </p>
          <label className="modal-label">
            รหัสผ่านห้อง
            <input
              type="password"
              className="input"
              placeholder="Room password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
            />
          </label>
          {err ? <p style={{ color: "var(--danger)", margin: 0 }}>{err}</p> : null}
          <div className="modal-actions">
            <button type="button" className="btn" onClick={onClose} disabled={busy}>ยกเลิก</button>
            <button type="submit" className="btn primary" disabled={busy || !password}>
              {busy ? "…" : "เข้าจัดการ"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
