# Gabinny Quick-Ops V2 — Panduan Deploy

Panduan singkat memasang backend Google Apps Script V2 (`gas/Code.gs`) dan menghubungkannya ke frontend PWA (`public/`).

> Kode lengkap `Code.gs` ada di [`gas/Code.gs`](../gas/Code.gs). Struktur spreadsheet ada di [`docs/blueprint-v2.md`](./blueprint-v2.md).

## 1. Setup Spreadsheet & Google Apps Script

1. Buat spreadsheet kosong baru (`sheets.new`) dan beri nama **`Keuangan Gabinny V2`**.
2. Buka **Extensions → Apps Script**, hapus kode bawaan, lalu tempel seluruh isi [`gas/Code.gs`](../gas/Code.gs) dan tekan **Save**.
3. Di toolbar Apps Script, pilih fungsi **`setupSpreadsheetV2`** → klik **Run** → izinkan akses Google sekali.
   - 4 tab otomatis terbentuk: `Dashboard` (Read-Only), `Orders` (`A:O`), `Belanja` (`A:I`), dan `HPP` (`A:F`).
   - Terdapat guardrail keamanan agar `setupSpreadsheetV2()` menolak berjalan jika tab `Orders` sudah berisi data di `C2`.
4. Pasang PIN rahasia di **Project Settings** (ikon gerigi) → **Script Properties** → **Add script property**:
   - Property: `API_TOKEN`
   - Value: buat PIN/kode rahasia sendiri (jangan pernah ditulis di repo atau kode frontend).
5. Klik **Deploy → New deployment** → pilih tipe **Web app**:
   - *Execute as:* **Me**
   - *Who has access:* **Anyone**
6. Salin **Web app URL** yang berakhiran `/exec`.

## 2. Deploy Frontend (Cloudflare Pages — Zero Build)

1. Hubungkan repository GitHub `Satyzfying/gabinny-db` ke **Cloudflare Pages**.
2. Pengaturan build:
   - **Build command:** *(kosongkan)*
   - **Build output directory:** `public`
3. Setelah ter-deploy, gunakan URL `*.pages.dev` (atau domain bisnis khusus Gabinny bila sudah siap).

## 3. Hubungkan & Migrasi Data Historis

1. Buka URL aplikasi → masuk tab **Pengaturan** → tempel Web App URL (`/exec`) & PIN (`API_TOKEN`) → klik **Simpan** lalu **Tes Koneksi**.
2. Jika ingin diinstal di HP: buka di browser → pilih **Add to Home Screen**.
3. Salin data historis (order & log belanja) dari file V1 ke tab `Orders` dan `Belanja` di **`Keuangan Gabinny V2`** (pastikan harga Batch 1 tetap `10000` di kolom `Harga/Pcs`), lalu pindahkan file V1 dan duplikatnya ke folder **`Arsip`** di Google Drive.
