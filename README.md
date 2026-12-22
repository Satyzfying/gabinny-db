# gabinny-db

Frontend PWA statis (zero-build) untuk **gabinny Quick-Ops V2**, di-deploy lewat Cloudflare Pages.

## Struktur Repository

```text
gabinny-db/
└── public/                 # Output directory Cloudflare Pages
    ├── index.html          # Web App V2 (Order & Pengaturan)
    ├── manifest.json       # Konfigurasi PWA
    ├── sw.js               # Service Worker
    └── assets/             # Wordmark SVG, maskot & ikon PWA
```

*(Skrip Google Apps Script dan dokumentasi internal disimpan lokal di luar repository.)*

## Deploy (Cloudflare Pages)

- **Build command:** *(kosong)*
- **Build output directory:** `public`

## Koneksi & Keamanan

- Tidak ada Web App URL, Spreadsheet ID, maupun PIN/token yang disimpan di repository.
- Kredensial diisi lewat tab **Pengaturan** di aplikasi dan disimpan lokal di browser masing-masing perangkat (`localStorage`).
