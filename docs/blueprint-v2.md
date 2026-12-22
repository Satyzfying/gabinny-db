# Blueprint Spreadsheet V2 — Gabinny (Anti-Overstimulasi)

> **Prinsip Utama:** 1 tab input = 1 tabel vertikal polos (tanpa *merged cells*, tanpa tabel berdampingan, tanpa batas 25 baris). Semua input di sebelah kiri (putih), semua rumus di paling kanan (abu-abu lembut).

## Ringkasan 4 Tab Aktif

| Tab | Fungsi | Gaya Layout |
|---|---|---|
| **`Dashboard`** | Pantau cepat 8 angka inti + 3 baris kas masuk per metode bayar | 2 tabel vertikal ringkas di kolom `A:C` (Read-Only) |
| **`Orders`** | Semua order lintas batch (`PO` & `Lainnya`) | 1 tabel polos (`A:O`), header baris 1, bebas tambah baris |
| **`Belanja`** | Log seluruh struk belanja, CapEx & R&D | 1 tabel polos (`A:I`), header baris 1, bebas tambah baris |
| **`HPP`** | Harga bahan pasar (*single source of truth*) & HPP per rasa | 3 blok vertikal bersih di kolom `A:F` |

*(Tab lama `Proyeksi & BEP` cukup disimpan di file arsip V1, tidak perlu ikut dibawa ke V2.)*

## 1. Tab `Orders` (Sinkron 100% dengan Web App 2-Tab)

- **Freeze:** Baris 1 (Header) dan Kolom `A:C` (`Batch`, `Tipe`, `Nama`).
- **Filter:** Aktifkan *Filter* di baris 1 agar tinggal klik `Batch` bila hanya ingin melihat 1 kloter.
- **Tidak perlu kolom `No`:** Nomor baris bawaan Google Sheets sudah cukup.

| Kolom | Header | Zona | Isi / Aturan |
|---|---|---|---|
| **A** | `Batch` | Input (Putih) | Dropdown (`PO Batch 1`–`6`, `Lainnya / Khusus`) |
| **B** | `Tipe` | Input (Putih) | Dropdown (`PO`, `Lainnya`) |
| **C** | `Nama` | Input (Putih) | Nama pelanggan |
| **D** | `Strawberry` | Input (Putih) | Angka pcs |
| **E** | `Keju` | Input (Putih) | Angka pcs |
| **F** | `Cookies & Cream` | Input (Putih) | Angka pcs |
| **G** | `Coklat` | Input (Putih) | Angka pcs |
| **H** | `Add-on (Rp)` | Input (Putih) | Total add-on berbayar (Ice Gel / Thermal Bag) |
| **I** | `Harga/Pcs` | Input (Putih) | `12000` (PO) atau harga custom (`Lainnya`) |
| **J** | `Promo` | Input (Putih) | `Free 1 Set` atau `-` (otomatis terisi dari Web App) |
| **K** | `Bayar` | Input (Putih) | Dropdown (`QRIS`, `TF`, `Cash`) |
| **L** | `Status` | Input (Putih) | Dropdown (`Lunas`, `Belum Lunas`) |
| **M** | `Catatan` | Input (Putih) | Ongkir, pisah kantong, atau jam ambil |
| **N** | `Total Pcs` | **Rumus (Abu)** | `=IF(C2="","",SUM(D2:G2))` |
| **O** | `Total Bayar` | **Rumus (Abu)** | `=IF(C2="","",N2*I2+H2)` |

## 2. Tab `Belanja`

- **Freeze:** Baris 1 (Header). Tanpa tabel ringkasan di samping kanan (`L:P` dihapus dan ringkasannya dipindah ke `Dashboard`).

| Kolom | Header | Zona | Isi / Aturan |
|---|---|---|---|
| **A** | `Tanggal` | Input (Putih) | Format `YYYY-MM-DD` |
| **B** | `Toko` | Input (Putih) | Nama toko / sumber struk |
| **C** | `Item` | Input (Putih) | Nama bahan / alat |
| **D** | `Kategori` | Input (Putih) | Dropdown: `Bahan Baku`, `Kemasan & Promo`, `Peralatan (CapEx)`, `Uji Coba (R&D)` |
| **E** | `Qty` | Input (Putih) | Jumlah beli |
| **F** | `Satuan` | Input (Putih) | `Bungkus`, `Pack`, `Roll`, `Renceng`, `Pcs` |
| **G** | `Harga Satuan` | Input (Putih) | Harga per satuan beli (Rp) |
| **H** | `Catatan` | Input (Putih) | Keterangan pemakaian / batch |
| **I** | `Total` | **Rumus (Abu)** | `=IF(C2="","",E2*G2)` |

## 3. Tab `HPP`

Disusun **vertikal ke bawah** (kolom `A:F`):

1. **Daftar Harga Bahan Aktif** (`A2:F15`):
   - Kolom: `Bahan | Kemasan | Isi/Kemasan | Harga Beli | Takaran/Loyang | Biaya/Loyang`
   - Sudah memakai data akurat terbaru: **Nissin Gabin Susu = 12 keping/bungkus**, Kis Whip Cream `300 gr` (`200 gr/loyang`), seluruh perasa, kemasan, Ice Gel (`Rp 632/biji`), dan Thermal Bag (`Rp 2.700/pcs`).
2. **HPP per Varian** (`A18:F23`):
   - HPP per loyang (9 pcs), HPP per pcs, dan Margin HET untuk `Strawberry`, `Keju`, `Cookies & Cream`, `Coklat`, plus `Biaya 1 Set Promo`.
3. **Parameter Keuangan Opsi A** (`A25:C29`):
   - `HET Reguler = Rp 12.000`, `Hak Pemilik = 85%`, `Dana Cadangan = 15%`, `Target Profit Bulanan = Rp 500.000`.

## 4. Tab `Dashboard` (Read-Only, Tenang di Mata)

Hanya memakai kolom `A:C`, dilengkapi 1 dropdown `Filter Batch` di sel **`B2`** (`Semua Batch` atau pilih kloter spesifik):

### Blok 1 — 8 Indikator Inti (`A4:C12`)

| Indikator | Nilai (Rumus Dasar) | Keterangan |
|---|---|---|
| **Total Terjual** | `SUM` / `SUMIF` dari `Orders!N2:N` | pcs |
| **Omzet Masuk (Lunas)** | `SUMIF` / `SUMIFS` `Status="Lunas"` | Kas diterima |
| **Piutang (Belum Lunas)** | `SUMIF` / `SUMIFS` `Status="Belum Lunas"` | Belum dibayar |
| **HPP + Promo Terjual** | Total pcs per rasa × HPP/pcs + `COUNTIF("Free 1 Set")` × Biaya Promo | Biaya produksi & promo |
| **Estimasi Laba Bersih** | `=(Omzet Lunas + Piutang) - HPP Terjual` | Omzet total - HPP (Opsi A) |
| **Hak Pemilik (85%)** | `=Laba Bersih * 85%` | Progres vs target Rp 500.000 |
| **Dana Cadangan (15%)** | `=Laba Bersih * 15%` | Kas reinvestasi |
| **Total Belanja Keluar** | `=SUM(Belanja!I2:I)` | Pecahan Bahan vs CapEx/R&D |

### Blok 2 — Kas Masuk per Metode Bayar (`A14:C17`)

| Metode (Lunas) | Nominal (Rumus Dasar) | Jumlah Order |
|---|---|---|
| **QRIS** | `SUMIFS` `Status="Lunas"` & `Bayar="QRIS"` | `COUNTIFS` order |
| **TF** | `SUMIFS` `Status="Lunas"` & `Bayar="TF"` | `COUNTIFS` order |
| **Cash** | `SUMIFS` `Status="Lunas"` & `Bayar="Cash"` | `COUNTIFS` order |

## 5. Rencana Migrasi Aman (Opsi 5A)

1. Buka spreadsheet kosong baru (`sheets.new`), beri nama **`Keuangan Gabinny V2`**.
2. Tempel `Code.gs` dari panduan deploy lalu jalankan **`setupSpreadsheetV2()`** sekali — seluruh 4 tab, rumus, dropdown, freeze, dan styling otomatis terbentuk dalam 3 detik.
3. Salin data historis (152 pcs order + log belanja) ke `Orders` dan `Belanja` (pertahankan harga historis `10000` untuk Batch 1 di kolom `Harga/Pcs`).
4. Pindahkan file lama + file duplikat `(Es Krim Gabin)` ke folder **`Arsip`** di Google Drive.
5. Deploy Web App dari Apps Script yang sama, lalu hubungkan ke `index.html` dan perbarui URL di skill `gabinny-ops`.