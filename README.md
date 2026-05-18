# 🎵 Song Request — Multi-Room

Web app กลางสำหรับขอเพลง — admin สร้างห้องได้ไม่จำกัด แต่ละห้องเชื่อม Spotify ของตัวเอง แชร์ลิงก์ห้องให้แขก ค้นหา + เพิ่มเข้าคิว Spotify ของห้องนั้นได้ทันที

## โครงสร้าง URL

| URL | ใคร | ทำอะไร |
|---|---|---|
| `/admin` | Admin | Login + สร้าง/ลบ/ดูรายการห้อง |
| `/admin/<roomId>` | Admin | จัดการห้องนั้น — Connect/Disconnect Spotify |
| `/r/<roomId>` | แขก | Gate page — ตรวจสอบการเชื่อม Spotify |
| `/r/<roomId>/request` | แขก | ค้นหา + เพิ่มเข้าคิว + ดูเพลงปัจจุบัน + คิว |

## Storage

ใช้ **Vercel KV** (Upstash Redis) — ข้อมูลที่เก็บ:
- `room:<id>` — metadata ของห้อง (ชื่อ, createdAt)
- `room:<id>:tokens` — Spotify tokens ของห้องนั้น
- `rooms:index` — set ของ room IDs

## ติดตั้งบน Vercel

### 1. สร้าง KV / Upstash Redis ใน Vercel
- Vercel project → **Storage** → **Create Database** → **Marketplace** → เลือก **Upstash Redis** → Free plan
- Connect to project → Vercel จะ auto-inject env vars (`KV_REST_API_URL`, `KV_REST_API_TOKEN` เพื่อ compat กับ `@vercel/kv`)

### 2. ตั้ง environment variables (Production + Preview + Development)

```env
SPOTIFY_CLIENT_ID=...
SPOTIFY_CLIENT_SECRET=...
SPOTIFY_REDIRECT_URI=https://<your-app>.vercel.app/api/auth/callback
SESSION_SECRET=<openssl rand -hex 32>
ADMIN_PASSWORD=<your password>
```

KV env vars ถูก inject อัตโนมัติเมื่อ connect Upstash จากขั้นตอน 1

### 3. ที่ Spotify Dashboard
- App → Settings → **Redirect URIs** → Add: `https://<your-app>.vercel.app/api/auth/callback`
- User Management → เพิ่ม email ของบัญชี Spotify ที่จะ login (ไม่เกิน 25 บัญชี ใน Development Mode)

### 4. Deploy แล้วใช้งาน
1. ไป `/admin` → ใส่ ADMIN_PASSWORD
2. กรอกชื่อห้อง → กด **สร้างห้อง** → ได้ room ID
3. กด **จัดการ** → กด **Connect Spotify** → OAuth → กลับมา
4. แชร์ `https://<your-app>.vercel.app/r/<roomId>` ให้แขก

## ใช้งาน local dev

```bash
npm install
cp .env.local.example .env.local
```

`.env.local`:
```env
SPOTIFY_CLIENT_ID=...
SPOTIFY_CLIENT_SECRET=...
SPOTIFY_REDIRECT_URI=http://127.0.0.1:3000/api/auth/callback
SESSION_SECRET=...
ADMIN_PASSWORD=123456

# จาก Upstash dashboard หรือ Vercel KV (ถ้าใช้ผ่าน Vercel CLI sync)
KV_REST_API_URL=https://...
KV_REST_API_TOKEN=...
```

```bash
npm run dev
```

→ <http://127.0.0.1:3000/admin>

## ข้อจำกัด Spotify ที่ต้องรู้

- **Premium เท่านั้น** เพิ่มเข้าคิวได้ (Free ใช้ search ได้ แต่ POST queue จะ 403)
- **Active device ต้องมี** — เปิด Spotify เล่นเพลงค้างไว้บนเครื่องไหนก็ได้
- **Development Mode**: 25 user/app — ขอ Extended Quota ได้ที่ dashboard
- **redirect_uri ต้องเป๊ะ** กับที่ register ใน Spotify dashboard

## Stack

- Next.js 14 (App Router) + TypeScript
- `@vercel/kv` (Upstash Redis) สำหรับ storage
- Spotify Web API (OAuth Authorization Code + auto-refresh)
# Music
