/* =====================================================================
 * MILLE DCMS — BACKEND REST API (Google Apps Script)
 * ---------------------------------------------------------------------
 * Pola: gas-pro-api (JSON murni, POST text/plain) + gas-scale-turbo2
 * (DB di memori, cache 2 lapis berversi, batch, _sesudah, lock pendek)
 * + gas-rahasia-script-properties (semua rahasia di Script Properties).
 *
 * Kontrak: POST text/plain { action, token, payload }
 *   → { ok, data, error:{code,message,fields}, ms, v, cached?, tokenBaru?, sesudah? }
 * Logika bisnis ada di Logika.gs (salinan shared/logika.js).
 * ===================================================================== */
var APP_VERSION = '2.11.0';
var TZ = 'Asia/Jakarta';

/* ---------------- Script Properties: baca sekali, tulis sekali ---------------- */
var PROPS = PropertiesService.getScriptProperties();
var _PROP = null, _PROP_UBAH = {};
function prop_(k, def) { if (!_PROP) _PROP = PROPS.getProperties(); var v = _PROP[k]; return v === undefined || v === null || v === '' ? (def === undefined ? '' : def) : v; }
function setProp_(k, v) { if (!_PROP) _PROP = PROPS.getProperties(); _PROP[k] = String(v); _PROP_UBAH[k] = String(v); }
function flushProp_() { if (Object.keys(_PROP_UBAH).length) { PROPS.setProperties(_PROP_UBAH); _PROP_UBAH = {}; } }

/* ---------------- Skema otomatis (v2.0.0) ----------------
 * Sekali per versi: menambah tab & kolom yang belum ada (tidak pernah menghapus atau menimpa data).
 * Sama dengan menjalankan sinkronSkema() manual, hanya untuk yang kurang. */
function pastikanSkema_() {
  if (prop_('SKEMA_VERSI') === APP_VERSION || !prop_('SPREADSHEET_ID')) return;
  var l = LockService.getScriptLock();
  try { l.waitLock(30000); } catch (e) { return; }
  try {
    _PROP = null; if (prop_('SKEMA_VERSI') === APP_VERSION) return;
    pasangEnv_();
    var r = sinkronSkema_(ss_(), true);
    if (modeSupabase_()) sbSkema_();                                       // v2.4.0: kolom baru ikut dibuat di Supabase
    PROPS.setProperty('SKEMA_VERSI', APP_VERSION); _PROP = null;
    bersihkanCache();
    console.log('Skema v' + APP_VERSION + ': tab baru ' + (r.tabBaru.join(', ') || '-') + ', kolom baru ' + r.kolomBaru);
  } catch (err) { console.error('pastikanSkema_: ' + (err.stack || err)); }
  finally { l.releaseLock(); }
}

/* ---------------- Pintu masuk ---------------- */
function doPost(e) {
  pastikanSkema_();                                                      // v2.0.0: tab/kolom baru dibuat otomatis setelah kode diperbarui
  if (e && e.parameter && e.parameter.tg) return telegramWebhook_(e);   // v1.3.0: bot Telegram (Integrasi.gs)
  if (e && e.parameter && e.parameter.wa) return waWebhook_(e);         // v1.6.0: WA masuk dari Fonnte (Integrasi.gs)
  var t0 = Date.now(), req; _UBAH = {}; _UMUM = false;
  try { req = JSON.parse(e.postData.contents); }
  catch (x) { return json_({ ok: false, error: { code: 'VALIDATION', message: 'Format permintaan tidak valid.' } }); }
  var res;
  try {
    if (req.action === 'batch') {                       // maks. 10 aksi BACA dalam 1 eksekusi
      var calls = (req.payload && req.payload.calls) || [];
      res = { ok: true, data: calls.slice(0, 10).map(function (c) {
        var a = aksi_(c.action);
        if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: 'Batch hanya untuk aksi baca.' } };
        return jalankan_({ action: c.action, token: req.token, perangkat: req.perangkat, payload: c.payload || {} });
      }) };
    } else {
      var sesudah = req.payload && req.payload._sesudah;
      if (sesudah) delete req.payload._sesudah;
      res = jalankan_(req);
      var tulisan = aksi_(req.action); if (res.ok && tulisan && tulisan.tulis) res.tab = lingkupUbah_(req.action, tulisan);   // v2.10.0: tabel yang berubah → layar hanya menyegarkan yang terkait
      if (res.ok && sesudah) res.sesudah = bacaSesudah_(sesudah, res, req.token, req.perangkat);
    }
  } catch (err) {
    console.error('doPost ' + (req && req.action) + ': ' + (err.stack || err));
    res = { ok: false, error: { code: 'SERVER', message: 'Terjadi kesalahan di server. Coba lagi.' } };
  }
  res.ms = Date.now() - t0; res.v = APP_VERSION;
  if (res.ms > 5000) console.warn('LAMBAT ' + req.action + ' ' + res.ms + ' ms');
  return json_(res);
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.w) return json_({ ok: true, data: hangatkan_(String(p.w)) });          // ping ringan dari frontend
  if (p.j) return json_({ ok: true, data: { v: versi_('tab_Jadwal') } });      // v2.6.0: tanda perubahan jadwal; hanya nomor versi dari cache, database tidak dibaca
  return json_({ ok: true, data: { app: 'Mille DCMS API', versi: APP_VERSION } });
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function aksi_(nama) { pasangEnv_(); return CC.A[nama]; }

/* ---------------- Cache respons per pengguna (L2) ---------------- */
var CACHE_AKSI = { 'auth.boot': 1, 'dash.data': 1, 'dash.beranda': 1, 'pasien.list': 1, 'pasien.get': 1, 'jadwal.list': 1, 'rm.list': 1, 'master.list': 1, 'tim.list': 1, 'audit.list': 1, 'klinik.get': 1,
  'kasir.list': 1, 'kasir.notif': 1, 'metode.list': 1, 'wa.data': 1, 'inv.list': 1, 'resep.list': 1, 'lap.data': 1,
  'bdh.ringkas': 1, 'bdh.fee': 1, 'bdh.gaji': 1, 'bdh.pengeluaran': 1, 'bdh.pemasukan': 1, 'bdh.aturan': 1, 'bdh.shift': 1, 'bdh.lab': 1, 'jasa.saya': 1, 'praktik.data': 1, 'praktik.minggu': 1, 'praktik.libur': 1, 'analisis.ringkas': 1, 'analisis.pasien': 1, 'analisis.saran': 1, 'praktik.notif': 1, 'kas.list': 1, 'ai.status': 1, 'resv.opsi': 1, 'resv.slot': 1, 'resv.list': 1 };
/* v2.10.0: satu simpan hanya menghanguskan jawaban yang memang membaca tabel yang berubah.
   Tiap jawaban disimpan bersama daftar tabel yang dibacanya (dep) dan nomor versi tabel itu; dipakai lagi hanya bila SEMUA nomornya masih sama.
   'umum' = perubahan di luar tabel (kunci, token, mode) → semua jawaban dihitung ulang seperti dulu. */
var _BACA = null, _UBAH = {}, _UMUM = false;
function versiDep_(dep) { return dep.map(function (t) { return versi_('tab_' + t); }).join('.') + '.' + versi_('umum'); }
function jalankan_(req) {
  pasangEnv_(); _AKSI_KINI = String(req.action || '');
  var a = CC.A[req.action], p = req.payload || {}, kunci = null, sesi = {}, baca = !!a && !a.tulis;
  if (baca && CACHE_AKSI[req.action] && !p._fresh) {
    var uid = 'publik';
    if (!a.publik) { var u = CC.verifikasiToken(req.token, sesi); if (!u) return CC.handle(req); uid = u.u; }
    kunci = 'r_' + uid + '_' + req.action + '_' + hashPendek_(JSON.stringify(p));
    var hit = CacheX.get(kunci);
    if (hit && hit.sidik === versiDep_(hit.res.dep)) { hit.res.cached = true; if (sesi.tokenBaru) hit.res.tokenBaru = sesi.tokenBaru; return hit.res; }
  }
  if (p._fresh) { delete p._fresh; }
  if (baca) _BACA = { Pengguna: 1 };                                       // akun & peran selalu ikut menentukan isi jawaban
  var res; try { res = CC.handle(req); } finally { var dep = _BACA; _BACA = null; }
  if (baca && res.ok) res.dep = Object.keys(dep).sort();
  if (kunci && res.ok) { var s = {}; Object.keys(res).forEach(function (k) { if (k !== 'tokenBaru') s[k] = res[k]; }); CacheX.put(kunci, { sidik: versiDep_(res.dep), res: s }, 300); }
  if (Object.keys(_PEND).length || Object.keys(_PROP_UBAH).length) kunciDanFlush_();     // aksi tanpa kunci yang mencatat sesuatu
  return res;
}
/* Tabel yang berubah selama satu permintaan; '*' = bisa memengaruhi layar mana pun */
function lingkupUbah_(nama, a) {
  var t = Object.keys(_UBAH), isi = t.filter(function (x) { return x !== 'Audit_Log'; });
  return _UMUM || !isi.length || (a.tanpaKunci && !/^(resv|inbox)\./.test(nama)) ? '*' : t;
}
function kunciDanFlush_() { var l = LockService.getScriptLock(); if (!l.tryLock(15000)) return; try { flush_(); } finally { l.releaseLock(); } }
function hashPendek_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, s)).slice(0, 16); }

/* Tulis + baca dalam satu eksekusi (turbo2 §3.10) */
function bacaSesudah_(daftar, res, tokenAwal, perangkat) {
  var token = res.tokenBaru || (res.data && res.data.token) || tokenAwal;
  return (daftar || []).slice(0, 6).map(function (c) {
    var a = aksi_(c[0]);
    if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: '_sesudah hanya untuk aksi baca.' } };
    return jalankan_({ action: c[0], token: token, perangkat: perangkat, payload: c[1] || {} });
  });
}

/* ---------------- CacheX: nilai besar dipecah + versi cache ---------------- */
var CacheX = {
  SZ: 90000,
  c: function () { return CacheService.getScriptCache(); },
  get: function (key) {
    try {
      var c = this.c(), head = c.get(key); if (head == null) return null;
      if (head.indexOf('__chunks:') !== 0) return JSON.parse(head);
      var n = +head.slice(9), keys = []; for (var i = 0; i < n; i++) keys.push(key + '#' + i);
      var parts = c.getAll(keys), s = '';
      for (var j = 0; j < n; j++) { if (parts[keys[j]] == null) return null; s += parts[keys[j]]; }
      return JSON.parse(s);
    } catch (e) { return null; }
  },
  put: function (key, val, ttl) {
    try {
      var s = JSON.stringify(val), c = this.c();
      if (s.length <= this.SZ) { c.put(key, s, ttl); return true; }
      var n = Math.ceil(s.length / this.SZ); if (n > 30) return false;
      var m = {}; for (var i = 0; i < n; i++) m[key + '#' + i] = s.substr(i * this.SZ, this.SZ);
      c.putAll(m, ttl); c.put(key, '__chunks:' + n, ttl); return true;
    } catch (e) { return false; }
  }
};
var _VERS = null, _AKSI_KINI = '';
function versi_(lingkup) {
  if (!_VERS) { var raw = CacheService.getScriptCache().get('vers'); _VERS = raw ? JSON.parse(raw) : {}; }
  if (!_VERS[lingkup]) {                                                   // nomor baru digabung ke daftar terkini, supaya tidak menimpa nomor yang baru dinaikkan eksekusi lain
    var c = CacheService.getScriptCache(), kini = JSON.parse(c.get('vers') || '{}');
    if (!kini[lingkup]) { kini[lingkup] = Utilities.getUuid().slice(0, 8); c.put('vers', JSON.stringify(kini), 21600); }
    _VERS[lingkup] = kini[lingkup];
  }
  return _VERS[lingkup];
}
function naikkanVersi_(lingkup) {
  var c = CacheService.getScriptCache(), raw = c.get('vers'); _VERS = raw ? JSON.parse(raw) : {};
  lingkup.forEach(function (s) { _VERS[s] = Utilities.getUuid().slice(0, 8); });
  c.put('vers', JSON.stringify(_VERS), 21600);
}
/** Jalankan manual setelah mengedit langsung di Google Sheets. */
function bersihkanCache() { CacheService.getScriptCache().removeAll(['vers', 'akhir_Audit_Log', 'kepala_Audit_Log']); _VERS = null; Logger.log('✅ Cache dibersihkan. Data Sheets terbaru akan dipakai.'); }

/* ---------------- Mesin DB: tabel di memori + unit-of-work + L1 write-through ---------------- */
var _SS = null, _DB = {}, _PEND = {};
function ss_() { if (!_SS) _SS = SpreadsheetApp.openById(prop_('SPREADSHEET_ID')); return _SS; }
function sheet_(t) { var sh = ss_().getSheetByName(t); if (!sh) throw new Error('Tab "' + t + '" tidak ada. Jalankan setupAppEnvironment().'); return sh; }
function keString_(v) {
  if (v instanceof Date) { var jam = Utilities.formatDate(v, TZ, 'HH:mm');
    return v.getFullYear() < 1901 ? jam : Utilities.formatDate(v, TZ, jam === '00:00' ? 'yyyy-MM-dd' : 'yyyy-MM-dd HH:mm'); }
  return v;
}
function muatTabel_(t) {
  if (_BACA) _BACA[t] = 1;
  if (_DB[t]) return _DB[t];
  var d = muatTabelBaru_(t), p = _PEND[t];
  if (p && p.buta) { d.n0 = d.rows.length; p.tambah.forEach(function (r) { d.rows.push(r); }); d.idx = null; p.buta = false; }   // catatan yang tadi ditambahkan tanpa memuat tabelnya
  return d;
}
function muatTabelBaru_(t) {
  var key = 't_' + t + '_' + versi_('tab_' + t), hit = CacheX.get(key);
  if (hit) { _DB[t] = { head: hit.head, rows: hit.rows, n0: hit.rows.length, idx: null }; return _DB[t]; }
  if (modeSupabase_()) return sbMuat_(t);                                // v2.4.0: Supabase.gs
  _DB[t] = bacaSheet_(t);
  CacheX.put(key, { head: _DB[t].head, rows: _DB[t].rows }, 3600);
  return _DB[t];
}
/** Baca satu tab langsung dari Google Sheets (tanpa cache). */
function bacaSheet_(t) {
  var sh = sheet_(t), last = sh.getLastRow(), lastCol = Math.max(1, sh.getLastColumn());
  var head = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  var vals = last > 1 ? sh.getRange(2, 1, last - 1, head.length).getValues() : [];
  var rows = vals.map(function (r) { var o = {}, kosong = true; head.forEach(function (h, j) { if (h) { o[h] = keString_(r[j]); if (o[h] !== '') kosong = false; } }); if (kosong) o.__kosong = true; return o; });
  return { head: head, rows: rows, n0: rows.length, idx: null };
}
function indeks_(t) { var d = muatTabel_(t); if (!d.idx || d.idxN !== d.rows.length) { d.idx = {}; d.rows.forEach(function (r, i) { if (r.id && !r.__kosong) d.idx[r.id] = i; }); d.idxN = d.rows.length; } return d.idx; }
function sel_(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') v = JSON.stringify(v);
  if (typeof v === 'string' && /^[=+\-@]/.test(v) && !/^-?\d/.test(v)) v = "'" + v;      // anti formula injection
  if (typeof v === 'string' && v.length > 49000) v = v.slice(0, 49000);
  return v;
}
/* v2.10.0: catatan aktivitas hanya pernah DITAMBAH. Dulu tiap simpan memuat dan menulis ulang seluruh isinya;
   sekarang barisnya langsung ditambahkan di akhir. Nomor baris berikutnya (mode Supabase) diingat di cache. */
var TABEL_TAMBAH = { Audit_Log: 1 };
/** Judul kolom tabel yang hanya ditambah, diingat 1 jam. Dibaca ulang bila ada kolom yang belum tercatat. */
function kepala_(t, sh) {
  var c = CacheService.getScriptCache(), h = JSON.parse(c.get('kepala_' + t) || 'null');
  if (!h || CC.SKEMA[t].some(function (k) { return h.indexOf(k) < 0; })) { h = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String); c.put('kepala_' + t, JSON.stringify(h), 3600); }
  return h;
}
function barisAkhir_(t, n) { var c = CacheService.getScriptCache(), k = 'akhir_' + t; if (n === undefined) { var v = c.get(k); return v === null ? null : Number(v); } if (n === null) c.remove(k); else c.put(k, String(n), 21600); return n; }
var DB = {
  all: function (t) { return muatTabel_(t).rows.filter(function (r) { return !r.__kosong; }); },
  get: function (t, id) { var i = indeks_(t)[id]; return i === undefined ? null : muatTabel_(t).rows[i]; },
  insert: function (t, rows) {
    if (TABEL_TAMBAH[t] && !_DB[t]) { var b = _PEND[t] = _PEND[t] || { tambah: [], ubah: {}, buta: true }; rows.forEach(function (r) { b.tambah.push(r); }); return; }
    var d = muatTabel_(t), p = _PEND[t] = _PEND[t] || { tambah: [], ubah: {} }; rows.forEach(function (r) { d.rows.push(r); p.tambah.push(r); });
  },
  update: function (t, id, patch) {
    var d = muatTabel_(t), i = indeks_(t)[id]; if (i === undefined) throw new Error('Baris ' + id + ' tidak ada di ' + t + '.');
    Object.keys(patch).forEach(function (k) { d.rows[i][k] = patch[k]; });
    var p = _PEND[t] = _PEND[t] || { tambah: [], ubah: {} };
    if (i < d.n0) p.ubah[i] = 1;
  },
  remove: function (t, id) {                 // kosongkan baris (indeks = nomor baris tetap stabil)
    var d = muatTabel_(t), i = indeks_(t)[id]; if (i === undefined) return;
    var kosong = { __kosong: true }; d.head.forEach(function (h) { if (h) kosong[h] = ''; });
    if (i >= d.n0) { var p0 = _PEND[t]; p0.tambah.splice(p0.tambah.indexOf(d.rows[i]), 1); d.rows.splice(i, 1); d.idx = null; return; }
    d.rows[i] = kosong; d.idx = null;
    var p = _PEND[t] = _PEND[t] || { tambah: [], ubah: {} }; p.ubah[i] = 1;
  }
};
function flush_() {
  var ubahTab = [];
  if (modeSupabase_()) ubahTab = sbFlush_() || [];                       // v2.4.0: satu transaksi di Supabase; tab Sheets menyusul lewat cermin
  else Object.keys(_PEND).forEach(function (t) {
    var p = _PEND[t], sh = sheet_(t), d = _DB[t];
    if (p.buta) d = { head: kepala_(t, sh), n0: Math.max(0, sh.getLastRow() - 1), rows: [] };
    var head = d.head;
    var baris = function (r) { return head.map(function (c) { return c ? sel_(r[c]) : ''; }); };
    var idx = Object.keys(p.ubah).map(Number).sort(function (a, b) { return a - b; }), i = 0;
    while (i < idx.length) {
      var a = idx[i], b = a;
      while (i + 1 < idx.length && idx[i + 1] - b <= 1) { i++; b = idx[i]; }
      sh.getRange(a + 2, 1, b - a + 1, head.length).setValues(d.rows.slice(a, b + 1).map(baris));
      i++;
    }
    if (p.tambah.length) {
      var mulai = d.n0 + 2, perlu = mulai + p.tambah.length - 1, maks = sh.getMaxRows();
      if (perlu > maks) sh.insertRowsAfter(maks, perlu - maks + 500);
      sh.getRange(mulai, 1, p.tambah.length, head.length).setValues(p.tambah.map(baris));
      if (!p.buta) d.n0 = d.rows.length;
    }
    if (p.tambah.length || idx.length) ubahTab.push(t);
  });
  if (ubahTab.length) {
    var umum = _UMUM || Object.keys(_PROP_UBAH).length > 0 || (ubahTab.length === 1 && ubahTab[0] === 'Audit_Log'); if (umum) _UMUM = true;   // yang berubah bukan (hanya) isi tabel
    naikkanVersi_(ubahTab.map(function (t) { return 'tab_' + t; }).concat(umum ? ['umum'] : []));
    ubahTab.forEach(function (t) { _UBAH[t] = 1; var d = _DB[t]; if (d) CacheX.put('t_' + t + '_' + versi_('tab_' + t), { head: d.head, rows: d.rows }, 3600); });
  }
  _PEND = {};
  flushProp_();
}

/* ---------------- Lock pendek (hanya untuk tulis) ---------------- */
function kunci_(fn) {
  var l = LockService.getScriptLock();
  if (!l.tryLock(20000)) throw galat_('SERVER_BUSY', 'Server sedang sibuk. Mencoba ulang otomatis…');
  try { _DB = {}; _VERS = null; _PROP = null; var r = fn(); flush_(); return r; }
  catch (e) { _PEND = {}; _DB = {}; _PROP_UBAH = {}; throw e; }
  finally { l.releaseLock(); }
}
function galat_(code, message) { var e = new Error(message); e.code = code; return e; }

/* ---------------- Kriptografi & sesi (gas-rahasia-script-properties) ---------------- */
function acak_(n, huruf) {
  huruf = huruf || 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  var s = '';
  while (s.length < n) {
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Math.random())
      .forEach(function (b) { if (s.length < n) s += huruf[(b & 0xff) % huruf.length]; });
  }
  return s;
}
function sandiAcak_(n) { var s = acak_(n || 12); return /\d/.test(s) && /[A-Za-z]/.test(s) ? s : sandiAcak_(n); }
function hashPass_(pass, salt) {
  var h = String(pass);
  for (var i = 0; i < 300; i++) h = Utilities.base64Encode(Utilities.computeHmacSha256Signature(h + salt, String(salt)));
  return h;
}
function samaAman_(a, b) {
  a = String(a || ''); b = String(b || '');
  if (!a || a.length !== b.length) return false;
  var r = 0; for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
function samarkan_(v) { v = String(v || ''); return !v ? '' : v.length <= 8 ? '••••••' : v.slice(0, 4) + '••••••' + v.slice(-3); }
function secret_() { var s = prop_('SESSION_SECRET'); if (!s) { s = acak_(64); PROPS.setProperty('SESSION_SECRET', s); _PROP = null; } return s; }
function hmac_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, secret_())).replace(/=+$/, ''); }
function signToken_(p) { var body = Utilities.base64EncodeWebSafe(JSON.stringify(p)).replace(/=+$/, ''); return body + '.' + hmac_(body); }
function verifyToken_(t) {
  try {
    var parts = String(t || '').split('.');
    if (parts.length !== 2 || !samaAman_(hmac_(parts[0]), parts[1])) return null;
    var b = parts[0]; while (b.length % 4) b += '=';
    return JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(b)).getDataAsString());
  } catch (e) { return null; }
}
var POLA_RAHASIA = /(token|password|passwd|sandi|secret|rahasia|credential|api[_-]?key|apikey|hash|salt|authorization|otp|pin)/i;

/* ---------------- Drive (berkas pasien privat, branding publik) ---------------- */
var FOLDER_JENIS = { pasien: 'FOLDER_PASIEN', riwayat_lama: 'FOLDER_PASIEN', logo: 'FOLDER_BRANDING', dokter: 'FOLDER_FOTO_DOKTER', pegawai: 'FOLDER_FOTO_PEGAWAI', bukti: 'FOLDER_BUKTI_BAYAR', nota: 'FOLDER_NOTA', qris: 'FOLDER_BRANDING' };
function folderAnak_(induk, nama) { var it = induk.getFoldersByName(nama); return it.hasNext() ? it.next() : induk.createFolder(nama); }
var DriveAdaptor = {
  unggah: function (o) {
    var induk = DriveApp.getFolderById(prop_(FOLDER_JENIS[o.jenis]));
    if (o.folder) induk = folderAnak_(induk, o.folder.replace(/[\\/:*?"<>|]/g, '_').slice(0, 80));
    if (o.jenis === 'riwayat_lama') induk = folderAnak_(induk, 'Riwayat_Lama');
    var blob = Utilities.newBlob(Utilities.base64Decode(o.data), o.mime, String(o.nama).replace(/[\\/:*?"<>|]/g, '_').slice(0, 100));
    var f = induk.createFile(blob);
    if (o.publik) f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return { id: f.getId(), nama: f.getName(), url: 'https://lh3.googleusercontent.com/d/' + f.getId() };
  },
  ambil: function (id) {
    var f; try { f = DriveApp.getFileById(String(id)); } catch (e) { throw galat_('NOT_FOUND', 'Berkas tidak ditemukan.'); }
    if (!diDalamRoot_(f)) throw galat_('FORBIDDEN', 'Berkas di luar folder aplikasi.');
    var b = f.getBlob();
    if (b.getBytes().length > 8 * 1024 * 1024) throw galat_('VALIDATION', 'Berkas terlalu besar untuk ditampilkan. Buka dari Google Drive.');
    return { nama: f.getName(), mime: b.getContentType(), data: Utilities.base64Encode(b.getBytes()) };
  }
};
function diDalamRoot_(f) {
  var root = prop_('DRIVE_ROOT_FOLDER_ID'), antre = [], it = f.getParents();
  while (it.hasNext()) antre.push(it.next());
  for (var lv = 0; lv < 6 && antre.length; lv++) {
    var berikut = [];
    for (var i = 0; i < antre.length; i++) {
      if (antre[i].getId() === root) return true;
      var p = antre[i].getParents(); while (p.hasNext()) berikut.push(p.next());
    }
    antre = berikut;
  }
  return false;
}

/* ---------------- Adaptor lingkungan untuk logika murni ---------------- */
function pasangEnv_() {
  if (!CC._integrasi) daftarAksiIntegrasi_();                          // v1.3.0: aksi ai.* & integrasi.* (Integrasi.gs, AI.gs)
  if (CC.env && CC.env.server) return;
  CC.env = {
    /* v2.10.0: hasil hitungan dari tabel besar diingat selama tabelnya tidak berubah. Hanya untuk aksi baca. */
    ingat: function (nama, tabel, fn) {
      if (!_BACA) return fn();
      tabel.forEach(function (t) { _BACA[t] = 1; });
      var k = 'i_' + nama + '_' + hashPendek_(tabel.map(function (t) { return versi_('tab_' + t); }).join('.')), h = CacheX.get(k);
      if (!h) { h = fn(); CacheX.put(k, h, 3600); }
      return h;
    },
    server: true,
    db: DB,
    now: function () { return new Date(); },
    today: function () { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); },
    nowStr: function () { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); },
    uuid: function () { return Utilities.getUuid(); },
    hashPass: hashPass_, samaAman: samaAman_, sandiAcak: sandiAcak_, samarkan: samarkan_,
    signToken: signToken_, verifyToken: verifyToken_,
    prop: function (k) { return prop_(k); },
    setProp: function (k, v) { if (POLA_RAHASIA.test(k) && k.indexOf('REV_') !== 0) throw new Error('Properti rahasia hanya lewat fungsi khusus.'); setProp_(k, v); },
    setRahasia: setRahasia_, modeDb: function () { return modeSupabase_() ? 'supabase' : 'sheets'; }, verifikasiGoogle: verifikasiGoogle_,
    cacheGet: function (k) { return CacheService.getScriptCache().get(k); },
    cachePut: function (k, v, ttl) { CacheService.getScriptCache().put(k, String(v), ttl || 600); },
    lock: kunci_,
    drive: DriveAdaptor,
    log: function (s) { console.error(s); }
  };
}

/* ---------------- Hangatkan cache (turbo2 §3.9) ---------------- */
function hangatkan_(lingkup) {
  var c = CacheService.getScriptCache(), flag = 'warm_' + String(lingkup).slice(0, 20);
  if (c.get(flag)) return 'lewati';
  c.put(flag, '1', lingkup === 'tick' ? 50 : 60);
  pasangEnv_();
  ['Pengguna', 'Pengaturan', 'Dokter', 'Pegawai', 'Pasien', 'Jadwal', 'Rekam_Medis', 'Master_Kategori', 'Master_Tindakan', 'Metode_Bayar', 'Master_Lain', 'Preferensi_Pengguna',
   'Tagihan', 'Pembayaran', 'Rencana_Perawatan', 'Cicilan', 'Inventaris', 'Resep', 'Mutasi_Stok', 'Pengeluaran', 'Pemasukan_Lain', 'Gaji_Bayar', 'Pengaturan_AI', 'Log_WA', 'Template_WA', 'Kontak_WA', 'Percakapan_WA', 'Reservasi_WA', 'Shift_Jasa', 'Jasa_Kirim', 'Perangkat']
    .forEach(function (t) { try { muatTabel_(t); } catch (e) { } });
  return 'ok';
}
/** Pemicu 5 menit (opsional, lihat pasangPemicu): menjaga cache tabel tetap terisi. */
function pemicuHangat() {
  try { notifHarianWA_(); } catch (e) { console.error('Notifikasi harian WA: ' + e); }
  try { kirimAntreanWA_(); } catch (e) { console.error('Antrean WA: ' + e); }
  try { cekTungguWA_(); } catch (e) { console.error('Tunggu staf WA: ' + e); }      // v1.8.0
  try { kabarResvTg_(); } catch (e) { console.error('Kabar reservasi: ' + e); }    // v2.2.0
  if (modeSupabase_()) {                                                             // v2.4.0
    try { cerminkanSupabase_(); } catch (e) { console.error('Cermin Supabase: ' + e); }
    try { ingatkanDb_(); } catch (e) { console.error('Pengingat database: ' + e); }
  }
  if (prop_('KEEP_WARM', 'on') !== 'off') hangatkan_('tick');
}

/* ---------------- Antrean WhatsApp otomatis (gas-notifikasi-wa-crm) ----------------
 * Pesan berstatus "Antri" dikirim lewat Fonnte DI LUAR lock dan di luar jalur respons,
 * maks. 15 pesan per putaran dengan jeda 4–8 detik. Token hanya di Script Properties. */
function kirimAntreanWA_() {
  var token = prop_('FONNTE_TOKEN'); if (!token) return 'tanpa token';
  pasangEnv_();
  var macet = Utilities.formatDate(new Date(Date.now() - 600000), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');   // v2.3.0: kabar reservasi yang terputus > 10 menit dikirim di sini
  var antre = DB.all('Log_WA').filter(function (l) { return String(l.tujuan).indexOf('tg:') !== 0 && (l.status === 'Antri' || (l.status === 'Mengirim' && String(l.waktu) < macet)); }).slice(0, 15);
  if (!antre.length) return 'kosong';
  var hasil = {};
  antre.forEach(function (l, i) {
    if (i) Utilities.sleep(4000 + Math.floor(Math.random() * 4000));
    try {
      hasil[l.id] = (l.lampiran ? waKirimGambar_(l.tujuan, String(l.pesan), String(l.lampiran)) : waKirim_(l.tujuan, String(l.pesan))).ok ? 'Terkirim' : 'Gagal';
    } catch (e) { hasil[l.id] = 'Gagal'; }
  });
  kunci_(function () { Object.keys(hasil).forEach(function (id) { if (DB.get('Log_WA', id)) DB.update('Log_WA', id, { status: hasil[id] }); }); });
  return Object.keys(hasil).length + ' diproses';
}
