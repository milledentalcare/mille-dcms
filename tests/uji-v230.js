/* Uji v2.3.0: batas jam reservasi per shift, keperluan ditulis sendiri, konfirmasi sekali tekan, kabar WhatsApp otomatis,
 * reservasi dari chat, titik Google Maps. Jalankan: node tests/uji-v230.js */
const { buatSimulator } = require('./sim-gas');
let lulus = 0, gagal = 0, fonnte = [], fonnteOk = true, tele = [];
const cek = (n, b, d) => { if (b) { lulus++; console.log('  ✓ ' + n); } else { gagal++; console.log('  ✗ ' + n, d === undefined ? '' : JSON.stringify(d).slice(0, 500)); } };
const ok = (r, n) => { cek(n, r && r.ok, r && r.error); return (r && r.data) || {}; };
function http(url, o) {
  if (/fonnte\.com\/send/.test(url)) { fonnte.push({ ...o.payload, terkunci: S.ctx.__kunciAktif ? S.ctx.__kunciAktif() : false }); return { code: 200, body: JSON.stringify(fonnteOk ? { status: true } : { status: false, reason: 'device disconnected' }) }; }
  if (/api\.telegram\.org/.test(url)) { tele.push({ url, p: o.payload }); return { code: 200, body: JSON.stringify({ ok: true, result: {} }) }; }
  return { code: 599, body: '{}' };
}
let sandi = ''; const S = buatSimulator({ diam: true, fetch: http, log: s => { const m = /Sandi\s+: (\S+)\s+\(wajib/.exec(s); if (m) sandi = m[1]; } });
S.jalankan('setupAppEnvironment');
S.sheets.Pengaturan.data.push(['minggu_mulai', '2099-01-01']); S.jalankan('bersihkanCache');   // v2.8.0: uji ini memakai jadwal mingguan tiap hari; aturan hari Minggu diuji di uji-v280.js
const T = S.post('auth.login', { username: 'owner', password: sandi }).data.token;
S.daftarkanPC(T);   // v2.11.0: Admin di uji ini bekerja dari PC klinik yang terdaftar
const tgl = n => new Date(Date.now() + 7 * 3600e3 + n * 864e5).toISOString().slice(0, 10), B = tgl(1), HARI = ['min', 'sen', 'sel', 'rab', 'kam', 'jum', 'sab'];
const kol = (t, k) => S.sheets[t].data[0].indexOf(k), sel = (t, id, k) => S.sheets[t].data.find(x => x[0] === id)[kol(t, k)], baris = t => S.sheets[t].data.length;
const semuaHari = v => HARI.reduce((o, h) => (o[h] = v, o), {});
const tim = (tipe, data, u, peran) => { const x = S.post('tim.simpan', { tipe, data, akun: { username: u, peran, sandi: 'Rahasia123' } }, T); if (!x.ok) throw new Error(JSON.stringify(x.error)); return S.post('auth.login', { username: u, password: 'Rahasia123' }).data.token; };
const TD = tim('dokter', { nama: 'Andi', gelar: 'drg.', jadwal_praktik: semuaHari('S12') }, 'andi', 'dokter');
tim('dokter', { nama: 'Bela', gelar: 'drg.', jadwal_praktik: semuaHari('S12'), durasi_slot: 50 }, 'bela', 'dokter');
tim('dokter', { nama: 'Cici', gelar: 'drg.', jadwal_praktik: semuaHari('12:00-14:00') }, 'cici', 'dokter');
const TA = tim('pegawai', { nama: 'Dewi', jabatan: 'Admin' }, 'dewi', 'admin');
const idD = n => S.post('tim.list', {}, T).data.dokter.find(d => d.nama === n).id, D1 = idD('Andi'), D2 = idD('Bela'), D3 = idD('Cici');
const slot = d => S.post('resv.slot', { dokter_id: d }).data.hari.find(h => h.tgl === B).slot.map(x => x.jam);
let no = 0; const kunci = () => 'uji-kunci-' + String(++no).padStart(12, '0');
const baru = x => ({ tipe: 'baru', nama: 'Siti Aminah', wa: '0812-7000-' + String(1000 + ++no), tgl_lahir: '1990-05-17', jk: 'P', alamat: 'Jl. Melati 5', alergi: 'Tidak ada', keluhan: 'Gigi berlubang', dokter_id: D1, jenis: 'Konsultasi', tanggal: B, jam: '09:00', kunci: kunci(), ...x });
const kirim = d => S.post('resv.kirim', { data: d });
const klinik = d => S.post('klinik.simpan', { data: d }, T), konf = (id, x) => S.post('resv.konfirmasi', { id, app_url: 'https://contoh.app/', ...x }, TA);
const logWA = id => S.sheets.Log_WA.data.find(x => x[0] === id)[kol('Log_WA', 'status')];

console.log('\n# Batas jam per shift');
let a = slot(D1);
cek('Shift 1 terakhir 11:00, Shift 2 terakhir 19:00', a.filter(j => j < '15:00').pop() === '11:00' && a.pop() === '19:00' && a.includes('15:00'), a);
cek('durasi 50 menit: Shift 2 tetap mulai 15:00', slot(D2).join(' ') === '09:00 09:50 10:40 15:00 15:50 16:40 17:30 18:20', slot(D2));
cek('jam lewat batas ditolak server', kirim(baru({ jam: '11:30' })).error.code === 'SLOT_PENUH' && kirim(baru({ jam: '19:30' })).error.code === 'SLOT_PENUH');
cek('dokter tanpa jam yang memenuhi batas ditandai tidak tersedia', S.post('resv.opsi', {}).data.dokter.find(d => d.id === D3).hari.every(h => h === 0));
ok(klinik({ resv_batas_1: '10:00', resv_batas_2: '' }), 'Owner bisa mengubah batas'); a = slot(D1);
cek('batas baru langsung berlaku; kosong = tanpa batas', a.filter(j => j < '15:00').pop() === '10:00' && a.pop() === '20:30', a);
cek('jam batas tidak sah ditolak', klinik({ resv_batas_1: '25:00' }).error.fields.resv_batas_1);
klinik({ resv_batas_1: '11:00', resv_batas_2: '19:00' });
const pM = S.post('pasien.simpan', { data: { nama: 'Pasien Manual', wa: '081299998888', tgl_lahir: '1985-01-02' } }, TA).data.id;
ok(S.post('jadwal.simpan', { data: { pasien_id: pM, dokter_id: D1, tanggal: tgl(6), jam: '13:00', jenis: 'Kontrol' } }, TA), 'jadwal manual Admin tidak dibatasi');

console.log('\n# Keperluan');
const op = S.post('resv.opsi', {}).data;
cek('perawatan tertentu tidak dikirim lagi', op.kategori.length === 0 && op.jenis.includes('Konsultasi'));
const k1 = ok(kirim(baru({ jenis: '  Pasang   behel ' })), 'keperluan ditulis sendiri diterima');
cek('tersimpan rapi', sel('Reservasi_WA', k1.id, 'jenis') === 'Pasang behel');
cek('huruf besar kecil disamakan dengan pilihan', sel('Reservasi_WA', ok(kirim(baru({ jenis: 'konsultasi', jam: '09:30' })), 'konsultasi').id, 'jenis') === 'Konsultasi');
cek('kosong & terlalu panjang ditolak', kirim(baru({ jenis: '', jam: '10:00' })).error.fields.keperluan && kirim(baru({ jenis: 'x'.repeat(61), jam: '10:00' })).error.fields.keperluan);

console.log('\n# Titik Google Maps');
const M = 'https://maps.app.goo.gl/AbC123xyz';
cek('tautan bukan Google Maps ditolak', ['https://jahat.example/maps', 'javascript:alert(1)', 'https://google.com.jahat.id/maps', 'halo', '95,200'].every(u => { const r = klinik({ maps_url: u }); return !r.ok && r.error.fields.maps_url; }));
ok(klinik({ maps_url: 'Mille Dental Care\n' + M }), 'teks hasil tombol Bagikan diterima');
cek('hanya tautannya yang disimpan', S.post('klinik.get', {}, T).data.pengaturan.maps_url === M);
cek('tampil di halaman pasien', S.post('resv.opsi', {}).data.klinik.maps === M);
klinik({ maps_url: '-6.914744, 107.609810' });
cek('koordinat menjadi tautan', S.post('resv.opsi', {}).data.klinik.maps === 'https://www.google.com/maps/search/?api=1&query=-6.914744,107.609810');
klinik({ maps_url: M, alamat: 'Jl. Sehat 1' });

console.log('\n# Tanpa Fonnte: tautan WhatsApp siap tekan');
const w1 = ok(konf(k1.id), 'konfirmasi sekali tekan'), t1 = decodeURIComponent(w1.wa.url);
cek('mode semi, pesan lengkap dengan titik Maps', w1.wa.mode === 'semi' && w1.wa.alasan === 'belum_siap' && t1.includes(M) && /\*Dikonfirmasi\*/.test(t1), w1.wa);
cek('data pasien & jadwal terisi sendiri', sel('Pasien', w1.pasien_id, 'alamat') === 'Jl. Melati 5' && sel('Jadwal', w1.jadwal_id, 'jenis') === 'Pasang behel');
klinik({ maps_url: '' });
const r0 = kirim(baru({ jam: '10:00', nama: 'Rudi Salim', tgl_lahir: '1979-03-04' })).data, t0 = decodeURIComponent(konf(r0.id).data.wa.url);
cek('Maps belum diisi: barisnya tidak ikut', !/Maps|link_maps/.test(t0) && /Sampai ketemu!$/.test(t0), t0);
klinik({ maps_url: M });
const tpl = S.sheets.Template_WA, iT = tpl.data.findIndex(r => r[kol('Template_WA', 'jenis')] === 'resv_ok');
if (iT > 0) tpl.data[iT][kol('Template_WA', 'isi')] = 'Halo {nama}, reservasi Anda di {nama_klinik} sudah *dikonfirmasi*: {tanggal} pukul {jam} dengan {dokter}. Mohon datang 10 menit lebih awal. Sampai jumpa!';
S.jalankan('bersihkanCache');
cek('template bawaan v2.2.0 otomatis ikut memuat titik Maps', S.post('wa.data', {}, TA).data.template.find(t => t.jenis === 'resv_ok').isi.includes('{link_maps}'));

console.log('\n# Dengan Fonnte: pasien langsung dikabari (mode semi maupun otomatis)');
S.props.FONNTE_TOKEN = 'rahasia-uji-123';
const r2 = kirim(baru({ jam: '15:00', nama: 'Budi Santoso', wa: '081270002222' })).data;
fonnte = []; const w2 = ok(konf(r2.id), 'konfirmasi');
cek('satu pesan terkirim ke nomor pasien saat itu juga', fonnte.length === 1 && fonnte[0].target === '6281270002222' && fonnte[0].message.includes(M) && w2.wa.terkirim === true, fonnte);
cek('riwayat pesan: Terkirim', logWA(w2.wa.log_id) === 'Terkirim');
cek('pemicu antrean tidak mengirim ulang', (() => { S.jalankan('kirimAntreanWA_'); return fonnte.length === 1; })());
cek('tekan dua kali tidak mengirim dua kali', konf(r2.id).error.code === 'SUDAH_DIPROSES' && fonnte.length === 1);
cek('token tidak pernah dikirim ke browser', !JSON.stringify(w2).includes('rahasia-uji'));
const r3 = kirim(baru({ jam: '15:30', wa: '081270003333' })).data; fonnte = [];
const w3 = ok(S.post('resv.tolak', { id: r3.id, app_url: 'https://contoh.app/' }, TA), 'tolak tanpa mengisi apa pun');
cek('pasien dikabari & diberi tautan pilih jam lain', fonnte.length === 1 && fonnte[0].message.includes('https://contoh.app/reservasi/') && w3.wa.terkirim, fonnte);
const r4 = kirim(baru({ nama: 'Tono Wijaya', tgl_lahir: '1971-08-09', jam: '16:00', wa: '081270004444' })).data; fonnteOk = false;
const w4 = ok(konf(r4.id), 'Fonnte putus: konfirmasi tetap berhasil');
cek('gagal kirim → tautan cadangan & sebabnya', w4.wa.terkirim === false && /disconnected/.test(w4.wa.galat) && w4.wa.url.startsWith('https://wa.me/6281270004444') && logWA(w4.wa.log_id) === 'Gagal' && sel('Reservasi_WA', r4.id, 'status') === 'Dikonfirmasi', w4.wa);
fonnteOk = true;
S.post('pasien.simpan', { data: { id: pM, nama: 'Pasien Manual', wa: '081299998888', tgl_lahir: '1985-01-02', optout_wa: 'Ya' } }, TA);
const r5 = kirim({ tipe: 'lama', nama: 'Pasien Manual', wa: '081299998888', tgl_lahir: '1985-01-02', dokter_id: D1, jenis: 'Kontrol', tanggal: B, jam: '16:30', kunci: kunci() }).data; fonnte = [];
const w5 = ok(konf(r5.id), 'pasien yang menolak pesan otomatis');
cek('tidak dikirimi otomatis', fonnte.length === 0 && w5.wa.alasan === 'optout' && w5.wa.mode === 'semi');
cek('dokter tidak boleh', S.post('resv.konfirmasi', { id: r5.id }, TD).error.code === 'FORBIDDEN');

console.log('\n# Mengenali pasien tanpa bertanya');
const n0 = baris('Pasien'), p6 = S.post('pasien.simpan', { data: { nama: 'Rani Putri', wa: '081270006666', alergi: 'Penisilin' } }, TA).data.id;
const r6 = kirim(baru({ nama: 'rani  putri', wa: '081270006666', jam: '17:00', alergi: 'Debu' })).data, w6 = ok(konf(r6.id), 'nama + WhatsApp sama → langsung dikenali');
cek('tidak membuat pasien dobel', w6.pasien_id === p6 && baris('Pasien') === n0 + 1);
cek('yang kosong dilengkapi, yang terisi tidak ditimpa', sel('Pasien', p6, 'tgl_lahir') === '1990-05-17' && sel('Pasien', p6, 'alergi') === 'Penisilin' && sel('Pasien', p6, 'nama') === 'Rani Putri');
const r7 = kirim(baru({ nama: 'Anak Rani', wa: '081270006666', tgl_lahir: '2018-03-03', jam: '17:30' })).data, w7 = ok(konf(r7.id), 'anggota keluarga dengan nomor yang sama');
cek('menjadi pasien baru tersendiri', w7.pasien_id !== p6);

console.log('\n# Overview');
const r8 = kirim(baru({ jam: '18:00' })).data, dA = S.post('dash.data', {}, TA).data.resv;
cek('Admin melihat reservasi menunggu di Overview', dA.total >= 1 && dA.items.some(x => x.id === r8.id && x.online && x.keperluan === 'Konsultasi'), dA);
cek('tanpa NIK & kunci; dokter tidak menerimanya', !/"nik"|"kunci"/.test(JSON.stringify(dA)) && S.post('dash.data', {}, TD).data.resv === null);

console.log('\n# Permintaan lewat chat (belum ada jam)');
const chat = (nomor, kontak, nama) => { S.ctx.__uji = () => { S.ctx.pasangEnv_(); const tg = /^tg:/.test(nomor); return S.ctx.kunci_(() => { const i = S.ctx.CC.waMasuk({ kanal: tg ? 'telegram' : 'wa', nomor: nomor.replace('tg:', ''), nama, pesan: 'mau daftar' }); return S.ctx.CC.waAiTerapkan(nomor, { balas: 'ok', niat: 'reservasi', reservasi: { nama, kontak, tanggal: tgl(2), keluhan: 'gigi ngilu' } }, i).reservasi_id; }); }; return S.jalankan('__uji'); };
const c1 = chat('6281270007777', '6281270007777', 'Tono Wijaya');
cek('tanpa jam: diminta memilih', konf(c1).error.code === 'VALIDATION');
fonnte = []; const w9 = ok(konf(c1, { dokter_id: D1, tanggal: tgl(2), jam: '09:00' }), 'cukup dokter + jam');
cek('pasien & jadwal dibuat otomatis, pasien dikabari', sel('Pasien', w9.pasien_id, 'nama') === 'Tono Wijaya' && sel('Jadwal', w9.jadwal_id, 'jam') === '09:00' && fonnte.length === 1, w9);
cek('kabar tercatat di percakapan', S.post('inbox.chat', { nomor: '6281270007777' }, TA).data.pesan.some(m => m.arah === 'Keluar' && /\*Dikonfirmasi\*/.test(m.pesan)));
const c2 = chat('6281270008888', '6281270008888', 'Wati'); fonnte = [];
ok(S.post('resv.tolak', { id: c2, app_url: 'https://contoh.app/' }, TA), 'kirim tautan pilih jam');
cek('pesannya meminta memilih jam, bukan penolakan', fonnte.length === 1 && /pilih dokter, tanggal, dan jam/.test(fonnte[0].message) && !/pukul|maaf/.test(fonnte[0].message), fonnte);
S.props.TELEGRAM_BOT_TOKEN = '1:x'; tele = []; fonnte = [];
const c3 = chat('tg:7001', '081270009999', 'Tele Uji'), w10 = ok(konf(c3, { dokter_id: D1, tanggal: tgl(2), jam: '09:30' }), 'pasien Telegram');
cek('dikabari lewat bot Telegram, nomor HP tersimpan', tele.length === 1 && fonnte.length === 0 && w10.wa.terkirim && String(sel('Pasien', w10.pasien_id, 'wa')) === '6281270009999', w10);

console.log('\n# AI mengirim titik Google Maps');
const dalam = fn => { S.ctx.__uji = () => { S.ctx.pasangEnv_(); return fn(S.ctx.CC); }; return S.jalankan('__uji'); };
const tanya = (pesan, balas) => dalam(CC => S.ctx.kunci_(() => { const i = CC.waMasuk({ nomor: '6281270001010', nama: 'Ira', pesan }); return CC.waAiTerapkan('6281270001010', { balas, niat: 'info', reservasi: {} }, i).teks; }));
cek('titik Maps & batas jam ada di perintah AI', (() => { tanya('halo', 'Halo'); const p = dalam(CC => CC.waAiPrompt('6281270001010')); return p.includes(M) && /Shift 1 pukul 11:00, Shift 2 pukul 19:00/.test(p); })());
cek('ditanya lokasi, AI lupa → tetap dikirim', ['alamatnya dimana?', 'minta maps dong', 'lokasi klinik?', 'share loc ya'].every(q => tanya(q, 'Di Jl. Sehat 1, Kak.').includes(M)));
cek('tidak dobel & tidak muncul di pertanyaan lain', tanya('lokasi?', 'Ini Kak ' + M).split(M).length === 2 && !tanya('jam buka?', 'Jam 9').includes(M) && !tanya('alamat saya pindah', 'Baik').includes(M));
cek('jawaban cadangan juga', dalam(CC => CC.waCadangan('6281270001010', 'kirim titik google maps')).balas.includes(M));

console.log('\n' + (gagal ? '✗ ' : '✓ ') + lulus + ' lulus, ' + gagal + ' gagal'); process.exit(gagal ? 1 : 0);
