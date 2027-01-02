/* Uji v2.11.0 (PRD F28): perangkat tepercaya untuk identitas pasien dan grafik beranda dokter.
 * Spreadsheet, Supabase, lalu kembali. Jalankan: node tests/uji-v2110.js (bagian Supabase butuh PostgreSQL lokal)
 * Pilihan "Pilih dokter" / "Pilih tanggal & jam" dan motivasi ada di tampilan; aturan motivasi diuji di bagian terakhir. */
const { buatSimulator } = require('./sim-gas'), pg = require('./pg-lokal').mulai(), vm = require('vm'), fs = require('fs'), path = require('path');
let lulus = 0, gagal = 0;
const cek = (n, b, d) => { if (b) { lulus++; console.log('  ✓ ' + n); } else { gagal++; console.log('  ✗ ' + n, d === undefined ? '' : JSON.stringify(d).slice(0, 900)); } };
process.on('exit', () => pg && pg.berhenti());
let sandi = '';
const S = buatSimulator({ diam: true, fetch: (u, o) => u.includes('supabase.co') ? pg.fetch(u, o) : null, log: s => { const m = /Sandi\s+: (\S+)\s+\(wajib/.exec(s); if (m) sandi = m[1]; } });
let kini = 0; S.ctx.__jam = () => kini;
vm.runInContext('Date = (function (D) { function X() { return arguments.length ? new (Function.prototype.bind.apply(D, [null].concat([].slice.call(arguments))))() : new D(__jam()); } X.prototype = D.prototype; X.now = function () { return __jam(); }; X.UTC = D.UTC; X.parse = D.parse; return X; })(Date);', S.ctx);
const jam = t => { kini = new Date(t.replace(' ', 'T') + ':00+07:00').getTime(); Object.keys(S.cache).forEach(k => { if (/^r_|aitanya/.test(k)) delete S.cache[k]; }); }; jam('2027-03-01 08:00');
S.jalankan('setupAppEnvironment');
const tok = {}, T = 'owner';
/* P(aksi, isi, akun, perangkat): perangkat kosong = HP atau PC yang tidak terdaftar */
const P = (a, p, t, prk) => { t = t || T; let r = S.post(a, p || {}, tok[t], prk || ''); if (!r.ok && /AUTH|SESSION|EXPIRED/.test(r.error.code)) { tok[t] = S.post('auth.login', { username: t, password: t === T ? sandi : 'Rahasia123' }).data.token; r = S.post(a, p || {}, tok[t], prk || ''); } if (r.tokenBaru) tok[t] = r.tokenBaru; return r; };
const wajib = (r, n) => { if (!r.ok) throw new Error(n + ': ' + JSON.stringify(r.error)); return r.data; }, kode = r => r.ok ? 'OK' : r.error.code;
S.ctx.DB_UJI = vm.runInContext('(function (t) { return DB.all(t); })', S.ctx);
const dalam = fn => { S.ctx.__tes = fn; return S.jalankan('__tes'); };
const semua = (tab, f) => dalam(() => JSON.parse(JSON.stringify(S.ctx.DB_UJI(tab)))).filter(f || (() => true));
const tulis = (cara, tab, a, b) => dalam(() => { S.ctx.__arg = [tab, a, b]; return vm.runInContext('kunci_(function () { DB.' + cara + '.apply(DB, __arg); })', S.ctx); });
const tim = (tipe, data, u, peran) => { const r = wajib(P('tim.simpan', { tipe, data, akun: { username: u, peran, sandi: 'Rahasia123' } }), u); return { id: r.id, u }; };
const penuh = JSON.stringify({ sen: 'S12', sel: 'S12', rab: 'S12', kam: 'S12', jum: 'S12', sab: 'S12' });
const A = tim('dokter', { nama: 'Andi', gelar: 'drg.', jadwal_praktik: penuh }, 'andi', 'dokter'), B = tim('dokter', { nama: 'Bela', gelar: 'drg.', jadwal_praktik: penuh }, 'bela', 'dokter');
const AD = tim('pegawai', { nama: 'Sari', jabatan: 'Admin' }, 'sari', 'admin').u, BD = tim('pegawai', { nama: 'Sinta', jabatan: 'Bendahara' }, 'sinta', 'bendahara').u, PR = tim('pegawai', { nama: 'Rina', jabatan: 'Perawat' }, 'rina', 'perawat').u;
const TD = semua('Master_Tindakan'), TDK = TD[0], TDK2 = TD[1];
const MASTER = ['Master_Tindakan', 'Master_Kategori', 'Master_Lain', 'Metode_Bayar', 'Pengaturan', 'Template_WA'], fotoMaster = () => JSON.stringify(MASTER.map(t => semua(t).map(r => JSON.stringify(r)).sort()));
let urut = 0; const wa = () => '08125550' + String(1000 + urut++);
const px = id => semua('Pasien', x => x.id === id)[0];

function perangkat(mode) {
  console.log('\n# ' + mode + ': perangkat tepercaya');
  const d = (w, k) => P('perangkat.data', {}, w, k);
  cek('hanya Owner yang bisa mendaftarkan dan mencabut', [AD, 'andi', PR, BD].every(w => kode(P('perangkat.daftar', { nama: 'X' }, w)) === 'FORBIDDEN' && kode(P('perangkat.cabut', { id: 'X' }, w)) === 'FORBIDDEN'));
  cek('dokter, perawat, bendahara tidak bisa membaca daftar; Admin hanya status perangkatnya', ['andi', PR, BD].every(w => kode(d(w)) === 'FORBIDDEN') && JSON.stringify(wajib(d(AD), 'd')) === '{"ini":null}');
  cek('nama wajib, HP ditolak', kode(P('perangkat.daftar', { nama: ' ' })) === 'VALIDATION' && kode(P('perangkat.daftar', { nama: 'HP', info: 'Chrome · Android' })) === 'VALIDATION');
  const r = wajib(P('perangkat.daftar', { nama: '  PC   Pendaftaran ' + mode, info: 'Chrome · Windows <b>' }), 'daftar'), K = r.kunci, n0 = semua('Perangkat').length;
  const baris = semua('Perangkat', x => x.id === r.id)[0]; cek('tersimpan rapi, kuncinya tidak ada di database, audit, atau daftar', baris.nama === 'PC Pendaftaran ' + mode && baris.info === 'Chrome · Windows b' && !JSON.stringify([semua('Perangkat'), semua('Audit_Log'), d().data]).includes(K) && semua('Audit_Log').some(x => x.aksi === 'DAFTAR_PERANGKAT' && x.data_id === r.id), baris);
  cek('PC yang sama tidak bisa didaftarkan dua kali', kode(P('perangkat.daftar', { nama: 'Lagi' }, T, K)) === 'VALIDATION' && semua('Perangkat').length === n0);
  cek('status per perangkat, tidak tertukar lewat cache', d(AD, K).data.ini.nama === baris.nama && d(AD).data.ini === null && d(AD, K).data.ini.id === r.id && d().data.daftar.find(x => x.id === r.id).ini === false && d(T, K).data.daftar.find(x => x.id === r.id).ini === true);
  const bt = S.mentah(JSON.stringify({ action: 'batch', token: tok[AD], perangkat: K, payload: { calls: [{ action: 'perangkat.data' }, { action: 'pasien.list' }] } })); cek('terbaca juga saat diambil bersama data lain', bt.data[0].data.ini.id === r.id, bt.data[0]);

  const baru = wajib(P('pasien.simpan', { data: { nama: 'Citra ' + mode, wa: wa(), alergi: 'Penisilin' } }, AD), 'baru'), id = baru.id, asal = px(id);
  cek('HP Admin: daftar pasien baru tetap bisa', !!baru.no_rm && asal.alergi === 'Penisilin');
  const besok = { Spreadsheet: '2027-03-03', Supabase: '2027-03-04', Kembali: '2027-03-05' }[mode];
  cek('HP Admin: membuat jadwal tetap bisa', kode(P('jadwal.simpan', { data: { pasien_id: id, dokter_id: A.id, tanggal: besok, jam: '10:00', jenis: 'Kontrol' } }, AD)) === 'OK');
  const ubah = (w, k, isi) => P('pasien.simpan', { data: Object.assign({ id, nama: asal.nama, wa: asal.wa, alergi: 'Tidak ada' }, isi) }, w, k);
  const palsu = [undefined, 'x', K.slice(0, -2) + 'zz', K.split('.')[1], tok[T], tok[AD], JSON.stringify({ d: r.id })];
  cek('HP Admin: mengubah ditolak, juga dengan kunci palsu atau token login', palsu.every(k => kode(ubah(AD, k)) === 'PERANGKAT') && JSON.stringify(px(id)) === JSON.stringify(asal), palsu.map(k => kode(ubah(AD, k))));
  cek('kunci perangkat tidak bisa dipakai untuk masuk', S.post('pasien.list', {}, K).error.code === 'AUTH_REQUIRED');
  cek('lewat isian lain (bukan data) tetap ditolak', kode(P('pasien.simpan', { id, nama: 'Ganti' }, AD)) === 'PERANGKAT' && kode(P('pasien.simpan', { abaikanDuplikat: true, data: { id: ' ' + id + ' ', nama: 'Ganti' } }, AD)) === 'PERANGKAT');
  cek('dokter tetap tidak bisa mengubah walau di PC terdaftar', kode(ubah('andi', K)) === 'FORBIDDEN' && kode(ubah(PR, K)) === 'FORBIDDEN');
  cek('Owner bebas dari perangkat mana pun', kode(ubah(T, '', { alamat: 'Jl. Owner' })) === 'OK' && px(id).alamat === 'Jl. Owner' && !semua('Perangkat', x => x.id === r.id)[0].terakhir);
  cek('PC terdaftar: Admin bisa mengubah, termasuk alergi; pemakaian tercatat', kode(ubah(AD, K, { alergi: 'Aspirin' })) === 'OK' && px(id).alergi === 'Aspirin' && semua('Perangkat', x => x.id === r.id)[0].terakhir_oleh === 'Sari' && d().data.daftar.find(x => x.id === r.id).terakhir.length > 10);

  // NIK: form Admin tidak memuatnya, jadi tidak dikirim berarti tetap
  const nik = '32730101010' + String(10000 + urut++); ubah(T, '', { nik }); ubah(AD, K, { alamat: 'Jl. Diubah Admin' });
  cek('Admin mengubah data: NIK tidak ikut terhapus', px(id).nik === nik && px(id).alamat === 'Jl. Diubah Admin', px(id)); ubah(T, '', { nik: '' }); cek('Owner tetap bisa mengosongkan NIK', px(id).nik === '');

  // jalur lain yang mengubah identitas
  tulis('update', 'Pasien', id, { nama: 'citra  ' + mode.toLowerCase() }); const kotor = px(id).nama;
  cek('rapikan data: ditolak di HP, bisa di PC', kode(P('data.rapikan', {}, AD)) === 'PERANGKAT' && px(id).nama === kotor);
  const pr = wajib(P('ai.tanya', { pesan: 'Periksa dan rapikan data' }, AD), 'periksa'); cek('Tanya AI periksa data di HP: menjelaskan, tanpa tombol setuju', !pr.usulan && /PC klinik/.test(pr.jawab), pr);
  const pr2 = wajib(P('ai.tanya', { pesan: 'Periksa dan rapikan data' }, AD, K), 'periksa'); cek('usulan yang dibuat di PC tidak bisa disetujui dari HP', kode(P('ai.setuju', { kode: pr2.usulan.kode }, AD)) === 'PERANGKAT' && px(id).nama === kotor);
  const pr3 = wajib(P('ai.tanya', { pesan: 'Periksa dan rapikan data' }, AD, K), 'periksa'); cek('dari PC terdaftar bisa disetujui', kode(P('ai.setuju', { kode: pr3.usulan.kode }, AD, K)) === 'OK' && px(id).nama !== kotor, px(id).nama);

  const resv = (nama, no, isi) => { const t = '2027-03-0' + (2 + urut % 5), sl = wajib(S.post('resv.slot', { dokter_id: A.id }), 's').hari.find(h => h.tgl === t).slot.filter(s => s.buka)[0]; return wajib(S.post('resv.kirim', { data: Object.assign({ tipe: 'baru', nama, wa: no, tgl_lahir: '1990-02-02', jk: 'P', alamat: 'Jl. Isian Pasien 5', alergi: 'Lateks', keluhan: 'Ngilu', dokter_id: A.id, jenis: 'Konsultasi', tanggal: t, jam: sl.jam, kunci: 'uji-' + mode.replace(/\W/g, '') + '-' + (urut++) + '-aaaaaaaaaaaa' }, isi) }), 'kirim').id; };
  const nB = semua('Pasien').length, rb = wajib(P('resv.konfirmasi', { id: resv({ Spreadsheet: 'Wulan Sari', Supabase: 'Hendra Gunawan', Kembali: 'Oktavia Putri' }[mode], wa()) }, AD), 'konfirmasi baru'); cek('HP Admin: konfirmasi reservasi pasien baru membuat datanya lengkap', semua('Pasien').length === nB + 1 && px(rb.pasien_id).alergi === 'Lateks' && !rb.belum_masuk.length);
  const no = wa(), lama = wajib(P('pasien.simpan', { data: { nama: 'Dimas ' + mode, wa: no } }), 'lama').id, l0 = JSON.stringify(px(lama)), rk = wajib(P('resv.konfirmasi', { id: resv('Dimas ' + mode, no) }, AD), 'konfirmasi lama');
  cek('HP Admin: konfirmasi pasien yang sudah ada tetap jalan, datanya tidak berubah', rk.pasien_id === lama && !!rk.jadwal_id && JSON.stringify(px(lama)) === l0 && rk.belum_masuk.includes('Alergi'), rk.belum_masuk);
  cek('alergi yang belum masuk tetap terlihat di catatan jadwal', /Ngilu\. Alergi menurut isian pasien: Lateks/.test(semua('Jadwal', j => j.id === rk.jadwal_id)[0].catatan));
  const rp = wajib(P('resv.konfirmasi', { id: resv('Dimas ' + mode, no) }, AD, K), 'konfirmasi PC'); cek('PC terdaftar: yang kosong dilengkapi seperti biasa', rp.pasien_id === lama && px(lama).alergi === 'Lateks' && !rp.belum_masuk.length && semua('Jadwal', j => j.id === rp.jadwal_id)[0].catatan === 'Ngilu');

  const tanpaWa = wajib(P('pasien.simpan', { data: { nama: 'Tanpa WA ' + mode } }, AD), 'x').id;
  tulis('insert', 'Pembayaran', [{ id: 'BYR-' + mode.replace(/\W/g, ''), ref_id: 'x', tanggal: '2027-03-01', nominal: 50000, metode: 'Tunai', no_kwitansi: 'KW/' + urut, pasien_id: tanpaWa, jenis: 'Tagihan', diterima_oleh: 'Sari', waktu: '2027-03-01 08:00:00' }]);
  const kw = k => P('kasir.kirimWA', { id: 'BYR-' + mode.replace(/\W/g, ''), nomor: '081288887777' }, AD, k);
  const k1 = kw(''); cek('kwitansi WA dari HP tetap terkirim, nomor tidak masuk ke data pasien', k1.ok && /6281288887777/.test(k1.data.url) && !px(tanpaWa).wa, k1.error); cek('dari PC terdaftar nomor ikut disimpan', kw(K).ok && px(tanpaWa).wa === '6281288887777');

  const K2 = wajib(P('perangkat.daftar', { nama: 'PC Kasir', info: 'Edge · Windows' }), 'daftar2');
  wajib(P('perangkat.cabut', { id: r.id }), 'cabut'); cek('dicabut: langsung tidak berlaku, PC lain tetap bisa', kode(ubah(AD, K)) === 'PERANGKAT' && d(AD, K).data.ini === null && kode(ubah(AD, K2.kunci, { alamat: 'Jl. PC Kasir' })) === 'OK' && !d().data.daftar.some(x => x.id === r.id));
  cek('mencabut dua kali ditolak, tercatat di Log Audit', kode(P('perangkat.cabut', { id: r.id })) === 'NOT_FOUND' && semua('Audit_Log').some(x => x.aksi === 'CABUT_PERANGKAT' && x.data_id === r.id));
  return K2.kunci;
}

function grafik(mode) {
  console.log('\n# ' + mode + ': grafik beranda dokter'); semua('Rekam_Medis').forEach(x => tulis('remove', 'Rekam_Medis', x.id));
  let n = 0; const rm = (d, p, t, isi) => tulis('insert', 'Rekam_Medis', [Object.assign({ id: 'RG' + mode.length + '-' + (++n), pasien_id: p, jenis: 'Baru', tgl_tindakan: t, tgl_input: t + ' 10:00:00', dokter_id: d, tindakan_kode: TDK.id, rincian_tindakan: JSON.stringify([{ id: TDK.id, nama: TDK.nama, harga: 987654, qty: 3 }]) }, isi)]);
  const g = (w, t) => { jam(t + ' 09:00'); return wajib(P('dash.beranda', {}, w), 'b'); };
  rm(A.id, 'P1', '2027-03-01'); rm(A.id, 'P1', '2027-03-01', { rincian_tindakan: JSON.stringify([{ id: TDK2.id, nama: TDK2.nama, harga: 987654, qty: 1 }, { id: 'OBT:X', nama: 'Amoksisilin', harga: 987654, qty: 1 }]) });
  rm(A.id, 'P2', '2027-03-02', { rincian_tindakan: '' }); rm(A.id, 'P3', '2027-03-07'); rm(A.id, 'P4', '2027-03-08', { rincian_tindakan: '', tindakan_kode: '', tindakan: 'Konsultasi gigi' }); rm(A.id, 'P5', '2027-02-28');
  rm(B.id, 'P6', '2027-03-02', { rincian_tindakan: JSON.stringify([{ id: 'Z', nama: 'Rahasia dokter Bela', harga: 1, qty: 1 }]) }); rm(A.id, 'P7', '2027-03-02', { jenis: 'Riwayat Lama' }); rm('', 'P8', '2027-03-02');
  let a = g('andi', '2027-03-02'); cek('minggu ini per hari, hari yang belum berjalan kosong', JSON.stringify(a.grafik.m.v) === '[1,1,null,null,null,null,null]' && a.grafik.m.ini === 1, a.grafik);
  cek('bulan ini per tanggal', JSON.stringify(a.grafik.b.v) === '[2,null,null,null,null]' && a.grafik.akhir === 31, a.grafik.b);
  cek('perawatan terbanyak lebih dulu, obat tidak ikut', JSON.stringify(a.grafik.m.t) === JSON.stringify([[TDK.nama, 2], [TDK2.nama, 1]]), a.grafik.m.t);
  const isi = JSON.stringify(a.grafik); cek('tanpa uang, tanpa pasien, tanpa dokter lain', !/987654|Amoksisilin|Rahasia|Bela|Andi|P\d/.test(isi) && Object.keys(a.grafik).join() === 'm,b,akhir');
  const bl = g('bela', '2027-03-02'); cek('dokter lain hanya melihat miliknya', JSON.stringify(bl.grafik.m) === JSON.stringify({ v: [0, 1, null, null, null, null, null], ini: 1, t: [['Rahasia dokter Bela', 1]] }), bl.grafik.m);
  a = g('andi', '2027-03-07'); cek('Minggu masih minggu yang sama', JSON.stringify(a.grafik.m.v) === '[1,1,0,0,0,0,1]'); a = g('andi', '2027-03-08'); cek('Senin mulai dari awal; catatan tanpa kode tetap terhitung', JSON.stringify(a.grafik.m.v) === '[1,null,null,null,null,null,null]' && a.grafik.m.t[0][0] === 'Konsultasi gigi' && JSON.stringify(a.grafik.b.v) === '[3,1,null,null,null]', a.grafik);
  a = g('andi', '2027-02-28'); cek('Februari 28 hari: empat bagian', a.grafik.b.v.length === 4 && a.grafik.akhir === 28 && a.grafik.b.v[3] === 1, a.grafik.b); a = g('andi', '2028-02-29'); cek('Februari 29 hari: lima bagian, tanpa pasien tetap aman', a.grafik.b.v.length === 5 && a.grafik.m.t.length === 0);
  g('andi', '2027-03-03'); P('dash.beranda', {}, 'andi'); cek('kedua kalinya dari cache', P('dash.beranda', {}, 'andi').cached === true); rm(A.id, 'P9', '2027-03-03'); cek('rekam medis baru langsung terhitung', JSON.stringify(wajib(P('dash.beranda', {}, 'andi'), 'b').grafik.m.v) === '[1,1,1,null,null,null,null]');
  cek('peran lain tidak menerima grafik dokter', [T, AD, PR, BD].every(w => !('grafik' in wajib(P('dash.beranda', {}, w), 'b')))); jam('2027-03-01 08:30');
}

const pindah = ke => { const x = P('db.status').data.tabel.map(t => P('db.salin', { tujuan: ke, tabel: t })).find(r => !r.ok); if (x) throw new Error(JSON.stringify(x.error)); wajib(P('db.pindah', { tujuan: ke }), 'pindah'); };
const jaga = (n, f) => { try { return f(); } catch (e) { cek(n + ' jalan sampai akhir', false, e.stack); } };
function versiNaik(mode, hapusTabel) {
  console.log('\n# ' + mode + ': naik versi dari 2.10.0'); const m0 = fotoMaster(), p0 = JSON.stringify(semua('Pasien')); hapusTabel(); S.props.SKEMA_VERSI = '2.10.0'; S.jalankan('bersihkanCache');
  cek('tabel baru dibuat sendiri', P('perangkat.data').ok && S.props.SKEMA_VERSI === '2.11.0' && wajib(P('perangkat.data'), 'd').daftar.length === 0, P('perangkat.data').error);
  cek('Master Data dan data pasien sama persis', fotoMaster() === m0 && JSON.stringify(semua('Pasien')) === p0);
  const k = wajib(P('perangkat.daftar', { nama: 'PC sesudah update', info: 'Chrome · Windows' }), 'd').kunci; cek('langsung bisa dipakai', wajib(P('perangkat.data', {}, AD, k), 'd').ini.nama === 'PC sesudah update'); return k;
}
jaga('naik versi', () => versiNaik('Spreadsheet', () => { delete S.sheets.Perangkat; }));
let K = jaga('Spreadsheet', () => perangkat('Spreadsheet')); jaga('grafik', () => grafik('Spreadsheet'));
if (!pg) console.log('\nPostgreSQL lokal tidak ada, bagian Supabase dilewati.');
else {
  wajib(P('db.hubungkan', { url: 'https://abc.supabase.co/', key: pg.KEY }), 'hubungkan'); const q = pg.psql(P('db.sql').data.sql); if (!q.ok) throw new Error(q.err); wajib(P('db.uji'), 'uji'); pindah('supabase');
  cek('pindah ke Supabase: PC yang sudah terdaftar tetap berlaku', !!(wajib(P('perangkat.data', {}, AD, K), 'd').ini), 0);
  jaga('naik versi Supabase', () => versiNaik('Supabase', () => pg.psql('drop table "Perangkat"; delete from mdcms_privat.tabel where nama = \'Perangkat\';')));
  K = jaga('Supabase', () => perangkat('Supabase')); jaga('grafik Supabase', () => grafik('Supabase'));
  pindah('sheets'); cek('kembali ke Spreadsheet: PC tetap berlaku', !!(wajib(P('perangkat.data', {}, AD, K), 'd').ini)); jaga('kembali', () => perangkat('Kembali')); jaga('grafik kembali', () => grafik('Kembali'));
}

console.log('\n# Motivasi beranda dokter');
{
  const src = fs.readFileSync(path.join(__dirname, '../docs/js/halaman.js'), 'utf8'), a = src.indexOf('  var SEMANGAT = {'), b = src.indexOf('  W.BerandaDokter ='), M = vm.runInNewContext('(function () {' + src.slice(a, b) + '; return { kata: kataHariIni, s: SEMANGAT, k: KUTIPAN, staf: kataStaf, ss: SEMANGAT_STAF }; })()');
  const KEADAAN = { pagi: [[{ status: 'Terjadwal' }], 8], jalan: [[{ status: 'Selesai' }, { status: 'Hadir' }], 13], selesai: [[{ status: 'Selesai' }, { status: 'Menunggu Kasir' }], 17], kosong: [[], 9] };
  cek('tujuh kalimat untuk tiap keadaan, tanpa yang sama', Object.keys(KEADAAN).every(k => M.s[k].length === 7) && new Set([].concat(...Object.values(M.s)).map(x => x[0])).size === 28);
  cek('tidak menyebut bekerja untuk klinik', !/\b(klinik|uang|target|omzet)\b/i.test(JSON.stringify(M.s)));
  const hari = n => new Date(Date.UTC(2027, 0, 4 + n)).toISOString().slice(0, 10);          // 4 Jan 2027 = Senin
  const kutip = x => M.k.some(k => k[0] === x[0]);
  Object.keys(KEADAAN).forEach(k => {
    const t = []; for (let i = 0; i < 168; i++) t.push(M.kata(KEADAAN[k][0], hari(i), KEADAAN[k][1]));
    const perMinggu = []; for (let w = 0; w < 24; w++) perMinggu.push(t.slice(w * 7, w * 7 + 7).filter(kutip).length);
    const biasa = t.filter(x => !kutip(x)), hitung = M.s[k].map(s => biasa.filter(x => x[0] === s[0]).length);
    cek(k + ': kutipan tepat sekali seminggu, semua kalimat kebagian rata, tidak berulang dua hari berturut-turut', perMinggu.every(n => n === 1) && Math.max(...hitung) - Math.min(...hitung) <= 1 && t.every((x, i) => !i || x[0] !== t[i - 1][0]), { perMinggu, hitung });
  });
  ['perawat', 'admin'].forEach(p => { const t = []; for (let i = 0; i < 49; i++) t.push(M.staf(p, hari(i))[0]); cek(p + ': tujuh kalimat, semua kebagian rata, ganti tiap hari', M.ss[p].length === 7 && M.ss[p].every(x => t.filter(y => y === x[0]).length === 7) && t.every((x, i) => !i || x !== t[i - 1]), t.slice(0, 15)); });
  cek('Owner dan Bendahara tidak mendapat kalimat', M.staf('owner', hari(0)) === null && M.staf('bendahara', hari(0)) === null && M.staf('dokter', hari(0)) === null);
  const urutK = []; for (let i = 0; i < 28; i++) { const x = M.kata([], hari(i), 9); if (kutip(x)) urutK.push(x[0]); } cek('keempat kutipan bergiliran', new Set(urutK).size === 4);
}
console.log('\n' + (gagal ? '✗' : '✓') + ' ' + lulus + ' lulus, ' + gagal + ' gagal'); process.exitCode = gagal ? 1 : 0;
