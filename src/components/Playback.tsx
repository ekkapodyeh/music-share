"use client";

import { useEffect, useRef, useState } from "react";

export type PlaybackTrack = {
  id: string;
  uri: string;
  name: string;
  artists: string;
  album: string;
  image: string | null;
  duration_ms: number;
  source?: "manual" | "auto";
};

export type PlaybackState = {
  is_playing: boolean;
  progress_ms: number;
  current: PlaybackTrack | null;
  queue: PlaybackTrack[];
};

type PlaybackResponse = PlaybackState | { error: string };

export function usePlayback(queueUrl: string, _redirectOn401: string, intervalMs = 6000): PlaybackState | null {
  void _redirectOn401; // kept for API compatibility — no longer used
  const [state, setState] = useState<PlaybackState | null>(null);
  const aborter = useRef<AbortController | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function tick() {
      aborter.current?.abort();
      const ac = new AbortController();
      aborter.current = ac;
      try {
        const res = await fetch(queueUrl, { cache: "no-store", signal: ac.signal });
        if (!res.ok) {
          // 401 (room disconnected) and other errors are surfaced as a
          // null state — host should reconnect Spotify on /admin/[id].
          // We deliberately do NOT redirect to avoid bouncing between
          // pages when the token briefly expires.
          return;
        }
        const json = (await res.json()) as PlaybackResponse;
        if (!cancelled && !("error" in json)) {
          setState(json);
        }
      } catch {
        // ignore aborts and transient errors
      }
    }
    tick();
    const id = setInterval(tick, intervalMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      clearInterval(id);
      aborter.current?.abort();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [queueUrl, intervalMs]);

  return state;
}

function fmtTime(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  const ss = (s % 60).toString().padStart(2, "0");
  return `${m}:${ss}`;
}

export function NowPlayingCard({ state }: { state: PlaybackState | null }) {
  if (!state || !state.current) {
    return (
      <div className="now-playing">
        <div className="np-art placeholder" />
        <div className="meta">
          <div className="title">{state ? "Nothing playing" : "Loading…"}</div>
          <div className="sub">
            {state ? "เปิด Spotify แล้วกด play เพื่อให้เครื่องของคุณกลายเป็น active device" : ""}
          </div>
        </div>
        <span className="badge idle">{state?.is_playing ? "playing" : "idle"}</span>
      </div>
    );
  }
  const t = state.current;
  const pct = t.duration_ms > 0 ? Math.min(100, (state.progress_ms / t.duration_ms) * 100) : 0;
  return (
    <div className="now-playing">
      {t.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="np-art" src={t.image} alt="" />
      ) : (
        <div className="np-art placeholder" />
      )}
      <div className="meta">
        <div className="title">{t.name}</div>
        <div className="sub">{t.artists}</div>
        <div className="progress" aria-hidden>
          <div className="progress-bar" style={{ width: `${pct}%` }} />
        </div>
        <div className="progress-times">
          <span>{fmtTime(state.progress_ms)}</span>
          <span>{fmtTime(t.duration_ms)}</span>
        </div>
      </div>
      <span className={`badge ${state.is_playing ? "" : "idle"}`}>
        {state.is_playing ? "now playing" : "paused"}
      </span>
    </div>
  );
}

function QueueGroup({ tracks, label, icon }: { tracks: PlaybackTrack[]; label: string; icon: string }) {
  if (tracks.length === 0) return null;
  return (
    <div className="queue-group">
      <div className="queue-group-header">
        <span className="queue-group-icon" aria-hidden>{icon}</span>
        <span className="queue-group-label">{label}</span>
        <span className="queue-count">{tracks.length}</span>
      </div>
      <ol className="queue-list">
        {tracks.map((t, idx) => (
          <li className="queue-item" key={`${t.id}-${idx}`}>
            <span className="queue-pos">{idx + 1}</span>
            {t.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={t.image} alt="" />
            ) : (
              <div style={{ width: 40, height: 40, background: "#222", borderRadius: 4 }} />
            )}
            <div className="meta">
              <div className="title">{t.name}</div>
              <div className="sub">{t.artists}</div>
            </div>
            <span className="duration">{fmtTime(t.duration_ms)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function QueueList({ state }: { state: PlaybackState | null }) {
  if (!state) return null;
  const manualQueue = state.queue.filter((t) => t.source !== "auto");
  const autoQueue = state.queue.filter((t) => t.source === "auto");
  if (state.queue.length === 0) {
    return (
      <section className="queue">
        <div className="queue-header">
          <h2>คิวเพลง</h2>
          <span className="queue-count">0</span>
        </div>
        <div className="empty queue-empty">
          ยังไม่มีเพลงในคิว — ลองค้นหาแล้วเพิ่มเพลงด้านล่าง
        </div>
      </section>
    );
  }
  return (
    <section className="queue">
      <div className="queue-header">
        <h2>คิวเพลง</h2>
        <span className="queue-count">{state.queue.length}</span>
      </div>
      <QueueGroup tracks={manualQueue} label="เพลงที่เลือก" icon="🎵" />
      <QueueGroup tracks={autoQueue} label="Spotify auto" icon="🤖" />
    </section>
  );
}
