"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export type SearchTrack = {
  id: string;
  uri: string;
  name: string;
  artists: string;
  album: string;
  image: string | null;
  image_lg: string | null;
  duration_ms: number;
  explicit: boolean;
  popularity: number;
  preview_url: string | null;
};

type Props = {
  searchUrl: (q: string) => string;
  recentUrl?: string;
  onAdd: (t: SearchTrack) => Promise<void> | void;
  pendingId: string | null;
  redirectOn401: string;
};

function fmtTime(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  const ss = (s % 60).toString().padStart(2, "0");
  return `${m}:${ss}`;
}

export function SearchPanel({ searchUrl, recentUrl, onAdd, pendingId, redirectOn401 }: Props) {
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [items, setItems] = useState<SearchTrack[]>([]);
  const [recent, setRecent] = useState<SearchTrack[]>([]);
  const [recentLoading, setRecentLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [previewId, setPreviewId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  function stopPreview() {
    audioRef.current?.pause();
    audioRef.current = null;
    setPreviewId(null);
  }

  function togglePreview(t: SearchTrack) {
    if (!t.preview_url) return;
    if (previewId === t.id) { stopPreview(); return; }
    audioRef.current?.pause();
    const audio = new Audio(t.preview_url);
    audio.volume = 0.7;
    audio.play().catch(() => stopPreview());
    audio.addEventListener("ended", stopPreview);
    audio.addEventListener("error", stopPreview);
    audioRef.current = audio;
    setPreviewId(t.id);
  }

  useEffect(() => () => stopPreview(), []);

  useEffect(() => {
    if (!recentUrl) return;
    let cancelled = false;
    setRecentLoading(true);
    fetch(recentUrl, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (cancelled || !j?.items) return;
        setRecent(j.items as SearchTrack[]);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setRecentLoading(false);
      });
    return () => { cancelled = true; };
  }, [recentUrl]);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(id);
  }, [query]);

  useEffect(() => {
    let cancelled = false;
    const ac = new AbortController();
    if (!debounced) {
      setItems([]);
      setLoading(false);
      setError(null);
      return () => ac.abort();
    }
    setLoading(true);
    (async () => {
      try {
        const res = await fetch(searchUrl(debounced), { signal: ac.signal });
        if (!res.ok) {
          if (res.status === 401) { window.location.href = redirectOn401; return; }
          const j = await res.json().catch(() => ({}));
          if (!cancelled) setError(j.error ?? `Search failed (${res.status})`);
          if (!cancelled) setItems([]);
          return;
        }
        const json = await res.json();
        if (!cancelled) {
          setItems(json.items as SearchTrack[]);
          setError(null);
        }
      } catch (err) {
        if ((err as { name?: string }).name === "AbortError") return;
        if (!cancelled) setError("Network error");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; ac.abort(); };
  }, [debounced, searchUrl, redirectOn401]);

  const top = items[0] ?? null;
  const rest = useMemo(() => items.slice(1), [items]);

  return (
    <section className="search-section">
      <div className="search-bar">
        <span className="search-icon" aria-hidden>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="7" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </span>
        <input
          ref={inputRef}
          type="search"
          inputMode="search"
          autoComplete="off"
          placeholder="ค้นหาเพลง ศิลปิน หรืออัลบัม"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search Spotify"
        />
        {query ? (
          <button type="button" className="search-clear" aria-label="Clear search"
            onClick={() => { setQuery(""); inputRef.current?.focus(); }}>×</button>
        ) : null}
      </div>

      {error ? <div className="empty error-state">{error}</div> : null}

      {!debounced ? (
        recent.length > 0 ? (
          <div className="songs-section" style={{ marginTop: 16 }}>
            <h3 className="section-label">🕒 ฟังล่าสุด</h3>
            <div className="songs-list">
              {recent.map((t, idx) => (
                <div className={`song-row ${previewId === t.id ? "song-playing" : ""}`} key={`recent-${t.id}`}>
                  <div className="song-index">
                    <span className="song-num">{idx + 1}</span>
                    {t.preview_url ? (
                      <button className="song-play" onClick={() => togglePreview(t)}
                        aria-label={previewId === t.id ? "Pause" : "Preview"}>
                        {previewId === t.id ? "⏸" : "▶"}
                      </button>
                    ) : null}
                  </div>
                  {t.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="song-art" src={t.image} alt="" />
                  ) : (
                    <div className="song-art placeholder" />
                  )}
                  <div className="song-meta">
                    <div className="song-title">
                      {t.name}
                      {t.explicit ? <span className="exp">E</span> : null}
                    </div>
                    <div className="song-sub">{t.artists}</div>
                  </div>
                  <div className="song-album">{t.album}</div>
                  <div className="song-duration">{fmtTime(t.duration_ms)}</div>
                  <button className="btn add-btn" disabled={pendingId === t.id} onClick={() => onAdd(t)}
                    aria-label="Add to queue">
                    {pendingId === t.id ? "…" : "+ Add"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : recentLoading ? (
          <SearchSkeleton />
        ) : (
          <div className="empty hint-state">เริ่มพิมพ์ชื่อเพลงหรือศิลปินเพื่อค้นหาทันที</div>
        )
      ) : loading && items.length === 0 ? (
        <SearchSkeleton />
      ) : items.length === 0 && !loading ? (
        <div className="empty">ไม่พบ &quot;{debounced}&quot; — ลองใช้คำค้นอื่น</div>
      ) : (
        <>
          {top ? (
            <div className="top-section">
              <h3 className="section-label">Top result</h3>
              <article className="top-card">
                {top.image_lg ?? top.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="top-art" src={top.image_lg ?? top.image ?? ""} alt="" />
                ) : (
                  <div className="top-art placeholder" />
                )}
                <div className="top-meta">
                  <h4 className="top-title">{top.name}</h4>
                  <div className="top-sub">
                    <span className="kind">Song</span>
                    <span className="dot">·</span>
                    <span>{top.artists}</span>
                  </div>
                  <div className="top-actions">
                    <button className="btn primary" disabled={pendingId === top.id} onClick={() => onAdd(top)}>
                      {pendingId === top.id ? "Adding…" : "Add to queue"}
                    </button>
                    {top.preview_url ? (
                      <button className={`icon-btn ${previewId === top.id ? "playing" : ""}`}
                        onClick={() => togglePreview(top)} aria-label="Preview 30 seconds">
                        {previewId === top.id ? "⏸" : "▶"}
                      </button>
                    ) : null}
                  </div>
                </div>
              </article>
            </div>
          ) : null}

          {rest.length > 0 ? (
            <div className="songs-section">
              <h3 className="section-label">Songs</h3>
              <div className="songs-list">
                {rest.map((t, idx) => (
                  <div className={`song-row ${previewId === t.id ? "song-playing" : ""}`} key={t.id}>
                    <div className="song-index">
                      <span className="song-num">{idx + 2}</span>
                      {t.preview_url ? (
                        <button className="song-play" onClick={() => togglePreview(t)}
                          aria-label={previewId === t.id ? "Pause" : "Preview"}>
                          {previewId === t.id ? "⏸" : "▶"}
                        </button>
                      ) : null}
                    </div>
                    {t.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img className="song-art" src={t.image} alt="" />
                    ) : (
                      <div className="song-art placeholder" />
                    )}
                    <div className="song-meta">
                      <div className="song-title">
                        {t.name}
                        {t.explicit ? <span className="exp">E</span> : null}
                      </div>
                      <div className="song-sub">{t.artists}</div>
                    </div>
                    <div className="song-album">{t.album}</div>
                    <div className="song-duration">{fmtTime(t.duration_ms)}</div>
                    <button className="btn add-btn" disabled={pendingId === t.id} onClick={() => onAdd(t)}
                      aria-label="Add to queue">
                      {pendingId === t.id ? "…" : "+ Add"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

function SearchSkeleton() {
  return (
    <div className="songs-list skeleton">
      {Array.from({ length: 6 }).map((_, i) => (
        <div className="song-row skeleton-row" key={i}>
          <div className="song-index"><span className="song-num">{i + 1}</span></div>
          <div className="song-art placeholder" />
          <div className="song-meta">
            <div className="skeleton-line w-60" />
            <div className="skeleton-line w-40" />
          </div>
          <div className="song-album"><div className="skeleton-line w-50" /></div>
          <div className="song-duration"><div className="skeleton-line w-30" /></div>
        </div>
      ))}
    </div>
  );
}
