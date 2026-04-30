"use client";

import { useEffect, useState } from "react";

type Props = {
  roomId: string;
  isPlaying: boolean;
  currentArtists?: string;
  onAction?: () => void;
};

export function HostControls({ roomId, isPlaying, currentArtists, onAction }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [protectedList, setProtectedList] = useState<string[]>([]);

  useEffect(() => {
    fetch(`/api/rooms/${roomId}/blocklist`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setProtectedList([...(j?.artists ?? []), ...(j?.globalArtists ?? [])]))
      .catch(() => {});
  }, [roomId]);

  // Re-fetch when current track changes (so updates are picked up after admin
  // adds/removes a protected artist while a song plays)
  useEffect(() => {
    if (!currentArtists) return;
    fetch(`/api/rooms/${roomId}/blocklist`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setProtectedList([...(j?.artists ?? []), ...(j?.globalArtists ?? [])]))
      .catch(() => {});
  }, [roomId, currentArtists]);

  const currentLower = (currentArtists ?? "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
  const protectedHit = protectedList.find((p) => currentLower.includes(p));

  async function send(action: "next" | "previous" | "pause" | "play") {
    setBusy(action);
    setError(null);
    try {
      const res = await fetch(`/api/rooms/${roomId}/playback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error ?? `Failed (${res.status})`);
      } else {
        onAction?.();
      }
    } catch {
      setError("Network error");
    } finally {
      setBusy(null);
      setTimeout(() => setError(null), 3500);
    }
  }

  if (protectedHit) {
    return (
      <div className="host-controls protected">
        <span className="protected-icon" aria-hidden>🛡️</span>
        <span className="protected-msg">
          เพลงของ <strong>{protectedHit}</strong> ถูกคุ้มครอง — ปิดการควบคุมทั้งหมด
        </span>
      </div>
    );
  }

  return (
    <div className="host-controls">
      <button
        className="host-btn"
        title="Previous track"
        aria-label="Previous"
        disabled={busy !== null}
        onClick={() => send("previous")}
      >
        {busy === "previous" ? "…" : "⏮"}
      </button>
      <button
        className="host-btn host-btn-primary"
        title={isPlaying ? "Pause" : "Play"}
        aria-label={isPlaying ? "Pause" : "Play"}
        disabled={busy !== null}
        onClick={() => send(isPlaying ? "pause" : "play")}
      >
        {busy === "pause" || busy === "play" ? "…" : isPlaying ? "⏸" : "▶"}
      </button>
      <button
        className="host-btn"
        title="Next track"
        aria-label="Next"
        disabled={busy !== null}
        onClick={() => send("next")}
      >
        {busy === "next" ? "…" : "⏭"}
      </button>
      {error ? <span className="host-error">{error}</span> : null}
    </div>
  );
}
