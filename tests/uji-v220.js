/* Uji v2.2.0: reservasi online (slot, durasi, anti dobel, konfirmasi/tolak), privasi halaman publik,
 * keuangan tersembunyi dari Admin. Jalankan: node tests/uji-v220.js */
const { buatSimulator } = require('./sim-gas');
let lulus = 0, gagal = 0;
const cek = (n, b, d) => { if (b) { lulus++; console.log('  ✓ ' + n); } else { gagal++; console.log('  ✗ ' + n, d === undefined ? '' : JSON.stringify(d).slice(0, 500)); } };
const ok = (r, n) => { cek(n, r && r.ok, r && r.error); return r && r.data; };
let sandi = ''; const S = buatSimulator({ diam: true, log: s => { const m = /Sandi\s+: (\S+)\s+\(wajib/.exec(s); if (m) sandi = m[1]; } });
S.jalankan('setupAppEnvironment');
S.sheets.Pengaturan.data.push(['minggu_mulai', '2099-01-01']); S.jalankan('bersihkanCache');   // v2.8.0: uji ini memakai jadwal mingguan tiap hari; aturan hari Minggu diuji di uji-v280.js
const T = S.post('auth.login', { username: 'owner', password: sandi }).data.token;
S.daftarkanPC(T);   // v2.11.0: Admin di uji ini bekerja dari PC klinik yang terdaftar
const tgl = n => new Date(Date.now() + 7 * 3600e3 + n * 864e5).toISOString().slice(0, 10), B = tgl(1), HARI = ['min', 'sen', 'sel', 'rab', 'kam', 'jum', 'sab'];
const kol = (t, k) => S.sheets[t].data[0].indexOf(k), sel = (t, id, k) => S.sheets[t].data.find(x => x[0] === id)[kol(t, k)];
const semuaHari = v => HARI.reduce((o, h) => (o[h] = v, o), {});
const tim = (tipe, data, u, peran) => { const x = S.post('tim.simpan', { tipe, data, akun: { username: u, peran, sandi: 'Rahasia123' } }, T); if (!x.ok) throw new Error(JSON.stringify(x.error)); return S.post('auth.login', { username: u, password: 'Rahasia123' }).data.token; };
const TD = tim('dokter', { nama: 'Andi', gelar: 'drg.', jadwal_praktik: semuaHari('09:00-12:00') }, 'andi', 'dokter');
tim('dokter', { nama: 'Bela', gelar: 'drg.', jadwal_praktik: semuaHari('S12'), durasi_slot: 60 }, 'bela', 'dokter');
const TA = tim('pegawai', { nama: 'Dewi', jabatan: 'Admin' }, 'dewi', 'admin');
const dokter = S.post('tim.list', {}, T).data.dokter, D1 = dokter.find(d => d.nama === 'Andi').id, D2 = dokter.find(d => d.nama === 'Bela').id;
const tdk = S.post('master.list', {}, T).data.tindakan;
const slot = (d, t, hari) => S.post('resv.slot', { dokter_id: d, tindakan_id: t || '' }).data.hari.find(h => h.tgl === (hari || B)).slot;
const buka = a => a.filter(x => x.buka).map(x => x.jam).join(' '), penuh = a => a.filter(x => !x.buka).map(x => x.jam).join(' ');
let no = 0; const kunci = () => 'uji-kunci-' + String(++no).padStart(12, '0');
const baru = x => ({ tipe: 'baru', nama: 'Siti Aminah', wa: '0812-7000-' + String(1000 + ++no), tgl_lahir: '1990-05-17', jk: 'P', alamat: 'Jl. Melati 5', alergi: 'Tidak ada', keluhan: 'Gigi berlubang', dokter_id: D1, jenis: 'Konsultasi', tanggal: B, jam: '09:00', kunci: kunci(), ...x });
const kirim = d => S.post('resv.kirim', { data: d });

console.log('\n# Durasi slot');
cek('dokter tanpa pengaturan memakai 30 menit', buka(slot(D1)) === '09:00 09:30 10:00 10:30 11:00', slot(D1));
const s2 = slot(D2);
cek('dokter 60 menit; Shift 1 + 2 yang bersambung jadi satu rentang', buka(s2) === '09:00 10:00 11:00 15:00 16:00 17:00 18:00 19:00', s2);
const t0 = tdk[0], simpanT = v => S.post('master.simpan', { tabel: 'tindakan', data: { ...t0, durasi_khusus: v } }, T);
ok(simpanT(90), 'durasi khusus tindakan tersimpan');
cek('durasi khusus menggantikan durasi dokter, hanya jam yang muat', buka(slot(D1, t0.id)) === '09:00 09:30 10:00 10:30' && buka(slot(D2, t0.id)).endsWith('19:00'), slot(D1, t0.id));
cek('durasi khusus tidak masuk akal ditolak', simpanT(3).error.fields.durasi_khusus && simpanT(900).error.fields.durasi_khusus);
cek('durasi dokter tidak masuk akal ditolak', S.post('tim.simpan', { tipe: 'dokter', data: { ...dokter.find(d => d.id === D1), jadwal_praktik: semuaHari('09:00-12:00'), durasi_slot: 2 } }, T).error.fields.durasi_slot);
cek('durasi tersedia di master ringkas untuk formulir', S.post('auth.boot', {}, TA).data.master.dokter.find(d => d.id === D2).durasi_slot === 60);

console.log('\n# Halaman publik: pilihan & privasi');
const op = ok(S.post('resv.opsi', {}), 'pilihan bisa dibuka tanpa login');
cek('berisi dokter, keperluan, klinik', op.dokter.length === 2 && op.kategori.length === 0 && op.jenis.indexOf('Konsultasi') === 0 && op.klinik.nama);
cek('tanpa tarif, SIP, nomor WA dokter', !/tarif|"sip"|"wa"/.test(JSON.stringify(op)));
cek('nama jenis "Tindakan" tidak membingungkan pasien', !op.jenis.includes('Tindakan'));

console.log('\n# Kirim & anti dobel');
const a = baru({ nama: 'Siti Aminah', wa: '081270001111' }), r1 = ok(kirim(a), 'pasien baru diterima');
cek('status menunggu konfirmasi', r1.status === 'menunggu' && sel('Reservasi_WA', r1.id, 'status') === 'Menunggu konfirmasi staf');
cek('slot langsung Penuh', penuh(slot(D1)) === '09:00', slot(D1));
const dua = kirim(baru({ nama: 'Orang Kedua' }));
cek('orang kedua di jam sama ditolak, diminta pilih jam lain', !dua.ok && dua.error.code === 'SLOT_PENUH' && /pilih jam lain/i.test(dua.error.message), dua.error);
cek('kiriman ulang (sinyal putus) tidak dobel', kirim(a).data.id === r1.id && S.sheets.Reservasi_WA.data.length === 2);
cek('jam yang beririsan ikut ditolak', kirim(baru({ jam: '09:00', tindakan_id: t0.id })).error.code === 'SLOT_PENUH');
cek('jam kosong yang tidak muat 90 menit disembunyikan', (() => { const r = ok(kirim(baru({ jam: '11:00' })), 'reservasi 11:00'); const x = slot(D1, t0.id); const h = buka(x) === '09:30' && penuh(x) === '09:00'; S.post('resv.tolak', { id: r.id }, TA); return h; })(), slot(D1, t0.id));
cek('tidak menampilkan nama pasien lain', !/Siti|Aminah|62812/.test(JSON.stringify(S.post('resv.slot', { dokter_id: D1 }))));
cek('jam di luar grid ditolak', kirim(baru({ jam: '09:47' })).error.code === 'SLOT_PENUH' && kirim(baru({ jam: '22:00' })).error.code === 'SLOT_PENUH');
cek('tanggal lampau & terlalu jauh ditolak', !kirim(baru({ tanggal: tgl(-1) })).ok && !kirim(baru({ tanggal: tgl(45) })).ok);
const f = kirim(baru({ nama: '', wa: '12', tgl_lahir: '2999-01-01', jk: '', alamat: '', alergi: '', keluhan: '', nik: '123' })).error.fields;
cek('isian wajib diperiksa', ['nama', 'wa', 'tgl_lahir', 'jk', 'alamat', 'alergi', 'keluhan', 'nik'].every(k => f[k]), f);
cek('NIK boleh kosong', sel('Reservasi_WA', r1.id, 'nik') === '');
cek('kolom jebakan robot', !kirim(baru({ situs: 'x', jam: '10:00' })).ok);

console.log('\n# Admin: daftar, notifikasi, jadwal manual');
cek('notifikasi admin menghitung reservasi', S.post('inbox.notif', {}, TA).data.reservasi === 1);
const it = S.post('inbox.list', {}, TA).data.reservasi.find(r => r.id === r1.id);
cek('daftar berisi dokter, jam, keperluan; tanpa NIK & kunci', it.online && it.dokter === 'drg. Andi' && it.jam === '09:00' && it.keperluan === 'Konsultasi' && it.nik === undefined && it.kunci === undefined, it);
const pX = S.post('pasien.simpan', { data: { nama: 'Pasien Manual', wa: '081299998888', tgl_lahir: '1985-01-02' } }, TA).data.id;
const jm = (jam, x) => S.post('jadwal.simpan', { data: { pasien_id: pX, dokter_id: D1, tanggal: B, jam, jenis: 'Kontrol', ...x } }, TA);
const bt = jm('09:15'); cek('jadwal manual tidak bisa menimpa slot yang ditahan', bt.error && bt.error.code === 'BENTROK' && /reservasi online/.test(bt.error.message), bt.error);
cek('dokter tidak boleh konfirmasi', S.post('resv.konfirmasi', { id: r1.id }, TD).error.code === 'FORBIDDEN');
cek('tanpa login tidak boleh konfirmasi/tolak', S.post('resv.konfirmasi', { id: r1.id }).error.code === 'AUTH_REQUIRED' && S.post('resv.tolak', { id: r1.id }).error.code === 'AUTH_REQUIRED');

console.log('\n# Konfirmasi');
const k1 = ok(S.post('resv.konfirmasi', { id: r1.id, app_url: 'https://contoh.app/' }, TA), 'admin mengonfirmasi');
cek('pasien baru dibuat lengkap', sel('Pasien', k1.pasien_id, 'nama') === 'Siti Aminah' && sel('Pasien', k1.pasien_id, 'wa') == '6281270001111' && sel('Pasien', k1.pasien_id, 'alamat') === 'Jl. Melati 5' && /^RM-/.test(sel('Pasien', k1.pasien_id, 'no_rm')));
cek('"Tidak ada" tidak menjadi peringatan alergi', sel('Pasien', k1.pasien_id, 'alergi') === '');
cek('jadwal dibuat', sel('Jadwal', k1.jadwal_id, 'jam') === '09:00' && sel('Jadwal', k1.jadwal_id, 'status') === 'Terjadwal' && +sel('Jadwal', k1.jadwal_id, 'durasi') === 30);
cek('mode semi: tautan wa.me ke pasien', k1.wa.mode === 'semi' && k1.wa.url.startsWith('https://wa.me/6281270001111?text=') && /\*Dikonfirmasi\*/.test(decodeURIComponent(k1.wa.url)));
cek('konfirmasi kedua kali ditolak', S.post('resv.konfirmasi', { id: r1.id }, TA).error.code === 'SUDAH_DIPROSES' && S.post('resv.tolak', { id: r1.id }, TA).error.code === 'SUDAH_DIPROSES');
cek('slot tetap Penuh setelah dikonfirmasi', penuh(slot(D1)).split(' ').includes('09:00'));
cek('pasien melihat status terbaru', S.post('resv.status', { id: r1.id, kunci: a.kunci }).data.status === 'dikonfirmasi');
cek('status tidak bisa dibuka tanpa kunci', S.post('resv.status', { id: r1.id, kunci: '' }).error.code === 'NOT_FOUND');
S.post('jadwal.status', { id: k1.jadwal_id, status: 'Batal' }, TA);
cek('jadwal dibatalkan → slot terbuka & status pasien ikut', buka(slot(D1)).startsWith('09:00') && S.post('resv.status', { id: r1.id, kunci: a.kunci }).data.status === 'batal');

console.log('\n# Tolak');
const r2 = ok(kirim(baru({ jam: '10:00', wa: '081270002222' })), 'reservasi 10:00');
const tl = ok(S.post('resv.tolak', { id: r2.id, alasan: 'Dokter cuti' }, TA), 'admin menolak');
cek('slot terbuka lagi', buka(slot(D1)).split(' ').includes('10:00'));
cek('pesan tolak memuat tautan reservasi', /https:\/\/contoh\.app\/reservasi\//.test(decodeURIComponent(tl.wa.url)), tl.wa);
ok(kirim(baru({ jam: '10:00' })), 'jam itu bisa dipesan orang lain');

console.log('\n# Pasien lama');
const L = { tipe: 'lama', nama: 'Pasien  MANUAL', wa: '+62 812 9999 8888', tgl_lahir: '1985-01-02' };
const c1 = S.post('resv.cekPasien', L);
cek('cocok (nama & tanggal lahir), tanpa nama atau data apa pun', JSON.stringify(c1.data) === '{"cocok":true}', c1);
cek('tidak cocok → dijawab netral', S.post('resv.cekPasien', { ...L, tgl_lahir: '1985-01-03' }).data.cocok === false);
const r3 = ok(kirim({ ...L, dokter_id: D1, tindakan_id: t0.id, tanggal: tgl(2), jam: '09:00', kunci: kunci() }), 'pasien lama cukup nama & tanggal lahir');
cek('balasan tidak memuat nama', !/Manual/i.test(JSON.stringify(r3)));
const nP = S.sheets.Pasien.data.length, k3 = ok(S.post('resv.konfirmasi', { id: r3.id }, TA), 'konfirmasi pasien lama');
cek('memakai data pasien yang ada, tidak membuat dobel', k3.pasien_id === pX && S.sheets.Pasien.data.length === nP);
cek('jadwal membawa tindakan & durasi khusus', sel('Jadwal', k3.jadwal_id, 'tindakan_id') === t0.id && +sel('Jadwal', k3.jadwal_id, 'durasi') === 90);
cek('data asal ditolak bila tidak cocok', kirim({ ...L, tgl_lahir: '1970-01-01', dokter_id: D1, jenis: 'Kontrol', tanggal: tgl(2), jam: '11:00', kunci: kunci() }).error.code === 'TIDAK_COCOK');
let kena = ''; for (let i = 0; i < 8; i++) { const x = S.post('resv.cekPasien', { nama: 'Orang Lain', tgl_lahir: '19' + (60 + i) + '-01-01' }); if (!x.ok) kena = x.error.code; }
cek('menebak tanggal lahir dibatasi', kena === 'TERLALU_SERING');

console.log('\n# Pasien baru yang ternyata sudah terdaftar');
const r4 = ok(kirim(baru({ nama: 'pasien manual', wa: '081299998888', tanggal: tgl(3) })), 'mengisi sebagai Pasien Baru');
const e4 = S.post('resv.konfirmasi', { id: r4.id }, TA).error;
cek('tanggal lahir berbeda: admin diminta memilih, tidak dobel diam-diam', e4.code === 'PILIH_PASIEN' && e4.fields.kandidat[0].id === pX, e4);
cek('memilih data yang ada: nama & tanggal lahir lama tidak ditimpa, yang kosong dilengkapi', S.post('resv.konfirmasi', { id: r4.id, pasien_id: pX }, TA).data.pasien_id === pX && sel('Pasien', pX, 'nama') === 'Pasien Manual' && sel('Pasien', pX, 'tgl_lahir') === '1985-01-02' && sel('Pasien', pX, 'alamat') === 'Jl. Melati 5');

console.log('\n# Batas wajar');
const w = '081266667777', hs = [1, 2, 3, 4].map(i => kirim(baru({ wa: w, tanggal: tgl(4), jam: ['', '09:00', '09:30', '10:00', '10:30'][i] })));
cek('maks. 3 reservasi menunggu per nomor', hs.slice(0, 3).every(x => x.ok) && hs[3].error.code === 'BATAS', hs[3]);

console.log('\n# Jadwal manual memakai durasi baru');
const m1 = ok(jm('09:00', { dokter_id: D2, tanggal: tgl(5) }), 'jadwal manual drg. Bela');
cek('ikut durasi dokter (60)', +sel('Jadwal', m1.id, 'durasi') === 60);
cek('jenis yang sama dengan nama tindakan ikut durasi khusus', +sel('Jadwal', ok(jm('11:00', { dokter_id: D2, tanggal: tgl(5), jenis: t0.nama }), 'jenis = nama tindakan').id, 'durasi') === 90);
S.post('tim.simpan', { tipe: 'dokter', data: { ...dokter.find(d => d.id === D2), jadwal_praktik: semuaHari('S12'), durasi_slot: 30 } }, T);
S.post('jadwal.simpan', { data: { id: m1.id, pasien_id: pX, dokter_id: D2, tanggal: tgl(5), jam: '13:00', jenis: 'Kontrol' } }, TA);
cek('pindah jam tidak mengubah panjang kunjungan lama', +sel('Jadwal', m1.id, 'durasi') === 60 && sel('Jadwal', m1.id, 'jam') === '13:00');

console.log('\n# Keuangan tersembunyi dari Admin');
const dA = S.post('dash.data', {}, TA).data, dO = S.post('dash.data', {}, T).data, kA = S.post('kasir.list', {}, TA).data, kO = S.post('kasir.list', {}, T).data;
cek('Overview admin tanpa keuangan', dA.keu === null && dO.keu !== null && dA.peringkat.every(x => x.nilai === undefined));
cek('kasir admin tanpa total harian & total piutang', ['masuk_hari_ini', 'transaksi_hari_ini', 'piutang'].every(k => kA.ringkas[k] === undefined && kO.ringkas[k] !== undefined) && kA.ringkas.belum !== undefined);
cek('menu Keuangan hilang untuk admin, Kasir tetap', !S.post('auth.boot', {}, TA).data.menu.some(m => m.id === 'laporan') && S.post('auth.boot', {}, TA).data.menu.some(m => m.id === 'kasir'));
const tg = ok(S.post('kasir.simpan', { data: { pasien_id: pX, rincian: [{ nama: 'Scaling', harga: 250000, qty: 1 }] } }, TA), 'admin tetap bisa membuat tagihan');
const by = ok(S.post('kasir.bayar', { tagihan_id: tg.id, nominal: 250000, metode: 'Tunai' }, TA), 'admin tetap bisa menerima pembayaran');
cek('admin tetap bisa membuka kwitansi', S.post('kasir.kwitansi', { id: by.pembayaran_id || by.id || (by.kwitansi && by.kwitansi.id) }, TA).ok, by);

console.log('\n# Asisten WA & tautan');
const dalam = fn => { S.ctx.__uji = fn; return S.jalankan('__uji'); };
dalam(() => { S.ctx.pasangEnv_(); S.ctx.kunci_(() => S.ctx.CC.waMasuk({ nomor: '6281200001111', nama: 'Rara', pesan: 'mau reservasi' })); });
const bls = t => dalam(() => { S.ctx.pasangEnv_(); return S.ctx.kunci_(() => S.ctx.CC.waAiTerapkan('6281200001111', { balas: t, niat: 'reservasi', reservasi: {} }, {})).teks; });
cek('tautan pasti ikut terkirim', /https:\/\/contoh\.app\/reservasi\//.test(bls('Baik Kak, silakan.')));
cek('tautan tidak diulang terus', !/reservasi\//.test(bls('Ada lagi, Kak?')));
cek('AI diperintah mengirim tautan', dalam(() => { S.ctx.pasangEnv_(); return S.ctx.CC.waAiPrompt('6281200001111'); }).includes('https://contoh.app/reservasi/'));

console.log('\n# Kinerja');
S.post('resv.slot', { dokter_id: D1 }); const u1 = S.ukur('slot', () => S.post('resv.slot', { dokter_id: D1 }));
cek('slot diulang: 0 baca Sheets', u1.u.baca === 0 && u1.u.cached, u1.u);
const u2 = S.ukur('kirim', () => kirim(baru({ tanggal: tgl(6) })));
cek('kirim reservasi: tanpa baca ulang Sheets, 1 blok tulis per tab', u2.res.ok && u2.u.baca === 0 && u2.u.tulis <= 2, u2.u);

console.log('\n# Kabar Telegram ke staf');
S.props.TELEGRAM_BOT_TOKEN = '1:x'; S.props.TELEGRAM_WEBHOOK_SECRET = 'y';
const pg = S.sheets.Pengguna.data.find(x => x[kol('Pengguna', 'username')] === 'dewi')[0];
dalam(() => { S.ctx.pasangEnv_(); S.ctx.kunci_(() => { const k = { id: 'tg_chat', nilai: JSON.stringify([{ chat_id: '99', pengguna_id: pg }]), keterangan: '' }; if (S.ctx.DB.get('Pengaturan', 'tg_chat')) S.ctx.DB.update('Pengaturan', 'tg_chat', k); else S.ctx.DB.insert('Pengaturan', [k]); }); });
const kirimTg = []; const asli = S.ctx.tg_; S.ctx.tg_ = (m, p) => { kirimTg.push(p); return {}; };
S.post('resv.kabari', {}); const n1 = kirimTg.length; S.post('resv.kabari', {}); S.ctx.tg_ = asli;
cek('admin mendapat kabar, sekali saja per reservasi', n1 >= 1 && kirimTg.length === n1 && /Reservasi online baru/.test(kirimTg[0].text) && !/Gigi berlubang/.test(kirimTg[0].text), kirimTg);

console.log((gagal ? '\n✗ ' : '\n✓ ') + lulus + ' lulus, ' + gagal + ' gagal');
process.exit(gagal ? 1 : 0);
