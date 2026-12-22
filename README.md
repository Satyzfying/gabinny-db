# gabinny-db — Quick-Ops V2

Web app PWA responsif (zero-build) untuk pencatatan order cepat **gabinny**, terhubung langsung ke spreadsheet **`Keuangan Gabinny V2`** melalui Google Apps Script.

## Struktur Repository

```text
gabinny-db/
├── public/                 # Output directory Cloudflare Pages (zero-build)
│   ├── index.html          # Web App V2 (Order & Pengaturan)
│   ├── manifest.json       # Konfigurasi PWA (palet Figma gabinny)
│   ├── sw.js               # Service Worker (network-first HTML, cache-first aset)
│   └── assets/             # Wordmark gabinny.svg, mascot.png, & ikon PWA
├── gas/
│   └── Code.gs             # Auto-builder setupSpreadsheetV2() + API Bridge doPost
└── docs/
    ├── blueprint-v2.md     # Blueprint 4 tab spreadsheet V2
    └── deploy-v2.md        # Panduan setup Apps Script, PIN & migrasi
```

## Quick Start

1. **Backend (Google Sheets + Apps Script):** Ikuti [`docs/deploy-v2.md`](docs/deploy-v2.md) untuk menempel [`gas/Code.gs`](gas/Code.gs), menjalankan `setupSpreadsheetV2()` 1x, mengatur `API_TOKEN` di Script Properties, dan deploy Web App (`/exec`).
2. **Frontend (Cloudflare Pages):** Sambungkan repo ini dengan:
   - **Build command:** *(kosong)*
   - **Build output directory:** `public`
3. **Koneksi:** Buka app → tab **Pengaturan** → isi Web App URL (`/exec`) dan PIN (`API_TOKEN`) → **Simpan & Tes**.

## Keamanan

- Tidak ada Web App URL, Spreadsheet ID, maupun PIN/token yang di-hardcode di repository.
- Kredensial disimpan lokal di browser masing-masing perangkat (`localStorage`), dan divalidasi di sisi server melalui `PropertiesService` (`API_TOKEN`).
