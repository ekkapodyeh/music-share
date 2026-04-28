"use client";

import { useEffect, useRef, useState } from "react";
import { NowPlayingCard, QueueList, usePlayback } from "@/components/Playback";
import { SearchPanel, type SearchTrack } from "@/components/SearchPanel";

type Toast = { kind: "success" | "error" | "info"; text: string } | null;

export function RequestUI() {
  const playback = usePlayback(6000);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function showToast(t: NonNullable<Toast>) {
    setToast(t);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  async function addToQueue(track: SearchTrack) {
    setPendingId(track.id);
    try {
      const res = await fetch("/api/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uri: track.uri })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401) {
          window.location.href = "/";
          return;
        }
        showToast({ kind: "error", text: json.error ?? `Failed (${res.status})` });
        return;
      }
      showToast({ kind: "success", text: `เพิ่ม "${track.name}" เข้าคิว Spotify แล้ว ✓` });
    } catch {
      showToast({ kind: "error", text: "Network error" });
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="container container-wide">
      <header className="topbar">
        <div className="brand">
          <span className="brand-dot" />
          <span>Song Request</span>
        </div>
        <a href="/admin" className="pill">Host</a>
      </header>

      <div className="request-grid">
        <div className="col-left">
          <SearchPanel onAdd={addToQueue} pendingId={pendingId} />
        </div>
        <aside className="col-right">
          <NowPlayingCard state={playback} />
          <QueueList state={playback} />
        </aside>
      </div>

      {toast ? <div className={`toast ${toast.kind}`}>{toast.text}</div> : null}

      <footer className="app-footer">Powered by Spotify</footer>
    </div>
  );
}
