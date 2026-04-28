# 🎵 Song Request

Web app กลางสำหรับขอเพลงในงาน/ปาร์ตี้/ร้าน — เจ้าของ (host) เชื่อม Spotify ของตัวเองครั้งเดียว แล้วใครก็ตามที่เปิดเว็บนี้สามารถ **ค้นหาเพลง** และ **เพิ่มเข้าคิว Spotify** ของ host ได้ทันที โดยไม่ต้องล็อกอิน Spotify เอง

> Built with Next.js (App Router) + TypeScript

## ข้อกำหนดของ Spotify ที่ต้องรู้ก่อน

- **Spotify Premium เท่านั้น** — endpoint `POST /me/player/queue` ใช้กับ Free ไม่ได้
- ต้องมี **active device** ตอนกด Add to queue → เปิด Spotify บนมือถือ/เครื่อง/Web Player แล้วเล่นสักเพลง
- ต้อง register app ที่ [developer.spotify.com](https://developer.spotify.com/dashboard) เพื่อขอ Client ID/Secret

## ติดตั้ง

```bash
cd spotify-request
npm install
cp .env.local.example .env.local
```

แก้ `.env.local`:

```env
SPOTIFY_CLIENT_ID=...
SPOTIFY_CLIENT_SECRET=...
SPOTIFY_REDIRECT_URI=http://127.0.0.1:3000/api/auth/callback
SESSION_SECRET=<openssl rand -hex 32>
ADMIN_PASSWORD=<รหัสผ่าน admin>
```

ที่ Spotify dashboard → app → **Edit Settings → Redirect URIs** ใส่:

```
http://127.0.0.1:3000/api/auth/callback
```

> Spotify ไม่ยอมรับ `localhost` แล้ว — ต้องใช้ `127.0.0.1` เท่านั้น

## รัน

```bash
npm run dev
```

เปิด <http://127.0.0.1:3000>

## โครงสร้างเส้นทาง

- `/` — **Gate page** ตรวจสอบการเชื่อม Spotify (poll ทุก 5s)
- `/admin` — Host login + Connect Spotify
- `/request` — Search + queue (auth-gated, redirect กลับ `/` ถ้าไม่เชื่อม)

## ใช้งาน

1. Host เข้า `/admin` → กรอก `ADMIN_PASSWORD` → กด **Connect Spotify**
2. เปิด Spotify เล่นเพลงค้างไว้ — เครื่องนั้นเป็น active device
3. แชร์ `/` ให้แขก — ค้นหาเพลง + กด Add to queue → เพลงเข้าคิว Spotify ของ host

## ฟีเจอร์ที่มี

- 🔐 OAuth 2.0 + auto-refresh token
- 🎵 Live debounced search (300ms)
- 📺 Now playing + queue ที่รอเล่น (poll ทุก 6s)
- ▶ Audio preview 30 วินาที
- ⭐ Top result card highlight
- 🎨 Spotify-style dark UI
- 🔄 Middleware redirect localhost → 127.0.0.1 (กัน OAuth callback ผิด origin)

## Production deploy

- Deploy Vercel ได้ — แต่ `tokens.json` filesystem ไม่ persist บน serverless
- ต้องเปลี่ยน `src/lib/tokenStore.ts` ไปใช้ Vercel KV / Redis / Postgres
