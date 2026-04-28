import { promises as fs } from "node:fs";
import path from "node:path";

export type StoredTokens = {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  scope: string;
  token_type: string;
};

const TOKENS_PATH = path.join(process.cwd(), "tokens.json");

let cache: StoredTokens | null | undefined = undefined;

function fromEnv(): StoredTokens | null {
  const refresh = process.env.SPOTIFY_REFRESH_TOKEN;
  if (!refresh) return null;
  return {
    access_token: "",
    refresh_token: refresh,
    expires_at: 0, // forces a refresh on first use
    scope: process.env.SPOTIFY_SCOPE ?? "",
    token_type: "Bearer"
  };
}

function isFsUnwritable(code: string | undefined): boolean {
  return code === "EROFS" || code === "EACCES" || code === "EPERM";
}

export async function readTokens(): Promise<StoredTokens | null> {
  if (cache !== undefined) return cache;
  try {
    const raw = await fs.readFile(TOKENS_PATH, "utf8");
    cache = JSON.parse(raw) as StoredTokens;
    return cache;
  } catch (err: unknown) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code !== "ENOENT" && !isFsUnwritable(code)) throw err;
  }
  cache = fromEnv();
  return cache;
}

export async function writeTokens(tokens: StoredTokens): Promise<void> {
  cache = tokens;
  try {
    await fs.writeFile(TOKENS_PATH, JSON.stringify(tokens, null, 2), "utf8");
  } catch (err: unknown) {
    const code = (err as NodeJS.ErrnoException).code;
    if (isFsUnwritable(code)) {
      // Serverless / read-only filesystem (e.g. Vercel /var/task) — keep
      // tokens in memory only. The host should copy the refresh_token into
      // SPOTIFY_REFRESH_TOKEN env var to survive cold starts.
      console.warn(`[tokenStore] Filesystem not writable (${code}); tokens kept in memory only`);
      return;
    }
    throw err;
  }
}

export async function clearTokens(): Promise<void> {
  cache = null;
  try {
    await fs.unlink(TOKENS_PATH);
  } catch (err: unknown) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code !== "ENOENT" && !isFsUnwritable(code)) throw err;
  }
}
