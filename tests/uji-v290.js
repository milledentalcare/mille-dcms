/* Uji v2.9.0 (PRD F26): hari libur, analisis, kiriman ke AI, ulang tahun, sumber pasien, hak akses, update dari v2.8.0. Spreadsheet, Supabase, lalu kembali.
 * Jalankan: node tests/uji-v290.js (bagian Supabase butuh PostgreSQL lokal) */
const { buatSimulator } = require('./sim-gas'), pg = require('./pg-lokal').mulai(), vm = require('vm');
let lulus = 0, gagal = 0;
const cek = (n, b, d) => { if (b) { lulus++; console.log('  ✓ ' + n); } else { gagal++; console.log('  ✗ ' + n, d === undefined ? '' : JSON.stringify(d).slice(0, 900)); } };
process.on('exit', () => pg && pg.berhenti());
const prompt = []; let balasAI = 'Pemasukan naik karena kunjungan bertambah.'; let sandi = ''; const S = buatSimulator({ diam: true, fetch: (u, o) => u.includes('supabase.co') ? pg.fetch(u, o) : /generativelanguage/.test(u) ? (prompt.push(o.payload), { code: 200, body: JSON.stringify({ candidates: [{ content: { parts: [{ text: balasAI }] } }] }) }) : { code: 200, body: { status: true } }, log: s => { const m = /Sandi\s+: (\S+)\s+\(wajib/.exec(s); if (m) sandi = m[1]; } });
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
S.daftarkanPC(tok[T]);   // v2.11.0: Admin di uji ini bekerja dari PC klinik yang terdaftar
const MASTER = ['Master_Tindakan', 'Master_Kategori', 'Master_Lain', 'Metode_Bayar', 'Pengaturan', 'Template_WA'];
const fotoMaster = () => JSON.stringify(MASTER.map(t => semua(t).map(r => JSON.stringify(r)).sort()));
const beda = a => { a = JSON.parse(a); const b = JSON.parse(fotoMaster()); return a.map((x, i) => [MASTER[i], x.filter(r => !b[i].includes(r)).slice(0, 2), b[i].filter(r => !x.includes(r)).slice(0, 2)]).filter(x => x[1].length || x[2].length); };
let no = 0;
const kosongkan = () => ['Shift_Jasa', 'Jadwal', 'Reservasi_WA', 'Rekam_Medis', 'Tagihan', 'Pembayaran', 'Pasien', 'Pengeluaran', 'Pemasukan_Lain', 'Gaji_Bayar', 'Log_WA'].forEach(t => { const a = semua(t).map(x => x.id); if (a.length) dalam(() => { S.ctx.__arg = [t, a]; return vm.runInContext('kunci_(function () { __arg[1].forEach(function (i) { DB.remove(__arg[0], i); }); })', S.ctx); }); });
const AD = 'sari', BD = 'sinta', PR = 'rina', semuaPesanUtuh = u => !/\{\w+\}/.test(decodeURIComponent(u));

function libur(mode, k) {
  console.log('\n# ' + mode + ': hari libur'); jam('2027-01-05 08:00'); kosongkan(); S.jalankan('bersihkanCache');
  const hari = { sen: 'S1', sel: 'S1', rab: 'S1', kam: 'S1', jum: 'S1', sab: 'S1' };
  const A = tim('dokter', { nama: 'Andi' + k, gelar: 'drg.', wa: '0812000000' + k + '1', jadwal_praktik: hari }, 'andi' + k, 'dokter');
  const pas = ['Citra', 'Dimas', 'Lina'].map((n, i) => wajib(P('pasien.simpan', { abaikanDuplikat: true, data: { nama: n + ' Uji' + k, wa: '0812999000' + k + (i + 1) } }), 'pasien').id);
  tulis('update', 'Pasien', pas[1], { optout_wa: 'Ya' });
  const L = '2027-01-08', L2 = '2027-01-09', janji = (i, t, j, x) => P('jadwal.simpan', { data: Object.assign({ pasien_id: pas[i], dokter_id: A.id, tanggal: t, jam: j, jenis: 'Konsultasi' }, x) }, AD);
  const pesan = (t, j, x) => P('resv.kirim', { data: Object.assign({ tipe: 'baru', nama: 'Pasien Online ' + (++no), wa: '0813700' + String(10000 + no), tgl_lahir: (1960 + no % 40) + '-0' + (1 + Math.floor(no / 40) % 9) + '-17', jk: 'P', alamat: 'Jl. Melati 5', alergi: 'Tidak ada', keluhan: 'Gigi berlubang', dokter_id: A.id, jenis: 'Konsultasi', tanggal: t, jam: j, kunci: 'uji-kunci-' + String(++no).padStart(12, '0') }, x) });
  const slot = t => P('resv.slot', { dokter_id: A.id }).data.hari.find(h => h.tgl === t), gf = () => { const x = P('bdh.fee', { periode: '2027-01' }).data.dokter.find(d => d.dokter_id === A.id); return x ? x.gf : 0; };
  const j1 = wajib(janji(0, L, '09:00'), 'j1').id, j2 = wajib(janji(1, L, '10:00'), 'j2').id, j3 = wajib(janji(2, '2027-01-07', '10:00'), 'j3').id, rv = wajib(pesan(L, '11:00', { tahu_dari: 'Instagram' }), 'online').id;
  const simpan = (a, b, u, ket) => P('praktik.liburSimpan', { dari: a, sampai: b, keterangan: ket === undefined ? 'Libur Uji' : ket }, u);
  cek('hanya Owner dan Admin yang bisa meliburkan', [A.u, BD, PR].every(u => kode(simpan(L, L, u)) === 'FORBIDDEN' && kode(P('praktik.liburBatal', { dari: L, sampai: L }, u)) === 'FORBIDDEN' && kode(P('praktik.liburKabari', { id: j1 }, u)) === 'FORBIDDEN') && kode(P('praktik.libur', {}, PR)) === 'FORBIDDEN');
  cek('isian salah ditolak', kode(simpan(L, L, AD, '')) === 'VALIDATION' && kode(simpan(L2, L, AD)) === 'VALIDATION' && kode(simpan('2027-01-06', '2027-03-06', AD)) === 'VALIDATION' && kode(simpan('2027-01-04', '2027-01-04', AD)) === 'VALIDATION');
  const ck = P('praktik.liburCek', { dari: L, sampai: L2 }, AD).data; cek('sebelum disimpan, jumlah pasien yang terdampak terlihat', ck.hari === 2 && ck.pasien === 3, ck);
  wajib(simpan(L, L2, AD), 'libur');
  cek('pendaftaran: dua tanggal itu tanpa jam dan keterangannya tampil', [L, L2].every(t => { const h = slot(t); return h && !h.slot.length && h.libur === 'Libur Uji'; }) && P('resv.opsi').data.libur.length === 2 && slot('2027-01-11').slot.length > 0 && !slot('2027-01-11').libur, slot(L));
  const tl = pesan(L, '09:30'); cek('pendaftaran dipaksa ke hari libur: ditolak dengan keterangannya', kode(tl) === 'SLOT_PENUH' && tl.error.message.includes('Libur Uji'), tl.error);
  cek('jadwal baru dan jadwal pindah ke hari libur ditolak', kode(janji(2, L, '12:00')) === 'LIBUR' && kode(P('jadwal.simpan', { data: { id: j3, pasien_id: pas[2], dokter_id: A.id, tanggal: L, jam: '12:00', jenis: 'Konsultasi' } }, AD)) === 'LIBUR');
  cek('pasien yang sudah terdaftar tidak dibatalkan', semua('Jadwal', x => x.id === j1 || x.id === j2).every(x => x.status === 'Terjadwal' && x.tanggal === L) && semua('Reservasi_WA', x => x.id === rv)[0].tanggal === L);
  const d = P('praktik.libur', {}, AD).data, g = d.items[0], b = id => g.kabar.find(x => x.id === id);
  cek('daftar libur: satu rentang dan 3 pasien yang perlu dikabari', d.items.length === 1 && g.dari === L && g.sampai === L2 && g.kabar.length === 3 && b(j1).pesan.includes('Libur Uji') && !/\{\w+\}/.test(b(j1).pesan), g);
  cek('pasien yang menolak WA: tanpa nomor, tanpa tombol, server menolak', b(j2).optout && !b(j2).wa && kode(P('praktik.liburKabari', { id: j2 }, AD)) === 'VALIDATION');
  const kb = wajib(P('praktik.liburKabari', { id: j1 }, AD), 'kabari'); cek('Kabari WA: tautan benar, tercatat, isian terisi semua', kb.url.includes('wa.me/62812999000' + k + '1') && semuaPesanUtuh(kb.url) && P('praktik.libur', {}, AD).data.items[0].kabar.find(x => x.id === j1).dikabari);
  cek('dokter melihat tanggal liburnya tanpa daftar pasien', !JSON.stringify(P('praktik.libur', {}, A.u).data).includes('Citra') && P('praktik.libur', {}, A.u).data.items.length === 1);
  cek('konfirmasi reservasi di hari libur ditolak, pasien tidak ikut dibuat', kode(P('resv.konfirmasi', { id: rv }, AD)) === 'LIBUR' && semua('Pasien').length === 3);
  jam('2027-01-07 09:00'); const h1 = () => P('wa.data', {}, AD).data.antrean.filter(x => x.jenis === 'h1').length, ada = h1(); tulis('update', 'Shift_Jasa', 'LBR-' + L, { status: 'x' }); jam('2027-01-07 09:01'); S.jalankan('bersihkanCache'); const tanpa = h1(); tulis('update', 'Shift_Jasa', 'LBR-' + L, { status: 'libur' }); S.jalankan('bersihkanCache');
  cek('pengingat H-1 tidak dikirim untuk hari libur (tanpa libur: ada)', ada === 0 && tanpa > 0, [ada, tanpa]);
  // GF: Selasa 5, Rabu 6, Kamis 7 selesai, Jumat 8 + Sabtu 9 libur
  jam('2027-01-10 08:00'); cek('GF: 6 shift (1, 2, 4, 5, 6, 7 Januari) = 600.000, 2 hari libur tidak dihitung', gf() === 600000, gf()); const g0 = gf();
  const tb = P('jadwal.list', { tgl: L }, AD).data; cek('halaman Jadwal memberi tahu tanggal itu libur', tb.libur === 'Libur Uji');
  cek('Admin tidak bisa meliburkan tanggal lewat, Owner bisa dan GF-nya hilang', kode(simpan('2027-01-06', '2027-01-06', AD)) === 'VALIDATION' && simpan('2027-01-06', '2027-01-06').ok && gf() === g0 - 100000, gf());
  wajib(P('praktik.liburBatal', { dari: '2027-01-06', sampai: '2027-01-06' }), 'batal'); cek('libur dibatalkan: GF kembali', gf() === g0);
  const o = P('bdh.fee', { periode: '2027-01' }).data.dokter.find(x => x.dokter_id === A.id); wajib(P('bdh.bayarFee', { periode: '2027-01', dokter_id: A.id, nominal: o.fee, tanggal: '2027-01-10' }), 'bayar');
  cek('hari yang jasa atau GF-nya sudah dibayar tidak bisa diliburkan, liburnya juga tidak bisa dibatalkan', kode(simpan('2027-01-06', '2027-01-06')) === 'VALIDATION' && kode(P('praktik.liburBatal', { dari: L, sampai: L })) === 'VALIDATION');
  jam('2027-01-10 09:00'); wajib(janji(2, '2027-01-12', '10:00'), 'j'); wajib(simpan('2027-01-12', '2027-01-12', AD, 'Listrik padam'), 'libur 2'); const jid = semua('Jadwal', x => x.tanggal === '2027-01-12')[0].id; wajib(P('praktik.liburKabari', { id: jid }, AD), 'kabari 2');
  const bt = wajib(P('praktik.liburBatal', { dari: '2027-01-12', sampai: '2027-01-12' }, AD), 'batal 2'); cek('dibatalkan: jam pendaftaran kembali, pasien yang terlanjur dikabari disebutkan', bt.terlanjur.length === 1 && slot('2027-01-12').slot.length > 0 && !slot('2027-01-12').libur, bt);
  // sumber pasien
  const rv2 = wajib(pesan('2027-01-13', '10:00', { tahu_dari: 'Google Maps' }), 'online 2').id, kf = wajib(P('resv.konfirmasi', { id: rv2 }, AD), 'konfirmasi'), pb = semua('Pasien', x => /^Pasien Online/.test(x.nama))[0];
  cek('"Tahu klinik dari mana?" ikut sampai ke data pasien', pb && pb.tahu_dari === 'Google Maps', [kf, pb && pb.tahu_dari]);
  cek('pertanyaan itu boleh kosong, isi karangan tidak disimpan', pesan('2027-01-13', '11:00').ok && (() => { const r = pesan('2027-01-14', '09:00', { tahu_dari: '<b>x</b>' }); return !r.ok || !semua('Reservasi_WA', x => x.id === r.data.id)[0].tahu_dari; })());
  wajib(P('pasien.simpan', { abaikanDuplikat: true, data: { id: pb.id, nama: pb.nama, wa: pb.wa, tgl_lahir: pb.tgl_lahir } }, AD), 'simpan ulang'); cek('menyimpan formulir lain tidak menghapus sumber pasien', semua('Pasien', x => x.id === pb.id)[0].tahu_dari === 'Google Maps');
  P('tim.nonaktif', { tipe: 'dokter', id: A.id, aktif: false }); return A;
}

function analisis(mode, k, A) {
  console.log('\n# ' + mode + ': analisis dan AI'); jam('2027-03-12 10:00'); kosongkan(); S.jalankan('bersihkanCache'); const O = 'TDK-BEHEL', KB = 'TDK-KONTROL', i = x => 'AN' + k + '-' + x, isi = (t, a) => tulis('insert', t, a);
  if (!semua('Master_Tindakan', x => x.id === KB).length) isi('Master_Tindakan', [{ id: KB, nama: 'Kontrol behel', kategori_id: 'KAT-ORTHO', tarif: '250000', aktif: 'Ya' }]);
  const nama = ['', 'Ratna Wulandari', 'Fajar Nugraha', 'Winda Lestari', 'Teguh Prakoso', 'Yuliana Safitri', 'Hendra Gunawan', 'Mira Kusuma', 'Oki Firmansyah', 'Sheila Anggraini', 'Doni Saputro', 'Kartika Dewanti', 'Bagas Prayoga'], lahir = ['', '2020-02-01', '2002-02-01', '2001-02-01', '2000-02-01', '1987-02-01', '1975-02-01'];
  isi('Pasien', nama.slice(1).map((n, x) => ({ id: i('P' + (x + 1)), no_rm: 'RM-00' + k + String(100 + x), nama: n, nik: '32012345678901' + (10 + x), wa: '62811777' + k + (100 + x), tgl_lahir: lahir[x + 1] || '', jk: x % 2 ? 'L' : 'P', tgl_daftar: x === 5 ? '2027-03-12' : '2026-05-01', tahu_dari: x === 5 ? 'Instagram' : '', optout_wa: x === 8 ? 'Ya' : '' })));
  const rm = (p, t, kd) => ({ id: i('R' + (++no)), pasien_id: i('P' + p), jenis: 'Baru', tgl_tindakan: t, tindakan_kode: kd || 'TDK-SCALING', dokter_id: A.id }), by = (p, t, n, ref, jenis) => ({ id: i('B' + (++no)), pasien_id: i('P' + p), tanggal: t, nominal: String(n), ref_id: ref || '', jenis: jenis || 'Lunas', metode: 'Tunai' });
  isi('Rekam_Medis', [rm(1, '2027-03-01'), rm(2, '2027-03-02'), rm(3, '2027-03-03'), rm(4, '2027-03-04'), rm(5, '2027-03-05'), rm(6, '2027-03-12')].concat([1, 2, 3, 4, 5].map(x => rm(x, '2027-02-0' + x)), [rm(1, '2027-02-20'), rm(2, '2027-02-20'), rm(3, '2027-02-20')],
    [rm(7, '2027-01-20', O), rm(8, '2027-01-20', KB), rm(9, '2027-01-20', KB), rm(10, '2027-01-29', KB), rm(11, '2026-06-01')]));
  isi('Pembayaran', [1, 2, 3, 4, 5, 6].map(x => by(x, x === 6 ? '2027-03-12' : '2027-03-0' + x, 200000, x === 1 ? i('T1') : '')).concat([1, 2, 3, 4, 5].map(x => by(x, '2027-02-0' + x, 200000)), [by(2, '2027-02-20', 900000), by(3, '2027-03-06', 5000000, '', 'Batal'), by(7, '2027-01-20', 100000)]));
  isi('Tagihan', [{ id: i('T1'), pasien_id: i('P1'), tanggal: '2027-03-01', status: 'Lunas', total: '200000', dibayar: '200000', rincian: JSON.stringify([{ id: 'X1', nama: 'Perawatan Satu', harga: 300000, qty: 1 }, { id: 'X2', nama: 'Perawatan Dua', harga: 100000, qty: 1 }]) },
    { id: i('T2'), pasien_id: i('P5'), tanggal: '2027-02-10', status: 'Sebagian', total: '1000000', dibayar: '400000', rincian: JSON.stringify([{ id: 'X3', nama: 'Mahkota gigi', harga: 1000000, qty: 1 }]) }, { id: i('T3'), pasien_id: i('P4'), tanggal: '2027-03-12', status: 'Belum Bayar', total: '700000', dibayar: '0', rincian: '[]' }]);
  isi('Pemasukan_Lain', [{ id: i('M1'), tanggal: '2027-03-05', kategori: 'Lain', nominal: '300000' }]); isi('Pengeluaran', [{ id: i('K1'), tanggal: '2027-03-03', kategori: 'Bahan', nominal: '400000' }, { id: i('K2'), tanggal: '2027-02-03', kategori: 'Bahan', nominal: '500000' }]);
  isi('Gaji_Bayar', [{ id: i('G1'), periode: '2027-03', tipe: 'staf', nama: 'Staf', nominal: '100000', tanggal: '2027-03-10', status: '' }, { id: i('G2'), periode: '2027-02', tipe: 'staf', nama: 'Staf', nominal: '250000', tanggal: '2027-02-25', status: 'Dibayar' }, { id: i('G3'), periode: '2027-03', tipe: 'staf', nama: 'Staf', nominal: '999000', tanggal: '', status: 'Belum dibayar' }]);
  isi('Jadwal', [['P2', '2027-03-02', 'Batal'], ['P3', '2027-03-03', 'Terjadwal'], ['P4', '2027-03-04', 'Selesai'], ['P5', '2027-03-05', 'Selesai'], ['P8', '2027-03-20', 'Terjadwal']].map((x, n) => ({ id: i('J' + n), pasien_id: i(x[0]), tanggal: x[1], status: x[2], jam: '10:00', dokter_id: A.id, jenis: 'Kontrol' })));
  isi('Log_WA', [{ id: i('W1'), waktu: '2027-02-15 10:00:00', pasien_id: i('P1'), jenis: 'kontrol', mode: 'Semi', status: 'Dibuka di WhatsApp', ref_id: 'an:behel:' + i('P1') + ':2027-02-15' }]); S.jalankan('bersihkanCache');
  const r = wajib(P('analisis.ringkas', { tampil: 'bulan' }), 'ringkas'), a = r.angka, t = x => [x.kini, x.lalu, x.persen];
  cek('periode berjalan dibandingkan 12 hari yang sama', r.periode.dari === '2027-03-01' && r.periode.lalu.batas === '2027-02-12' && r.periode.jalan, r.periode);
  cek('pemasukan 1.500.000 dari 1.000.000 = naik 50% (pembayaran batal tidak dihitung)', String(t(a.masuk)) === '1500000,1000000,50', a.masuk);
  cek('pengeluaran 500.000 dan 500.000 = tetap (gaji belum dibayar tidak dihitung)', String(t(a.keluar)) === '500000,500000,0', a.keluar); cek('laba 1.000.000 dari 500.000 = naik 100%, ditandai sementara', String(t(a.laba)) === '1000000,500000,100' && r.sementara === true, a.laba);
  cek('kunjungan 6 dari 5 = naik 20%, rata-rata tetap 200.000', String(t(a.kunjungan)) === '6,5,20' && String(t(a.rata)) === '200000,200000,0', [a.kunjungan, a.rata]);
  cek('pemasukan perawatan dibagi menurut harga: 150.000 dan 50.000', r.perawatan.find(x => x.nama === 'Perawatan Satu').nilai === 150000 && r.perawatan.find(x => x.nama === 'Perawatan Dua').nilai === 50000 && r.perawatan.every(x => x.persen === null), r.perawatan);
  cek('grafik 12 bulan: Februari 1.900.000, Maret 1.500.000', r.tren.length === 12 && r.tren[10].nilai === 1900000 && r.tren[11].nilai === 1500000 && r.tren[0].nilai === 0, r.tren.slice(9));
  cek('jam ramai: 2 kunjungan tidak tertaut jadwal tidak ditebak', r.ramai.hari.reduce((n, x) => n + x.n, 0) === 6 && r.ramai.jam.reduce((n, x) => n + x.n, 0) === 0);
  const f = wajib(P('analisis.ringkas', { tampil: 'bulan', per: '2027-02' }), 'Februari'); cek('mundur ke Februari: 28 hari penuh, 1.900.000 masuk, 750.000 keluar, laba 1.150.000', f.angka.masuk.kini === 1900000 && f.angka.keluar.kini === 750000 && f.angka.laba.kini === 1150000 && f.angka.kunjungan.kini === 8 && f.sementara === false, f.angka);
  const m = wajib(P('analisis.ringkas', { tampil: 'minggu' }), 'minggu'); cek('mingguan: Senin 8 sampai Minggu 14, tanpa laba, panah hilang karena data sedikit, 8 batang', m.periode.dari === '2027-03-08' && m.periode.sampai === '2027-03-14' && !m.angka.laba && m.angka.masuk.kini === 200000 && m.angka.masuk.persen === null && m.angka.masuk.sedikit && m.tren.length === 8 && !m.target, m.angka);
  cek('periode mendatang tidak bisa dibuka', P('analisis.ringkas', { tampil: 'bulan', per: '2027-09' }).data.periode.per === '2027-03');
  const mt = fotoMaster(); wajib(P('analisis.target', { masuk: 3000000, baru: 4 }), 'target'); const tg = P('analisis.ringkas', { tampil: 'bulan' }).data.target; cek('target bulanan tersimpan, capaian 1.500.000 dan 1 pasien baru; Februari tidak ikut berubah', tg.masuk === 3000000 && tg.baru === 4 && tg.kini_masuk === 1500000 && tg.kini_baru === 1 && !P('analisis.ringkas', { tampil: 'bulan', per: '2027-02' }).data.target.masuk, tg);
  cek('target salah ditolak', kode(P('analisis.target', { masuk: -5 })) === 'VALIDATION'); void mt;
  const p = wajib(P('analisis.pasien', {}), 'pasien'), u = p.usia.map(x => x.n);
  cek('usia, jenis kelamin, baru dan kembali benar', String(u) === '1,0,3,1,1' && p.jk.P === 3 && p.jk.L === 3 && p.baru === 1 && p.kembali === 5, p); cek('batal atau tidak datang 2 dari 4, sumber Instagram 1', p.batal === 2 && p.jadwal === 4 && p.sumber[0].nama === 'Instagram' && p.sumber_isi === 1);
  cek('6 bulan tidak datang: hanya yang punya catatan kunjungan', p.lama.length === 1 && p.lama[0].id === i('P11') && p.tanpa_riwayat === 1, p.lama);
  const s = wajib(P('analisis.saran', {}), 'saran'); cek('behel lewat kontrol: 51 hari masuk, 42 hari dan yang sudah punya jadwal tidak', String(s.behel.map(x => x.id).sort()) === String([i('P7'), i('P9')].sort()) && s.behel.find(x => x.id === i('P7')).minggu === 7, s.behel);
  cek('tagihan belum lunas: sisa 600.000, tagihan hari ini belum ditagih', s.tagihan_n === 1 && s.tagihan[0].sisa === 600000 && s.tagihan_rp === 600000, s.tagihan); cek('hasil saran bulan lalu: 1 diingatkan, 1 datang', s.hasil.diingatkan === 1 && s.hasil.datang === 1 && s.hasil.uang === 200000, s.hasil);
  cek('tiga saran beserta alasannya, marketing tanpa diskon dan testimoni', s.saran.length === 3 && s.saran.every(x => x.judul && x.alasan) && s.marketing.length >= 2 && !/diskon|promo|testimoni|gratis|terbaik/i.test(JSON.stringify([s.saran, s.marketing])), s.saran);
  cek('ajakan ditolak untuk yang menolak WA', kode(P('analisis.ajak', { jenis: 'behel', id: i('P9') })) === 'VALIDATION'); const aj = wajib(P('analisis.ajak', { jenis: 'behel', id: i('P7') }), 'ajak'), n = semua('Log_WA').length;
  cek('Kirim WA: tautan benar, tidak bisa dua kali dalam 30 hari', aj.url.includes('wa.me/62811777' + k + '106') && semuaPesanUtuh(aj.url) && P('analisis.ajak', { jenis: 'behel', id: i('P7') }).data.mode === 'sudah' && semua('Log_WA').length === n);
  ['tagihan:P5', 'lama:P11'].forEach(x => { const y = x.split(':'), z = P('analisis.ajak', { jenis: y[0], id: i(y[1]) }); cek('Kirim WA ' + y[0] + ' lengkap', z.ok && semuaPesanUtuh(z.data.url), z); });
  const aksi = ['analisis.ringkas', 'analisis.pasien', 'analisis.saran', 'analisis.target', 'analisis.ajak', 'analisis.ai']; P('tim.nonaktif', { tipe: 'dokter', id: A.id, aktif: true });
  cek('menu Analisis tertutup untuk Admin, Bendahara, Perawat, dan Dokter', [AD, BD, PR, A.u].every(w => aksi.every(x => kode(P(x, {}, w)) === 'FORBIDDEN') && !JSON.stringify(P('auth.boot', {}, w).data).includes('"analisis"')) && aksi.every(x => !S.post(x, {}).ok));
  // AI
  prompt.length = 0; balasAI = 'Pemasukan naik karena kunjungan bertambah.'; const ai = wajib(P('analisis.ai', { tampil: 'bulan', tanya: 'Kenapa Ratna Wulandari 081177710' + k + '00 (RM-00' + k + '100, ratna@contoh.id) jarang datang di bulan Maret?' }), 'ai'), kirim = prompt.join('\n');
  const rahasia = [].concat(...semua('Pasien').map(x => [x.nama, x.nama.split(' ')[0], x.nik, x.wa, x.wa.slice(2), x.no_rm, x.id, x.tgl_lahir].filter(Boolean)));
  cek('AI menjawab, satu kiriman', ai.jawab.includes('Pemasukan naik') && prompt.length === 1); cek('kiriman ke AI tanpa nama, NIK, nomor WA, RM, tanggal lahir, email', !rahasia.some(x => kirim.toLowerCase().includes(String(x).toLowerCase())) && !/@contoh/.test(kirim), rahasia.filter(x => kirim.toLowerCase().includes(String(x).toLowerCase())));
  cek('kiriman memuat angka yang sama dengan layar, kelompok kecil disamarkan', kirim.includes('1500000') && kirim.includes('naik 50%') && kirim.includes('kurang dari 5') && /Maret\?/.test(kirim), kirim.slice(0, 3000));
  balasAI = 'Buat promo diskon 20% dan minta testimoni.'; const bd = wajib(P('analisis.ai', { tampil: 'bulan' }), 'ai 2').jawab; cek('jawaban AI yang menyebut diskon diberi catatan aturan', bd.length > balasAI.length, bd);
  cek('data terlalu sedikit: tidak dikirim ke AI', kode(P('analisis.ai', { tampil: 'minggu' })) === 'DATA_SEDIKIT' && prompt.length === 2);
  P('tim.nonaktif', { tipe: 'dokter', id: A.id, aktif: false });
}

function ultah(mode, k) {
  console.log('\n# ' + mode + ': ulang tahun'); jam('2027-03-15 09:00'); kosongkan(); S.jalankan('bersihkanCache');
  const B = tim('dokter', { nama: 'Bela' + k, gelar: 'drg.', wa: '0812333000' + k, tgl_lahir: '1988-03-15' }, 'bela' + k, 'dokter'), C = tim('pegawai', { nama: 'Cahyo' + k, jabatan: 'Perawat', tgl_lahir: '1995-03-22', wa: '0812333100' + k }, 'cahyo' + k, 'perawat'), D = tim('pegawai', { nama: 'Dodi' + k, jabatan: 'Perawat', tgl_lahir: '1995-03-23' }, 'dodi' + k, 'perawat');
  const p = [['Eka', '1990-03-15'], ['Farah', '1991-03-15'], ['Gita', '1992-03-16']].map((x, n) => wajib(P('pasien.simpan', { abaikanDuplikat: true, data: { nama: x[0] + ' Ultah' + k, wa: '0812444000' + k + n, tgl_lahir: x[1] } }), 'pasien').id); tulis('update', 'Pasien', p[1], { optout_wa: 'Ya' });
  const u = w => P('dash.data', {}, w).data.ultah, nm = a => a.map(x => x.nama.replace('drg. ', '')).join();
  cek('tim terlihat semua staf sejak 7 hari sebelumnya, 8 hari belum', [T, AD, BD, PR, D.u].every(w => nm(u(w).tim) === 'Bela' + k + ',Cahyo' + k), u(PR));
  cek('tanpa umur dan tahun lahir untuk siapa pun', [T, AD, PR].every(w => !/1988|1995|1990|umur/.test(JSON.stringify(u(w))))); cek('yang berulang tahun minggu depan tidak melihat kejutannya', nm(u(C.u).tim) === 'Bela' + k);
  cek('ulang tahun pasien hanya Owner dan Admin', [T, AD].every(w => nm(u(w).pasien) === 'Eka Ultah' + k + ',Farah Ultah' + k) && [BD, PR, B.u].every(w => !u(w).pasien && !JSON.stringify(u(w)).includes('Eka')));
  cek('kirim ucapan ditolak untuk peran lain', [BD, PR, B.u].every(w => kode(P('ultah.kirim', { tipe: 'pasien', id: p[0] }, w)) === 'FORBIDDEN'));
  cek('tidak ada pesan yang terkirim sendiri', semua('Log_WA').length === 0); const k1 = wajib(P('ultah.kirim', { tipe: 'pasien', id: p[0] }, AD), 'ucap');
  cek('ucapan pasien: tautan benar, tanpa diskon, sekali setahun', k1.url.includes('wa.me/62812444000' + k + '0') && semuaPesanUtuh(k1.url) && !/diskon|promo|gratis/i.test(decodeURIComponent(k1.url)) && P('ultah.kirim', { tipe: 'pasien', id: p[0] }, AD).data.mode === 'sudah' && u(AD).pasien[0].sudah);
  cek('menolak WA, bukan harinya: ditolak', kode(P('ultah.kirim', { tipe: 'pasien', id: p[1] })) === 'VALIDATION' && kode(P('ultah.kirim', { tipe: 'pasien', id: p[2] })) === 'VALIDATION' && kode(P('ultah.kirim', { tipe: 'pegawai', id: C.id })) === 'VALIDATION');
  wajib(P('wa.template', { id: P('wa.data').data.template.find(x => x.jenis === 'ultah_tim').id, isi: 'Met milad {nama}, sehat selalu ya' }), 'template'); const k2 = wajib(P('ultah.kirim', { tipe: 'dokter', id: B.id }), 'ucap tim'); cek('template bisa diubah dan dipakai', decodeURIComponent(k2.url).includes('Met milad drg. Bela' + k), k2);
  const lt = w => P('tim.list', {}, w).data, tl = (w, id) => { const x = lt(w) && lt(w).dokter.concat(lt(w).pegawai).find(y => y.id === id); return x && x.tgl_lahir; }; cek('tanggal lahir lengkap hanya untuk Owner dan orangnya', tl(T, B.id) === '1988-03-15' && [AD, PR, C.u].every(w => !tl(w, B.id)), [AD, PR, C.u].map(w => tl(w, B.id)));
  jam('2027-02-28 09:00'); tulis('update', 'Pasien', p[2], { tgl_lahir: '1992-02-29' }); cek('lahir 29 Februari diucapkan 28 Februari', nm(u(T).pasien) === 'Gita Ultah' + k);
  [B, C, D].forEach((d, n) => P('tim.nonaktif', { tipe: n ? 'pegawai' : 'dokter', id: d.id, aktif: false }));
}

function update(mode) {
  console.log('\n# ' + mode + ': naik dari v2.8.0'); jam('2027-04-01 08:00'); const KOL = [['Dokter', 'tgl_lahir'], ['Pegawai', 'tgl_lahir'], ['Pasien', 'tahu_dari'], ['Reservasi_WA', 'tahu_dari']], sb = mode === 'Supabase';
  wajib(P('pasien.simpan', { data: { nama: 'Pasien Lama', wa: '081255550001', tgl_lahir: '1980-01-01', alamat: 'Jl. Lama', alergi: 'Penisilin' } }), 'pasien'); tulis('insert', 'Shift_Jasa', [{ id: 'MGU-2027-04-04', tanggal: '2027-04-04', shift: 'MG', status: 'minggu', dokter_id: semua('Dokter')[0].id }]);
  const TAB = ['Pasien', 'Dokter', 'Pegawai', 'Jadwal', 'Tagihan', 'Pembayaran', 'Rekam_Medis', 'Shift_Jasa', 'Gaji_Bayar', 'Pengguna'], bersih = x => { const y = Object.assign({}, x); ['tgl_lahir', 'tahu_dari'].forEach(c => { if (!y[c]) delete y[c]; }); ['login_terakhir', 'diubah', 'sesi', 'gagal', 'terakhir'].forEach(c => delete y[c]); return JSON.stringify(Object.keys(y).sort().map(c => [c, String(y[c])])); }, foto = () => TAB.map(t => semua(t).map(x => { const y = Object.assign({}, x); KOL.forEach(([a, b]) => { if (a === t) delete y[b]; }); return bersih(y); }).sort().join());
  const t0 = semua('Master_Tindakan').filter(x => !/KONSUL|BEHEL|KONTROL/.test(x.id))[0]; if (t0) tulis('remove', 'Master_Tindakan', t0.id); S.jalankan('bersihkanCache'); const m0 = fotoMaster(), d0 = foto(); 
  KOL.forEach(([t, c]) => { if (sb) { const q = pg.psql('alter table "' + t + '" drop column "' + c + '"'); if (!q.ok) throw new Error(q.err); } else { const d = S.sheets[t].data, n = d[0].indexOf(c); if (n < 0) throw new Error(t + c); d.forEach(b => b.splice(n, 1)); } }); S.jalankan('bersihkanCache'); S.props.SKEMA_VERSI = '2.8.0'; S.jalankan('bersihkanCache'); wajib(P('dash.data'), 'buka');
  const m1 = beda(m0); cek('Master Data dan pengaturan sama persis sesudah update', fotoMaster() === m0, m1); const d1 = foto(); cek('data lama sama persis', TAB.every((t, n) => d0[n] === d1[n]), TAB.filter((t, n) => d0[n] !== d1[n])); cek('versi naik', S.props.SKEMA_VERSI === '2.11.0');
  cek('kolom baru dibuat sendiri', KOL.every(([t, c]) => sb ? pg.psql("select count(*) from information_schema.columns where table_name='" + t + "' and column_name='" + c + "'").out === '1' : S.sheets[t].data[0].includes(c)));
  const x = wajib(P('pasien.simpan', { abaikanDuplikat: true, data: { nama: 'Sesudah Update', wa: '0812555500' + (sb ? 2 : 3), tahu_dari: 'TikTok' } }), 'simpan').id; cek('kolom baru langsung bisa dipakai', semua('Pasien', y => y.id === x)[0].tahu_dari === 'TikTok');
}
const pindah = ke => { const x = P('db.status').data.tabel.map(t => P('db.salin', { tujuan: ke, tabel: t })).find(r => !r.ok); if (x) throw new Error(JSON.stringify(x.error)); wajib(P('db.pindah', { tujuan: ke }), 'pindah'); };
const jaga = (n, f) => { try { f(); } catch (e) { cek(n + ' jalan sampai akhir', false, e.stack); } }, putaran = (m, k) => { let A; jaga('libur', () => { A = libur(m, k); }); jaga('analisis', () => analisis(m, k, A)); jaga('ulang tahun', () => ultah(m, k)); };
const idAi = P('ai.list').data[0].id; P('ai.kunci', { id: idAi, nilai: 'AIzaUjiUjiUjiUjiUji123456' });
putaran('Spreadsheet', 1); jaga('update', () => update('Spreadsheet'));
if (!pg) console.log('\nPostgreSQL lokal tidak ada, bagian Supabase dilewati.');
else {
  wajib(P('db.hubungkan', { url: 'https://abc.supabase.co/', key: pg.KEY }), 'hubungkan'); const q = pg.psql(P('db.sql').data.sql); if (!q.ok) throw new Error(q.err); wajib(P('db.uji'), 'uji'); pindah('supabase');
  putaran('Supabase', 2); jaga('update', () => update('Supabase')); pindah('sheets'); putaran('Spreadsheet setelah kembali', 3);
}
console.log('\n' + (gagal ? '✗' : '✓') + ' ' + lulus + ' lulus, ' + gagal + ' gagal'); process.exitCode = gagal ? 1 : 0;
