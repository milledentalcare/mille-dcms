/* =====================================================================
 * MILLE DCMS — HapusDataPercobaan.gs
 * ---------------------------------------------------------------------
 * Mengosongkan data pasien dan keuangan percobaan sebelum aplikasi dipakai
 * sungguhan. Berkas ini berdiri sendiri: berkas lain tidak diubah, dan
 * aplikasi tidak perlu di-deploy ulang.
 * Jalan di mode Spreadsheet maupun Supabase (mengikuti mode yang aktif).
 *
 *   1. Jalankan lihatDataPercobaan   → hanya menghitung, tidak mengubah apa pun.
 *   2. Isi KONFIRMASI_HAPUS di bawah sesuai yang tertulis di Log, lalu simpan.
 *   3. Jalankan hapusDataPercobaan   → mencadangkan database, lalu menghapus.
 *   4. Setelah selesai, hapus berkas ini dari Apps Script.
 *
 * Penghapusan PERMANEN. Satu-satunya jalan kembali adalah salinan cadangan.
 * ===================================================================== */
var KONFIRMASI_HAPUS = '';   // ← isi seperti yang tertulis di Log, contoh: 'HAPUS 2026-12-31' (hanya berlaku pada tanggal itu)

/* Dikosongkan seluruhnya */
var HP_KOSONGKAN = {
  Pasien: 'Pasien', Rekam_Medis: 'Rekam medis', Jadwal: 'Jadwal', Reservasi_WA: 'Reservasi', Resep: 'Resep',
  Tagihan: 'Tagihan', Pembayaran: 'Pembayaran', Rencana_Perawatan: 'Rencana perawatan (DP)', Cicilan: 'Cicilan lama',
  Pengeluaran: 'Pengeluaran', Pemasukan_Lain: 'Pemasukan lain', Gaji_Bayar: 'Gaji dan jasa dokter', Log_WA: 'Log WhatsApp',
  Shift_Jasa: 'Perubahan shift dokter', Jasa_Kirim: 'Rincian jasa yang dikirim'   // v2.7.0
};
/* Hanya baris milik pasien atau pemesan reservasi; percakapan dengan nomor lain tetap ada */
var HP_SEBAGIAN = { Kontak_WA: 'Kontak chat pasien', Percakapan_WA: 'Isi chat pasien' };

/** LANGKAH 1. Hanya membaca dan menghitung. */
function lihatDataPercobaan() {
  pasangEnv_(); _DB = {}; _VERS = null; _PROP = null;
  var target = hpTarget_(), total = 0;
  Logger.log('🔎 Database aktif: ' + (modeSupabase_() ? 'Supabase' : 'Spreadsheet') + '. Belum ada yang dihapus.');
  Logger.log('AKAN DIHAPUS:');
  Object.keys(target).forEach(function (t) { total += target[t].length; Logger.log('   ' + (HP_KOSONGKAN[t] || HP_SEBAGIAN[t]) + ': ' + target[t].length + ' baris'); });
  Logger.log('   Jumlah: ' + total + ' baris');
  Logger.log('TETAP ADA:');
  Object.keys(CC.SKEMA).forEach(function (t) { var sisa = DB.all(t).length - (target[t] || []).length; if (!HP_KOSONGKAN[t] && sisa) Logger.log('   ' + t + ': ' + sisa + ' baris'); });
  Logger.log('➡️ Bila sudah cocok, isi: var KONFIRMASI_HAPUS = \'' + hpKata_() + '\';  lalu simpan dan jalankan hapusDataPercobaan.');
}

/** LANGKAH 3. Cadangkan, periksa cadangan, lalu hapus. Bila cadangan gagal, tidak ada yang dihapus. */
function hapusDataPercobaan() {
  if (KONFIRMASI_HAPUS !== hpKata_()) {
    Logger.log('✋ Belum ada yang dihapus. Isi dulu: var KONFIRMASI_HAPUS = \'' + hpKata_() + '\';  simpan, lalu jalankan lagi.');
    return;
  }
  pasangEnv_();
  var semua = Object.keys(CC.SKEMA);
  var h = kunci_(function () {                                             // selama terkunci, tidak ada perangkat lain yang bisa menulis
    naikkanVersi_(semua.map(function (t) { return 'tab_' + t; }));         // baca ulang dari database, bukan dari cache
    if (prop_('HP_CERMIN') === 'perlu') { hpCermin_(); return { lanjutan: true }; }   // hanya menuntaskan langkah terakhir yang terputus; data baru tidak dihapus
    var target = hpTarget_(), total = 0;
    Object.keys(target).forEach(function (t) { total += target[t].length; });
    if (!total) return { total: 0 };

    var salinan = hpCadangkan_(semua);
    Logger.log('💾 Cadangan lengkap: ' + salinan.nama + '\n   ' + salinan.url);

    var awal = {}; semua.forEach(function (t) { awal[t] = DB.all(t).length; });
    Object.keys(target).forEach(function (t) {
      target[t].forEach(function (r, i) { if (!r.id) { r.id = 'HP-TANPA-ID-' + i; muatTabel_(t).idx = null; } DB.remove(t, r.id); });
    });
    if (modeSupabase_()) { PROPS.setProperty('HP_CERMIN', 'perlu'); _PROP = null; }
    try { flush_(); } catch (e) { if (e.code !== 'DB_JEDA') PROPS.deleteProperty('HP_CERMIN'); throw e; }   // Supabase: satu transaksi, tersimpan semua atau batal semua
    SpreadsheetApp.flush();

    // Hitung ulang langsung dari database
    var kini = hpHitung_(semua), salah = [];
    semua.forEach(function (t) { var harus = awal[t] - (target[t] || []).length; if (kini[t] !== harus) salah.push(t + ' (' + kini[t] + ', seharusnya ' + harus + ')'); });
    var galatCermin = '';
    if (modeSupabase_()) { try { hpCermin_(); } catch (e) { galatCermin = e.message; } }
    return { total: total, target: target, salah: salah, galatCermin: galatCermin };
  });

  if (h.lanjutan) { Logger.log('✅ Salinan di Spreadsheet sudah disamakan dengan Supabase. Jalankan lihatDataPercobaan untuk memastikan: bila data percobaan masih terhitung, jalankan hapusDataPercobaan sekali lagi.'); return; }
  if (!h.total) { Logger.log('ℹ️ Tidak ada data pasien atau keuangan yang perlu dihapus.'); return; }
  Object.keys(h.target).forEach(function (t) { Logger.log('   ' + (HP_KOSONGKAN[t] || HP_SEBAGIAN[t]) + ': ' + h.target[t].length + ' baris dihapus'); });
  if (h.salah.length) Logger.log('⚠️ Jumlah baris tidak sesuai di: ' + h.salah.join(', ') + '. Jangan dilanjutkan dulu, kirim Log ini.');
  if (h.galatCermin) Logger.log('⚠️ Data sudah terhapus di Supabase, tetapi salinannya di Spreadsheet belum ikut bersih (' + h.galatCermin + '). Jalankan hapusDataPercobaan sekali lagi.');
  if (!h.salah.length && !h.galatCermin) Logger.log('✅ Selesai: ' + h.total + ' baris dihapus, data lain utuh. Nomor RM mulai lagi dari RM-000001. Sekarang hapus berkas HapusDataPercobaan dari Apps Script.');
}

/* ---------------- Pembantu ---------------- */
function hpKata_() { return 'HAPUS ' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }

/** Baris yang akan dihapus, per tabel. */
function hpTarget_() {
  var h = {}, idPasien = {}, nomor = {};
  Object.keys(HP_KOSONGKAN).forEach(function (t) { h[t] = DB.all(t); });
  var catat = function (v) { v = String(v || ''); if (!v) return; nomor[v] = 1; var n = CC.normWA(v); if (n) nomor[n] = 1; };
  h.Pasien.forEach(function (p) { idPasien[p.id] = 1; catat(p.wa); });
  h.Reservasi_WA.forEach(function (r) { catat(r.nomor); catat(r.kontak); });
  h.Kontak_WA = DB.all('Kontak_WA').filter(function (k) { return idPasien[k.pasien_id] || nomor[k.id]; });
  h.Kontak_WA.forEach(function (k) { nomor[k.id] = 1; });
  h.Percakapan_WA = DB.all('Percakapan_WA').filter(function (c) { return nomor[c.nomor]; });
  return h;
}

/** Jumlah baris per tabel, dibaca langsung dari database yang aktif. */
function hpHitung_(tabel) {
  var h = {};
  if (modeSupabase_()) { var s = sbRpc_('mdcms_status', {}, { ulang: true, paksa: true }).tabel; tabel.forEach(function (t) { h[t] = s[t] ? s[t].n : 0; }); }
  else tabel.forEach(function (t) { h[t] = bacaSheet_(t).rows.filter(function (r) { return !r.__kosong; }).length; });
  return h;
}

/** Salinan utuh spreadsheet di folder utama Drive (bukan folder Backup, yang hanya menyimpan 14 salinan terakhir). */
function hpCadangkan_(semua) {
  if (modeSupabase_()) {                                                   // samakan dulu Spreadsheet dengan Supabase, lalu pastikan isinya sama persis
    sbBeda_(semua).forEach(function (t) { cerminTabel_(t, sbRpc_('mdcms_baca', { p_tabel: [t] }, { ulang: true, paksa: true })[t]); });
    var beda = sbBeda_(semua);
    if (beda.length) throw new Error('Cadangan belum lengkap di tabel: ' + beda.join(', ') + '. Belum ada yang dihapus. Coba jalankan lagi.');
  }
  SpreadsheetApp.flush();
  var nama = 'CADANGAN sebelum hapus data percobaan ' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH.mm');
  var f = DriveApp.getFileById(prop_('SPREADSHEET_ID')).makeCopy(nama, DriveApp.getFolderById(prop_('DRIVE_ROOT_FOLDER_ID')));
  var salinan = SpreadsheetApp.openById(f.getId());
  semua.forEach(function (t) {
    var a = sheet_(t).getLastRow(), sh = salinan.getSheetByName(t), b = sh ? sh.getLastRow() : -1;
    if (a !== b) throw new Error('Cadangan tab ' + t + ' tidak lengkap. Belum ada yang dihapus. Coba jalankan lagi.');
  });
  return { nama: nama, url: salinan.getUrl() };
}

/** Mode Supabase: kosongkan juga salinan di Spreadsheet. Cermin otomatis 5 menit sengaja menolak penyusutan besar, jadi dilakukan di sini. */
function hpCermin_() {
  if (modeSupabase_()) {
    var tabel = Object.keys(HP_KOSONGKAN).concat(Object.keys(HP_SEBAGIAN));
    var isi = sbRpc_('mdcms_baca', { p_tabel: tabel }, { ulang: true, paksa: true });
    tabel.forEach(function (t) { cerminTabel_(t, isi[t], true); });
    PROPS.setProperty('DB_CERMIN_GALAT', '');
  }
  PROPS.deleteProperty('HP_CERMIN'); _PROP = null;
}
