/* Uji HapusDataPercobaan.gs di mode Spreadsheet dan Supabase. node tests/uji-hapus-percobaan.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const { buatSimulator } = require('./sim-gas'), pg = require('./pg-lokal').mulai();
process.on('exit', () => pg && pg.berhenti());
let ok = 0, gagal = 0; const cek = (n, b, d) => { b ? ok++ : gagal++; console.log((b ? '  ✓ ' : '  ✗ ') + n + (b || d === undefined ? '' : ' → ' + JSON.stringify(d).slice(0, 600))); };
const HAPUS = ['Pasien', 'Rekam_Medis', 'Jadwal', 'Reservasi_WA', 'Resep', 'Tagihan', 'Pembayaran', 'Rencana_Perawatan', 'Cicilan', 'Pengeluaran', 'Pemasukan_Lain', 'Gaji_Bayar', 'Log_WA'];
const SEBAGIAN = ['Kontak_WA', 'Percakapan_WA'];

function uji(mode) {
  console.log('# Mode ' + mode);
  const sim = buatSimulator({ diam: true, fetch: (u, o) => u.includes('supabase.co') ? pg.fetch(u, o) : null }), C = sim.ctx;
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../backend/HapusDataPercobaan.gs'), 'utf8'), C);
  let log = []; C.Logger.log = s => log.push(s);
  // tiruan salin spreadsheet
  let salinan = null, rusak = false, sebelumSalin = null; const asliDrive = C.DriveApp.getFileById, asliSS = C.SpreadsheetApp.openById;
  C.SpreadsheetApp.flush = () => { };
  C.DriveApp.getFileById = id => id !== 'SS-ID' ? asliDrive(id) : { getId: () => id, moveTo() { }, makeCopy: (nama, folder) => {
    salinan = { nama, folder: folder.getId(), isi: {} }; Object.keys(sim.sheets).forEach(t => salinan.isi[t] = JSON.parse(JSON.stringify(sim.sheets[t].data)));
    if (rusak) salinan.isi.Pasien.length = 5; return { getId: () => 'SALINAN' }; } };
  C.SpreadsheetApp.openById = id => id !== 'SALINAN' ? asliSS(id) : { getUrl: () => 'https://salinan', getSheetByName: t => ({ getLastRow: () => { const a = salinan.isi[t]; let n = a.length; while (n && (!a[n - 1] || a[n - 1].every(v => v === '' || v === undefined))) n--; return n; } }) };

  sim.jalankan('setupAppEnvironment');
  const sandi = (log.join('\n').match(/Username : owner\s+.*?Sandi\s+: (\S+)/s) || [])[1];
  let T = sim.post('auth.login', { username: 'owner', password: sandi }).data.token;
  const P = (a, p) => { const r = sim.post(a, p || {}, T); if (r.tokenBaru) T = r.tokenBaru; return r; };
  sim.jalankan('isiDataContoh');
  const tambah = (t, rows) => sim.jalankan('__x', C.__x = () => { C.pasangEnv_(); C.kunci_(() => C.DB.insert(t, rows)); });
  tambah('Gaji_Bayar', [{ id: 'G1', periode: '2026-12', nominal: 5 }]); tambah('Pemasukan_Lain', [{ id: 'PM1', tanggal: '2026-12-01', nominal: 5 }]);
  tambah('Rencana_Perawatan', [{ id: 'R1' }]); tambah('Cicilan', [{ id: 'C1' }]); tambah('Pengeluaran', [{ id: '', tanggal: '2026-12-01', nominal: 9 }]);
  const psn = P('pasien.simpan', { data: { nama: 'Coba Sendiri', wa: '081200000001' } }).data.id;
  tambah('Reservasi_WA', [{ id: 'RV1', nomor: '6281300000001', nama: 'Pemesan', status: 'Menunggu' }]);
  tambah('Kontak_WA', [{ id: '6281200000001', nama: 'a' }, { id: 'tg:55', pasien_id: psn }, { id: '6281300000001' }, { id: '6289900000000', nama: 'Supplier' }]);
  tambah('Percakapan_WA', ['6281200000001', 'tg:55', '6281300000001', '6289900000000'].map((n, i) => ({ id: 'P' + i, nomor: n, pesan: 'x' })));
  if (mode === 'supabase') {
    P('db.hubungkan', { url: 'https://abc.supabase.co', key: pg.KEY }); pg.psql(P('db.sql').data.sql); P('db.uji');
    cek('pindah ke Supabase', P('db.pindah', { tujuan: 'supabase' }).data.mode === 'supabase');
    P('pasien.simpan', { data: { nama: 'Hanya di Supabase', wa: '081200000009' } });
  }
  const tabel = Object.keys(C.CC.SKEMA);
  const isi = () => { const h = {}; tabel.forEach(t => { h[t] = mode === 'supabase' ? pg.psql(`select coalesce(jsonb_agg(to_jsonb(x) - '_diubah' order by _no), '[]') from public."${t}" x;`).out : JSON.stringify(C.bacaSheet_(t).rows.filter(r => !r.__kosong)); }); return h; };
  const n = s => JSON.parse(s).length;
  let a = isi(); const jalan = f => { log = []; try { sim.jalankan(f); return ''; } catch (e) { return e.message; } };
  cek('semua tabel sasaran berisi', HAPUS.concat(SEBAGIAN).every(t => n(a[t]) > 0), HAPUS.filter(t => !n(a[t])));

  jalan('lihatDataPercobaan'); const kata = (log.join('\n').match(/KONFIRMASI_HAPUS = '(HAPUS [\d-]+)'/) || [])[1];
  cek('langkah lihat tidak mengubah apa pun', !!kata && JSON.stringify(isi()) === JSON.stringify(a), log);
  jalan('hapusDataPercobaan'); cek('tanpa konfirmasi ditolak', /Belum ada yang dihapus/.test(log.join()) && JSON.stringify(isi()) === JSON.stringify(a) && !salinan);
  C.KONFIRMASI_HAPUS = 'HAPUS 2020-01-01'; jalan('hapusDataPercobaan'); cek('konfirmasi tanggal lama ditolak', JSON.stringify(isi()) === JSON.stringify(a));
  C.KONFIRMASI_HAPUS = kata; rusak = true; let e = jalan('hapusDataPercobaan'); rusak = false;
  cek('cadangan rusak → tidak ada yang dihapus', /tidak lengkap/.test(e) && JSON.stringify(isi()) === JSON.stringify(a), e);
  if (mode === 'supabase') { pg.mati = true; e = jalan('hapusDataPercobaan'); pg.mati = false; sim.ctx.CacheService.getScriptCache().remove('sb_mati'); cek('Supabase mati → tidak ada yang dihapus', !!e && JSON.stringify(isi()) === JSON.stringify(a), e); }

  let putus = mode === 'supabase'; const asliCermin = C.cerminTabel_;
  if (putus) C.cerminTabel_ = (t, x, s) => { if (s && putus) throw new Error('putus'); return asliCermin(t, x, s); };
  a = isi(); e = jalan('hapusDataPercobaan'); const b = isi();
  cek('berjalan tanpa galat', !e && !/tidak sesuai/.test(log.join()), e || log);
  if (mode === 'supabase') {
    cek('cermin terputus dilaporkan', /sekali lagi/.test(log.join()) && !/✅/.test(log.join()), log);
    P('pasien.simpan', { data: { nama: 'Pasien Asli Pertama', wa: '081255500000' } });
    putus = false; e = jalan('hapusDataPercobaan'); cek('diulang → cermin beres, pasien baru tidak terhapus', !e && !sim.props.HP_CERMIN && n(isi().Pasien) === 1 && C.bacaSheet_('Pasien').rows.filter(x => !x.__kosong).length === 1, e || log);
    pg.psql('delete from public."Pasien"'); C.kunci_(() => C.cerminTabel_('Pasien', C.sbRpc_('mdcms_baca', { p_tabel: ['Pasien'] }).Pasien, true)); sim.ctx.CacheService.getScriptCache().remove('vers');
  } else cek('melapor selesai', /✅ Selesai/.test(log.join()), log);
  cek('pasien, medis, dan keuangan kosong', HAPUS.every(t => n(b[t]) === 0), HAPUS.filter(t => n(b[t])));
  cek('chat: hanya nomor lain yang tersisa', n(b.Kontak_WA) === 1 && n(b.Percakapan_WA) === 1 && /6289900000000/.test(b.Kontak_WA));
  cek('tabel lain sama persis', tabel.filter(t => !HAPUS.includes(t) && !SEBAGIAN.includes(t)).every(t => a[t] === b[t]), tabel.filter(t => !HAPUS.includes(t) && !SEBAGIAN.includes(t) && a[t] !== b[t]));
  cek('cadangan memuat semua pasien, di folder utama', salinan && salinan.isi.Pasien.filter(r => r && r[0]).length === n(a.Pasien) + 1 && salinan.folder === sim.props.DRIVE_ROOT_FOLDER_ID);
  if (mode === 'supabase') {
    cek('salinan di Spreadsheet ikut kosong', HAPUS.every(t => C.bacaSheet_(t).rows.every(r => r.__kosong)));
    cek('cermin 5 menit normal', sim.jalankan('cerminkanSupabase_') === 'ok' && !sim.props.DB_CERMIN_GALAT);
  }
  const p1 = P('pasien.simpan', { data: { nama: 'Pasien Pertama', wa: '081277700000' } }); cek('pasien baru dapat RM-000001', p1.ok && p1.data.no_rm === 'RM-000001', p1);
  const lap = P('bdh.ringkas'); cek('ringkasan keuangan terbuka', lap.ok, lap); console.log('    ', JSON.stringify(lap.data).slice(0, 300));
  cek('overview, kasir, laporan terbuka', ['dash.data', 'kasir.list', 'lap.data', 'wa.data', 'resv.list', 'inv.list'].every(x => P(x).ok));
  if (mode === 'supabase') cek('masih bisa kembali ke Spreadsheet', P('db.pindah', { tujuan: 'sheets' }).ok);
}
uji('sheets'); if (pg) uji('supabase'); else console.log('PostgreSQL lokal tidak ada, uji Supabase dilewati.');
console.log(`✓ ${ok} lulus, ${gagal} gagal`); process.exit(gagal ? 1 : 0);
