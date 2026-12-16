# SnyderAPI

REST API serverless + developer portal untuk **https://api.adamsnyder.my.id**. Project memakai React + Vite untuk portal dan Cloudflare Workers untuk routing API serta static assets.

## Fitur utama

- API handler dikelompokkan berdasarkan domain fitur agar mudah dikembangkan.
- Registry API terpusat di `functions/api/index.js`; URL publik tetap bisa dipertahankan walau lokasi file berubah.
- Downloader TikTok dan Instagram dipisah menjadi mesin independen.
- Helper umum downloader (validasi URL, normalisasi hasil, dan media relay) ditempatkan di `functions/api/downloader/_shared.js`.
- Portal API memiliki katalog endpoint, filter kategori, playground request, dan viewer respons.
- Changelog dan catatan revisi project dikonsolidasikan ke README ini.

---

## Struktur project

```text
SNYDERAPI/
├── worker/
│   └── index.js                 # Worker entrypoint + nested API router + SPA fallback
├── functions/
│   └── api/
│       ├── index.js             # Central API route registry + endpoint path list
│       ├── _utils.js            # JSON, CORS, params, crypto helpers
│       ├── _template.js         # Starting template untuk handler baru
│       ├── system/
│       │   ├── status.js        # GET /api/status
│       │   └── random.js        # GET /api/random
│       ├── utilities/
│       │   └── tools.js         # GET /api/tools
│       ├── ai/
│       │   ├── chat.js          # GET /api/chat
│       │   └── music.js         # GET /api/music
│       ├── creative/
│       │   └── canvas.js        # GET /api/canvas
│       ├── anime/
│       │   ├── _otakudesu.js    # Core Otakudesu scraper, DOM parser & handler factory
│       │   ├── home.js          # GET /api/anime/home
│       │   ├── schedule.js      # GET /api/anime/schedule
│       │   ├── list.js          # GET /api/anime/list
│       │   ├── genres.js        # GET /api/anime/genres
│       │   ├── ongoing.js       # GET /api/anime/ongoing
│       │   ├── completed.js     # GET /api/anime/completed
│       │   ├── search.js        # GET /api/anime/search
│       │   ├── genre.js         # GET /api/anime/genre
│       │   ├── batch.js         # GET /api/anime/batch
│       │   ├── detail.js        # GET /api/anime/detail
│       │   ├── episode.js       # GET /api/anime/episode
│       │   └── server.js        # GET | POST /api/anime/server
│       └── downloader/
│           ├── _shared.js      # URL validation, fetch helpers, normalize, relay
│           ├── tiktok.js       # GET /api/downloader/tiktok
│           └── instagram.js    # GET /api/downloader/instagram
├── src/
│   ├── components/              # Navbar, Footer, EndpointCard, Toast, Icons
│   ├── data/
│   │   └── endpoints.js         # Katalog CATEGORIES dan ENDPOINTS
│   ├── pages/                   # HomePage dan EndpointsPage
│   ├── styles/
│   │   └── global.css           # Global design system
│   ├── utils/                   # Clipboard dan JSON highlighting
│   ├── App.jsx
│   └── main.jsx
├── wrangler.jsonc
├── vite.config.js
├── index.html
├── package.json
└── README.md
```

## API routes

Semua handler didaftarkan melalui `functions/api/index.js`. Registry tersebut memetakan struktur folder internal ke URL publik.

| Endpoint | Fungsi |
|---|---|
| `GET /api/status` | Status layanan, versi, uptime, dan total endpoint |
| `GET /api/tools` | SHA-256, MD5, Base64, IP, dan UUID |
| `GET /api/chat` | Demo respons teks SnyderAI |
| `GET /api/music` | Demo metadata generator musik |
| `GET /api/downloader/tiktok` | Downloader untuk URL TikTok publik |
| `GET /api/downloader/instagram` | Downloader untuk Reel/Post Instagram publik |
| `GET /api/anime/home` | Otakudesu ongoing & completed terbaru |
| `GET /api/anime/schedule` | Jadwal rilis anime mingguan |
| `GET /api/anime/list` | Daftar seluruh anime (A-Z) |
| `GET /api/anime/genres` | Daftar semua genre Otakudesu |
| `GET /api/anime/ongoing` | Daftar anime sedang tayang + pagination |
| `GET /api/anime/completed` | Daftar anime tamat + pagination |
| `GET /api/anime/search` | Pencarian anime berdasarkan kata kunci `q` |
| `GET /api/anime/genre` | Filter anime berdasarkan `id` (genreId) |
| `GET /api/anime/detail` | Detail anime, sinopsis, batch, & daftar episode |
| `GET /api/anime/episode` | Detail episode, mirror server, & link download |
| `GET /api/anime/server` | Resolve token `serverId` menjadi URL iframe video |
| `GET /api/anime/batch` | Link download paket batch berdasarkan `id` (batchId) |
| `GET /api/canvas` | Konfigurasi banner card |
| `GET /api/random` | Secure random hexadecimal string |

`GET /api` menampilkan daftar semua route aktif. Route lama `/api/downloader` all-in-one sudah dihapus; gunakan endpoint yang sesuai platform. Endpoint TikTok dan Instagram menolak URL dari platform lain.

### Downloader

Kedua endpoint memakai **rantai multi-provider**: provider dicoba berurutan, tiap provider punya retry dan jeda cerdas, provider yang down otomatis di-skip sementara (circuit breaker 45 detik), dan hasil sukses di-cache 5 menit lewat Cloudflare Cache API. Respons menyertakan `provider` (yang berhasil) dan `attempts` (jejak percobaan) untuk debugging.

**TikTok — `/api/downloader/tiktok`**

1. TikWM (`POST https://www.tikwm.com/api/`) — gratis, tanpa kunci. Batas gratis 1 request/detik; saat kena limit, engine menunggu ±1,2 detik lalu retry otomatis (maks. 3 percobaan).
2. Cobalt self-hosted — aktif jika `COBALT_API_URL` diisi. Tanpa rate limit pihak ketiga.

Parameter `url` wajib; `type`: `auto`, `video`, `audio`. Slideshow/foto, audio, author, thumbnail, durasi, dan statistik dinormalisasi.

**Instagram — `/api/downloader/instagram`**

1. Cobalt self-hosted — aktif jika `COBALT_API_URL` diisi.
2. EasyDown (`POST https://api.easydown.org/api/v1/platforms/instagram/parse`) — aktif jika `EASYDOWN_API_TOKEN` diisi.
3. Halaman embed publik Instagram — tanpa kunci, best-effort, hanya post/reel publik.

Parameter `type`: `auto`, `video`, `image`. Carousel dipertahankan sebagai beberapa item.

**Environment variables (Cloudflare → Settings → Variables and Secrets)**

| Nama | Wajib | Keterangan |
| --- | --- | --- |
| `COBALT_API_URL` | Disarankan | URL instance Cobalt milik sendiri, mis. `https://cobalt.domainkamu.com` |
| `COBALT_API_KEY` | Opsional | Dipakai jika instance Cobalt memakai API key (`Authorization: Api-Key ...`) |
| `EASYDOWN_API_TOKEN` | Opsional | Token EasyDown untuk Instagram |

```bash
npx wrangler secret put COBALT_API_URL
npx wrangler secret put COBALT_API_KEY
npx wrangler secret put EASYDOWN_API_TOKEN
```

**Soal "unlimited"**: tidak ada provider pihak ketiga yang benar-benar unlimited dan bebas gagal. Satu-satunya jalur tanpa batas dari pihak luar adalah instance Cobalt milik sendiri (batasnya hanya kapasitas server kamu). Instance publik `api.cobalt.tools` memakai bot protection dan tidak boleh dipakai untuk proyek lain tanpa izin. Cloudflare Workers paket Free juga punya batas 100.000 request/hari dan 50 subrequest per request.

Kedua endpoint mendukung `GET` dan `POST` JSON. Hasil media dari host CDN yang diizinkan dapat disalurkan melalui relay SnyderAPI dengan `mode=stream`. URL relay dibatasi ke host media TikTok/SSSTik/Instagram dan mendukung header `Range`.

Contoh:

```text
GET /api/downloader/tiktok?url=https%3A%2F%2Fwww.tiktok.com%2F%40username%2Fvideo%2F1234567890123456789
GET /api/downloader/instagram?url=https%3A%2F%2Fwww.instagram.com%2Freel%2FSHORTCODE%2F
```

Gunakan hanya untuk media publik yang memang boleh disimpan atau yang pengguna punya izin untuk mengunduhnya. Jangan mengirim kredensial akun atau tautan privat.

---

## Menambahkan endpoint baru

1. Buat handler di folder kategori yang sesuai, misalnya `functions/api/utilities/my-tool.js`.
2. Import helper dari `../_utils.js` (sesuaikan jumlah `../` berdasarkan kedalaman folder).
3. Daftarkan alias URL di `functions/api/index.js`.
4. Tambahkan deskripsi dan parameter ke `src/data/endpoints.js` agar muncul di playground.

Contoh handler:

```js
import { jsonResponse, errorResponse, optionsResponse, getParams } from '../_utils.js';

export const onRequestOptions = () => optionsResponse();

export const onRequestGet = async ({ request }) => {
  const { q } = await getParams(request);
  if (!q) return errorResponse('Parameter q wajib diisi', 400);
  return jsonResponse({ status: true, result: q });
};
```

Contoh registry:

```js
import * as myTool from './utilities/my-tool.js';

export const API_ROUTES = {
  // route yang sudah ada...
  mytool: myTool
};
```

Untuk route bersarang, gunakan objek sebagai registry, misalnya `downloader: { tiktok, instagram }`. `worker/index.js` akan menyelesaikan setiap segmen URL dari registry tersebut.

## Development dan deployment

Persyaratan runtime: Node.js 20+.

```bash
npm install
npm run dev
```

Build frontend:

```bash
npm run build
```

Deploy Worker:

```bash
npx wrangler deploy
```

Pastikan binding static assets `ASSETS` tetap tersedia di konfigurasi Worker seperti yang dipakai oleh `worker/index.js`. Semua secret downloader bersifat opsional: tanpa secret apa pun TikTok jalan via TikWM dan Instagram via halaman embed, tetapi keandalan terbaik didapat dengan `COBALT_API_URL`.

---

### Stream (Anime & Donghua) — `/api/stream/*`

Kategori **Stream** menggabungkan dua sumber streaming dengan skema respons JSON yang seragam:

- **Anime (Otakudesu)** — `/api/stream/anime/*` (juga tetap dapat diakses via alias lama `/api/anime/*`)
  - `GET /api/stream/anime/home`, `/ongoing`, `/completed`, `/schedule`, `/list`, `/genres`, `/genre`, `/search`, `/detail`, `/episode`, `/server`, `/batch`
- **Donghua (Donghive)** — `/api/stream/donghua/*`
  - `GET /api/stream/donghua/home` — Daftar donghua ongoing & completed terbaru
  - `GET /api/stream/donghua/ongoing?page=1` — Daftar donghua sedang tayang + pagination
  - `GET /api/stream/donghua/completed?page=1` — Daftar donghua tamat + skor + pagination
  - `GET /api/stream/donghua/schedule` — Jadwal rilis mingguan donghua
  - `GET /api/stream/donghua/search?q=...` — Pencarian judul donghua
  - `GET /api/stream/donghua/detail?id=...` — Detail serial donghua, sinopsis, genre, & daftar episode
  - `GET /api/stream/donghua/episode?id=...` — Default embed iframe, daftar mirror `serverId`, & link download
  - `GET | POST /api/stream/donghua/server?id=...` — Resolve token `serverId` menjadi URL iframe pemutar video

### 2026-12-16 — Unified Stream Tab (Anime & Donghua / Donghive)

- Mengubah kategori **Anime** pada portal UI menjadi **Stream** dengan sub-filter **Semua Stream**, **Anime (Otakudesu)**, dan **Donghua (Donghive)**.
- Menambahkan mesin scraper & parser Donghive (`functions/api/stream/donghua/_donghive.js`) beserta 8 endpoint `/api/stream/donghua/*` dengan skema JSON konsisten.
- Menambahkan grup route `/api/stream/anime/*` dan mempertahankan alias `/api/anime/*` agar integrasi lama tetap berjalan normal.
- Menambahkan unit test `tests/stream.test.mjs` untuk memverifikasi routing dan parser Anime & Donghua.

## Changelog

### 2026-12-15 — Downloader anti-gagal (multi-provider)

- Tambah `_engine.js`: rantai provider, retry dengan jeda, circuit breaker, Cache API 5 menit, dan handler factory bersama.
- TikTok: TikWM + retry saat kena limit 1 req/detik, fallback ke Cobalt.
- Instagram: Cobalt → EasyDown → embed publik. Token EasyDown tidak lagi wajib.
- Respons kini memuat `provider` dan `attempts`.
- Tambah `tests/downloader.test.mjs` (`npm test`).

### 2026-12-15 — Downloader provider correction

- Mengembalikan TikTok ke provider TikWM; implementasi SSSTik dibatalkan.
- Mengganti parser halaman publik Instagram dengan EasyDown Instagram API.
- Menambahkan konfigurasi secret `EASYDOWN_API_TOKEN` untuk autentikasi Bearer di sisi server.
- Menormalisasi daftar video, gambar, dan audio EasyDown ke kontrak `downloads[]` SnyderAPI.
- Menjaga endpoint terpisah `/api/downloader/tiktok` dan `/api/downloader/instagram`; endpoint lain dan UI tidak diubah.


### 2026-12-15 — Modular API + downloader split

- Mengelompokkan API handler berdasarkan domain: `system`, `utilities`, `ai`, dan `creative`.
- Memindahkan registry routing ke struktur nested agar folder internal bisa rapi tanpa mengubah URL publik endpoint yang sudah ada.
- Menghapus mesin downloader tunggal `functions/api/downloader.js`.
- Menambahkan mesin mandiri `downloader/tiktok.js` dan `downloader/instagram.js`.
- Memindahkan helper validasi URL, request timeout, normalisasi media, dan relay ke `downloader/_shared.js`.
- TikTok memakai kembali provider TikWM yang sebelumnya sudah digunakan.
- Instagram menggunakan EasyDown Instagram API dengan token Bearer melalui secret `EASYDOWN_API_TOKEN`.
- Mempertahankan pemisahan mesin per endpoint dan helper bersama untuk normalisasi serta relay media.
- Menghapus route all-in-one `/api/downloader`; menambahkan `/api/downloader/tiktok` dan `/api/downloader/instagram`.
- Memperbarui daftar endpoint pada UI playground dan status endpoint count.
- Menyatukan catatan rebuild, desain UI, perbaikan UI, layout hotfix, dan changelog UI ke README ini.

### 2026-12-15 — UI endpoint catalog update

- Menghapus badge API key yang berulang pada setiap kartu endpoint.
- Menambahkan kontrol Base URL yang bisa disalin di bawah ringkasan katalog.
- Mempertahankan filter kategori, endpoint accordion, playground, request execution, dan response viewer.

### 2026-12-15 — UI interaction and reliability fixes

- Navbar, homepage, dan footer menampilkan status API berdasarkan hasil pemeriksaan `/api/status`, bukan status hijau statis.
- Menambahkan timeout dan penanganan HTTP error, JSON invalid, dan application-level error untuk pemeriksaan status.
- Memastikan request lokal hanya memakai middleware Vite saat development; preview mengarah ke origin API yang dikonfigurasi.
- Menambahkan validasi parameter wajib, tipe input URL/number, dan timeout playground.
- Menambahkan helper clipboard dengan fallback dan feedback hanya setelah copy berhasil.
- Menyimpan filter kategori di query string, meningkatkan status pressed/expanded, dan memperbaiki keyboard interaction.
- Memperbaiki scroll-to-top, responsive layout, JSON/code wrapping, reduced-motion, dan toast live region.

### 2026-12-15 — UI layout hotfix

- Memisahkan baris link footer agar tidak saling tumpang tindih di layar kecil.
- Menghapus scroll otomatis saat mengganti kategori.
- Menstabilkan gutter scrollbar agar layout tidak bergeser saat tinggi konten berubah.

### 2026-12-15 — UI redesign and v3 interaction pass

- Mempertahankan identitas visual obsidian/crimson dan mengurangi bagian promosi yang berulang.
- Membuat endpoint playground tertutup secara default dan memperbaiki state kategori melalui URL.
- Menambahkan pencarian keyboard, validasi inline, pembatalan request saat card dilepas, dan pencegahan request ganda.
- Menambahkan scroll progress, tab navigation, hover states, loading skeleton, JSON highlighting, copy feedback, dan dukungan reduced-motion.
- Tidak mengubah API handler dan konfigurasi Worker pada revisi UI sebelumnya.

### 2026-12-15 — Previous downloader rebuild notes (superseded)

- Catatan rebuild sebelumnya menggunakan TikWM sebagai resolver TikTok tunggal sambil mempertahankan provider lama untuk platform lain.
- Strategi tersebut sudah digantikan oleh pemisahan endpoint dan mesin downloader pada revisi modular terbaru di atas.

---

## Verification notes

- Route registry, nested path lookup, relative imports, dan endpoint catalog diperiksa pada source hasil revisi.
- Syntax check dan smoke test lokal untuk route downloader dijalankan tanpa menghubungi layanan downloader eksternal.
- Live success tidak dijamin: website downloader dan halaman publik media dapat berubah, membatasi request, atau menerapkan challenge kapan saja.
- Jalankan `npm install && npm run build` dan lakukan uji URL publik di environment deployment sebelum digunakan.

## Developer & Media Utilities (2026-12-15)

### JSON Formatter — `GET /api/dev/json`
- `json` (wajib): JSON string, maksimal 500 KB.
- `action`: `format` (default), `minify`, `validate`, atau `analyze`.
- `format` menghasilkan JSON indentasi; `minify` menghapus whitespace; `validate` memeriksa validitas; `analyze` menyertakan ukuran byte, tipe, dan jumlah key.

### JWT Decoder — `GET /api/dev/jwt`
- `token` (wajib): JWT tiga bagian.
- Decode header, payload, `iat`, dan `exp`. Tidak memverifikasi signature. Jangan kirim token aktif, kredensial, atau token rahasia.

### URL Parser — `GET /api/dev/url`
- `url` (wajib): URL HTTP/HTTPS.
- Mengembalikan protocol, hostname, port, pathname, query, dan hash. Username pada URL disamarkan.

### DNS Lookup — `GET /api/dev/dns`
- `domain` (wajib), `type` opsional: `A`, `AAAA`, `MX`, `TXT`, `NS`, `CNAME`.
- Menggunakan Cloudflare DNS-over-HTTPS; hanya melakukan lookup DNS, bukan fetch ke host target.

### Color Converter — `GET /api/dev/color`
- `color` atau `hex` (wajib): HEX 3 atau 6 digit.
- Mengembalikan nilai HEX, RGB, dan HSL.

### QR Code Generator — `GET /api/media/qr`
- `text` (wajib), `size` opsional (100–1000, default 300).
- Mengembalikan URL PNG dari layanan QR eksternal QRServer; gambar tidak di-host sendiri oleh SnyderAPI.

#### Stream (Anime & Donghua) — `/api/stream/*`

Kategori **Stream** menggabungkan dua sumber streaming dengan skema respons JSON yang seragam:

- **Anime (Otakudesu)** — `/api/stream/anime/*` (juga tetap dapat diakses via alias lama `/api/anime/*`)
  - `GET /api/stream/anime/home`, `/ongoing`, `/completed`, `/schedule`, `/list`, `/genres`, `/genre`, `/search`, `/detail`, `/episode`, `/server`, `/batch`
- **Donghua (Donghive)** — `/api/stream/donghua/*`
  - `GET /api/stream/donghua/home` — Daftar donghua ongoing & completed terbaru
  - `GET /api/stream/donghua/ongoing?page=1` — Daftar donghua sedang tayang + pagination
  - `GET /api/stream/donghua/completed?page=1` — Daftar donghua tamat + skor + pagination
  - `GET /api/stream/donghua/schedule` — Jadwal rilis mingguan donghua
  - `GET /api/stream/donghua/search?q=...` — Pencarian judul donghua
  - `GET /api/stream/donghua/detail?id=...` — Detail serial donghua, sinopsis, genre, & daftar episode
  - `GET /api/stream/donghua/episode?id=...` — Default embed iframe, daftar mirror `serverId`, & link download
  - `GET | POST /api/stream/donghua/server?id=...` — Resolve token `serverId` menjadi URL iframe pemutar video

### 2026-12-16 — Unified Stream Tab (Anime & Donghua / Donghive)

- Mengubah kategori **Anime** pada portal UI menjadi **Stream** dengan sub-filter **Semua Stream**, **Anime (Otakudesu)**, dan **Donghua (Donghive)**.
- Menambahkan mesin scraper & parser Donghive (`functions/api/stream/donghua/_donghive.js`) beserta 8 endpoint `/api/stream/donghua/*` dengan skema JSON konsisten.
- Menambahkan grup route `/api/stream/anime/*` dan mempertahankan alias `/api/anime/*` agar integrasi lama tetap berjalan normal.
- Menambahkan unit test `tests/stream.test.mjs` untuk memverifikasi routing dan parser Anime & Donghua.

## Changelog — 2026-12-15 Developer & Media Utilities
- Menambahkan JSON Formatter/Minifier/Validator/Analyzer.
- Menambahkan JWT Decoder (decode-only, tanpa verifikasi signature).
- Menambahkan URL Parser dengan HTTP/HTTPS allowlist.
- Menambahkan DNS Lookup via Cloudflare DNS-over-HTTPS.
- Menambahkan HEX → RGB/HSL Color Converter.
- Menambahkan QR Code Generator dengan URL gambar PNG dari provider eksternal.
- Mendaftarkan keenam endpoint ke nested API registry dan katalog playground.
