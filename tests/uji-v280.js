/* Uji v2.8.0 (PRD F25): ganti dokter per tanggal, hari Minggu, GF & jasa ikut pengganti, halaman pendaftaran, hak akses, Master Data tidak berubah saat update,
 * tabel Supabase dibuat sendiri, logo. Mode Spreadsheet, Supabase, lalu kembali. Jam disetel tetap.
 * Jalankan: node tests/uji-v280.js (bagian Supabase butuh PostgreSQL lokal) */
const { buatSimulator } = require('./sim-gas'), pg = require('./pg-lokal').mulai(), vm = require('vm');
let lulus = 0, gagal = 0;
const cek = (n, b, d) => { if (b) { lulus++; console.log('  ✓ ' + n); } else { gagal++; console.log('  ✗ ' + n, d === undefined ? '' : JSON.stringify(d).slice(0, 900)); } };
process.on('exit', () => pg && pg.berhenti());
let sandi = ''; const S = buatSimulator({ diam: true, fetch: (u, o) => u.includes('supabase.co') ? pg.fetch(u, o) : { code: 200, body: { status: true } }, log: s => { const m = /Sandi\s+: (\S+)\s+\(wajib/.exec(s); if (m) sandi = m[1]; } });
let kini = 0; S.ctx.__jam = () => kini;
vm.runInContext('Date = (function (D) { function X() { return arguments.length ? new (Function.prototype.bind.apply(D, [null].concat([].slice.call(arguments))))() : new D(__jam()); } X.prototype = D.prototype; X.now = function () { return __jam(); }; X.UTC = D.UTC; X.parse = D.parse; return X; })(Date)', S.ctx);
const jam = t => { kini = new Date(t.replace(' ', 'T') + ':00+07:00').getTime(); Object.keys(S.cache).forEach(k => { if (/^r_|^resp|^a_/.test(k)) delete S.cache[k]; }); }; jam('2027-01-05 08:00');
S.jalankan('setupAppEnvironment');
const tok = {}, T = 'owner';
const P = (a, p, t) => { t = t || T; let r = S.post(a, p || {}, tok[t]); if (!r.ok && /AUTH|SESSION|EXPIRED/.test(r.error.code)) { tok[t] = S.post('auth.login', { username: t, password: t === T ? sandi : 'Rahasia123' }).data.token; r = S.post(a, p || {}, tok[t]); } return r; };
const wajib = (r, n) => { if (!r.ok) throw new Error(n + ': ' + JSON.stringify(r.error)); return r.data; }, kode = r => r.ok ? 'OK' : r.error.code;
const tim = (tipe, data, u, peran) => { const r = wajib(P('tim.simpan', { tipe, data, akun: { username: u, peran, sandi: 'Rahasia123' } }), u); return { id: r.id, u, nama: 'drg. ' + data.nama }; };
S.ctx.DB_UJI = vm.runInContext('(function (t) { return DB.all(t); })', S.ctx);
const dalam = fn => { S.ctx.__tes = fn; return S.jalankan('__tes'); };
const semua = (tab, f) => dalam(() => JSON.parse(JSON.stringify(S.ctx.DB_UJI(tab)))).filter(f || (() => true));
const tulis = (cara, tab, a, b) => dalam(() => { S.ctx.__arg = [tab, a, b]; return vm.runInContext('kunci_(function () { DB.' + cara + '.apply(DB, __arg); })', S.ctx); });
tim('pegawai', { nama: 'Sari', jabatan: 'Admin' }, 'sari', 'admin'); tim('pegawai', { nama: 'Sinta', jabatan: 'Bendahara' }, 'sinta', 'bendahara'); tim('pegawai', { nama: 'Rina', jabatan: 'Perawat' }, 'rina', 'perawat');
wajib(P('bdh.aturanSimpan', { default: 40, gf: 100000, gf_mulai: '2027-01-01', tindakan: [] }), 'aturan');
const MASTER = ['Master_Tindakan', 'Master_Kategori', 'Master_Lain', 'Metode_Bayar', 'Pengaturan', 'Template_WA'];
const fotoMaster = () => JSON.stringify(MASTER.map(t => semua(t).map(r => JSON.stringify(r)).sort()));
const beda = a => { a = JSON.parse(a); const b = JSON.parse(fotoMaster()); return a.map((x, i) => [MASTER[i], x.filter(r => !b[i].includes(r)).slice(0, 2), b[i].filter(r => !x.includes(r)).slice(0, 2)]).filter(x => x[1].length || x[2].length); };
let no = 0;

function semuaPoin(mode, k) {
  console.log('\n# ' + mode); jam('2027-01-05 08:00');                              // Selasa
  semua('Shift_Jasa').forEach(x => tulis('remove', 'Shift_Jasa', x.id)); const AD = 'sari', BD = 'sinta', PR = 'rina';
  const A = tim('dokter', { nama: 'Andi' + k, gelar: 'drg.', wa: '0812000000' + k + '1', jadwal_praktik: { sab: 'S1', sen: 'S2', kam: 'S12', min: 'S1' } }, 'andi' + k, 'dokter'), B = tim('dokter', { nama: 'Budi' + k, gelar: 'drg.', wa: '0812000000' + k + '2', jadwal_praktik: { rab: 'S1' } }, 'budi' + k, 'dokter'), C = tim('dokter', { nama: 'Cici' + k, gelar: 'drg.', jadwal_praktik: { sab: 'S1' } }, 'cici' + k, 'dokter'), D = tim('dokter', { nama: 'Dodi' + k, gelar: 'drg.' }, 'dodi' + k, 'dokter');
  const pas = [1, 2, 3].map(i => wajib(P('pasien.simpan', { abaikanDuplikat: true, data: { nama: ['Citra', 'Dimas', 'Lina'][i - 1] + ' Uji' + k, wa: '0812999000' + k + i } }), 'pasien').id);
  const SAB = '2027-01-09', MIN = '2027-01-10', sid = (t, s, d) => 'SHF-' + t + '-' + s + '-' + d.id;
  const janji = (i, d, t, j) => P('jadwal.simpan', { data: { pasien_id: pas[i], dokter_id: d.id, tanggal: t, jam: j, jenis: 'Konsultasi' } }, AD), dok = id => semua('Jadwal', x => x.id === id)[0].dokter_id;
  const slot = (d, t) => { const r = wajib(P('resv.slot', { dokter_id: d.id }), 'slot').hari.find(h => h.tgl === t); return { ket: r.ket || '', buka: r.slot.filter(x => x.buka).map(x => x.jam), semua: r.slot.map(x => x.jam) }; };
  const pesan = (d, t, j) => P('resv.kirim', { data: { tipe: 'baru', nama: 'Pasien Online ' + (++no), wa: '0813700' + String(10000 + no), tgl_lahir: (1960 + no % 40) + '-0' + (1 + Math.floor(no / 40) % 9) + '-17', jk: 'P', alamat: 'Jl. Melati 5', alergi: 'Tidak ada', keluhan: 'Gigi berlubang', dokter_id: d.id, jenis: 'Konsultasi', tanggal: t, jam: j, kunci: 'uji-kunci-' + String(++no).padStart(12, '0') } });
  const opsi = d => P('resv.opsi').data.dokter.find(x => x.id === d.id);

  // ---- F25.1 dokter mencari pengganti sendiri
  const j1 = wajib(janji(0, A, SAB, '09:00'), 'j1').id, j2 = wajib(janji(1, A, SAB, '10:30'), 'j2').id, rv = wajib(pesan(A, SAB, '11:00'), 'online').id, jSen = wajib(janji(2, A, '2027-01-11', '16:00'), 'j senin').id;
  let dt = wajib(P('praktik.data', {}, A.u), 'data'); const sh = dt.shift.find(x => x.id === sid(SAB, 'S1', A));
  cek('dokter melihat shift miliknya saja, lengkap dengan jumlah pasien', dt.shift.every(x => x.asal === A.id || x.dokter_id === A.id) && sh && sh.pasien === 3 && sh.jam === '09.00 - 15.00', sh);
  cek('Kamis Shift 1 + 2 tampil sebagai dua shift', dt.shift.filter(x => x.tanggal === '2027-01-07').length === 2);
  cek('tidak ada angka uang di layar Dokter Praktik', !/gf|biaya|jasa|fee|nominal/i.test(JSON.stringify([dt, P('praktik.data', {}, AD).data, P('praktik.hari', { tanggal: SAB }, AD).data, P('praktik.minggu', {}, AD).data])));
  const m1 = wajib(P('praktik.minta', { id: sh.id, pengganti_id: B.id, alasan: 'Acara keluarga', app_url: 'https://contoh.app/' }, A.u), 'minta');
  cek('permintaan terkirim, tautan WA berisi ajakan menekan Saya bisa', m1.mode === 'semi' && /wa\.me\/628120000/.test(m1.url) && decodeURIComponent(m1.url).includes('Saya bisa') && decodeURIComponent(m1.url).includes('Acara keluarga') && !/\{\w+\}/.test(decodeURIComponent(m1.url)), m1.url);
  cek('belum berlaku sebelum dijawab: pasien dan pendaftaran tetap', dok(j1) === A.id && slot(A, SAB).semua.length > 0 && !slot(B, SAB).semua.length);
  cek('penanda: pengganti, Admin, dan Owner melihat; dokter lain tidak', [B.u, AD, T].every(u => P('praktik.notif', {}, u).data.menunggu === 1 && P('auth.boot', {}, u).data.badge.praktik === 1) && P('praktik.notif', {}, D.u).data.menunggu === 0);
  cek('hanya yang diminta yang bisa menjawab', kode(P('praktik.jawab', { id: m1.id, bisa: true }, D.u)) === 'FORBIDDEN' && kode(P('praktik.jawab', { id: m1.id, bisa: true }, A.u)) === 'FORBIDDEN' && kode(P('praktik.jawab', { id: m1.id, bisa: true }, AD)) === 'FORBIDDEN');
  wajib(P('praktik.jawab', { id: m1.id, bisa: false }, B.u), 'tolak'); dt = P('praktik.data', {}, A.u).data;
  cek('Tidak bisa: pemohon melihatnya, shift tetap miliknya', dt.shift.find(x => x.id === sh.id).minta.status === 'tolak' && dok(j1) === A.id && P('praktik.notif', {}, B.u).data.menunggu === 0);
  cek('dokter yang praktik di jam sama tidak bisa diminta', kode(P('praktik.minta', { id: sh.id, pengganti_id: C.id }, A.u)) === 'BENTROK');
  cek('tidak bisa meminta untuk shift dokter lain, diri sendiri, atau kosong', kode(P('praktik.minta', { id: sh.id, pengganti_id: B.id }, D.u)) === 'FORBIDDEN' && ['', A.id].every(x => kode(P('praktik.minta', { id: sh.id, pengganti_id: x }, A.u)) === 'VALIDATION'));
  const m2 = wajib(P('praktik.minta', { id: sh.id, pengganti_id: B.id }, A.u), 'minta lagi');
  const y = wajib(P('praktik.jawab', { id: m2.id, bisa: true }, B.u), 'bisa');
  cek('Saya bisa: 2 jadwal + 1 reservasi pindah ke pengganti, tanggal lain tidak', y.pindah === 3 && dok(j1) === B.id && dok(j2) === B.id && dok(jSen) === A.id && semua('Reservasi_WA', x => x.id === rv)[0].dokter_id === B.id, y);
  const sB = slot(B, SAB);
  cek('pendaftaran: pengganti muncul dengan keterangan, dokter asal hilang dari tanggal itu', sB.ket === 'Menggantikan ' + A.nama + ' di Shift 1' && sB.semua[0] === '09:00' && !sB.buka.includes('09:00') && sB.buka.includes('09:30') && !slot(A, SAB).semua.length, [sB, slot(A, SAB)]);
  cek('pendaftaran: tanggal pengganti terlihat di daftar dokter', opsi(B).khusus.includes(SAB) && opsi(D).khusus.length === 0);
  cek('hari lain dokter asal tidak berubah', slot(A, '2027-01-16').semua[0] === '09:00' && slot(A, '2027-01-11').semua[0] === '15:00');
  cek('reservasi baru ke pengganti diterima, ke dokter asal ditolak', kode(pesan(A, SAB, '09:30')) === 'SLOT_PENUH' && pesan(B, SAB, '09:30').ok);
  let g = janji(2, A, SAB, '10:00'); cek('Admin membuat jadwal ke dokter asal: diarahkan ke pengganti', kode(g) === 'VALIDATION' && g.error.message.includes('digantikan ' + B.nama), g.error);
  cek('jadwal di HP dokter: pindah ke pengganti', P('jadwal.list', { tgl: SAB }, B.u).data.items.length === 2 && P('jadwal.list', { tgl: SAB }, A.u).data.items.length === 0);
  const kf = P('resv.konfirmasi', { id: rv }, AD); cek('konfirmasi reservasi yang ikut pindah memakai nama pengganti', kf.ok && dok(kf.data.jadwal_id) === B.id && decodeURIComponent(kf.data.wa.url).includes(B.nama), kf);
  // kabar ke pasien
  let da = P('praktik.data', {}, AD).data, gd = da.ganti.find(x => x.id === sh.id); const k1 = gd.kabar.find(x => x.id === j1);
  cek('Admin melihat pergantian dan pasien yang perlu dikabari', gd.dokter === B.nama && gd.asal_nama === A.nama && !k1.dikabari && k1.pesan.includes(B.nama) && k1.pesan.includes(A.nama) && !/\{\w+\}/.test(k1.pesan), k1);
  const kb = wajib(P('praktik.kabari', { id: j1 }, AD), 'kabari'); cek('Kabari WA: tautan benar dan tercatat', kb.url.includes('wa.me/62812999000' + k + '1') && P('praktik.data', {}, AD).data.ganti.find(x => x.id === sh.id).kabar.find(x => x.id === j1).dikabari);
  cek('Kabari ditolak untuk Dokter, Perawat, Bendahara', [B.u, PR, BD].every(u => kode(P('praktik.kabari', { id: j2 }, u)) === 'FORBIDDEN'));

  // ---- F25.2 Admin / Owner langsung berlaku
  cek('pengganti dengan shift bersamaan ditolak untuk Admin juga', kode(P('praktik.ganti', { id: sh.id, pengganti_id: C.id }, AD)) === 'BENTROK');
  const kl = wajib(P('praktik.ganti', { id: sh.id, kembali: true }, AD), 'kembali');
  cek('Kembalikan: pasien balik, hanya yang terlanjur dikabari diminta dikabari lagi', dok(j1) === A.id && dok(j2) === A.id && kl.kabar.length === 1 && kl.kabar[0].id === j1 && !semua('Shift_Jasa', x => x.id === sh.id).length && slot(A, SAB).semua.length > 0, kl);
  const pr = wajib(P('praktik.ganti', { id: sh.id, pengganti_id: D.id, catatan: 'Sakit' }, AD), 'admin ganti'); cek('Admin mengganti: langsung berlaku tanpa persetujuan', pr.pindah >= 3 && dok(j1) === D.id && slot(D, SAB).ket.includes(A.nama));
  wajib(P('praktik.ganti', { id: sh.id, pengganti_id: B.id }), 'owner ganti'); cek('Owner memindahkan lagi ke dokter lain: pasien ikut', dok(j1) === B.id && !slot(D, SAB).semua.length);
  const jB = wajib(janji(2, D, SAB, '09:15'), 'jadwal D').id; g = P('praktik.ganti', { id: sh.id, pengganti_id: D.id }, AD); cek('pasien pengganti yang bentrok jam: ditolak dan disebut jamnya', kode(g) === 'BENTROK' && g.error.message.includes('09:15'), g.error); tulis('remove', 'Jadwal', jB);
  cek('formulir Admin: dokter yang sibuk ditandai', (() => { const h = P('praktik.hari', { tanggal: SAB }, AD).data; const s = h.shift.find(x => x.id === sh.id); return s.sibuk.includes(C.id) && !s.sibuk.includes(D.id); })(), P('praktik.hari', { tanggal: SAB }, AD).data);
  cek('Perawat dan Bendahara ditolak di semua aksi Dokter Praktik', [PR, BD].every(u => ['praktik.data', 'praktik.notif', 'praktik.hari', 'praktik.ganti', 'praktik.minta', 'praktik.jawab', 'praktik.batalMinta', 'praktik.minggu', 'praktik.mingguAmbil', 'praktik.mingguLepas'].every(a => kode(P(a, {}, u)) === 'FORBIDDEN')));
  cek('Dokter tidak bisa memakai jalur Admin', ['praktik.hari', 'praktik.ganti', 'praktik.kabari'].every(a => kode(P(a, { id: sh.id, tanggal: SAB, pengganti_id: A.id }, A.u)) === 'FORBIDDEN'));
  cek('tanpa login ditolak', ['praktik.data', 'praktik.ganti', 'praktik.minggu'].every(a => !S.post(a, {}).ok));
  const mk = sid('2027-01-11', 'S2', A); wajib(P('praktik.minta', { id: mk, pengganti_id: D.id }, A.u), 'minta senin'); cek('permintaan hanya bisa dibatalkan pemohon atau Admin', kode(P('praktik.batalMinta', { id: 'MNT-' + mk }, B.u)) === 'FORBIDDEN' && P('praktik.batalMinta', { id: 'MNT-' + mk }, A.u).ok && kode(P('praktik.jawab', { id: 'MNT-' + mk, bisa: true }, D.u)) === 'NOT_FOUND');
  wajib(P('praktik.minta', { id: mk, pengganti_id: D.id }, A.u), 'minta senin 2'); wajib(P('praktik.ganti', { id: mk, pengganti_id: B.id }, AD), 'admin mendahului'); cek('Admin mendahului: permintaan lama tidak berlaku', kode(P('praktik.jawab', { id: 'MNT-' + mk, bisa: true }, D.u)) === 'NOT_FOUND' && dok(jSen) === B.id);
  wajib(P('praktik.ganti', { id: mk, kembali: true }, AD), 'kembali senin');

  // ---- F25.3 hari Minggu
  cek('Minggu tanpa dokter: tidak bisa dipilih pasien, walau dulu ada di jadwal mingguan', !slot(A, MIN).semua.length && opsi(A).hari[0] === 0 && kode(pesan(A, MIN, '09:00')) === 'SLOT_PENUH');
  let mg = P('praktik.minggu', {}, D.u).data; cek('daftar Minggu Januari 2027: 3, 10, 17, 24, 31, jam 09.00 - 14.00', mg.bulan === '2027-01' && mg.items.map(x => x.tanggal.slice(8)).join() === '03,10,17,24,31' && mg.jam === '09.00 - 14.00', mg);
  wajib(P('praktik.mingguAmbil', { tanggal: MIN, dokter_id: A.id }, D.u), 'ambil'); cek('dokter mengambil untuk dirinya sendiri, tidak bisa atas nama orang lain', semua('Shift_Jasa', x => x.id === 'MGU-' + MIN)[0].dokter_id === D.id);
  g = P('praktik.mingguAmbil', { tanggal: MIN }, B.u); cek('satu dokter per Minggu: yang kedua ditolak', kode(g) === 'SUDAH_DIISI' && g.error.message.includes(D.nama), g.error);
  ['2027-01-17', '2027-01-24', '2027-01-31', '2027-02-07'].forEach(t => wajib(P('praktik.mingguAmbil', { tanggal: t }, D.u), t)); cek('satu dokter boleh mengambil banyak Minggu tanpa batas', semua('Shift_Jasa', x => x.status === 'minggu' && x.dokter_id === D.id).length === 5);
  const sM = slot(D, MIN); cek('pendaftaran hari Minggu: jam 09.00-14.00 dan keterangannya', sM.ket === 'Dokter hari Minggu · 09.00 - 14.00' && sM.semua[0] === '09:00' && sM.semua[sM.semua.length - 1] === '13:00' && sM.semua.length === 9 && opsi(D).khusus.length === 4, [sM, opsi(D).khusus]);
  cek('dokter lain tidak bisa membatalkan; hari yang lewat dan bukan Minggu ditolak', kode(P('praktik.mingguLepas', { tanggal: MIN }, B.u)) === 'FORBIDDEN' && kode(P('praktik.mingguAmbil', { tanggal: '2027-01-03' }, B.u)) === 'VALIDATION' && kode(P('praktik.mingguAmbil', { tanggal: SAB }, B.u)) === 'VALIDATION' && kode(P('praktik.mingguAmbil', { tanggal: '2026-12-27' })) === 'VALIDATION' && kode(P('praktik.mingguAmbil', { tanggal: '2027-01-03', dokter_id: B.id }, AD)) === 'VALIDATION');
  wajib(P('praktik.mingguLepas', { tanggal: '2027-01-31' }, D.u), 'lepas'); wajib(P('praktik.mingguAmbil', { tanggal: '2027-01-31', dokter_id: C.id }, AD), 'admin isi'); cek('dibatalkan lalu diisi Admin untuk dokter lain', P('praktik.minggu', { bulan: '2027-01' }, C.u).data.items[4].saya === true);
  cek('Minggu: jam 13.00 diterima, 13.30 ditolak, batas Shift 1 tetap 11.00', kode(pesan(D, MIN, '13:30')) === 'SLOT_PENUH' && pesan(D, MIN, '13:00').ok && slot(A, '2027-01-16').semua.slice(-1)[0] === '11:00' && slot(A, '2027-01-11').semua.slice(-1)[0] === '19:00');
  const rm = wajib(pesan(D, MIN, '09:30'), 'online minggu').id; wajib(P('resv.konfirmasi', { id: rm }, AD), 'konf minggu');
  g = P('praktik.mingguLepas', { tanggal: MIN }, D.u); cek('sudah ada pasien: tidak bisa dilepas begitu saja', kode(g) === 'ADA_PASIEN' && /pengganti/.test(g.error.message) && kode(P('praktik.mingguLepas', { tanggal: MIN })) === 'ADA_PASIEN');
  const mm = wajib(P('praktik.minta', { id: sid(MIN, 'MG', D), pengganti_id: B.id }, D.u), 'minta minggu'); wajib(P('praktik.jawab', { id: mm.id, bisa: true }, B.u), 'bisa minggu');
  cek('hari Minggu juga bisa digantikan', slot(B, MIN).ket === 'Menggantikan ' + D.nama + ' di hari Minggu · 09.00 - 14.00' && !slot(D, MIN).semua.length && P('praktik.minggu', {}, B.u).data.items[1].saya && kode(P('praktik.mingguLepas', { tanggal: MIN }, D.u)) === 'VALIDATION');
  cek('AI membaca pergantian dan hari Minggu', (() => { const t = dalam(() => vm.runInContext("CC.waAiPrompt('6281299')", S.ctx)); return t.includes(B.nama + ' Shift 1 (09:00-15:00) menggantikan ' + A.nama) && t.includes('hari Minggu pukul 13:00') && t.includes('Minggu 2027-01-10') && !t.includes('Minggu Shift 1'); })());

  // ---- F25.4 GF dan jasa ikut pengganti
  jam('2027-01-09 08:30'); cek('Tim Bertugas menyebut pengganti', (() => { const b = P('auth.boot').data.bertugas; return b.find(x => x.nama === B.nama).info.includes('menggantikan ' + A.nama) && b.find(x => x.nama === A.nama).info === 'Digantikan ' + B.nama; })(), P('auth.boot').data.bertugas);
  jam('2027-01-09 09:05'); cek('shift sudah dimulai: dokter tidak bisa mengubah, Admin masih bisa', kode(P('praktik.minta', { id: sh.id, pengganti_id: D.id }, B.u)) === 'VALIDATION' && P('praktik.ganti', { id: sh.id, pengganti_id: D.id }, AD).ok && P('praktik.ganti', { id: sh.id, pengganti_id: B.id }, AD).ok);
  jam('2027-01-12 08:00'); cek('shift lewat: Admin dan dokter ditolak', kode(P('praktik.ganti', { id: sh.id, pengganti_id: D.id }, AD)) === 'VALIDATION' && kode(P('praktik.minta', { id: sh.id, pengganti_id: D.id }, B.u)) === 'VALIDATION');
  cek('hari Minggu yang lewat tidak bisa diklaim dokter atau Admin, Owner bisa', kode(P('praktik.mingguAmbil', { tanggal: '2027-01-03' }, B.u)) === 'VALIDATION' && kode(P('praktik.mingguAmbil', { tanggal: '2027-01-03', dokter_id: C.id }, AD)) === 'VALIDATION' && P('praktik.mingguAmbil', { tanggal: '2027-01-03', dokter_id: C.id }).ok);
  tulis('insert', 'Tagihan', [{ id: 'TGH-M' + k, pasien_id: pas[0], jadwal_id: j1, dokter_id: B.id, tanggal: SAB, rincian: JSON.stringify([{ id: 'TDK-KONSUL', nama: 'Konsultasi', harga: 150000, qty: 1 }]), subtotal: 150000, diskon: 0, total: 150000, dibayar: 150000, status: 'Lunas', dibuat: SAB + ' 09:30:00' }]); tulis('insert', 'Pembayaran', [{ id: 'BYR-M' + k, ref_id: 'TGH-M' + k, tanggal: SAB, nominal: 150000, metode: 'Tunai', jenis: 'Pelunasan' }]);
  const h = P('bdh.shift', { periode: '2027-01' }, BD).data, cari = (d, id) => (h.dokter.find(x => x.dokter_id === d.id) || { shift: [] }).shift.find(x => x.id === id) || {};
  cek('jasa 40% × 150.000 = 60.000 dan GF 40.000 masuk pengganti, dokter asal 0', cari(B, sh.id).biaya === 60000 && cari(B, sh.id).gf === 40000 && cari(A, sh.id).gf === 0 && cari(A, sh.id).biaya === 0, [cari(A, sh.id), cari(B, sh.id)]);
  cek('GF hari Minggu Rp100.000 untuk yang praktik (pengganti), dokter asal 0', cari(B, sid(MIN, 'MG', D)).gf === 100000 && cari(D, sid(MIN, 'MG', D)).gf === 0 && cari(C, sid('2027-01-03', 'MG', C)).gf === 100000);
  const fe = d => P('bdh.fee', { periode: '2027-01' }).data.dokter.find(x => x.dokter_id === d.id) || { gf: 0, fee: 0 };
  cek('rincian jasa: pengganti = GF Rabu 100.000 + Sabtu 40.000 + Minggu 100.000 + jasa 60.000', fe(B).gf === 240000 && fe(B).fee === 300000, fe(B)); cek('shift mendatang belum menghasilkan GF', fe(D).gf === 0, fe(D));
  const o = fe(B); wajib(P('bdh.bayarFee', { periode: '2027-01', dokter_id: B.id, nominal: o.fee, tanggal: '2027-01-12' }), 'bayar');
  cek('shift yang jasanya sudah dibayar terkunci', kode(P('bdh.shiftSimpan', { id: sh.id, status: 'praktik' }, BD)) === 'VALIDATION' && kode(P('praktik.mingguLepas', { tanggal: MIN })) === 'VALIDATION');

  // ---- dokter dinonaktifkan
  wajib(P('praktik.ganti', { id: sid('2027-01-16', 'S1', A), pengganti_id: B.id }, AD), 'ganti 16'); const jx = wajib(janji(1, B, '2027-01-16', '09:00'), 'jadwal 16').id;
  wajib(P('praktik.mingguLepas', { tanggal: '2027-01-24' }, D.u), 'lepas 24'); wajib(P('praktik.mingguAmbil', { tanggal: '2027-01-24' }, B.u), 'B 24'); wajib(P('tim.nonaktif', { tipe: 'dokter', id: B.id, aktif: false }), 'nonaktif');
  cek('dokter nonaktif: shift mendatang kembali ke dokter asal, Minggunya terbuka lagi, yang lewat tetap', dok(jx) === A.id && !semua('Shift_Jasa', x => x.id === 'MGU-2027-01-24').length && semua('Shift_Jasa', x => x.id === sh.id)[0].pengganti_id === B.id);
  const hp = wajib(P('tim.hapus', { tipe: 'dokter', id: C.id, konfirmasi: 'Cici' + k }), 'hapus'); cek('dokter yang pernah mengisi Minggu diarsipkan, bukan dihapus', hp.hasil === 'arsip' && P('bdh.fee', { periode: '2027-01' }).data.dokter.some(x => x.dokter_id === C.id && x.gf >= 100000));
  [A, D].forEach(d => P('tim.nonaktif', { tipe: 'dokter', id: d.id, aktif: false }));
}
function update(mode) {                                                                 // aturan Hanafi: update tidak boleh menambah/mengurangi Master Data
  console.log('\n# Update aplikasi, ' + mode);
  const t = semua('Master_Tindakan').filter(x => x.id !== 'TDK-KONSUL')[0], l = semua('Master_Lain')[0], mt = semua('Metode_Bayar')[0];
  if (t) tulis('remove', 'Master_Tindakan', t.id); if (l) tulis('remove', 'Master_Lain', l.id); if (mt) tulis('remove', 'Metode_Bayar', mt.id);
  tulis('insert', 'Master_Tindakan', [{ id: 'TDK-SENDIRI-' + mode, nama: 'Perawatan buatan klinik', kategori_id: 'KAT-UMUM', tarif: '123000', aktif: 'Ya' }]); tulis('insert', 'Master_Lain', [{ id: 'LN-KASIR-' + mode, grup: 'jabatan', nama: 'Kasir', urutan: '99', aktif: 'Ya' }]);
  S.jalankan('bersihkanCache'); const sebelum = fotoMaster(), psn = semua('Pasien').length;
  S.props.SKEMA_VERSI = '2.7.0'; delete S.props.DATA_AWAL; S.jalankan('bersihkanCache'); P('dash.data'); cek('versi naik otomatis', S.props.SKEMA_VERSI === '2.11.0'); cek('Master Data sama persis sesudah update', fotoMaster() === sebelum, beda(sebelum));
  S.jalankan('setupAppEnvironment'); S.jalankan('bersihkanCache'); cek('setupAppEnvironment dijalankan: Master Data tetap sama persis', fotoMaster() === sebelum && semua('Pasien').length === psn);
  S.jalankan('setupAppEnvironment'); S.jalankan('sinkronSkema'); cek('dijalankan berulang + sinkronSkema: tetap sama', fotoMaster() === sebelum);
}
const pindah = ke => { const x = P('db.status').data.tabel.map(t => P('db.salin', { tujuan: ke, tabel: t })).find(r => !r.ok); if (x) throw new Error(JSON.stringify(x.error)); wajib(P('db.pindah', { tujuan: ke }), 'pindah'); };
const jaga = (n, f) => { try { f(); } catch (e) { cek(n + ' jalan sampai akhir', false, e.stack); } };

console.log('\n# Pemasangan pertama & logo');
cek('pemasangan pertama mengisi data bawaan', semua('Master_Tindakan').length === 10 && semua('Metode_Bayar').length === 3 && S.props.DATA_AWAL === 'sudah');
tulis('insert', 'Pengaturan', [{ id: 'logo', nilai: 'https://lama/logo.png' }].filter(() => !semua('Pengaturan', x => x.id === 'logo').length)); if (semua('Pengaturan', x => x.id === 'logo')[0].nilai !== 'https://lama/logo.png') tulis('update', 'Pengaturan', 'logo', { nilai: 'https://lama/logo.png' });
const lg = () => P('auth.boot').data.klinik.logo; cek('logo unggahan lama tidak menutupi logo baru', lg() === '' && P('resv.opsi').data.klinik.logo === '' && P('klinik.get').data.pengaturan.logo === '');
P('klinik.simpan', { data: { nama_klinik: 'Mille Dental Care', logo: '' } }); cek('menyimpan profil tidak menghapus data logo lama', semua('Pengaturan', x => x.id === 'logo')[0].nilai === 'https://lama/logo.png');
P('klinik.simpan', { data: { logo: 'https://baru/logo.png' } }); cek('logo yang diunggah sekarang tetap bisa dipakai', lg() === 'https://baru/logo.png'); P('klinik.simpan', { data: { logo: '' } }); cek('dihapus: kembali ke logo bawaan', lg() === '');
jaga('Spreadsheet', () => semuaPoin('Mode Spreadsheet', 1)); jaga('update', () => update('Spreadsheet'));
if (!pg) console.log('\nPostgreSQL lokal tidak ada, bagian Supabase dilewati.');
else {
  wajib(P('db.hubungkan', { url: 'https://abc.supabase.co/', key: pg.KEY }), 'hubungkan'); const q = pg.psql(P('db.sql').data.sql); if (!q.ok) throw new Error(q.err); wajib(P('db.uji'), 'uji'); pindah('supabase');
  console.log('\n# Tabel Shift_Jasa hilang di Supabase (kejadian v2.7.0)');
  const hilang = () => { pg.psql('drop table "Shift_Jasa"; delete from mdcms_privat.tabel where nama = \'Shift_Jasa\';'); S.jalankan('bersihkanCache'); }, ada = () => pg.psql("select count(*) from information_schema.tables where table_name='Shift_Jasa'").out === '1';
  hilang(); let r = P('bdh.shift', { periode: '2027-01' }); cek('dibuat sendiri saat pertama dibutuhkan, layar langsung terbuka', r.ok && ada(), r.error);
  hilang(); S.jalankan('setupAppEnvironment'); cek('setupAppEnvironment juga membuat tabel di Supabase', ada());
  jaga('Supabase', () => semuaPoin('Mode Supabase', 2)); jaga('update', () => update('Supabase'));
  pindah('sheets'); jaga('kembali', () => semuaPoin('Mode Spreadsheet setelah kembali', 3));
}
console.log('\n' + (gagal ? '✗' : '✓') + ' ' + lulus + ' lulus, ' + gagal + ' gagal'); process.exitCode = gagal ? 1 : 0;
