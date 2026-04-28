"use client";

import { useEffect, useState } from "react";

type RoomRow = {
  id: string;
  name: string;
  createdAt: number;
  connected: boolean;
};

export default function AdminDashboard() {
  const [loaded, setLoaded] = useState(false);
  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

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
      const json = await res.json();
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

  async function deleteRoom(id: string, name: string) {
    if (!confirm(`ลบห้อง "${name}" ถาวร? token Spotify ของห้องนี้จะหายด้วย`)) return;
    setBusy(true);
    try {
      await fetch(`/api/rooms/${id}`, { method: "DELETE" });
      await loadRooms();
    } finally {
      setBusy(false);
    }
  }

  if (!loaded) {
    return <div className="container"><div className="empty">Loading…</div></div>;
  }

  return (
    <div className="container">
      <header className="topbar">
        <div className="brand"><span className="brand-dot" /><span>Admin Dashboard</span></div>
      </header>

      <section className="admin-card">
        <h2>สร้างห้องใหม่</h2>
        <p>แต่ละห้องเชื่อมบัญชี Spotify แยกกัน แชร์ลิงก์ <code>/r/&lt;id&gt;</code> ให้แขกได้ทันที</p>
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
        {error ? <p style={{ color: "var(--danger)", marginTop: 8 }}>{error}</p> : null}
        {message ? <p className="pill ok" style={{ marginTop: 8, display: "inline-flex" }}>{message}</p> : null}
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
                  <div className="room-name">{r.name}</div>
                  <div className="room-id">ID: <code>{r.id}</code> · {new Date(r.createdAt).toLocaleString()}</div>
                </div>
                <span className={`pill ${r.connected ? "ok" : "warn"}`}>
                  {r.connected ? "✓ Connected" : "Not connected"}
                </span>
                <a className="btn" href={`/admin/${r.id}`}>จัดการ</a>
                <a className="btn" href={`/r/${r.id}`} target="_blank" rel="noreferrer">เปิดห้อง ↗</a>
                <button className="btn danger" onClick={() => deleteRoom(r.id, r.name)} disabled={busy}>ลบ</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
