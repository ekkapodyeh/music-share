"use client";

import { useState } from "react";

type Props = {
  roomId: string;
  isPlaying: boolean;
  onAction?: () => void;
};

export function HostControls({ roomId, isPlaying, onAction }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      setTimeout(() => setError(null), 3000);
    }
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
