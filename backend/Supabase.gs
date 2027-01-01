/* =====================================================================
 * MILLE DCMS — Supabase.gs (v2.4.0)
 * ---------------------------------------------------------------------
 * Database bisa memakai Google Sheets (bawaan) atau Supabase, dan bisa
 * dipindah bolak-balik dari menu Integrasi → Database (khusus Owner).
 *
 *  - Aplikasi tetap memanggil Apps Script. Peramban TIDAK pernah berbicara
 *    langsung dengan Supabase, jadi login & hak akses tidak berubah.
 *  - Mode disimpan di Script Property DB_MODE ('sheets' | 'supabase').
 *  - Selama mode Supabase, tab di Google Sheets terus dicerminkan tiap
 *    5 menit (pemicuHangat). Kembali ke Spreadsheet = cermin penuh +
 *    pencocokan isi, baru mode diganti. Data Sheets tidak pernah dihapus.
 *  - Akses hanya lewat fungsi SQL mdcms_* yang meminta kunci rahasia
 *    (Script Property SUPABASE_KUNCI; di Supabase hanya tersimpan sidiknya).
 *    Karena itu cukup memakai Publishable key, bukan Secret/service_role.
 * ===================================================================== */
var SB_VERSI_SQL = 1;
var SB_TABEL_HANGAT = ['Pengguna', 'Pengaturan', 'Dokter', 'Pegawai', 'Pasien', 'Jadwal', 'Rekam_Medis', 'Master_Kategori', 'Master_Tindakan', 'Metode_Bayar', 'Master_Lain', 'Preferensi_Pengguna',
  'Tagihan', 'Pembayaran', 'Rencana_Perawatan', 'Cicilan', 'Inventaris', 'Resep', 'Mutasi_Stok', 'Pengeluaran', 'Pemasukan_Lain', 'Gaji_Bayar', 'Pengaturan_AI', 'Log_WA', 'Template_WA', 'Kontak_WA', 'Percakapan_WA', 'Reservasi_WA'];
var _SB_SKEMA_COBA = false;
function modeSupabase_() { return prop_('DB_MODE') === 'supabase'; }

/* ---------------- Panggilan ke Supabase (hanya RPC mdcms_*) ---------------- */
function sbSiap_() { return !!(prop_('SUPABASE_URL') && prop_('SUPABASE_KEY') && prop_('SUPABASE_KUNCI')); }
function sbRpc_(fn, args, o) {
  o = o || {};
  if (!sbSiap_()) throw galat_('DB_BELUM', 'Supabase belum dihubungkan. Isi Project URL dan Publishable key di Integrasi → Database.');
  var c = CacheService.getScriptCache();
  if (!o.paksa && c.get('sb_mati')) throw sbJeda_('belum pulih');
  var key = prop_('SUPABASE_KEY'), h = { apikey: key };
  if (key.indexOf('eyJ') === 0) h.Authorization = 'Bearer ' + key;                    // kunci model lama (JWT); sb_publishable_ cukup lewat apikey
  var body = { p_kunci: prop_('SUPABASE_KUNCI') }; Object.keys(args || {}).forEach(function (k) { body[k] = args[k]; });
  var opsi = { method: 'post', contentType: 'application/json', headers: h, payload: JSON.stringify(body), muteHttpExceptions: true };
  var kali = o.ulang ? 2 : 1, r = null, sebab = '';                                       // hanya BACA yang boleh diulang
  for (var i = 0; i < kali; i++) {
    if (i) Utilities.sleep(500);
    try { r = UrlFetchApp.fetch(prop_('SUPABASE_URL') + '/rest/v1/rpc/' + fn, opsi); } catch (e) { r = null; sebab = 'tidak tersambung'; continue; }
    if (r.getResponseCode() < 500) break;
    sebab = 'HTTP ' + r.getResponseCode();
  }
  var kode = r ? r.getResponseCode() : 0, teks = r ? r.getContentText() : '', j = null;
  try { j = teks ? JSON.parse(teks) : null; } catch (e) { }
  if (kode >= 200 && kode < 300) { if (o.paksa) c.remove('sb_mati'); return j; }
  var pesan = String(j && (j.message || j.msg || j.error) || '');
  if (kode >= 500 || kode === 0 || /paus/i.test(teks)) { c.put('sb_mati', '1', 60); throw sbJeda_(sebab || ('HTTP ' + kode)); }
  if (/KUNCI_SALAH/.test(pesan)) throw galat_('DB_KUNCI', 'Supabase menolak kunci aplikasi. Salin ulang SQL dari Integrasi → Database, lalu jalankan lagi di SQL Editor.');
  if (kode === 404) throw galat_('DB_SQL', 'SQL persiapan belum dijalankan di Supabase. Salin SQL dari Integrasi → Database, tempel di SQL Editor, lalu tekan Run.');
  if (kode === 401 || kode === 403) throw galat_('DB_KUNCI', 'Supabase menolak Publishable key. Salin ulang dari Settings → API Keys.');
  if (j && j.code === '23505') throw galat_('DB_BENTROK', 'Data baru saja berubah di perangkat lain. Silakan coba simpan sekali lagi.');
  throw galat_('DB_GALAT', 'Supabase menolak permintaan: ' + (pesan || ('HTTP ' + kode)).slice(0, 200));
}
function sbJeda_(sebab) {
  var e = galat_('DB_JEDA', 'Database Supabase sedang tidak bisa dihubungi, jadi perubahan belum tersimpan. Coba lagi sebentar. Bila berlanjut, Owner membuka Integrasi → Database.');
  e.sebab = sebab; return e;
}

/* ---------------- Bentuk nilai: sama persis di Sheets dan Supabase ---------------- */
function sbNilai_(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') v = JSON.stringify(v);
  return String(v).replace(/\u0000/g, '').replace(/\r\n?/g, '\n').replace(/^'+/, '').slice(0, 49000);
}
function sbBaris_(kolom, r, i) { return [i + 2].concat(kolom.map(function (c) { return sbNilai_(r[c]); })); }   // _no = nomor baris di tab Sheets
function sbKeRows_(x) {
  var rows = [];
  (x.baris || []).forEach(function (b) {
    var i = Number(b[0]) - 2; while (rows.length < i) rows.push({ __kosong: true });
    var o = {}; x.kolom.forEach(function (k, n) { o[k] = b[n + 1] === null || b[n + 1] === undefined ? '' : b[n + 1]; }); rows[i] = o;
  });
  return rows;
}

/* ---------------- Muat tabel (dipanggil muatTabel_ di Kode.gs saat cache kosong) ---------------- */
/** Mengambil tabel yang diminta sekaligus tabel lain yang belum ada di cache: satu kali jalan. */
function sbMuat_(t) {
  var c = CacheService.getScriptCache(), minta = [t], kunci = {};
  SB_TABEL_HANGAT.forEach(function (n) { if (n !== t && !_DB[n]) kunci['t_' + n + '_' + versi_('tab_' + n)] = n; });
  var ada = c.getAll(Object.keys(kunci)) || {};
  Object.keys(kunci).forEach(function (k) { if (ada[k] == null) minta.push(kunci[k]); });
  try {
    var h = sbRpc_('mdcms_baca', { p_tabel: minta }, { ulang: true });
    if (!h[t] && CC.SKEMA[t] && !_SB_SKEMA_COBA) {                                       // v2.8.0: tabel baru belum ada → dibuat sendiri, lalu dibaca lagi
      _SB_SKEMA_COBA = true; sbSkema_();
      var h2 = sbRpc_('mdcms_baca', { p_tabel: [t] }, { ulang: true }); if (h2[t]) h[t] = h2[t];
    }
    minta.forEach(function (n) {
      if (!h[n]) return;
      var d = { head: h[n].kolom, rows: sbKeRows_(h[n]) };
      if (!_DB[n]) _DB[n] = { head: d.head, rows: d.rows, n0: d.rows.length, idx: null };
      CacheX.put('t_' + n + '_' + versi_('tab_' + n), d, 3600);
    });
    if (!_DB[t]) throw galat_('DB_SQL', 'Tabel ' + t + ' belum ada di Supabase. Di editor Apps Script, pilih fungsi sinkronSkema lalu tekan Run.');
    return _DB[t];
  } catch (e) {
    if (e.code !== 'DB_JEDA') throw e;
    // Supabase tidak bisa dihubungi: layar tetap bisa MEMBACA cermin di Sheets. Menulis ditolak di flush_.
    var s = bacaSheet_(t); s.cermin = true; _DB[t] = s;
    return s;
  }
}

/* ---------------- Simpan perubahan (satu transaksi untuk semua tabel) ---------------- */
var SB_AKSI_RINGAN = { 'auth.login': 1, 'auth.google': 1, 'pref.simpan': 1 };
function sbFlush_() {
  var data = {}, tabel = Object.keys(_PEND);
  if (!tabel.length) return;
  var rusak = tabel.some(function (t) { return _DB[t] && _DB[t].cermin; });
  if (rusak) {
    if (SB_AKSI_RINGAN[_AKSI_KINI]) { _PEND = {}; return; }                             // masuk aplikasi tetap bisa; hanya catatan waktu login yang dilewati
    throw sbJeda_('membaca cermin');
  }
  /* v2.10.0: tabel yang hanya ditambah (Audit_Log) tidak dimuat; cukup nomor baris terakhirnya. Belum diketahui → ditaksir dari jumlah barisnya (jawaban 2 KB);
     bila taksirannya sudah dipakai baris lain, database menolak seluruh simpanan dan tabelnya baru dimuat. */
  var taksir = true, akhir = function (t) { var n = barisAkhir_(t); if (n === null && taksir) { var st = sbRpc_('mdcms_status', {}, { ulang: true }).tabel[t]; n = st ? Number(st.n) : null; } if (n === null) { _DB[t] = null; n = muatTabelBaru_(t).rows.length; if (_DB[t] && _DB[t].cermin) throw sbJeda_('membaca cermin'); _DB[t] = null; } return n; };
  var susun = function () {
    data = {};
    tabel.forEach(function (t) {
      var p = _PEND[t], d = p.buta ? { head: CC.SKEMA[t], n0: akhir(t) } : _DB[t], kolom = d.head.filter(String), o = { kolom: kolom, ubah: [], tambah: [], hapus: [] };
      Object.keys(p.ubah).map(Number).sort(function (a, b) { return a - b; }).forEach(function (i) { if (d.rows[i].__kosong) o.hapus.push(i + 2); else o.ubah.push(sbBaris_(kolom, d.rows[i], i)); });
      p.tambah.forEach(function (r, i) { o.tambah.push(sbBaris_(kolom, r, d.n0 + i)); });
      if (o.ubah.length || o.tambah.length || o.hapus.length) data[t] = o;
      if (p.buta) p.n1 = d.n0 + p.tambah.length;
    });
  };
  var buta = tabel.filter(function (t) { return _PEND[t].buta; }), lupa = function () { buta.forEach(function (t) { barisAkhir_(t, null); }); };
  var ubahTab;
  try { susun(); }
  catch (e) { if (e.code === 'DB_JEDA' && SB_AKSI_RINGAN[_AKSI_KINI]) { _PEND = {}; return; } throw e; }
  ubahTab = Object.keys(data);
  if (ubahTab.length) {
    try {
      try { sbRpc_('mdcms_tulis', { p_data: data }); }
      catch (e) {
        if (e.code !== 'DB_BENTROK' || !buta.length) throw e;                                // nomor baris yang diingat sudah dipakai: transaksi batal utuh, jadi aman dihitung ulang dan dikirim sekali lagi
        taksir = false; lupa(); naikkanVersi_(buta.map(function (t) { return 'tab_' + t; })); susun(); sbRpc_('mdcms_tulis', { p_data: data });
      }
    } catch (e) {
      lupa();
      naikkanVersi_(ubahTab.map(function (t) { return 'tab_' + t; }).concat(['umum']));  // hasil tulis tidak pasti → paksa baca ulang
      if (e.code === 'DB_JEDA' && SB_AKSI_RINGAN[_AKSI_KINI]) { _PEND = {}; return; }
      throw e;
    }
    ubahTab.forEach(function (t) { var p = _PEND[t]; if (p.buta) { barisAkhir_(t, p.n1); return; } _DB[t].n0 = _DB[t].rows.length; if (TABEL_TAMBAH[t]) barisAkhir_(t, _DB[t].n0); });
  }
  return ubahTab;
}

/* ---------------- Cermin Supabase → Sheets ---------------- */
function sheetUntuk_(t, kolom) {
  var sh = ss_().getSheetByName(t); if (!sh) sh = ss_().insertSheet(t);
  var n = sh.getLastColumn(), head = n ? sh.getRange(1, 1, 1, n).getValues()[0].map(String) : [];
  var kurang = kolom.filter(function (k) { return head.indexOf(k) < 0; });
  if (kurang.length) { sh.getRange(1, head.length + 1, 1, kurang.length).setValues([kurang]); head = head.concat(kurang); sh.getRange(1, 1, sh.getMaxRows(), head.length).setNumberFormat('@'); }
  return { sh: sh, head: head };
}
/** Menyamakan satu tab dengan Supabase. Hanya baris yang berbeda yang ditulis. DIPANGGIL DI DALAM KUNCI. */
function cerminTabel_(t, x, terimaSusut) { return cerminTulis_(cerminBanding_(t, x, terimaSusut)); }
/** v2.10.0: bagian yang lama (membaca dan membandingkan), tidak mengubah isi baris apa pun, jadi boleh di luar kunci. */
function cerminBanding_(t, x, terimaSusut) {
  var k = sheetUntuk_(t, x.kolom), sh = k.sh, head = k.head, target = sbKeRows_(x), kini = bacaSheet_(t).rows;
  var isi = function (a) { return a.filter(function (r) { return !r.__kosong; }).length; }, nS = isi(target), nK = isi(kini);
  if (!terimaSusut && nK >= 20 && nS < nK / 2) throw galat_('DB_SUSUT', 'Tabel ' + t + ' di Supabase berisi ' + nS + ' baris, padahal di Spreadsheet ada ' + nK + '. Spreadsheet tidak diubah agar datanya aman.');
  var n = Math.max(target.length, kini.length), beda = [], teks = function (r) { return head.map(function (c) { return c ? sbNilai_(r && r[c]) : ''; }); };
  var T = [], S = '\u001f';
  for (var i = 0; i < n; i++) { T[i] = teks(target[i]); if (T[i].join(S) !== teks(kini[i]).join(S)) beda.push(i); }
  return { sh: sh, head: head, T: T, beda: beda, n: n };
}
/** Bagian yang singkat: menulis baris yang berbeda saja. DIPANGGIL DI DALAM KUNCI. */
function cerminTulis_(b) {
  var sh = b.sh, head = b.head, T = b.T, beda = b.beda, n = b.n;
  if (!beda.length) return 0;
  var maks = sh.getMaxRows(); if (n + 1 > maks) sh.insertRowsAfter(maks, n + 1 - maks + 500);
  for (var a = 0; a < beda.length; a++) {
    var m = beda[a], z = m; while (a + 1 < beda.length && beda[a + 1] - z <= 1 && z - m < 1000) { a++; z = beda[a]; }
    sh.getRange(m + 2, 1, z - m + 1, head.length).setValues(T.slice(m, z + 1).map(function (r) { return r.map(sel_); }));
  }
  return beda.length;
}
/** v2.10.0: membaca dan membandingkan di luar kunci supaya orang yang sedang menyimpan tidak ikut menunggu; kunci hanya dipegang saat menulis ke Sheets.
 *  Bila tabelnya berubah di tengah jalan (nomor versinya lain) atau mode database berganti, hasil bandingnya dibuang dan diulang. */
function cerminSingkat_(t) {
  var versiKini = function () { _VERS = null; return versi_('tab_' + t); };
  for (var i = 0; i < 4; i++) {
    _PROP = null; if (!modeSupabase_()) return false;
    var pindah = prop_('DB_PINDAH_PADA'), v = versiKini(), dalam = i === 3, l = LockService.getScriptLock(), b = null;   // tabel terus berubah: kali terakhir seluruhnya di dalam kunci, seperti sebelumnya
    if (!dalam) b = cerminBanding_(t, sbRpc_('mdcms_baca', { p_tabel: [t] }, { ulang: true })[t]);
    if (b && !b.beda.length && versiKini() === v) return true;
    if (!l.tryLock(15000)) return false;
    try {
      _PROP = null; if (!modeSupabase_() || prop_('DB_PINDAH_PADA') !== pindah) return false;
      if (dalam) { cerminTabel_(t, sbRpc_('mdcms_baca', { p_tabel: [t] }, { ulang: true })[t]); return true; }
      if (versiKini() !== v) continue;
      cerminTulis_(b); SpreadsheetApp.flush(); return true;
    } finally { l.releaseLock(); }
  }
  return false;
}
/** Pemicu 5 menit & sebelum backup: hanya tabel yang berubah sejak cermin terakhir. */
function cerminkanSupabase_() {
  if (!modeSupabase_()) return 'sheets';
  var st = sbRpc_('mdcms_status', {}, { ulang: true }), lama = {}, tertunda = [], galat = '';
  try { lama = JSON.parse(prop_('DB_CERMIN', '{}')); } catch (e) { }
  Object.keys(st.tabel).forEach(function (t) {
    if (lama[t] === st.tabel[t].diubah) return;
    try { if (cerminSingkat_(t)) lama[t] = st.tabel[t].diubah; else tertunda.push(t); }
    catch (e) { galat = e.message; tertunda.push(t); console.error('Cermin ' + t + ': ' + e.message); }
  });
  PROPS.setProperties({ DB_CERMIN: JSON.stringify(lama), DB_CERMIN_GALAT: galat });
  if (!tertunda.length) PROPS.setProperty('DB_CERMIN_WAKTU', Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'));
  _PROP = null;
  return tertunda.length ? 'tertunda: ' + tertunda.join(', ') : 'ok';
}

/* ---------------- Salin Sheets → Supabase + pencocokan isi ---------------- */
function sbKirimTabel_(t) {
  var s = bacaSheet_(t), kolom = s.head.filter(String), baris = [];
  s.rows.forEach(function (r, i) { if (!r.__kosong) baris.push(sbBaris_(kolom, r, i)); });
  var awal = true, i = 0;
  do {
    var o = {}; o[t] = { kolom: kolom, tambah: baris.slice(i, i + 1000), kosongkan: awal };
    sbRpc_('mdcms_tulis', { p_data: o }, { paksa: true }); awal = false; i += 1000;
  } while (i < baris.length);
  return baris.length;
}
function sidikSheet_(t, kolom) {
  var S = '\u001f', a = [];
  bacaSheet_(t).rows.forEach(function (r, i) { var b = sbBaris_(kolom, r, i); if (!r.__kosong) a.push(b.join(S)); });
  return { n: a.length, sidik: md5_(a.join('\u001e')) };
}
function md5_(s) { return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, s, Utilities.Charset.UTF_8).map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join(''); }
/** Daftar tabel yang isinya tidak sama persis antara Sheets dan Supabase. */
function sbBeda_(tabel) {
  var h = sbRpc_('mdcms_sidik', { p_tabel: tabel }, { ulang: true, paksa: true });
  return tabel.filter(function (t) { var x = h[t]; if (!x) return true; var s = sidikSheet_(t, x.kolom); return s.n !== x.n || s.sidik !== x.sidik; });
}
/** Buat tabel/kolom yang belum ada di Supabase (tidak pernah menghapus). */
function sbSkema_() {
  var sk = {};
  Object.keys(CC.SKEMA).forEach(function (t) {
    var kolom = CC.SKEMA[t].slice(), sh = ss_().getSheetByName(t), n = sh ? sh.getLastColumn() : 0;
    if (n) sh.getRange(1, 1, 1, n).getValues()[0].map(String).forEach(function (k) { if (k && kolom.indexOf(k) < 0) kolom.push(k); });   // kolom tambahan buatan klinik ikut
    sk[t] = kolom;
  });
  return sbRpc_('mdcms_skema', { p_skema: sk }, { paksa: true });
}

/* ---------------- Aksi menu Integrasi → Database (Owner) ---------------- */
function daftarAksiDb_() {
  var O = ['owner'], T = function (fn) { return { roles: O, tulis: true, tanpaKunci: true, fn: fn }; };
  CC.A['db.status'] = { roles: O, fn: apiDbStatus_ };
  CC.A['db.sql'] = T(function () { return { sql: sqlSupabase_(kunciAplikasi_()) }; });
  CC.A['db.hubungkan'] = T(apiDbHubungkan_);
  CC.A['db.uji'] = T(function (ctx) { sbSkema_(); return apiDbStatus_(ctx, { cek: true }); });
  CC.A['db.salin'] = T(apiDbSalin_);
  CC.A['db.pindah'] = T(apiDbPindah_);
  CC.A['db.cermin'] = T(function (ctx) { cerminkanSupabase_(); return apiDbStatus_(ctx, {}); });
  CC.A['db.pemicu'] = T(function (ctx) { pasangPemicu(); return apiDbStatus_(ctx, {}); });
  CC.A['db.ingatUji'] = T(function () { var h = kirimIngat_(CC.ingatDb(), CC.teksIngatDb({ uji: true })); if (!h.ok) throw galat_('VALIDATION', 'Pesan tes belum terkirim. ' + h.pesan); return h; });
}
function kunciAplikasi_() { var k = prop_('SUPABASE_KUNCI'); if (!k) { k = acak_(48); setRahasia_('SUPABASE_KUNCI', k); } return k; }
function catatDb_(ctx, ringkas) { kunci_(function () { CC.audit(ctx, 'DATABASE', 'Pengaturan', 'db', ringkas); }); }
function pemicuAda_() { try { return ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'pemicuHangat'; }); } catch (e) { return null; } }
function apiDbStatus_(ctx, d) {
  _PROP = null;
  var h = { mode: modeSupabase_() ? 'supabase' : 'sheets', url: prop_('SUPABASE_URL'), key_samar: samarkan_(prop_('SUPABASE_KEY')), siap: sbSiap_(), sheet_url: 'https://docs.google.com/spreadsheets/d/' + prop_('SPREADSHEET_ID'),
    tabel: Object.keys(CC.SKEMA), cermin: { waktu: prop_('DB_CERMIN_WAKTU'), galat: prop_('DB_CERMIN_GALAT') }, pindah_pada: prop_('DB_PINDAH_PADA'), pemicu: pemicuAda_(), ingat: CC.ingatDb(), terakhir_ubah: CC.terakhirUbahData(), sambung: null };
  if (d && d.cek && h.siap) {
    try {
      var s = sbRpc_('mdcms_status', {}, { ulang: true, paksa: true }), n = 0; Object.keys(s.tabel).forEach(function (t) { n += s.tabel[t].n; });
      h.sambung = { ok: true, baris: n, tabel: Object.keys(s.tabel).length, ukuran_mb: Math.round(s.ukuran / 104857.6) / 10 };
    } catch (e) { h.sambung = { ok: false, kode: e.code, pesan: e.code === 'DB_JEDA' ? 'Supabase tidak bisa dihubungi (' + (e.sebab || '-') + '). Mungkin proyeknya sedang dijeda. Buka dashboard Supabase, lalu tekan Resume project.' : e.message }; }
  }
  return h;
}
function apiDbHubungkan_(ctx, d) {
  var url = String(d.url || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, ''), key = String(d.key || '').trim(), f = {};
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) f.url = 'Bentuknya https://xxxx.supabase.co';
  var ganti = !!key || !prop_('SUPABASE_KEY'), jwt = /^eyJ[\w-]+\.([\w-]+)\.[\w-]+$/.exec(key), peran = '';
  if (jwt) { try { var b = jwt[1]; while (b.length % 4) b += '='; peran = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(b)).getDataAsString()).role; } catch (e) { } }
  if (ganti) {
    if (/^sb_secret_/.test(key) || peran === 'service_role') f.key = 'Ini kunci rahasia. Pakai yang bernama Publishable key';
    else if (!/^sb_publishable_[\w-]{10,}$/.test(key) && peran !== 'anon') f.key = 'Salin Publishable key (diawali sb_publishable_)';
  }
  if (Object.keys(f).length) { var g = galat_('VALIDATION', 'Periksa kembali isian yang ditandai.'); g.fields = f; throw g; }
  if (modeSupabase_() && url !== prop_('SUPABASE_URL')) throw galat_('VALIDATION', 'Aplikasi sedang memakai Supabase. Kembali ke Spreadsheet dulu sebelum mengganti proyek.');
  setRahasia_('SUPABASE_URL', url); if (ganti) setRahasia_('SUPABASE_KEY', key); kunciAplikasi_();
  CacheService.getScriptCache().remove('sb_mati');
  catatDb_(ctx, 'menghubungkan proyek Supabase');
  return apiDbStatus_(ctx, {});
}
/** Satu tabel per panggilan (dipanggil berurutan dari layar), jadi tidak terkena batas waktu Apps Script. */
function apiDbSalin_(ctx, d) {
  var t = String(d.tabel || ''); if (!CC.SKEMA[t]) throw galat_('VALIDATION', 'Tabel tidak dikenal.');
  if (d.tujuan === 'supabase') {
    if (modeSupabase_()) throw galat_('VALIDATION', 'Aplikasi sudah memakai Supabase.');
    return kunci_(function () { if (modeSupabase_()) throw galat_('VALIDATION', 'Aplikasi sudah memakai Supabase.'); return { tabel: t, baris: sbKirimTabel_(t) }; });
  }
  if (!modeSupabase_()) throw galat_('VALIDATION', 'Aplikasi sudah memakai Spreadsheet.');
  return kunci_(function () { if (!modeSupabase_()) throw galat_('VALIDATION', 'Aplikasi sudah memakai Spreadsheet.'); return { tabel: t, baris: cerminTabel_(t, sbRpc_('mdcms_baca', { p_tabel: [t] }, { ulang: true, paksa: true })[t], !!d.terimaSusut) }; });
}
/** Langkah terakhir: di dalam kunci (tidak ada yang bisa menulis), cocokkan isi SEMUA tabel, baru ganti mode. */
function apiDbPindah_(ctx, d) {
  var tujuan = d.tujuan === 'supabase' ? 'supabase' : 'sheets', semua = Object.keys(CC.SKEMA), darurat = false;
  if ((tujuan === 'supabase') === modeSupabase_()) return apiDbStatus_(ctx, {});
  kunci_(function () {
    if ((tujuan === 'supabase') === modeSupabase_()) return;
    if (tujuan === 'supabase') {
      sbBeda_(semua).forEach(function (t) { sbKirimTabel_(t); });
    } else if (d.paksa) {
      var hidup = true; try { sbRpc_('mdcms_status', {}, { ulang: true, paksa: true }); } catch (e) { hidup = false; }
      if (hidup) throw galat_('VALIDATION', 'Supabase sudah bisa dihubungi. Pakai tombol Kembali ke Spreadsheet biasa agar data terbaru ikut.');
      darurat = true;
    } else {
      sbBeda_(semua).forEach(function (t) { cerminTabel_(t, sbRpc_('mdcms_baca', { p_tabel: [t] }, { ulang: true, paksa: true })[t], !!d.terimaSusut); });
    }
    if (!darurat) {
      var beda = sbBeda_(semua);
      if (beda.length) throw galat_('DB_BEDA', 'Isi tabel berikut belum sama persis, jadi database belum dipindahkan: ' + beda.join(', ') + '. Coba sekali lagi.');
    }
    PROPS.setProperties({ DB_MODE: tujuan, DB_PINDAH_PADA: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'), DB_CERMIN: '{}', DB_CERMIN_GALAT: '', DB_INGAT_UNTUK: '' });
    if (!darurat) PROPS.setProperty('DB_CERMIN_WAKTU', Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'));
    _PROP = null; bersihkanCache(); _DB = {};
  });
  catatDb_(ctx, tujuan === 'supabase' ? 'pindah ke Supabase' : darurat ? 'kembali ke Spreadsheet (darurat, memakai cermin terakhir)' : 'kembali ke Spreadsheet');
  return apiDbStatus_(ctx, {});
}
/** Jalankan dari editor Apps Script bila aplikasi tidak bisa dibuka sama sekali. */
function kembaliKeSpreadsheet() {
  pasangEnv_(); var ctx = { u: { u: '__editor', r: 'owner', n: 'Editor Apps Script' } }, h;
  try { h = apiDbPindah_(ctx, { tujuan: 'sheets' }); } catch (e) { if (e.code !== 'DB_JEDA') throw e; h = apiDbPindah_(ctx, { tujuan: 'sheets', paksa: true }); }
  Logger.log('✅ Database aktif: ' + h.mode + '. Cermin terakhir: ' + (h.cermin.waktu || '-'));
}

/* ---------------- Pengingat: satu pesan bila data lama tidak diubah ---------------- */
function kirimIngat_(s, pesan) {
  var ok = [], gagal = [];
  if (s.email) { try { MailApp.sendEmail(s.email, pesan.judul, pesan.isi); ok.push('email'); } catch (e) { gagal.push('Email: ' + (/permission|izin|authoriz|scope/i.test(e.message) ? 'izin kirim email belum diberikan (jalankan izinkanEmail di editor Apps Script)' : e.message)); } }
  if (s.wa) { try { var r = fonnte_('send', { target: s.wa, message: pesan.isi, countryCode: '62' }); if (r.code === 200 && r.j.status) ok.push('WhatsApp'); else gagal.push('WhatsApp: ' + (r.j.reason || ('HTTP ' + r.code))); } catch (e) { gagal.push('WhatsApp: ' + e.message); } }
  if (!s.email && !s.wa) gagal.push('Email atau nomor WhatsApp belum diisi.');
  return { ok: ok.length > 0, pesan: (ok.length ? 'Terkirim lewat ' + ok.join(' dan ') + '. ' : '') + gagal.join(' ') };
}
/** Dipanggil pemicuHangat. Sehari sekali; satu pengingat per masa sepi. */
function ingatkanDb_() {
  if (!modeSupabase_()) return 'sheets';
  pasangEnv_();
  var kini = new Date(), hari = Utilities.formatDate(kini, TZ, 'yyyy-MM-dd');
  if (prop_('DB_INGAT_TGL') === hari) return 'sudah';
  var s = CC.ingatDb(); if (!s.aktif || Number(Utilities.formatDate(kini, TZ, 'H')) < s.jam) return 'belum';
  var putus = false; try { sbRpc_('mdcms_status', {}, { ulang: true, paksa: true }); } catch (e) { putus = e.code === 'DB_JEDA'; }
  var akhir = CC.terakhirUbahData() || prop_('DB_PINDAH_PADA'), sepi = CC.hariSejak(akhir), pesan = null, tanda = prop_('DB_INGAT_UNTUK');
  if (putus) { if (tanda !== 'putus') { pesan = CC.teksIngatDb({ putus: true, cermin: prop_('DB_CERMIN_WAKTU') }); tanda = 'putus'; } }
  else if (sepi >= s.hari && tanda !== akhir) { pesan = CC.teksIngatDb({ hari: sepi }); tanda = akhir; }
  else if (tanda === 'putus') tanda = '';
  var h = pesan ? kirimIngat_(s, pesan) : null;
  if (h && !h.ok) { console.error('Pengingat database: ' + h.pesan); return 'gagal'; }         // dicoba lagi pada putaran berikutnya
  PROPS.setProperties({ DB_INGAT_TGL: hari, DB_INGAT_UNTUK: tanda }); _PROP = null;
  return h ? 'terkirim' : 'aman';
}
/** Jalankan sekali dari editor setelah pembaruan v2.4.0, lalu tekan Izinkan. */
function izinkanEmail() { Logger.log('✅ Izin email aktif. Sisa kuota hari ini: ' + MailApp.getRemainingDailyQuota()); }

/* ---------------- SQL persiapan (disalin dari layar ke Supabase → SQL Editor) ---------------- */
function sqlSupabase_(kunci) {
  var sidik = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, kunci, Utilities.Charset.UTF_8).map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
  return SB_SQL.join('\n').replace('__SIDIK__', sidik).replace('__VERSI__', String(SB_VERSI_SQL));
}
var SB_SQL = [
  "-- Mille DCMS: persiapan Supabase. Aman dijalankan berulang kali, tidak menghapus data.",
  "-- Semua tabel terkunci (RLS aktif tanpa izin). Data hanya bisa dibuka lewat fungsi mdcms_* dengan kunci aplikasi.",
  "begin;",
  "create schema if not exists mdcms_privat;",
  "revoke all on schema mdcms_privat from public, anon, authenticated;",
  "create table if not exists mdcms_privat.pengaturan (id text primary key, nilai text not null);",
  "create table if not exists mdcms_privat.tabel (nama text primary key, kolom text[] not null, diubah timestamptz not null default clock_timestamp());",
  "insert into mdcms_privat.pengaturan values ('kunci', '__SIDIK__'), ('versi', '__VERSI__') on conflict (id) do update set nilai = excluded.nilai;",
  "",
  "create or replace function mdcms_privat.cek(p_kunci text) returns void language plpgsql security definer set search_path = '' as $$",
  "begin",
  "  if p_kunci is null or not exists (select 1 from mdcms_privat.pengaturan where id = 'kunci' and nilai = pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_kunci, 'UTF8')), 'hex')) then",
  "    raise exception 'KUNCI_SALAH';",
  "  end if;",
  "end $$;",
  "",
  "-- Membuat tabel & kolom yang belum ada",
  "create or replace function public.mdcms_skema(p_kunci text, p_skema jsonb) returns integer language plpgsql security definer set search_path = '' as $$",
  "declare t text; k text; n integer := 0;",
  "begin",
  "  perform mdcms_privat.cek(p_kunci);",
  "  for t in select jsonb_object_keys(p_skema) loop",
  "    if t !~ '^[A-Z][A-Za-z0-9_]{1,50}$' then raise exception 'Nama tabel tidak valid: %', t; end if;",
  "    if to_regclass(format('public.%I', t)) is not null and not exists (select 1 from mdcms_privat.tabel where nama = t) then",
  "      raise exception 'Tabel % sudah ada di proyek ini dan bukan milik Mille DCMS. Pakai proyek Supabase yang baru.', t;",
  "    end if;",
  "    execute format('create table if not exists public.%I (_no integer primary key, _diubah timestamptz not null default now())', t);",
  "    execute format('alter table public.%I enable row level security', t);",
  "    execute format('revoke all on table public.%I from public, anon, authenticated', t);",
  "    insert into mdcms_privat.tabel (nama, kolom) values (t, '{}') on conflict (nama) do nothing;",
  "    for k in select jsonb_array_elements_text(p_skema -> t) loop",
  "      if length(k) > 60 or k in ('', '_no', '_diubah') then raise exception 'Nama kolom tidak valid: %', k; end if;",
  "      execute format('alter table public.%I add column if not exists %I text not null default %L', t, k, '');",
  "      update mdcms_privat.tabel set kolom = kolom || k where nama = t and not (k = any (kolom));",
  "    end loop;",
  "    n := n + 1;",
  "  end loop;",
  "  return n;",
  "end $$;",
  "",
  "create or replace function public.mdcms_baca(p_kunci text, p_tabel text[]) returns jsonb language plpgsql stable security definer set search_path = '' set statement_timeout = '55s' as $$",
  "declare r record; h jsonb := '{}'; b jsonb;",
  "begin",
  "  perform mdcms_privat.cek(p_kunci);",
  "  for r in select nama, kolom from mdcms_privat.tabel where nama = any (p_tabel) loop",
  "    execute format('select coalesce(jsonb_agg(to_jsonb(array[_no::text, %s]) order by _no), ''[]'') from public.%I', (select string_agg(format('%I', k), ', ' order by i) from unnest(r.kolom) with ordinality u(k, i)), r.nama) into b;",
  "    h := h || jsonb_build_object(r.nama, jsonb_build_object('kolom', to_jsonb(r.kolom), 'baris', b));",
  "  end loop;",
  "  return h;",
  "end $$;",
  "",
  "-- Semua perubahan dalam satu panggilan tersimpan bersama, atau batal bersama",
  "create or replace function public.mdcms_tulis(p_kunci text, p_data jsonb) returns integer language plpgsql security definer set search_path = '' set statement_timeout = '55s' as $$",
  "declare t text; d jsonb; milik text[]; kol text[]; ins text; daftar text; setel text; n integer := 0; m integer;",
  "begin",
  "  perform mdcms_privat.cek(p_kunci);",
  "  for t, d in select key, value from jsonb_each(p_data) loop",
  "    select kolom into milik from mdcms_privat.tabel where nama = t;",
  "    if milik is null then raise exception 'Tabel tidak dikenal: %', t; end if;",
  "    select array_agg(x order by i) into kol from jsonb_array_elements_text(d -> 'kolom') with ordinality u(x, i);",
  "    if kol is null or not (kol <@ milik) then raise exception 'Kolom tidak dikenal di tabel %', t; end if;",
  "    select string_agg(format('%I', x), ', ' order by i), string_agg(format('coalesce(b ->> %s, '''')', i), ', ' order by i), string_agg(format('%I = excluded.%I', x, x), ', ' order by i)",
  "      into daftar, ins, setel from unnest(kol) with ordinality u(x, i);",
  "    ins := format('insert into public.%I (_no, %s) select (b ->> 0)::integer, %s from jsonb_array_elements($1) b', t, daftar, ins);",
  "    if coalesce((d ->> 'kosongkan')::boolean, false) then execute format('delete from public.%I where true', t); end if;",
  "    if jsonb_array_length(coalesce(d -> 'hapus', '[]')) > 0 then",
  "      execute format('delete from public.%I where _no in (select x::integer from jsonb_array_elements_text($1) x)', t) using d -> 'hapus';",
  "      get diagnostics m = row_count; n := n + m;",
  "    end if;",
  "    if jsonb_array_length(coalesce(d -> 'ubah', '[]')) > 0 then",
  "      execute ins || ' on conflict (_no) do update set ' || setel || ', _diubah = now()' using d -> 'ubah';",
  "      get diagnostics m = row_count; n := n + m;",
  "    end if;",
  "    if jsonb_array_length(coalesce(d -> 'tambah', '[]')) > 0 then",
  "      execute ins using d -> 'tambah';",
  "      get diagnostics m = row_count; n := n + m;",
  "    end if;",
  "    update mdcms_privat.tabel set diubah = clock_timestamp() where nama = t;",
  "  end loop;",
  "  return n;",
  "end $$;",
  "",
  "-- Sidik isi tabel, untuk memastikan Spreadsheet dan Supabase sama persis",
  "create or replace function public.mdcms_sidik(p_kunci text, p_tabel text[]) returns jsonb language plpgsql stable security definer set search_path = '' set statement_timeout = '55s' as $$",
  "declare r record; h jsonb := '{}'; n integer; s text;",
  "begin",
  "  perform mdcms_privat.cek(p_kunci);",
  "  for r in select nama, kolom from mdcms_privat.tabel where nama = any (p_tabel) loop",
  "    execute format('select count(*)::integer, md5(coalesce(string_agg(concat_ws(chr(31), _no::text, %s), chr(30) order by _no), '''')) from public.%I', (select string_agg(format('%I', k), ', ' order by i) from unnest(r.kolom) with ordinality u(k, i)), r.nama) into n, s;",
  "    h := h || jsonb_build_object(r.nama, jsonb_build_object('kolom', to_jsonb(r.kolom), 'n', n, 'sidik', s));",
  "  end loop;",
  "  return h;",
  "end $$;",
  "",
  "create or replace function public.mdcms_status(p_kunci text) returns jsonb language plpgsql stable security definer set search_path = '' set statement_timeout = '30s' as $$",
  "declare r record; h jsonb := '{}'; n integer;",
  "begin",
  "  perform mdcms_privat.cek(p_kunci);",
  "  for r in select nama, diubah from mdcms_privat.tabel loop",
  "    execute format('select count(*)::integer from public.%I', r.nama) into n;",
  "    h := h || jsonb_build_object(r.nama, jsonb_build_object('n', n, 'diubah', r.diubah));",
  "  end loop;",
  "  return jsonb_build_object('versi', (select nilai from mdcms_privat.pengaturan where id = 'versi'), 'ukuran', pg_database_size(current_database()), 'tabel', h);",
  "end $$;",
  "",
  "revoke all on all functions in schema mdcms_privat from public, anon, authenticated;",
  "revoke all on function public.mdcms_skema(text, jsonb), public.mdcms_baca(text, text[]), public.mdcms_tulis(text, jsonb), public.mdcms_sidik(text, text[]), public.mdcms_status(text) from public, anon, authenticated;",
  "grant execute on function public.mdcms_skema(text, jsonb), public.mdcms_baca(text, text[]), public.mdcms_tulis(text, jsonb), public.mdcms_sidik(text, text[]), public.mdcms_status(text) to anon;",
  "notify pgrst, 'reload schema';",
  "commit;",
  "select 'Selesai. Kembali ke aplikasi, lalu tekan Periksa sambungan.' as hasil;"
];
