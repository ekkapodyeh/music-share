"use client";

import { useEffect, useState } from "react";

type Status = {
  admin: boolean;
  connected: boolean;
  profile?: { id: string; display_name: string; product: string | null } | null;
  error?: string;
};

export function Landing() {
  const [status, setStatus] = useState<Status | null>(null);

  async function refresh() {
    try {
      const res = await fetch("/api/auth/status", { cache: "no-store" });
      const json = (await res.json()) as Status;
      setStatus(json);
      if (json.connected && json.profile) {
        window.location.href = "/request";
      }
    } catch {
      // ignore transient
    }
  }

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 5000);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return (
    <div className="container">
      <header className="topbar">
        <div className="brand">
          <span className="brand-dot" />
          <span>Song Request</span>
        </div>
        <a href="/admin" className="pill">Host</a>
      </header>

      <section className="hero">
        <div className="hero-icon" aria-hidden>
          <svg viewBox="0 0 168 168" width="72" height="72">
            <circle cx="84" cy="84" r="84" fill="#1DB954" />
            <path
              fill="#0a0a0a"
              d="M122.4 121.5c-1.6 2.6-5 3.4-7.6 1.8-20.8-12.7-47-15.6-77.9-8.5-3 .7-6-1.2-6.7-4.2-.7-3 1.2-6 4.2-6.7 33.8-7.7 62.8-4.4 86.2 9.9 2.6 1.6 3.4 5 1.8 7.7zm10.3-23c-2 3.2-6.2 4.2-9.4 2.2-23.8-14.6-60-18.9-88.1-10.3-3.6 1.1-7.4-.9-8.5-4.5-1.1-3.6.9-7.4 4.5-8.5 32.1-9.7 72-5 99.4 11.7 3.2 2 4.2 6.2 2.1 9.4zm.9-23.9C105.1 57.3 56.7 55.6 30 63.7c-4.3 1.3-8.9-1.1-10.2-5.5-1.3-4.3 1.1-8.9 5.5-10.2C56 38.7 109.2 40.7 141.5 60c3.9 2.3 5.2 7.4 2.9 11.3-2.3 3.9-7.4 5.2-11.3 2.9z"
            />
          </svg>
        </div>
        <h1 className="hero-title">เชื่อมต่อ Spotify ก่อนเริ่ม</h1>
        <p className="hero-sub">
          ระบบนี้ใช้บัญชี Spotify ของเจ้าของห้อง/งาน เพื่อเปิดให้ทุกคนค้นหาเพลงและเพิ่มเข้าคิวได้ทันที
        </p>

        {status === null ? (
          <div className="hero-status muted">กำลังตรวจสอบสถานะ…</div>
        ) : status.connected && status.profile ? (
          <div className="hero-status">
            <span className="pill ok">✓ Connected as {status.profile.display_name}</span>
            <a href="/request" className="btn primary" style={{ marginTop: 16 }}>
              เข้าหน้าค้นหาเพลง
            </a>
          </div>
        ) : (
          <>
            <div className="hero-status">
              <span className="pill warn">ยังไม่ได้เชื่อมต่อ Spotify</span>
            </div>
            <div className="hero-actions">
              <a href="/admin" className="btn primary big">
                Connect Spotify
              </a>
              <p className="hero-note">
                เจ้าของห้องเท่านั้นที่ทำการเชื่อมต่อ — ผู้เข้าร่วมงานรอที่หน้านี้สักครู่
                เมื่อเชื่อมต่อแล้วระบบจะพาคุณเข้าหน้าขอเพลงอัตโนมัติ
              </p>
            </div>
          </>
        )}

        <div className="hero-checks">
          <div className="check">
            <span className="check-num">1</span>
            <div>
              <div className="check-title">บัญชี Spotify Premium</div>
              <div className="check-sub">จำเป็นสำหรับเพิ่มเพลงเข้าคิว</div>
            </div>
          </div>
          <div className="check">
            <span className="check-num">2</span>
            <div>
              <div className="check-title">เปิด Spotify เล่นเพลงค้างไว้</div>
              <div className="check-sub">เพื่อให้มี active device</div>
            </div>
          </div>
          <div className="check">
            <span className="check-num">3</span>
            <div>
              <div className="check-title">แชร์ลิงก์นี้ให้ผู้ร่วมงาน</div>
              <div className="check-sub">ทุกคนใช้ได้โดยไม่ต้องล็อกอิน Spotify</div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
