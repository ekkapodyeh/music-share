"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { NowPlayingCard, QueueList, usePlayback } from "@/components/Playback";
import { SearchPanel, type SearchTrack } from "@/components/SearchPanel";
import { HostControls } from "@/components/HostControls";

type Toast = { kind: "success" | "error" | "info"; text: string } | null;

export function RequestUI({ roomId, roomName }: { roomId: string; roomName: string }) {
  const queueUrl = `/api/rooms/${roomId}/queue`;
  const recentUrl = `/api/rooms/${roomId}/recently-played`;
  const gateUrl = `/r/${roomId}`;
  const playback = usePlayback(queueUrl, gateUrl, 6000);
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
      const res = await fetch(queueUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uri: track.uri })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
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

  const searchUrl = useCallback(
    (q: string) => `/api/rooms/${roomId}/search?q=${encodeURIComponent(q)}`,
    [roomId]
  );

  return (
    <div className="container container-wide">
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

      <div className="request-grid">
        <div className="col-left">
          <SearchPanel
            searchUrl={searchUrl}
            recentUrl={recentUrl}
            onAdd={addToQueue}
            pendingId={pendingId}
            redirectOn401={gateUrl}
          />
        </div>
        <aside className="col-right">
          <NowPlayingCard state={playback} />
          <HostControls
            roomId={roomId}
            isPlaying={!!playback?.is_playing}
            currentArtists={playback?.current?.artists}
          />
          <QueueList state={playback} />
        </aside>
      </div>

      {toast ? <div className={`toast ${toast.kind}`}>{toast.text}</div> : null}

      <footer className="app-footer">Spotdeeploy · Powered by Spotify · Room {roomId}</footer>
    </div>
  );
}
