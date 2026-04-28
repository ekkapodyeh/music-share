import type { RoomOpenStatus } from "@/lib/rooms";

function fmtThai(ms?: number): string | null {
  if (!ms) return null;
  try {
    return new Date(ms).toLocaleString("th-TH", {
      dateStyle: "medium",
      timeStyle: "short"
    });
  } catch {
    return null;
  }
}

export function ClosedScreen({ roomName, status }: { roomName: string; status: RoomOpenStatus }) {
  const reason =
    status.reason === "before_opening"
      ? "ระบบยังไม่เปิดให้ขอเพลง"
      : status.reason === "manually_closed"
        ? "ระบบขอเพลงถูกปิดไว้"
        : "หมดเวลาทำการ";

  const opensAt = fmtThai(status.opensAt);
  const closesAt = fmtThai(status.closesAt);

  return (
    <div className="container">
      <header className="topbar">
        <div className="brand"><span className="brand-dot" /><span>{roomName}</span></div>
      </header>

      <section className="hero">
        <div className="hero-icon" aria-hidden style={{ filter: "none" }}>
          <span style={{ fontSize: 64 }}>🌙</span>
        </div>
        <h1 className="hero-title">{reason}</h1>
        <p className="hero-sub">
          ห้อง <strong>{roomName}</strong> ปิดรับคำขอเพลงแล้ว
          {status.reason === "after_closing" && closesAt
            ? ` ปิดเมื่อ ${closesAt}`
            : status.reason === "before_opening" && opensAt
              ? ` ระบบจะเปิดอีกครั้งเวลา ${opensAt}`
              : ""}
        </p>
        {status.opensAt && status.reason === "before_opening" ? (
          <p className="hero-note">เปิดอีกครั้งเวลา {opensAt}</p>
        ) : null}
      </section>
    </div>
  );
}
