/* =====================================================================
 * MILLE DCMS — ImporPasienLama.gs
 * ---------------------------------------------------------------------
 * Memasukkan data pasien dari spreadsheet lama (tab DATA REKAM MEDIS) ke
 * aplikasi. Berkas ini berdiri sendiri: berkas lain tidak diubah, dan
 * aplikasi tidak perlu di-deploy ulang.
 * Jalan di mode Spreadsheet maupun Supabase (mengikuti mode yang aktif).
 *
 *   1. Jalankan lihatPasienLama   → uji coba: hanya menghitung dan membuat daftar cek.
 *   2. Jalankan imporPasienLama   → mencadangkan database, lalu memasukkan pasien.
 *   3. Bila hasilnya tidak sesuai: batalkanImporPasienLama (lihat keterangannya).
 *
 * Spreadsheet lama hanya DIBACA. Pasien yang sudah ada di aplikasi tidak
 * diubah, jadi aman dijalankan ulang tanpa data ganda.
 * Log hanya menulis jumlah dan nomor RM, tidak memuat data pribadi pasien.
 * ===================================================================== */
var IPL_ID_LAMA = '1uaEujovIeHpJVGsGfvmds5A7jD9XaMcKrmqLr1offaU';
var IPL_TAB_LAMA = 'DATA REKAM MEDIS';
var KONFIRMASI_BATAL_IMPOR = '';   // ← hanya untuk batalkanImporPasienLama; isi seperti yang tertulis di Log
var IPL_TANDA = 'Impor data lama ';                                        // dibuat_oleh = tanda ini + waktu impor

var IPL_KOLOM = {
  nrm: ['nrm', 'no rm', 'no. rm', 'nomor rm'], nik: ['nik'], nama: ['nama lengkap', 'nama'], lahir: ['tanggal lahir', 'tgl lahir'],
  jk: ['column 6', 'jenis kelamin', 'jk'], alamat: ['alamat'], wa: ['no whatsapp aktif', 'no whatsapp', 'whatsapp', 'no wa']
};
var IPL_BULAN = { januari: 1, februari: 2, maret: 3, april: 4, mei: 5, juni: 6, juli: 7, agustus: 8, september: 9, oktober: 10, november: 11, desember: 12 };

/** LANGKAH 1. Uji coba: database aplikasi tidak diubah. */
function lihatPasienLama() {
  pasangEnv_(); _DB = {}; _VERS = null; _PROP = null;
  var r = iplRencana_();
  Logger.log('🔎 UJI COBA. Database aktif: ' + (modeSupabase_() ? 'Supabase' : 'Spreadsheet') + '. Belum ada yang dimasukkan.');
  iplLaporan_(r);
  Logger.log('   Akan dimasukkan: ' + r.baru.length + ' pasien' + (r.baru.length ? ', dengan nomor aplikasi ' + r.baru[0].no_rm + ' s/d ' + r.baru[r.baru.length - 1].no_rm : ''));
  iplDaftarCek_(r);
  Logger.log(r.baru.length ? '➡️ Bila sudah cocok, jalankan imporPasienLama.' : 'ℹ️ Tidak ada pasien baru yang perlu dimasukkan.');
}

/** LANGKAH 2. Cadangkan, periksa cadangan, lalu masukkan. Semua masuk sekaligus, atau tidak ada yang masuk. */
function imporPasienLama() {
  pasangEnv_();
  var h = kunci_(function () {                                             // selama terkunci, tidak ada perangkat lain yang bisa menulis
    naikkanVersi_(['tab_Pasien']);                                         // baca ulang dari database, bukan dari cache
    var r = iplRencana_(), semula = DB.all('Pasien').length;
    if (!r.baru.length) return { r: r };
    var salinan = iplCadangkan_();
    Logger.log('💾 Cadangan lengkap: ' + salinan.nama + '\n   ' + salinan.url);
    DB.insert('Pasien', r.baru);
    CC.audit({ u: { n: 'Editor Apps Script', r: 'owner' } }, 'IMPOR', 'Pasien', '', r.baru.length + ' pasien dari spreadsheet lama');
    flush_();                                                              // Supabase: satu transaksi

    // Baca ulang langsung dari database, lalu cocokkan satu per satu
    var kini = iplBacaPasien_(), byId = {}, noRm = {}, salah = [];
    kini.forEach(function (x) { byId[x.id] = x; noRm[x.no_rm] = (noRm[x.no_rm] || 0) + 1; });
    r.baru.forEach(function (b) {
      var x = byId[b.id];
      if (!x || noRm[b.no_rm] !== 1 || CC.SKEMA.Pasien.some(function (k) { return sbNilai_(x[k]) !== sbNilai_(b[k]); })) salah.push(b.no_rm_lama);
    });
    return { r: r, salah: salah, jumlah: kini.length, harus: semula + r.baru.length };
  });

  iplLaporan_(h.r);
  if (!h.r.baru.length) { Logger.log('ℹ️ Tidak ada pasien baru yang perlu dimasukkan. Data di aplikasi tidak diubah.'); return; }
  iplDaftarCek_(h.r);
  if (h.salah.length || h.jumlah !== h.harus) Logger.log('⚠️ Hasil tidak cocok. Pasien di aplikasi ' + h.jumlah + ', seharusnya ' + h.harus + '. NRM yang berbeda: ' + (h.salah.slice(0, 30).join(', ') || '-') + '. Kirim Log ini.');
  else Logger.log('✅ Selesai: ' + h.r.baru.length + ' pasien masuk dan sudah dicocokkan satu per satu. Jumlah pasien di aplikasi sekarang ' + h.jumlah + '.');
}

/** PEMBATALAN. Menghapus hanya pasien hasil impor yang belum pernah diubah dan belum punya jadwal, rekam medis, atau tagihan. */
function batalkanImporPasienLama() {
  pasangEnv_();
  var kata = 'BATALKAN ' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), jalan = KONFIRMASI_BATAL_IMPOR === kata;
  var h = kunci_(function () {
    naikkanVersi_(Object.keys(CC.SKEMA).map(function (t) { return 'tab_' + t; }));
    var dipakai = {}, hapus = [], tetap = 0;
    Object.keys(CC.SKEMA).forEach(function (t) { if (CC.SKEMA[t].indexOf('pasien_id') >= 0) DB.all(t).forEach(function (x) { if (x.pasien_id) dipakai[x.pasien_id] = 1; }); });
    DB.all('Pasien').forEach(function (x) {
      if (String(x.dibuat_oleh).indexOf(IPL_TANDA) !== 0) return;
      if (dipakai[x.id] || String(x.dibuat_oleh) !== IPL_TANDA + x.diubah) tetap++; else hapus.push(x.id);
    });
    if (!jalan) return { hapus: hapus.length, tetap: tetap };
    if (hapus.length) {
      var s = iplCadangkan_(); Logger.log('💾 Cadangan lengkap: ' + s.nama + '\n   ' + s.url);
      hapus.forEach(function (id) { DB.remove('Pasien', id); });
      CC.audit({ u: { n: 'Editor Apps Script', r: 'owner' } }, 'HAPUS', 'Pasien', '', 'Impor data lama dibatalkan: ' + hapus.length + ' pasien');
      flush_();
    }
    if (modeSupabase_()) cerminTabel_('Pasien', sbRpc_('mdcms_baca', { p_tabel: ['Pasien'] }, { ulang: true, paksa: true }).Pasien, true);   // cermin 5 menit menolak penyusutan besar
    return { hapus: hapus.length, tetap: tetap };
  });
  var sisa = h.tetap ? ' ' + h.tetap + ' pasien hasil impor tetap ada karena sudah dipakai atau sudah diubah.' : '';
  if (jalan) Logger.log('✅ Dibatalkan: ' + h.hapus + ' pasien hasil impor dihapus.' + sisa);
  else Logger.log('✋ Belum ada yang dihapus. Yang akan dihapus: ' + h.hapus + ' pasien hasil impor.' + sisa + '\nBila yakin, isi: var KONFIRMASI_BATAL_IMPOR = \'' + kata + '\';  simpan, lalu jalankan lagi.');
}

/* ---------------- Pembantu ---------------- */
function iplTeks_(v) { v = String(v === null || v === undefined ? '' : v).replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/\s+/g, ' ').trim(); return /^[-–—.]+$/.test(v) ? '' : v; }
function iplNama_(v) { return String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }

/** '7 Agustus 1990' atau '07/08/1990' (tanggal/bulan/tahun) → '1990-08-07'. Tidak jelas atau tidak wajar → ''. */
function iplTanggal_(v, hariIni) {
  var m = v.match(/^(\d{1,2})[\s\-\/.]+([A-Za-z]+|\d{1,2})[\s\-\/.]+(\d{4})$/); if (!m) return '';
  var d = +m[1], b = /^\d/.test(m[2]) ? +m[2] : IPL_BULAN[m[2].toLowerCase()] || 0, y = +m[3], t = new Date(Date.UTC(y, b - 1, d));
  if (y < 1900 || !b || t.getUTCMonth() !== b - 1 || t.getUTCDate() !== d) return '';
  var s = t.toISOString().slice(0, 10); return s > hariIni ? '' : s;
}

/** Baca spreadsheet lama persis seperti yang tampil di layar. */
function iplBacaLama_() {
  if (IPL_ID_LAMA === prop_('SPREADSHEET_ID')) throw new Error('IPL_ID_LAMA berisi spreadsheet aplikasi baru. Isi dengan ID spreadsheet LAMA.');
  var sh = SpreadsheetApp.openById(IPL_ID_LAMA).getSheetByName(IPL_TAB_LAMA);
  if (!sh) throw new Error('Tab "' + IPL_TAB_LAMA + '" tidak ada di spreadsheet lama.');
  var v = sh.getDataRange().getDisplayValues(), head = v[0].map(function (x) { return iplTeks_(x).toLowerCase(); }), kol = {};
  Object.keys(IPL_KOLOM).forEach(function (k) {
    kol[k] = -1; IPL_KOLOM[k].some(function (a) { kol[k] = head.indexOf(a); return kol[k] >= 0; });
    if (kol[k] < 0) throw new Error('Kolom "' + IPL_KOLOM[k][0].toUpperCase() + '" tidak ditemukan di spreadsheet lama. Judul yang terbaca: ' + head.join(', '));
  });
  return v.slice(1).map(function (r, i) { var o = { baris: i + 2 }; Object.keys(kol).forEach(function (k) { o[k] = iplTeks_(r[kol[k]]); }); return o; })
    .filter(function (o) { return o.nrm || o.nama; });
}

/** Menyusun pasien yang akan dimasukkan + daftar yang perlu dicek. Tidak menulis apa pun. */
function iplRencana_() {
  var lama = iplBacaLama_(), ada = DB.all('Pasien'), hariIni = CC.env.today(), kini = CC.env.nowStr();
  var r = { total: lama.length, baru: [], cek: [], sudahImpor: 0, sudahAda: 0, dilewati: 0, nikKosong: 0, nikJanggal: 0, lahirKosong: 0, lahirJanggal: 0, waKosong: 0, waJanggal: 0, mirip: 0 };
  var byLama = {}, maks = 0, pakaiNik = {}, seen = {}, perLahir = {};
  ada.forEach(function (x) {
    if (x.no_rm_lama) byLama[String(x.no_rm_lama).toLowerCase()] = x;
    var n = Number(String(x.no_rm).replace(/\D/g, '')) || 0; if (n > maks) maks = n;      // sama dengan cara aplikasi memberi nomor
  });
  lama.forEach(function (o) {
    o.nikAngka = o.nik.replace(/\D/g, ''); o.tgl = iplTanggal_(o.lahir, hariIni); o.waRapi = o.wa ? CC.normWA(o.wa.replace(/\D/g, '')) || '' : '';
    if (o.nikAngka) pakaiNik[o.nikAngka] = (pakaiNik[o.nikAngka] || 0) + 1;
  });

  lama.forEach(function (o) {
    var target = byLama[o.nrm.toLowerCase()], catat = function (soal, isi) { r.cek.push({ o: o, soal: soal, isi: isi || '' }); };
    if (!o.nrm || !o.nama || seen[o.nrm]) { r.dilewati++; catat((!o.nrm ? 'NRM kosong' : !o.nama ? 'Nama kosong' : 'NRM dipakai dua kali') + ', baris ini tidak dimasukkan', 'baris ' + o.baris); return; }
    seen[o.nrm] = 1;
    if (target) { r.sudahImpor++; o.no_rm = target.no_rm; }
    else {
      target = ada.filter(function (x) {
        var nama = iplNama_(x.nama) === iplNama_(o.nama);
        return !x.no_rm_lama && nama && ((o.tgl && x.tgl_lahir === o.tgl) || (o.waRapi && CC.normWA(x.wa) === o.waRapi) || (o.nikAngka.length === 16 && String(x.nik) === o.nikAngka));
      })[0];
      if (target) { r.sudahAda++; o.no_rm = target.no_rm; catat('Sudah terdaftar di aplikasi, jadi tidak dimasukkan lagi. Isi "No. RM lama" di profilnya dengan NRM ini'); return; }
    }

    var nik = o.nikAngka;
    if (!nik) { if (o.nik) { r.nikJanggal++; catat('NIK bukan angka, dikosongkan', o.nik); } else r.nikKosong++; }
    else if (nik.length !== 16) { r.nikJanggal++; catat('NIK ' + nik.length + ' angka (seharusnya 16), dikosongkan', o.nik); nik = ''; }
    else if (pakaiNik[nik] > 1 || ada.some(function (x) { return x !== target && String(x.nik) === nik; })) { r.nikJanggal++; catat('NIK dipakai lebih dari satu pasien, dikosongkan', o.nik); nik = ''; }
    if (!o.lahir) { r.lahirKosong++; catat('Tanggal lahir kosong'); }
    else if (!o.tgl) { r.lahirJanggal++; catat('Tanggal lahir tidak jelas, dikosongkan', o.lahir); }
    else if (+o.tgl.slice(0, 4) >= +hariIni.slice(0, 4) - 1) { r.lahirJanggal++; catat('Tahun lahir sangat baru, tetap dimasukkan. Pastikan bukan salah ketik', o.lahir); }
    if (!o.wa) { r.waKosong++; catat('Nomor WhatsApp kosong'); }
    else if (!o.waRapi) { r.waJanggal++; catat('Nomor WhatsApp tidak valid, dikosongkan', o.wa); }
    var jk = { l: 'L', p: 'P' }[o.jk.charAt(0).toLowerCase()] || ''; if (!jk) catat('Jenis kelamin kosong', o.jk);

    if (o.tgl) {                                                            // mungkin orang yang sama: tetap dimasukkan terpisah, hanya ditandai
      perLahir[o.tgl] = perLahir[o.tgl] || ada.filter(function (x) { return x.tgl_lahir === o.tgl && !x.no_rm_lama; }).map(function (x) { return { nama: x.nama, sebut: x.no_rm }; });
      perLahir[o.tgl].forEach(function (x) { if (CC.miripNama(x.nama, o.nama)) { r.mirip++; catat('Mungkin orang yang sama dengan ' + x.sebut + ' (nama mirip, tanggal lahir sama). Keduanya tetap terpisah', x.nama); } });
      perLahir[o.tgl].push({ nama: o.nama, sebut: 'NRM ' + o.nrm });
    }
    if (target) return;
    o.no_rm = 'RM-' + ('00000' + (++maks)).slice(-6);
    r.baru.push({
      id: 'PSN-' + Utilities.getUuid().replace(/-/g, '').slice(0, 10).toUpperCase(), no_rm: o.no_rm, nama: o.nama, no_rm_lama: o.nrm, pasien_lama: 'Ya', nik: nik, tgl_lahir: o.tgl, jk: jk, wa: o.waRapi,
      alamat: o.alamat, alergi: '', tgl_daftar: '', optout_wa: '', dibuat_oleh: IPL_TANDA + kini, diubah: kini      // tgl_daftar kosong: jumlah "pasien baru bulan ini" tidak ikut melonjak
    });
  });
  return r;
}

function iplLaporan_(r) {
  Logger.log('   Pasien di data lama: ' + r.total);
  if (r.sudahImpor) Logger.log('   Sudah pernah diimpor: ' + r.sudahImpor);
  if (r.sudahAda) Logger.log('   Sudah terdaftar di aplikasi (tidak diubah): ' + r.sudahAda);
  if (r.dilewati) Logger.log('   Baris yang tidak bisa dimasukkan: ' + r.dilewati);
  Logger.log('   NIK kosong: ' + r.nikKosong + ' · NIK janggal: ' + r.nikJanggal);
  Logger.log('   Tanggal lahir kosong: ' + r.lahirKosong + ' · perlu dicek: ' + r.lahirJanggal);
  Logger.log('   WhatsApp kosong: ' + r.waKosong + ' · tidak valid: ' + r.waJanggal);
  Logger.log('   Mungkin pasien ganda (tidak digabung): ' + r.mirip);
}

/** Daftar yang perlu dicek saat pasien datang: spreadsheet tersendiri di folder aplikasi (privat). Gagal dibuat = tidak mengganggu impor. */
function iplDaftarCek_(r) {
  try {
    var ss = null, id = PROPS.getProperty('IPL_DAFTAR'), judul = ['NRM lama', 'Nama', 'No. RM aplikasi', 'Yang perlu dicek', 'Isi di data lama'];
    if (id) { try { ss = DriveApp.getFileById(id).isTrashed() ? null : SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
    if (!ss) {
      ss = SpreadsheetApp.create('Daftar cek impor pasien lama'); PROPS.setProperty('IPL_DAFTAR', ss.getId()); _PROP = null;
      DriveApp.getFileById(ss.getId()).moveTo(DriveApp.getFolderById(prop_('DRIVE_ROOT_FOLDER_ID')));
    }
    var sh = ss.getSheets()[0], isi = [judul].concat(r.cek.map(function (c) { return [c.o.nrm, c.o.nama, c.o.no_rm || '', c.soal, c.isi].map(sel_); }));
    sh.clear(); if (isi.length > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), isi.length - sh.getMaxRows());
    sh.getRange(1, 1, isi.length, judul.length).setNumberFormat('@').setValues(isi);
    sh.getRange(1, 1, 1, judul.length).setFontWeight('bold'); sh.setFrozenRows(1); SpreadsheetApp.flush();
    Logger.log('📋 Daftar cek (' + r.cek.length + ' catatan, berisi data pribadi, jangan dibagikan):\n   ' + ss.getUrl());
  } catch (e) { Logger.log('⚠️ Daftar cek belum bisa dibuat (' + e.message + '). Data pasien tidak terpengaruh.'); }
}

/** Isi tabel Pasien langsung dari database yang aktif, tanpa cache. */
function iplBacaPasien_() {
  var rows;
  if (modeSupabase_()) rows = sbKeRows_(sbRpc_('mdcms_baca', { p_tabel: ['Pasien'] }, { ulang: true, paksa: true }).Pasien);
  else { SpreadsheetApp.flush(); rows = bacaSheet_('Pasien').rows; }
  return rows.filter(function (r) { return !r.__kosong; });
}

/** Salinan utuh spreadsheet di folder utama Drive (bukan folder Backup, yang hanya menyimpan 14 salinan terakhir). */
function iplCadangkan_() {
  var semua = Object.keys(CC.SKEMA);
  if (modeSupabase_()) {                                                   // samakan dulu Spreadsheet dengan Supabase, lalu pastikan isinya sama persis
    sbBeda_(semua).forEach(function (t) { cerminTabel_(t, sbRpc_('mdcms_baca', { p_tabel: [t] }, { ulang: true, paksa: true })[t]); });
    var beda = sbBeda_(semua);
    if (beda.length) throw new Error('Cadangan belum lengkap di tabel: ' + beda.join(', ') + '. Data pasien belum diubah. Coba jalankan lagi.');
  }
  SpreadsheetApp.flush();
  var nama = 'CADANGAN impor pasien lama ' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH.mm');
  var f = DriveApp.getFileById(prop_('SPREADSHEET_ID')).makeCopy(nama, DriveApp.getFolderById(prop_('DRIVE_ROOT_FOLDER_ID')));
  var salinan = SpreadsheetApp.openById(f.getId());
  semua.forEach(function (t) {
    var a = sheet_(t).getLastRow(), sh = salinan.getSheetByName(t), b = sh ? sh.getLastRow() : -1;
    if (a !== b) throw new Error('Cadangan tab ' + t + ' tidak lengkap. Data pasien belum diubah. Coba jalankan lagi.');
  });
  return { nama: nama, url: salinan.getUrl() };
}
