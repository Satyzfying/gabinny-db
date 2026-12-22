/**
 * Gabinny Quick-Ops V2 — Auto-Builder & API Bridge
 * Struktur 4 Tab Polos: Dashboard (Read-Only), Orders (A:O), Belanja (A:I), HPP (A:F)
 */

const V2_CONFIG = {
  SHEETS: {
    DASHBOARD: 'Dashboard',
    ORDERS: 'Orders',
    BELANJA: 'Belanja',
    HPP: 'HPP',
  },
  PRICES: {
    PO: 12000,
    ICE_GEL: 2000,
    THERMAL_BAG: 3000,
  },
  FREE_MIN_PCS: 5,
  FREE_LABEL: 'Free 1 Set',
  BATCH_OPTIONS: [
    'PO Batch 1',
    'PO Batch 2',
    'PO Batch 3',
    'PO Batch 4',
    'PO Batch 5',
    'PO Batch 6',
    'Lainnya / Khusus',
  ],
  VALID_TIPE: ['PO', 'Lainnya'],
  VALID_PAYMENT: ['QRIS', 'TF', 'Cash'],
  VALID_STATUS: ['Lunas', 'Belum Lunas'],
  EXPENSE_CATEGORIES: [
    'Bahan Baku',
    'Kemasan & Promo',
    'Peralatan (CapEx)',
    'Uji Coba (R&D)',
  ],
  COLORS: {
    HEADER_BG: '#EFE7E1',     // Milky Beige
    HEADER_TEXT: '#48281C',   // Bitter Chocolate
    FORMULA_BG: '#F6F2EE',    // Soft Warm Grey (jangan diedit manual)
    ACCENT_BG: '#F3C9D5',     // Oh So Pink (sorotan filter / total)
    BORDER: '#E0D3C8',
  },
};

// ============================================================================
// BAGIAN 1: ONE-CLICK BUILDER SPREADSHEET V2 (JALANKAN 1X DI APPS SCRIPT)
// ============================================================================

function setupSpreadsheetV2() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // Guardrail keamanan: cegah reset tidak sengaja jika Orders sudah ada data
  const existingOrders = ss.getSheetByName(V2_CONFIG.SHEETS.ORDERS);
  if (existingOrders && String(existingOrders.getRange('C2').getValue() || '').trim() !== '') {
    throw new Error('Tab "Orders" sudah berisi data! Setup dibatalkan demi keamanan data.');
  }

  const shDash = getOrCreateSheet_(ss, V2_CONFIG.SHEETS.DASHBOARD);
  const shOrders = getOrCreateSheet_(ss, V2_CONFIG.SHEETS.ORDERS);
  const shBelanja = getOrCreateSheet_(ss, V2_CONFIG.SHEETS.BELANJA);
  const shHpp = getOrCreateSheet_(ss, V2_CONFIG.SHEETS.HPP);

  buildOrdersSheet_(shOrders);
  buildBelanjaSheet_(shBelanja);
  buildHppSheet_(shHpp);
  buildDashboardSheet_(shDash);

  // Urutkan tab & hapus Sheet1 bawaan bila masih ada
  ss.setActiveSheet(shDash); ss.moveActiveSheet(1);
  ss.setActiveSheet(shOrders); ss.moveActiveSheet(2);
  ss.setActiveSheet(shBelanja); ss.moveActiveSheet(3);
  ss.setActiveSheet(shHpp); ss.moveActiveSheet(4);

  const defaultSheet = ss.getSheetByName('Sheet1');
  if (defaultSheet && ss.getSheets().length > 4) {
    ss.deleteSheet(defaultSheet);
  }

  ss.setActiveSheet(shDash);
  SpreadsheetApp.flush();
}

function getOrCreateSheet_(ss, name) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  sh.clear();
  sh.clearConditionalFormatRules();
  if (sh.getFilter()) sh.getFilter().remove();
  return sh;
}

function styleHeaderRow_(range) {
  range
    .setBackground(V2_CONFIG.COLORS.HEADER_BG)
    .setFontColor(V2_CONFIG.COLORS.HEADER_TEXT)
    .setFontWeight('bold')
    .setVerticalAlignment('middle');
}

function buildOrdersSheet_(sh) {
  const headers = [
    'Batch', 'Tipe', 'Nama',
    'Strawberry', 'Keju', 'Cookies & Cream', 'Coklat',
    'Add-on (Rp)', 'Harga/Pcs', 'Promo', 'Bayar', 'Status', 'Catatan',
    'Total Pcs', 'Total Bayar',
  ];
  const initRows = 200;

  sh.getRange(1, 1, 1, headers.length).setValues([headers]);
  styleHeaderRow_(sh.getRange(1, 1, 1, headers.length));
  sh.setRowHeight(1, 34);
  sh.setFrozenRows(1);
  sh.setFrozenColumns(3);

  // Isi formula N (Total Pcs) & O (Total Bayar) untuk baris 2..200
  const formulas = [];
  for (let r = 2; r <= initRows; r++) {
    formulas.push([
      '=IF(C' + r + '="","",SUM(D' + r + ':G' + r + '))',
      '=IF(C' + r + '="","",N' + r + '*I' + r + '+H' + r + ')',
    ]);
  }
  sh.getRange(2, 14, formulas.length, 2)
    .setFormulas(formulas)
    .setBackground(V2_CONFIG.COLORS.FORMULA_BG);

  // Format angka & mata uang
  sh.getRange(2, 4, initRows - 1, 4).setNumberFormat('#,##0');
  sh.getRange(2, 8, initRows - 1, 2).setNumberFormat('"Rp "#,##0');
  sh.getRange(2, 14, initRows - 1, 1).setNumberFormat('#,##0');
  sh.getRange(2, 15, initRows - 1, 1).setNumberFormat('"Rp "#,##0');

  // Dropdown Data Validation
  const dvBatch = SpreadsheetApp.newDataValidation().requireValueInList(V2_CONFIG.BATCH_OPTIONS, true).setAllowInvalid(true).build();
  const dvTipe = SpreadsheetApp.newDataValidation().requireValueInList(V2_CONFIG.VALID_TIPE, true).build();
  const dvPay = SpreadsheetApp.newDataValidation().requireValueInList(V2_CONFIG.VALID_PAYMENT, true).build();
  const dvStatus = SpreadsheetApp.newDataValidation().requireValueInList(V2_CONFIG.VALID_STATUS, true).build();

  sh.getRange(2, 1, initRows - 1, 1).setDataValidation(dvBatch);
  sh.getRange(2, 2, initRows - 1, 1).setDataValidation(dvTipe);
  sh.getRange(2, 11, initRows - 1, 1).setDataValidation(dvPay);
  sh.getRange(2, 12, initRows - 1, 1).setDataValidation(dvStatus);

  // Filter di header baris 1
  sh.getRange(1, 1, initRows, headers.length).createFilter();

  // Lebar kolom rapi
  const widths = [115, 80, 170, 88, 70, 120, 75, 105, 105, 95, 80, 105, 220, 85, 120];
  widths.forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
}

function buildBelanjaSheet_(sh) {
  const headers = [
    'Tanggal', 'Toko', 'Item', 'Kategori', 'Qty', 'Satuan', 'Harga Satuan', 'Catatan', 'Total',
  ];
  const initRows = 200;

  sh.getRange(1, 1, 1, headers.length).setValues([headers]);
  styleHeaderRow_(sh.getRange(1, 1, 1, headers.length));
  sh.setRowHeight(1, 34);
  sh.setFrozenRows(1);

  const formulas = [];
  for (let r = 2; r <= initRows; r++) {
    formulas.push(['=IF(C' + r + '="","",E' + r + '*G' + r + ')']);
  }
  sh.getRange(2, 9, formulas.length, 1)
    .setFormulas(formulas)
    .setBackground(V2_CONFIG.COLORS.FORMULA_BG);

  sh.getRange(2, 1, initRows - 1, 1).setNumberFormat('yyyy-mm-dd');
  sh.getRange(2, 5, initRows - 1, 1).setNumberFormat('#,##0.##');
  sh.getRange(2, 7, initRows - 1, 1).setNumberFormat('"Rp "#,##0');
  sh.getRange(2, 9, initRows - 1, 1).setNumberFormat('"Rp "#,##0');

  const dvKat = SpreadsheetApp.newDataValidation().requireValueInList(V2_CONFIG.EXPENSE_CATEGORIES, true).build();
  sh.getRange(2, 4, initRows - 1, 1).setDataValidation(dvKat);

  sh.getRange(1, 1, initRows, headers.length).createFilter();

  const widths = [105, 140, 210, 145, 65, 85, 115, 210, 120];
  widths.forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
}

function buildHppSheet_(sh) {
  // Blok 1: Daftar Harga Bahan Aktif (A1:F15)
  sh.getRange('A1').setValue('DAFTAR HARGA BAHAN AKTIF (1 Loyang = 9 Pcs)')
    .setFontWeight('bold').setFontColor(V2_CONFIG.COLORS.HEADER_TEXT).setFontSize(11);

  const h1 = [['Bahan', 'Kemasan', 'Isi/Kemasan', 'Harga Beli', 'Takaran/Loyang', 'Biaya/Loyang']];
  sh.getRange('A2:F2').setValues(h1);
  styleHeaderRow_(sh.getRange('A2:F2'));

  const bahanRows = [
    ['Kis Whip Cream', 'Bungkus', 300, 34350, 200, '=D3/C3*E3'],
    ['SKM Dairy Champ', 'Renceng', 6, 6850, 0.5, '=D4/C4*E4'],
    ['Nissin Gabin Susu 140gr', 'Bungkus', 12, 7990, 18, '=D5/C5*E5'],
    ['Aluminium Foil (13x45 cm)', 'Roll', 58, 25000, 9, '=D6/C6*E6'],
    ['Bliss Baking Paper', 'Roll', 28, 18100, 1, '=D7/C7*E7'],
    ['PopIce Strawberry', 'Pack', 5, 6400, 2, '=D8/C8*E8'],
    ['Selai Paletta Strawberry', 'Pack', 240, 12100, 30, '=D9/C9*E9'],
    ['Prochiz Spready', 'Pack', 160, 11960, 64, '=D10/C10*E10'],
    ['Oreo Vanila', 'Pack', 9, 8450, 7, '=D11/C11*E11'],
    ['PopIce Coklat', 'Pack', 5, 6400, 2, '=D12/C12*E12'],
    ['Lagie Choco Chip', 'Pack', 250, 19550, 62.5, '=D13/C13*E13'],
    ['Ice Gel (Promo/Add-on)', 'Pack', 36, 22750, 1, '=D14/C14*E14'],
    ['Thermal Bag (Promo/Add-on)', 'Pack', 10, 27000, 1, '=D15/C15*E15'],
  ];
  sh.getRange(3, 1, bahanRows.length, 6).setValues(bahanRows);
  sh.getRange('D3:D15').setNumberFormat('"Rp "#,##0');
  sh.getRange('F3:F15').setNumberFormat('"Rp "#,##0').setBackground(V2_CONFIG.COLORS.FORMULA_BG);

  // Blok 2: HPP per Varian (A17:F23)
  sh.getRange('A17').setValue('HPP PER VARIAN (9 Pcs / Loyang)')
    .setFontWeight('bold').setFontColor(V2_CONFIG.COLORS.HEADER_TEXT).setFontSize(11);

  sh.getRange('A18:F18').setValues([['Varian', 'Biaya Dasar', 'Biaya Topping', 'HPP / Loyang', 'HPP / Pcs', 'Margin HET']]);
  styleHeaderRow_(sh.getRange('A18:F18'));

  const varianRows = [
    ['Strawberry', '=SUM(F3:F7)', '=F8+F9', '=B19+C19', '=D19/9', '=($B$26-E19)/$B$26'],
    ['Keju', '=SUM(F3:F7)', '=F10', '=B20+C20', '=D20/9', '=($B$26-E20)/$B$26'],
    ['Cookies & Cream', '=SUM(F3:F7)', '=F11', '=B21+C21', '=D21/9', '=($B$26-E21)/$B$26'],
    ['Coklat', '=SUM(F3:F7)', '=F12+F13', '=B22+C22', '=D22/9', '=($B$26-E22)/$B$26'],
    ['Biaya 1 Set Promo', '=F14+F15', 0, '=B23', '=B23', ''],
  ];
  sh.getRange(19, 1, varianRows.length, 6).setValues(varianRows);
  sh.getRange('B19:E23').setNumberFormat('"Rp "#,##0').setBackground(V2_CONFIG.COLORS.FORMULA_BG);
  sh.getRange('F19:F22').setNumberFormat('0.0%').setBackground(V2_CONFIG.COLORS.FORMULA_BG);

  // Blok 3: Parameter Opsi A (A25:C29)
  sh.getRange('A25').setValue('PARAMETER KEUANGAN (OPSI A)')
    .setFontWeight('bold').setFontColor(V2_CONFIG.COLORS.HEADER_TEXT).setFontSize(11);

  const params = [
    ['HET Reguler', 12000, 'Rp / pcs'],
    ['Hak Pemilik', 0.85, '% Laba Bersih'],
    ['Dana Cadangan', 0.15, '% Laba Bersih'],
    ['Target Profit Bulanan', 500000, 'Rp / bulan'],
  ];
  sh.getRange('A26:C29').setValues(params);
  sh.getRange('B26').setNumberFormat('"Rp "#,##0');
  sh.getRange('B27:B28').setNumberFormat('0%');
  sh.getRange('B29').setNumberFormat('"Rp "#,##0');

  const widths = [210, 100, 105, 115, 115, 115];
  widths.forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
}

function buildDashboardSheet_(sh) {
  sh.getRange('A1').setValue('gabinny — Ringkasan Keuangan')
    .setFontWeight('bold').setFontColor(V2_CONFIG.COLORS.HEADER_TEXT).setFontSize(13);
  sh.getRange('B1').setValue('Read-Only').setFontColor('#755C50').setFontStyle('italic');

  // Filter Batch di B2
  sh.getRange('A2').setValue('Filter Batch').setFontWeight('bold');
  sh.getRange('B2').setValue('Semua Batch')
    .setBackground(V2_CONFIG.COLORS.ACCENT_BG)
    .setFontColor(V2_CONFIG.COLORS.HEADER_TEXT)
    .setFontWeight('bold');
  sh.getRange('C2').setValue('Pilih batch atau "Semua Batch"').setFontColor('#755C50');

  const filterList = ['Semua Batch'].concat(V2_CONFIG.BATCH_OPTIONS);
  const dvFilter = SpreadsheetApp.newDataValidation().requireValueInList(filterList, true).setAllowInvalid(true).build();
  sh.getRange('B2').setDataValidation(dvFilter);

  // Blok 1: 8 Indikator Inti (A4:C12)
  sh.getRange('A4:C4').setValues([['Indikator Utama', 'Nilai', 'Keterangan']]);
  styleHeaderRow_(sh.getRange('A4:C4'));

  const kpiRows = [
    [
      'Total Terjual',
      '=IF($B$2="Semua Batch",SUM(Orders!N2:N),SUMIF(Orders!A2:A,$B$2,Orders!N2:N))',
      'pcs',
    ],
    [
      'Omzet Masuk (Lunas)',
      '=IF($B$2="Semua Batch",SUMIF(Orders!L2:L,"Lunas",Orders!O2:O),SUMIFS(Orders!O2:O,Orders!L2:L,"Lunas",Orders!A2:A,$B$2))',
      'Kas diterima',
    ],
    [
      'Piutang (Belum Lunas)',
      '=IF($B$2="Semua Batch",SUMIF(Orders!L2:L,"Belum Lunas",Orders!O2:O),SUMIFS(Orders!O2:O,Orders!L2:L,"Belum Lunas",Orders!A2:A,$B$2))',
      'Belum dibayar',
    ],
    [
      'HPP + Promo Terjual',
      '=IF($B$2="Semua Batch",SUM(Orders!D2:D)*HPP!E19+SUM(Orders!E2:E)*HPP!E20+SUM(Orders!F2:F)*HPP!E21+SUM(Orders!G2:G)*HPP!E22+COUNTIF(Orders!J2:J,"Free 1 Set")*HPP!B23,SUMIF(Orders!A2:A,$B$2,Orders!D2:D)*HPP!E19+SUMIF(Orders!A2:A,$B$2,Orders!E2:E)*HPP!E20+SUMIF(Orders!A2:A,$B$2,Orders!F2:F)*HPP!E21+SUMIF(Orders!A2:A,$B$2,Orders!G2:G)*HPP!E22+COUNTIFS(Orders!A2:A,$B$2,Orders!J2:J,"Free 1 Set")*HPP!B23)',
      'Biaya produksi & promo',
    ],
    [
      'Estimasi Laba Bersih',
      '=(B6+B7)-B8',
      'Omzet total - HPP (Opsi A)',
    ],
    [
      'Hak Pemilik (85%)',
      '=B9*HPP!B27',
      '="Target "&TEXT(HPP!B29,"#,##0")&" ("&TEXT(B10/HPP!B29,"0.0%")&")"',
    ],
    [
      'Dana Cadangan (15%)',
      '=B9*HPP!B28',
      'Kas reinvestasi',
    ],
    [
      'Total Belanja Keluar',
      '=SUM(Belanja!I2:I)',
      '="Bahan/Kemasan: "&TEXT(SUMIF(Belanja!D2:D,"Bahan Baku",Belanja!I2:I)+SUMIF(Belanja!D2:D,"Kemasan & Promo",Belanja!I2:I),"#,##0")&" | CapEx/R&D: "&TEXT(SUMIF(Belanja!D2:D,"Peralatan (CapEx)",Belanja!I2:I)+SUMIF(Belanja!D2:D,"Uji Coba (R&D)",Belanja!I2:I),"#,##0")',
    ],
  ];
  sh.getRange(5, 1, kpiRows.length, 3).setValues(kpiRows);
  sh.getRange('B5').setNumberFormat('#,##0" pcs"');
  sh.getRange('B6:B12').setNumberFormat('"Rp "#,##0');
  sh.getRange('A9:C9').setFontWeight('bold').setBackground('#FAF6F2');

  // Blok 2: 3 Baris Kas Masuk per Metode Bayar (A14:C17)
  sh.getRange('A14:C14').setValues([['Kas Masuk per Metode (Lunas)', 'Nominal', 'Jumlah Order']]);
  styleHeaderRow_(sh.getRange('A14:C14'));

  const payRows = ['QRIS', 'TF', 'Cash'].map(function (m) {
    return [
      m,
      '=IF($B$2="Semua Batch",SUMIFS(Orders!O2:O,Orders!L2:L,"Lunas",Orders!K2:K,"' + m + '"),SUMIFS(Orders!O2:O,Orders!L2:L,"Lunas",Orders!K2:K,"' + m + '",Orders!A2:A,$B$2))',
      '=IF($B$2="Semua Batch",COUNTIFS(Orders!L2:L,"Lunas",Orders!K2:K,"' + m + '"),COUNTIFS(Orders!L2:L,"Lunas",Orders!K2:K,"' + m + '",Orders!A2:A,$B$2))&" order"',
    ];
  });
  sh.getRange(15, 1, payRows.length, 3).setValues(payRows);
  sh.getRange('B15:B17').setNumberFormat('"Rp "#,##0');

  sh.setColumnWidth(1, 225);
  sh.setColumnWidth(2, 165);
  sh.setColumnWidth(3, 330);
}

// ============================================================================
// BAGIAN 2: API WEB APP (TERHUBUNG KE GABINNY QUICK-OPS 2-TAB)
// ============================================================================

function doGet() {
  return jsonResponse_({
    ok: true,
    service: 'Gabinny Quick-Ops V2 API',
    hint: 'Gunakan HTTP POST dengan Content-Type: text/plain.',
  });
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({ ok: false, error: 'Payload kosong.' });
    }

    const payload = JSON.parse(e.postData.contents);
    const expectedToken = PropertiesService.getScriptProperties().getProperty('API_TOKEN');
    if (!expectedToken) {
      return jsonResponse_({ ok: false, error: 'API_TOKEN belum diatur di Script Properties.' });
    }
    if (!payload.token || String(payload.token) !== String(expectedToken)) {
      return jsonResponse_({ ok: false, error: 'PIN / Token salah.' });
    }

    const action = String(payload.action || '');
    if (action === 'ping') return jsonResponse_(handlePingV2_());
    if (action === 'create_order') return jsonResponse_(handleCreateOrderV2_(payload));
    return jsonResponse_({ ok: false, error: 'Action tidak dikenal: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

function getOrdersSheetV2_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(V2_CONFIG.SHEETS.ORDERS);
  if (!sh) throw new Error('Tab "Orders" belum ada. Jalankan setupSpreadsheetV2() dulu.');
  return sh;
}

function findNextEmptyOrderRow_(sh) {
  const maxRows = Math.max(sh.getMaxRows(), 2);
  const names = sh.getRange(2, 3, maxRows - 1, 1).getValues(); // Kolom C (Nama)
  for (let i = 0; i < names.length; i++) {
    if (String(names[i][0] || '').trim() === '') {
      return i + 2;
    }
  }
  // Jika semua baris penuh, otomatis tambah 50 baris baru (tanpa mentok!)
  sh.insertRowsAfter(maxRows, 50);
  return maxRows + 1;
}

function handlePingV2_() {
  const sh = getOrdersSheetV2_();
  const maxRows = Math.max(sh.getMaxRows(), 2);
  const names = sh.getRange(2, 3, maxRows - 1, 1).getValues();
  let count = 0;
  for (let i = 0; i < names.length; i++) {
    if (String(names[i][0] || '').trim() !== '') count++;
  }
  return { ok: true, sheet: sh.getName(), orderCount: count };
}

function handleCreateOrderV2_(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return { ok: false, error: 'Server sibuk. Coba lagi sebentar.' };
  }

  try {
    const reqId = String(payload.request_id || '').trim();
    const cache = CacheService.getScriptCache();
    if (reqId) {
      const cached = cache.get('v2_' + reqId);
      if (cached) {
        const parsed = JSON.parse(cached);
        parsed.deduplicated = true;
        return parsed;
      }
    }

    const batch = String(payload.batch || 'PO Batch 2').trim();
    const tipeOrder = String(payload.tipe_order || 'PO').trim();
    const nama = String(payload.nama || '').trim();
    const pembayaran = String(payload.pembayaran || 'QRIS').trim();
    const status = String(payload.status || 'Lunas').trim();
    const note = String(payload.note || '-').trim() || '-';

    if (!nama) return { ok: false, error: 'Nama wajib diisi.' };
    if (V2_CONFIG.VALID_TIPE.indexOf(tipeOrder) === -1) return { ok: false, error: 'Tipe harus PO atau Lainnya.' };
    if (V2_CONFIG.VALID_PAYMENT.indexOf(pembayaran) === -1) return { ok: false, error: 'Bayar harus QRIS, TF, atau Cash.' };
    if (V2_CONFIG.VALID_STATUS.indexOf(status) === -1) return { ok: false, error: 'Status harus Lunas atau Belum Lunas.' };

    const fl = payload.flavors || {};
    const stw = toNonNegInt_(fl.strawberry);
    const keju = toNonNegInt_(fl.keju);
    const cnc = toNonNegInt_(fl.cookies_cream);
    const ckl = toNonNegInt_(fl.coklat);
    const totalPcs = stw + keju + cnc + ckl;
    if (totalPcs < 1) return { ok: false, error: 'Minimal pesan 1 pcs.' };

    const ad = payload.addons || {};
    const addonTotal = (toNonNegInt_(ad.ice_gel) * V2_CONFIG.PRICES.ICE_GEL)
      + (toNonNegInt_(ad.thermal_bag) * V2_CONFIG.PRICES.THERMAL_BAG);

    let hargaPcs = V2_CONFIG.PRICES.PO;
    if (tipeOrder === 'Lainnya') {
      hargaPcs = toNonNegInt_(payload.harga_custom);
      if (hargaPcs < 1000) return { ok: false, error: 'Harga custom minimal Rp 1.000.' };
    }

    let freeText = '-';
    const customFree = payload.custom_free === true || payload.event_free === true;
    if (tipeOrder === 'PO' && totalPcs >= V2_CONFIG.FREE_MIN_PCS) {
      freeText = V2_CONFIG.FREE_LABEL;
    } else if (tipeOrder === 'Lainnya' && customFree && totalPcs >= V2_CONFIG.FREE_MIN_PCS) {
      freeText = V2_CONFIG.FREE_LABEL;
    }

    const sh = getOrdersSheetV2_();
    const row = findNextEmptyOrderRow_(sh);

    // Tulis tepat 13 kolom input A:M
    const valuesAM = [
      batch, tipeOrder, nama,
      stw, keju, cnc, ckl,
      addonTotal, hargaPcs, freeText,
      pembayaran, status, note,
    ];
    sh.getRange(row, 1, 1, 13).setValues([valuesAM]);

    // Pastikan formula N & O selalu terpasang (termasuk bila baru tambah baris)
    if (!sh.getRange(row, 14).getFormula()) {
      sh.getRange(row, 14).setFormula('=IF(C' + row + '="","",SUM(D' + row + ':G' + row + '))')
        .setBackground(V2_CONFIG.COLORS.FORMULA_BG).setNumberFormat('#,##0');
    }
    if (!sh.getRange(row, 15).getFormula()) {
      sh.getRange(row, 15).setFormula('=IF(C' + row + '="","",N' + row + '*I' + row + '+H' + row + ')')
        .setBackground(V2_CONFIG.COLORS.FORMULA_BG).setNumberFormat('"Rp "#,##0');
    }

    SpreadsheetApp.flush();

    const sheetPcs = Number(sh.getRange(row, 14).getValue()) || totalPcs;
    const sheetBayar = Number(sh.getRange(row, 15).getValue()) || (totalPcs * hargaPcs + addonTotal);

    const resObj = {
      ok: true,
      deduplicated: false,
      row: row,
      nama: nama,
      total_pcs: sheetPcs,
      harga_pcs: hargaPcs,
      total_bayar: sheetBayar,
      free_text: freeText,
    };

    if (reqId) cache.put('v2_' + reqId, JSON.stringify(resObj), 600);
    return resObj;
  } finally {
    lock.releaseLock();
  }
}

function toNonNegInt_(v) {
  const n = parseInt(v, 10);
  return isNaN(n) || n < 0 ? 0 : n;
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
