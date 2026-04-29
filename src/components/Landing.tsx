"use client";

import { useEffect, useState } from "react";

type Status = {
  admin: boolean;
  configured: boolean;
  connected: boolean;
  profile?: { id: string; display_name: string; product: string | null } | null;
  room: { id: string; name: string };
};

export function Landing({ roomId, roomName }: { roomId: string; roomName: string }) {
  const [status, setStatus] = useState<Status | null>(null);

  async function refresh() {
    try {
      const res = await fetch(`/api/rooms/${roomId}/auth/status`, { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as Status;
      setStatus(json);
      // No auto-redirect — user clicks "เข้าหน้าค้นหาเพลง" button to go.
      // Avoids redirect loops if /api/queue happens to 401 momentarily.
    } catch {}
  }

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 5000);
    const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  return (
    <div className="container">
      <header className="topbar">
        <div className="brand">
          <span className="brand-dot" />
          <div className="brand-text">
            <span className="brand-name"><span className="brand-name-accent">Spot</span>deeploy</span>
            <span className="brand-sub">{roomName}</span>
          </div>
        </div>
        <a href="/admin" className="pill">Admin</a>
      </header>

      <section className="hero">
        <div className="hero-icon" aria-hidden>
          <svg viewBox="0 0 168 168" width="72" height="72">
            <circle cx="84" cy="84" r="84" fill="#1DB954" />
            <path fill="#0a0a0a" d="M122.4 121.5c-1.6 2.6-5 3.4-7.6 1.8-20.8-12.7-47-15.6-77.9-8.5-3 .7-6-1.2-6.7-4.2-.7-3 1.2-6 4.2-6.7 33.8-7.7 62.8-4.4 86.2 9.9 2.6 1.6 3.4 5 1.8 7.7zm10.3-23c-2 3.2-6.2 4.2-9.4 2.2-23.8-14.6-60-18.9-88.1-10.3-3.6 1.1-7.4-.9-8.5-4.5-1.1-3.6.9-7.4 4.5-8.5 32.1-9.7 72-5 99.4 11.7 3.2 2 4.2 6.2 2.1 9.4zm.9-23.9C105.1 57.3 56.7 55.6 30 63.7c-4.3 1.3-8.9-1.1-10.2-5.5-1.3-4.3 1.1-8.9 5.5-10.2C56 38.7 109.2 40.7 141.5 60c3.9 2.3 5.2 7.4 2.9 11.3-2.3 3.9-7.4 5.2-11.3 2.9z" />
          </svg>
        </div>
        <h1 className="hero-title">{roomName}</h1>
        <p className="hero-sub">
          ห้องนี้ใช้บัญชี Spotify ของเจ้าของห้องเปิดเพลง — กำลังรอเชื่อมต่อ
        </p>

        {status === null ? (
          <div className="hero-status muted">กำลังตรวจสอบสถานะ…</div>
        ) : status.connected ? (
          <div className="hero-status">
            <span className="pill ok">
              ✓ Connected{status.profile ? ` as ${status.profile.display_name}` : ""}
            </span>
            <a href={`/r/${roomId}/request`} className="btn primary" style={{ marginTop: 16 }}>
              เข้าหน้าค้นหาเพลง
            </a>
          </div>
        ) : (
          <>
            <div className="hero-status">
              <span className="pill warn">ยังไม่ได้เชื่อมต่อ Spotify</span>
            </div>
            <div className="hero-actions">
              <a href={`/admin/${roomId}`} className="btn primary big">
                Connect Spotify (เจ้าของห้อง)
              </a>
              <p className="hero-note">
                เฉพาะแอดมินที่จะกดเชื่อมต่อ — เมื่อเชื่อมเสร็จระบบจะพาคุณเข้าหน้าขอเพลงอัตโนมัติ
              </p>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
