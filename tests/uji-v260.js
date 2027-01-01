/* Uji v2.6.0: template semua pesan WA (termasuk rekening & QRIS), tanda perubahan jadwal, pasien lama dicocokkan dengan nama + tanggal lahir,
 * status reservasi yang sama di WA dan halaman, warna kategori, bahasa santai & hangat.
 * Dijalankan di mode Spreadsheet, mode Supabase, dan setelah kembali. Jalankan: node tests/uji-v260.js (bagian Supabase butuh PostgreSQL lokal) */
const { buatSimulator } = require('./sim-gas'), pg = require('./pg-lokal').mulai();
let lulus = 0, gagal = 0, fonnte = [], paket = 'Super', tolakLampiran = false;
const cek = (n, b, d) => { if (b) { lulus++; console.log('  ✓ ' + n); } else { gagal++; console.log('  ✗ ' + n, d === undefined ? '' : JSON.stringify(d).slice(0, 600)); } };
process.on('exit', () => pg && pg.berhenti());
const http = (u, o) => {
  if (u.includes('supabase.co')) return pg.fetch(u, o);
  if (u.includes('fonnte.com/device')) return { code: 200, body: { status: true, package: paket, device_status: 'connect', device: '628' } };
  if (u.includes('fonnte.com/send')) { fonnte.push(o.payload); return { code: 200, body: tolakLampiran && o.payload.url ? { status: false, reason: 'file format not supported' } : { status: true } }; }
  return { code: 200, body: { status: true } };
};
let sandi = ''; const S = buatSimulator({ diam: true, fetch: http, log: s => { const m = /Sandi\s+: (\S+)\s+\(wajib/.exec(s); if (m) sandi = m[1]; } });
S.jalankan('setupAppEnvironment');
S.sheets.Pengaturan.data.push(['minggu_mulai', '2099-01-01']); S.jalankan('bersihkanCache');   // v2.8.0: uji ini memakai jadwal mingguan tiap hari; aturan hari Minggu diuji di uji-v280.js
const T = S.post('auth.login', { username: 'owner', password: sandi }).data.token;
const P = (a, p, t) => S.post(a, p || {}, t || T);
const wajib = (r, n) => { if (!r.ok) throw new Error(n + ': ' + JSON.stringify(r.error)); return r.data; };
const semua = ['min', 'sen', 'sel', 'rab', 'kam', 'jum', 'sab'].reduce((o, h) => (o[h] = 'S12', o), {});
const tim = (tipe, data, u, peran) => { wajib(P('tim.simpan', { tipe, data, akun: { username: u, peran, sandi: 'Rahasia123' } }), u); return S.post('auth.login', { username: u, password: 'Rahasia123' }).data.token; };
const TD = tim('dokter', { nama: 'Andi', gelar: 'drg.', jadwal_praktik: semua, durasi_slot: 15 }, 'andi', 'dokter'), TA = tim('pegawai', { nama: 'Dewi', jabatan: 'Admin' }, 'dewi', 'admin'), TP = tim('pegawai', { nama: 'Rina', jabatan: 'Perawat' }, 'rina', 'perawat');
const dok = P('tim.list').data.dokter[0].id;
const tgl = n => new Date(Date.now() + 7 * 3600e3 + n * 864e5).toISOString().slice(0, 10), hari = tgl(0);
const BANK = wajib(P('metode.simpan', { data: { jenis: 'Transfer Bank', nama: 'BCA Klinik', bank: 'BCA', nomor: '1234 5678 90', atas_nama: 'Klinik Uji' } }), 'bank').id;
const QR = 'https://lh3.googleusercontent.com/d/qris-klinik', QRIS = wajib(P('metode.simpan', { data: { jenis: 'QRIS Statis', nama: 'QRIS Klinik', qr: QR } }), 'qris').id;
const tpl = j => P('wa.data', {}, TA).data.template.find(t => t.jenis === j);
const simpanTpl = (j, isi, t) => P('wa.template', { id: tpl(j).id, isi }, t || TA);
const get = q => S.get(q);
const teksUrl = u => decodeURIComponent(u.split('text=')[1]);
const isiBaris = (tab, id) => S.ctx.__baca(tab, id);
let no = 0, jamKe = 0;
S.ctx.__tes = null; const dalam = fn => { S.ctx.__tes = fn; return S.jalankan('__tes'); };
const baris = (tab, saring) => dalam(() => { S.ctx.pasangEnv_(); return JSON.parse(JSON.stringify(S.ctx.DB_UJI(tab))); }).filter(saring || (() => true));
S.ctx.DB_UJI = require('vm').runInContext('(function (t) { return DB.all(t); })', S.ctx);

function semuaPoin(nama) {
  console.log('\n# ' + nama);
  jamKe = 0; const k = ++no, pasien = (n, wa, lahir) => wajib(P('pasien.simpan', { abaikanDuplikat: true, data: { nama: n, wa, tgl_lahir: lahir, jk: 'P' } }), 'pasien ' + n).id;
  const huruf = ['Satu', 'Dua', 'Tiga'][k - 1], lahir = '199' + k + '-02-03';
  const A = pasien('Siti Rahmawati ' + huruf, '08120001000' + k, lahir), TN = pasien('Tanpa Nomor ' + huruf, '', '198' + k + '-05-06');

  // ---- Poin 7: semua pesan punya template
  const jenisAda = P('wa.data', {}, TA).data.template;
  cek('7. ada 28 template, semuanya punya isi, isian, dan teks bawaan', jenisAda.length === 28 && jenisAda.every(t => t.isi && t.bawaan && t.isian.length && t.ket && t.label), jenisAda.map(t => t.jenis));
  cek('7. daftar yang sama di Integrasi', JSON.stringify(P('integrasi.status').data.wa.template) === JSON.stringify(jenisAda));
  cek('7. semua isian di teks bawaan dikenal template itu', jenisAda.every(t => (t.bawaan.match(/\{\w+\}/g) || []).every(v => t.isian.includes(v))), jenisAda.filter(t => (t.bawaan.match(/\{\w+\}/g) || []).some(v => !t.isian.includes(v))).map(t => t.jenis));
  cek('7. inti pesan tidak bisa terhapus', simpanTpl('rekening', 'Halo {nama}, silakan transfer ya').error.code === 'VALIDATION' && simpanTpl('qris', 'Halo {nama}, bayar ya').error.fields.isi.includes('{link_qris}'));
  cek('7. perawat tidak bisa mengubah template', !simpanTpl('rekening', 'x {nomor_rekening} xxxxxx', TP).ok);

  // ---- Poin 1 & 5: rekening dan QRIS
  delete S.props.FONNTE_TOKEN; wajib(P('wa.mode', { mode: 'semi' }), 'semi');
  const tag = wajib(P('kasir.simpan', { data: { pasien_id: A, tanggal: hari, rincian: [{ nama: 'Tambal', harga: 250000, qty: 1 }] } }, TA), 'tagihan').id;
  const kirim = (m, x) => P('kasir.rekeningWA', Object.assign({ tagihan_id: tag, metode_id: m, nominal: 250000 }, x), TA);
  P('wa.template', { id: tpl('rekening').id, isi: tpl('rekening').bawaan }, TA);
  let t = teksUrl(wajib(kirim(BANK), 'rekening').url);
  cek('1. bawaan: sapaan hangat, bank, nomor, atas nama, nominal, klinik', /^Halo Kak Siti/.test(t) && ['BCA 1234567890', 'Klinik Uji', 'Rp250.000', 'Mille Dental Care'].every(x => t.replace(/(\d) (?=\d)/g, '$1').includes(x)) && !/[{}]/.test(t), t);
  cek('1. DP disebut uang muka', /uang muka \(DP\)/.test(teksUrl(kirim(BANK, { nominal: 100000, tahap: 'DP' }).data.url)));
  wajib(simpanTpl('rekening', 'Hai {nama}! {nama_klinik}: {bank} {nomor_rekening} a.n. {atas_nama}, Rp{nominal}'), 'simpan rekening');
  t = teksUrl(kirim(BANK).data.url);
  cek('1. template yang diubah langsung dipakai', /^Hai Siti! Mille Dental Care: BCA/.test(t) && /a\.n\. Klinik Uji, Rp250\.000$/.test(t), t);
  cek('1. template dikirim ke layar kasir', P('metode.list', {}, TA).data.template.rekening.startsWith('Hai {nama}!'));
  t = teksUrl(kirim(QRIS).data.url);
  cek('5. mode wa.me: tautan QRIS ikut di pesan', t.includes(QR) && /Rp250\.000/.test(t), t);
  cek('5. metode Tunai tetap ditolak', !kirim(P('metode.list').data.items.find(m => m.jenis === 'Tunai').id).ok);
  S.props.FONNTE_TOKEN = 'rahasia-uji-123'; wajib(P('wa.mode', { mode: 'otomatis' }), 'otomatis');
  const antre = pk => { paket = pk; S.ctx.CacheService.getScriptCache().remove('fonnte_paket'); wajib(kirim(QRIS), 'qris'); fonnte = []; S.jalankan('kirimAntreanWA_'); return fonnte.filter(x => /QRIS/.test(x.message)); };
  let f = antre('Super');
  cek('5. paket Super: gambar dilampirkan, tanpa tautan ganda', f.length === 1 && f[0].url === QR && !f[0].message.includes(QR), f);
  f = antre('Free'); cek('5. paket tanpa lampiran: tautan dikirim', f.length === 1 && !f[0].url && f[0].message.includes(QR), f);
  tolakLampiran = true; f = antre('Ultra'); tolakLampiran = false;
  cek('5. lampiran ditolak Fonnte: dikirim ulang dengan tautan', f.length === 2 && !f[1].url && f[1].message.includes(QR), f);
  cek('5. tercatat Terkirim di riwayat', baris('Log_WA', l => l.jenis === 'qris').slice(-3).every(l => l.status === 'Terkirim'));

  // ---- Poin 2: tanda perubahan jadwal
  const j = wajib(P('jadwal.simpan', { data: { pasien_id: A, dokter_id: dok, tanggal: hari, jam: '06:' + k + '0', durasi: 5, jenis: 'Kontrol' } }, TA), 'jadwal').id;
  const v1 = get({ j: '1' }), baca0 = S.hitung.baca, v2 = get({ j: '1' });
  cek('2. tanda jadwal tetap bila tidak ada perubahan, tanpa membaca database', v1.data.v && v1.data.v === v2.data.v && S.hitung.baca === baca0 && Object.keys(v1.data).length === 1, [v1, v2]);
  wajib(P('jadwal.status', { id: j, status: 'Hadir' }, TP), 'hadir'); const v3 = get({ j: '1' }).data.v, ada = t => P('jadwal.list', { tgl: hari }, t).data.items.find(x => x.id === j);
  cek('2. status berubah → tanda berubah, dokter langsung melihat status dan siapa yang memindahkan', v3 !== v1.data.v && ada(TD).status === 'Hadir' && ada(TD).oleh === P('auth.boot', {}, TP).data.me.nama, ada(TD));
  wajib(P('jadwal.status', { id: j, status: 'Sedang Tindakan' }, TD), 'tindakan');
  wajib(P('rm.simpan', { data: { pasien_id: A, jenis: 'Baru', diagnosa: 'Karies', jadwal_id: j, tindakan_kode: ['TDK-KONSUL'], rincian_tindakan: [{ id: 'TDK-KONSUL', harga: 50000 }] } }, TD), 'rm');
  cek('2. rekam medis → Menunggu Kasir oleh dokter', ada(TA).status === 'Menunggu Kasir' && ada(TA).oleh === P('auth.boot', {}, TD).data.me.nama, ada(TA));
  const tg = P('kasir.list', {}, TA).data, tj = (tg.items || tg.tagihan).find(x => x.pasien_id === A && x.total === 50000);
  wajib(P('kasir.bayar', { tagihan_id: tj.id, nominal: 50000, metode: 'Tunai' }, TA), 'bayar');
  cek('2. pembayaran → Selesai oleh Admin', ada(TA).status === 'Selesai' && ada(TA).oleh === 'Dewi', ada(TA));

  // ---- Poin 3: pasien lama
  delete S.props.FONNTE_TOKEN; S.ctx.CacheService.getScriptCache().removeAll(['resvcek_semua']);
  const lama = x => Object.assign({ tipe: 'lama', nama: '  siti   RAHMAWATI ' + huruf.toLowerCase(), tgl_lahir: lahir, wa: '' }, x);
  cek('3. cocok dengan nama + tanggal lahir, huruf besar dan spasi diabaikan, WA kosong', JSON.stringify(P('resv.cekPasien', lama()).data) === '{"cocok":true}');
  cek('3. nomor WA yang beda tidak menggagalkan', P('resv.cekPasien', lama({ wa: '089911112222' })).data.cocok === true);
  cek('3. nama beda atau tanggal lahir beda: tidak cocok', !P('resv.cekPasien', lama({ nama: 'Siti Rahma ' + huruf })).data.cocok && !P('resv.cekPasien', lama({ tgl_lahir: '1990-01-01' })).data.cocok);
  cek('3. nama wajib, WA yang salah tulis ditandai', P('resv.cekPasien', lama({ nama: '' })).error.fields.nama && P('resv.cekPasien', lama({ wa: '12' })).error.fields.wa);
  const jamB = () => { const m = 9 * 60 + 15 * jamKe++; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const kunci = () => 'uji-' + Math.random().toString(36).slice(2).padEnd(16, '0'), resv = x => { const d = lama(Object.assign({ dokter_id: dok, jenis: 'Kontrol', tanggal: tgl(k), jam: jamB(), kunci: kunci() }, x)); return Object.assign({ kunci: d.kunci }, wajib(P('resv.kirim', { data: d }), 'resv')); };
  const kartu = id => P('resv.list', {}, TA).data.items.find(r => r.id === id), st = r => P('resv.status', { id: r.id, kunci: r.kunci }).data, konf = (r, x) => wajib(P('resv.konfirmasi', Object.assign({ id: r.id, app_url: 'https://contoh.app/' }, x), TA), 'konfirmasi');
  const r1 = resv();
  cek('3. WA kosong: memakai nomor di database, nomornya tidak bocor ke halaman publik', kartu(r1.id).nomor === '628120001000' + k && kartu(r1.id).wa_dari_data && r1.kabar === 'data' && !JSON.stringify(r1).includes('8120001000'), [kartu(r1.id), r1]);
  let h = konf(r1); cek('3. konfirmasi ke nomor database', h.wa.url.startsWith('https://wa.me/628120001000' + k) && h.pasien_id === A, h);
  const r2 = resv({ wa: '0899 1111 222' + k }); cek('3. nomor beda: Admin melihat tandanya', kartu(r2.id).wa_beda === '628120001000' + k && kartu(r2.id).nomor === '62899111122' + '2' + k, kartu(r2.id));
  h = konf(r2); cek('3. kabar ke nomor baru, data lama tidak ditimpa', h.wa.url.startsWith('https://wa.me/628991111222' + k) && baris('Pasien', x => x.id === A)[0].wa === '628120001000' + k, h.wa);
  const r3 = resv({ nama: 'tanpa nomor ' + huruf, tgl_lahir: '198' + k + '-05-06' });
  cek('3. tanpa nomor sama sekali: pasien diberi tahu cek halaman', r3.kabar === 'tidak_ada' && kartu(r3.id).nomor === '', r3);
  h = konf(r3); cek('3. Admin diberi tahu, status tetap terlihat di halaman', h.wa.alasan === 'tanpa_nomor' && !h.wa.url && h.pasien_id === TN && st(r3).status === 'dikonfirmasi', h);
  const baru = x => Object.assign({ tipe: 'baru', nama: 'Siti Rahmawatii ' + huruf, wa: '08577777000' + k, jk: 'P', alamat: 'Jl. Melati 5', alergi: 'Tidak ada', keluhan: 'ngilu' }, x);
  const r4 = resv(baru()); cek('3. peringatan: tanggal lahir sama, nama mirip', (kartu(r4.id).mirip || []).some(x => x.id === A), kartu(r4.id));
  cek('3. Admin diminta memilih supaya tidak dobel', P('resv.konfirmasi', { id: r4.id }, TA).error.code === 'PILIH_PASIEN');
  const nP = baris('Pasien').length; h = konf(r4, { pasien_baru: true }); cek('3. tetap bisa dibuat baru bila memang orang lain', h.pasien_id !== A && baris('Pasien').length === nP + 1);
  const r5 = resv(baru({ nama: 'Budi Hartono', wa: '08577777100' + k })); cek('3. nama tidak mirip: tidak ada peringatan', !(kartu(r5.id).mirip || []).length);
  cek('3. Pasien Baru tetap wajib nomor WA', P('resv.kirim', { data: baru({ wa: '', tgl_lahir: lahir, dokter_id: dok, jenis: 'Kontrol', tanggal: tgl(1), jam: '20:00', kunci: kunci() }) }).error.fields.wa);

  // ---- Poin 4: status sama di WA dan halaman
  cek('4. menunggu', st(r5).label === 'Menunggu konfirmasi' && st(r5).pesan === '');
  h = konf(r5); let s = st(r5); t = teksUrl(h.wa.url);
  cek('4. dikonfirmasi: kalimat halaman = pesan WA', s.label === 'Dikonfirmasi' && t.includes('*Dikonfirmasi*') && s.pesan === t, [s.pesan, t]);
  const r6 = resv(baru({ nama: 'Citra Dewi', wa: '08577777200' + k })); h = wajib(P('resv.tolak', { id: r6.id, app_url: 'https://contoh.app/' }, TA), 'tolak'); s = st(r6); t = teksUrl(h.wa.url);
  cek('4. ditolak: "Pilih jam lain" di WA dan halaman, kalimat sama', s.label === 'Pilih jam lain' && t.includes('*Pilih jam lain*') && s.pesan === t, [s.pesan, t]);
  wajib(simpanTpl('resv_tolak', 'Kak {nama}, status {status}. Jam {jam} penuh, buka {link_reservasi}'), 'ubah tolak');
  cek('4. template diubah: halaman ikut berubah', /^Kak Citra, status Pilih jam lain\. Jam \d\d:\d\d penuh/.test(st(r6).pesan), st(r6));
  wajib(P('jadwal.status', { id: baris('Reservasi_WA', x => x.id === r5.id)[0].jadwal_id, status: 'Batal' }, TA), 'batal'); cek('4. jadwal dibatalkan: halaman ikut', st(r5).label === 'Dibatalkan');

  wajib(simpanTpl('resv_tolak', tpl('resv_tolak').bawaan), 'kembali ke bawaan');
  // ---- Poin 6: warna kategori
  const kat = P('auth.boot', {}, TD).data.master.kategori, w = id => kat.find(x => x.id === id).warna;
  cek('6. warna bawaan sesuai contoh', w('KAT-UMUM') === '#526878' && w('KAT-KONS') === '#1B7A4B' && w('KAT-BEDAH') === '#B3362B' && w('KAT-PERIO') === '#0F6B78' && w('KAT-ESTETIK') === '#7A4A9E', kat);
  const ortho = P('master.list').data.kategori.find(x => x.id === 'KAT-ORTHO'); wajib(P('master.simpan', { tabel: 'kategori', data: Object.assign({}, ortho, { warna: '#2F5DA8' }) }), 'warna');
  cek('6. warna pilihan Owner dipakai apa adanya, termasuk bila sama dengan bawaan lama', P('auth.boot', {}, TD).data.master.kategori.find(x => x.id === 'KAT-ORTHO').warna === '#2F5DA8');

  // ---- Poin 8
  cek('8. gaya AI bawaan santai & hangat', dalam(() => { S.ctx.pasangEnv_(); return S.ctx.CC.waAiPrompt('x'); }).includes(S.ctx.CC.GAYA.hangat));
  cek('8. Tanya AI santai & hangat', dalam(() => { S.ctx.pasangEnv_(); return S.ctx.CC.tanyaPrompt({ r: 'owner', n: 'O', u: 'owner', f: '' }, 'halo', []); }).includes('santai dan hangat'));
  wajib(P('integrasi.gaya', { gaya: 'sopan', instruksi: '' }), 'gaya'); cek('8. Owner tetap bisa memilih Sopan', P('integrasi.status').data.wa.ai.gaya === 'sopan'); wajib(P('integrasi.gaya', { gaya: 'hangat', instruksi: '' }), 'gaya');
  S.props.FONNTE_TOKEN = 'rahasia-uji-123'; wajib(simpanTpl('uji_wa', 'Tes dari {nama_klinik} ya!'), 'uji_wa'); fonnte = [];
  P('integrasi.uji', { jenis: 'wa', kirim_ke: '081200001111' }); P('integrasi.ujiWA', { kirim_ke: '081200001111' });
  if (fonnte.length) cek('7. pesan tes memakai template', fonnte[0].message === 'Tes dari Mille Dental Care ya!', fonnte);
}

// Data dari v2.5.0: bawaan lama ikut teks baru, tulisan Owner tidak ditimpa, warna lama tidak ditulis ulang
console.log('\n# Naik dari v2.5.0');
const kolom = (t, k) => S.sheets[t].data[0].indexOf(k), ubahSel = (t, kunci, nilai, k, v) => { const r = S.sheets[t].data.find(x => x[kolom(t, kunci)] === nilai); r[kolom(t, k)] = v; };
ubahSel('Template_WA', 'jenis', 'h1', 'isi', 'Halo {nama}, mengingatkan jadwal Anda di {nama_klinik} besok {tanggal} pukul {jam} dengan {dokter}. Balas YA untuk konfirmasi.');
ubahSel('Template_WA', 'jenis', 'kontrol', 'isi', 'Tulisan Owner sendiri untuk {nama}.');
['rekening', 'qris', 'ai_tunggu'].forEach(x => { const d = S.sheets.Template_WA.data, i = d.findIndex(r => r[kolom('Template_WA', 'jenis')] === x); if (i > 0) d.splice(i, 1); });
[['KAT-UMUM', '#4E7A93'], ['KAT-ORTHO', '#2F5DA8'], ['KAT-KONS', '#3E8E6E'], ['KAT-BEDAH', '#D9825B'], ['KAT-PERIO', '#5FAE8F'], ['KAT-ESTETIK', '#E9B949']].forEach(x => { ubahSel('Master_Kategori', 'id', x[0], 'warna', x[1]); ubahSel('Master_Kategori', 'id', x[0], 'diubah', '2026-12-01 08:00:00'); });
S.jalankan('bersihkanCache');
cek('8. bawaan lama tampil sebagai bawaan baru', /^Halo Kak \{nama\}/.test(tpl('h1').isi));
cek('8. template yang sudah diubah Owner tidak ditimpa', tpl('kontrol').isi === 'Tulisan Owner sendiri untuk {nama}.');
cek('7. template yang belum ada di database tetap tampil', tpl('rekening').belum === true && /nomor_rekening/.test(tpl('rekening').isi));
cek('6. warna lama tampil sebagai warna baru, isi sheet tidak diubah', P('master.list').data.kategori.find(x => x.id === 'KAT-BEDAH').warna === '#B3362B' && S.sheets.Master_Kategori.data.some(r => r.includes('#D9825B')));

const pindah = ke => { const x = P('db.status').data.tabel.map(t => P('db.salin', { tujuan: ke, tabel: t })).find(r => !r.ok); if (x) throw new Error(JSON.stringify(x.error)); const r = P('db.pindah', { tujuan: ke }); if (!r.ok) throw new Error(JSON.stringify(r.error)); return r.data.mode || ke; };
semuaPoin('Mode Spreadsheet');
if (!pg) console.log('\nPostgreSQL lokal tidak ada, bagian Supabase dilewati.');
else {
  wajib(P('db.hubungkan', { url: 'https://abc.supabase.co/', key: pg.KEY }), 'hubungkan');
  const q = pg.psql(P('db.sql').data.sql); if (!q.ok) throw new Error(q.err); wajib(P('db.uji'), 'uji');
  pindah('supabase');
  pg.psql('alter table "Jadwal" drop column status_oleh; alter table "Log_WA" drop column lampiran;'); S.props.SKEMA_VERSI = '2.5.0'; S.jalankan('bersihkanCache'); P('dash.data');   // keadaan database v2.5.0
  cek('naik versi saat memakai Supabase: kolom baru dibuat sendiri, tanpa SQL ulang', S.props.SKEMA_VERSI === '2.10.0' && pg.psql('select count(*) from information_schema.columns where column_name in (\'status_oleh\',\'lampiran\') and table_name in (\'Jadwal\',\'Log_WA\');').out === '2');
  semuaPoin('Mode Supabase');
  pindah('sheets'); semuaPoin('Mode Spreadsheet setelah kembali');
}
console.log('\n' + (gagal ? '✗' : '✓') + ' ' + lulus + ' lulus, ' + gagal + ' gagal'); process.exitCode = gagal ? 1 : 0;
