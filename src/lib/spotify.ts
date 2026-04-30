import type { StoredTokens } from "./tokenStore";
import { getRoomTokens, setRoomTokens } from "./rooms";

const SPOTIFY_AUTH = "https://accounts.spotify.com";
const SPOTIFY_API = "https://api.spotify.com/v1";

export const SCOPES = [
  "user-read-playback-state",
  "user-read-currently-playing",
  "user-modify-playback-state"
].join(" ");

export function isSpotifyConfigured(): boolean {
  return Boolean(
    process.env.SPOTIFY_CLIENT_ID &&
      process.env.SPOTIFY_CLIENT_SECRET &&
      process.env.SPOTIFY_REDIRECT_URI
  );
}

export function env() {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  const redirectUri = process.env.SPOTIFY_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error(
      "Missing Spotify env: set SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SPOTIFY_REDIRECT_URI"
    );
  }
  return { clientId, clientSecret, redirectUri };
}

export function buildAuthorizeUrl(state: string): string {
  const { clientId, redirectUri } = env();
  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    scope: SCOPES,
    redirect_uri: redirectUri,
    state,
    show_dialog: "true"
  });
  return `${SPOTIFY_AUTH}/authorize?${params.toString()}`;
}

function basicAuthHeader(): string {
  const { clientId, clientSecret } = env();
  return "Basic " + Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
}

export async function exchangeCodeForTokens(code: string): Promise<StoredTokens> {
  const { redirectUri } = env();
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri
  });
  const res = await fetch(`${SPOTIFY_AUTH}/api/token`, {
    method: "POST",
    headers: {
      Authorization: basicAuthHeader(),
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body
  });
  if (!res.ok) throw new Error(`Token exchange failed: ${res.status} ${await res.text()}`);
  const json = (await res.json()) as {
    access_token: string;
    refresh_token: string;
    expires_in: number;
    scope: string;
    token_type: string;
  };
  return {
    access_token: json.access_token,
    refresh_token: json.refresh_token,
    expires_at: Date.now() + json.expires_in * 1000,
    scope: json.scope,
    token_type: json.token_type
  };
}

async function refreshAccessToken(refreshToken: string): Promise<StoredTokens> {
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: refreshToken
  });
  const res = await fetch(`${SPOTIFY_AUTH}/api/token`, {
    method: "POST",
    headers: {
      Authorization: basicAuthHeader(),
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body
  });
  if (!res.ok) throw new Error(`Token refresh failed: ${res.status} ${await res.text()}`);
  const json = (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in: number;
    scope: string;
    token_type: string;
  };
  return {
    access_token: json.access_token,
    refresh_token: json.refresh_token ?? refreshToken,
    expires_at: Date.now() + json.expires_in * 1000,
    scope: json.scope,
    token_type: json.token_type
  };
}

// Refresh well before Spotify's hard expiry so we don't race the boundary.
const REFRESH_BUFFER_MS = 5 * 60_000; // 5 minutes

async function getValidAccessTokenForRoom(
  roomId: string,
  forceRefresh = false
): Promise<string | null> {
  const tokens = await getRoomTokens(roomId);
  if (!tokens) return null;
  if (
    !forceRefresh &&
    tokens.access_token &&
    tokens.expires_at - Date.now() > REFRESH_BUFFER_MS
  ) {
    return tokens.access_token;
  }
  try {
    const refreshed = await refreshAccessToken(tokens.refresh_token);
    await setRoomTokens(roomId, refreshed);
    return refreshed.access_token;
  } catch {
    // Refresh failed — return null so caller surfaces a clean 401 instead
    // of a 500 that breaks the UI.
    return null;
  }
}

export type SpotifyResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: string };

async function callSpotify<T>(
  roomId: string,
  pathAndQuery: string,
  init: RequestInit | undefined,
  forceRefresh: boolean
): Promise<SpotifyResult<T>> {
  const token = await getValidAccessTokenForRoom(roomId, forceRefresh);
  if (!token) return { ok: false, status: 401, error: "Room is not connected to Spotify" };

  const url = pathAndQuery.startsWith("http") ? pathAndQuery : `${SPOTIFY_API}${pathAndQuery}`;
  const res = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init?.headers ?? {}) }
  });

  if (res.status === 204) return { ok: true, status: 204, data: undefined as unknown as T };

  const text = await res.text();
  const data = text ? safeJson(text) : undefined;
  if (!res.ok) {
    const message =
      (data && typeof data === "object" && data !== null && "error" in data
        ? readSpotifyErrorMessage(data)
        : null) ?? text ?? `HTTP ${res.status}`;
    return { ok: false, status: res.status, error: message };
  }
  return { ok: true, status: res.status, data: data as T };
}

export async function spotifyApi<T>(
  roomId: string,
  pathAndQuery: string,
  init?: RequestInit
): Promise<SpotifyResult<T>> {
  const first = await callSpotify<T>(roomId, pathAndQuery, init, false);
  // If Spotify itself rejects with 401 ("access token expired" or similar),
  // the cached token outlived its real lifetime — force a refresh and try
  // once more before giving up.
  if (!first.ok && first.status === 401) {
    return await callSpotify<T>(roomId, pathAndQuery, init, true);
  }
  return first;
}

function safeJson(text: string): unknown {
  try { return JSON.parse(text); } catch { return undefined; }
}

function readSpotifyErrorMessage(obj: unknown): string | null {
  if (typeof obj !== "object" || obj === null) return null;
  const err = (obj as { error?: unknown }).error;
  if (typeof err === "string") return err;
  if (typeof err === "object" && err !== null && "message" in err) {
    const m = (err as { message?: unknown }).message;
    if (typeof m === "string") return m;
  }
  return null;
}
