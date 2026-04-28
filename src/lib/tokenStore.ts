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

export async function readTokens(): Promise<StoredTokens | null> {
  if (cache !== undefined) return cache;
  try {
    const raw = await fs.readFile(TOKENS_PATH, "utf8");
    cache = JSON.parse(raw) as StoredTokens;
    return cache;
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      cache = null;
      return null;
    }
    throw err;
  }
}

export async function writeTokens(tokens: StoredTokens): Promise<void> {
  cache = tokens;
  await fs.writeFile(TOKENS_PATH, JSON.stringify(tokens, null, 2), "utf8");
}

export async function clearTokens(): Promise<void> {
  cache = null;
  try {
    await fs.unlink(TOKENS_PATH);
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
  }
}
