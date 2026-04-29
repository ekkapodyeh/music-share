import { kv } from "@vercel/kv";
import { randomBytes } from "node:crypto";
import type { StoredTokens } from "./tokenStore";

export function isKvConfigured(): boolean {
  return Boolean(
    (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) ||
      (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN)
  );
}

export type Room = {
  id: string;
  name: string;
  createdAt: number;
};

export type RoomPublic = Room;

export function toRoomPublic(r: Room): RoomPublic {
  return { id: r.id, name: r.name, createdAt: r.createdAt };
}

const ROOM_KEY = (id: string) => `room:${id}`;
const ROOM_TOKENS_KEY = (id: string) => `room:${id}:tokens`;
const ROOM_BLOCKLIST_KEY = (id: string) => `room:${id}:blocklist`;
const ROOMS_INDEX = "rooms:index";

const ID_ALPHABET = "abcdefghijkmnopqrstuvwxyz23456789"; // no 0/1/l/o to avoid confusion

export function generateRoomId(length = 6): string {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += ID_ALPHABET[bytes[i] % ID_ALPHABET.length];
  }
  return out;
}

export async function listRooms(): Promise<Room[]> {
  const ids = (await kv.smembers<string[]>(ROOMS_INDEX)) ?? [];
  if (ids.length === 0) return [];
  const rooms = await Promise.all(ids.map((id) => kv.get<Room>(ROOM_KEY(id))));
  return rooms
    .filter((r): r is Room => r !== null && r !== undefined)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function getRoom(id: string): Promise<Room | null> {
  return (await kv.get<Room>(ROOM_KEY(id))) ?? null;
}

export async function createRoom(name: string): Promise<Room> {
  const trimmed = name.trim().slice(0, 60);
  if (!trimmed) throw new Error("Room name is required");

  let id = generateRoomId();
  for (let i = 0; i < 5; i++) {
    const exists = await kv.get(ROOM_KEY(id));
    if (!exists) break;
    id = generateRoomId();
  }
  const room: Room = { id, name: trimmed, createdAt: Date.now() };
  await Promise.all([kv.set(ROOM_KEY(id), room), kv.sadd(ROOMS_INDEX, id)]);
  return room;
}

export async function deleteRoom(id: string): Promise<void> {
  await Promise.all([
    kv.del(ROOM_KEY(id)),
    kv.del(ROOM_TOKENS_KEY(id)),
    kv.del(ROOM_BLOCKLIST_KEY(id)),
    kv.srem(ROOMS_INDEX, id)
  ]);
}

export async function getBlockedArtists(id: string): Promise<string[]> {
  const items = (await kv.smembers<string[]>(ROOM_BLOCKLIST_KEY(id))) ?? [];
  return items.sort();
}

export async function addBlockedArtist(id: string, artist: string): Promise<void> {
  const norm = artist.trim().toLowerCase();
  if (!norm) throw new Error("Artist name required");
  if (norm.length > 100) throw new Error("Artist name too long");
  await kv.sadd(ROOM_BLOCKLIST_KEY(id), norm);
}

export async function removeBlockedArtist(id: string, artist: string): Promise<void> {
  await kv.srem(ROOM_BLOCKLIST_KEY(id), artist.trim().toLowerCase());
}

export async function getRoomTokens(id: string): Promise<StoredTokens | null> {
  return (await kv.get<StoredTokens>(ROOM_TOKENS_KEY(id))) ?? null;
}

export async function setRoomTokens(id: string, tokens: StoredTokens): Promise<void> {
  await kv.set(ROOM_TOKENS_KEY(id), tokens);
}

export async function clearRoomTokens(id: string): Promise<void> {
  await kv.del(ROOM_TOKENS_KEY(id));
}
