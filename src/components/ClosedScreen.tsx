import type { RoomOpenStatus } from "@/lib/rooms";

export function ClosedScreen({ roomName, status }: { roomName: string; status: RoomOpenStatus }) {
  const reason =
    status.reason === "manually_closed" ? "ระบบขอเพลงถูกปิดไว้" : "หมดเวลาทำการ";

  const hasHours = status.opensAt || status.closesAt;
  const hours =
    status.opensAt && status.closesAt
      ? `${status.opensAt} – ${status.closesAt}`
      : status.opensAt
        ? `เปิดเวลา ${status.opensAt}`
        : status.closesAt
          ? `ปิดเวลา ${status.closesAt}`
          : null;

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
          ห้อง <strong>{roomName}</strong> ปิดรับคำขอเพลงในตอนนี้
        </p>
        {hasHours && status.reason === "out_of_hours" ? (
          <p className="hero-note">เวลาทำการรายวัน: {hours}</p>
        ) : null}
      </section>
    </div>
  );
}
