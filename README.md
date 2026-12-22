# gabinny-db

Web pemesanan pelanggan (`/`) dan Quick-Ops admin (`/admin`) untuk **gabinny**, berjalan di atas **Cloudflare Workers + Static Assets** dengan Google Sheets **`Keuangan Gabinny V2`** sebagai single source of truth.

## Struktur Repository

```text
gabinny-db/
├── wrangler.jsonc          # Konfigurasi Cloudflare Worker & Static Assets
├── src/
│   └── worker.js           # Proxy API aman (menu live, order publik, auth HMAC /admin)
└── public/
    ├── index.html          # Halaman pemesanan pelanggan (/)
    ├── admin.html          # Quick-Ops Admin (/admin — Order, Rekap, Belanja, Pengaturan)
    ├── manifest.json       # Konfigurasi PWA
    ├── sw.js               # Service Worker (bypass /api/*)
    └── assets/             # Wordmark SVG, maskot & ikon PWA
```

*(Skrip Google Apps Script dan dokumentasi internal disimpan lokal di luar repository.)*

## Worker Secrets (Wajib di Dashboard Cloudflare)

Di **Workers & Pages → `gabinny-web-db` → Settings → Variables and Secrets**, tambahkan sebagai **Secret**:

- `GAS_EXEC_URL` — Web App URL Google Apps Script (berakhiran `/exec`)
- `API_TOKEN` — Token rahasia yang sama dengan `Script Properties` (`API_TOKEN`) di Apps Script
- `ADMIN_PIN` *(opsional)* — PIN login khusus `/admin` (bila kosong, otomatis memakai `API_TOKEN`)

Tidak ada URL `/exec`, token, PIN, maupun nomor WhatsApp pemilik yang disimpan di repository ini.
