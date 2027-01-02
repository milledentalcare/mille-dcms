/* Uji v2.4.0: Tanya AI membaca data & mengusulkan perubahan yang harus disetujui, merapikan data, dan menu Reservasi.
 * Jalankan: node tests/uji-v240-ai.js */
const { buatSimulator } = require('./sim-gas');
let lulus = 0, gagal = 0, balas = [], prompt = [];
const cek = (n, b, d) => { if (b) { lulus++; console.log('  ✓ ' + n); } else { gagal++; console.log('  ✗ ' + n, d === undefined ? '' : JSON.stringify(d).slice(0, 700)); } };
const ok = (r, n) => { cek(n, r && r.ok, r && r.error); return (r && r.data) || {}; };
function http(url, o) {
  if (/generativelanguage/.test(url)) { prompt.push(JSON.parse(o.payload).contents[0].parts.map(p => p.text || '').join('')); const b = balas.length ? balas.shift() : { jawab: 'habis' }; return { code: 200, body: JSON.stringify({ candidates: [{ content: { parts: [{ text: typeof b === 'string' ? b : JSON.stringify(b) }] } }] }) }; }
  return { code: 599, body: '{}' };
}
let sandi = ''; const S = buatSimulator({ diam: true, fetch: http, log: s => { const m = /Sandi\s+: (\S+)\s+\(wajib/.exec(s); if (m) sandi = m[1]; } });
S.jalankan('setupAppEnvironment');
S.sheets.Pengaturan.data.push(['minggu_mulai', '2099-01-01']); S.jalankan('bersihkanCache');   // v2.8.0: uji ini memakai jadwal mingguan tiap hari; aturan hari Minggu diuji di uji-v280.js
const T = S.post('auth.login', { username: 'owner', password: sandi }).data.token;
S.daftarkanPC(T);   // v2.11.0: Admin di uji ini bekerja dari PC klinik yang terdaftar
const tgl = n => new Date(Date.now() + 7 * 3600e3 + n * 864e5).toISOString().slice(0, 10);
const kol = (t, k) => S.sheets[t].data[0].indexOf(k), sel = (t, id, k) => S.sheets[t].data.find(x => x[0] === id)[kol(t, k)], n = t => S.sheets[t].data.length;
const tim = (tipe, data, u, peran) => { const x = S.post('tim.simpan', { tipe, data, akun: { username: u, peran, sandi: 'Rahasia123' } }, T); if (!x.ok) throw new Error(JSON.stringify(x.error)); return S.post('auth.login', { username: u, password: 'Rahasia123' }).data.token; };
const semua = ['min', 'sen', 'sel', 'rab', 'kam', 'jum', 'sab'].reduce((o, h) => (o[h] = 'S12', o), {});
const TD = tim('dokter', { nama: 'Andi', gelar: 'drg.', jadwal_praktik: semua }, 'andi', 'dokter'), TD2 = tim('dokter', { nama: 'Bela', gelar: 'drg.', jadwal_praktik: semua }, 'bela', 'dokter');
const TA = tim('pegawai', { nama: 'Dewi', jabatan: 'Admin' }, 'dewi', 'admin'), TP = tim('pegawai', { nama: 'Rina', jabatan: 'Perawat' }, 'rina', 'perawat'), TB = tim('pegawai', { nama: 'Beni', jabatan: 'Bendahara' }, 'beni', 'bendahara');
const D1 = S.post('tim.list', {}, T).data.dokter.find(d => d.nama === 'Andi').id;
const idAi = S.post('ai.list', {}, T).data[0].id; S.post('ai.kunci', { id: idAi, nilai: 'AIzaUjiUjiUjiUjiUji123456' }, T);
const tanya = (b, t, p) => { balas = b.slice(); prompt = []; return S.post('ai.tanya', { pesan: p || 'tolong bantu', riwayat: [] }, t || T); };
const setuju = (k, t) => S.post('ai.setuju', { kode: k }, t || T);
const P1 = S.post('pasien.simpan', { data: { nama: 'Budi Santoso', wa: '081211112222', tgl_lahir: '1990-01-02', nik: '3201234567890123', alamat: 'Jl. Mawar' } }, T).data.id;

console.log('\n# Membaca');
let r = ok(tanya([{ jawab: '', baca: [{ aksi: 'pasien.get', isi: { id: P1 } }, { aksi: 'pasien.cari', isi: { q: 'budi' } }] }, { jawab: 'Budi Santoso ada.' }]), 'AI membaca lalu menjawab');
cek('jawaban akhir dipakai, 2 panggilan AI', r.jawab === 'Budi Santoso ada.' && prompt.length === 2, r);
cek('data pasien sampai ke AI, NIK tidak', /Budi Santoso/.test(prompt[1]) && !/3201234567890123/.test(prompt.join('')));
cek('hash, salt, dan kunci tidak terkirim', !/"hash"|"salt"|AIzaUji/.test(prompt.join('')));
tanya([{ jawab: '', baca: [{ aksi: 'akun.list', isi: {} }, { aksi: 'pasien.simpan', isi: { data: { nama: 'Curang' } } }] }, { jawab: 'x' }]);
cek('aksi di luar daftar baca ditolak', (prompt[1].match(/Aksi baca tidak tersedia/g) || []).length === 2 && n('Pasien') === 2);
tanya([{ jawab: '', baca: [{ aksi: 'bdh.ringkas', isi: {} }, { aksi: 'bdh.pengeluaran', isi: {} }] }, { jawab: 'x' }], TA);
cek('Admin: AI tidak bisa membaca keuangan', (prompt[1].match(/tidak berhak membaca/g) || []).length === 2 && !/- bdh\./.test(prompt[0]));
tanya([{ jawab: '', baca: [{ aksi: 'bdh.ringkas', isi: {} }] }, { jawab: 'x' }], TB);
cek('Bendahara: AI bisa membaca keuangan', !/tidak berhak membaca|Gagal membaca/.test(prompt[1].split('SUDAH ANDA BACA')[1]));
r = ok(tanya(['Jawaban biasa tanpa JSON']), 'model mengabaikan format'); cek('teksnya tetap tampil', r.jawab === 'Jawaban biasa tanpa JSON', r);

console.log('\n# Mengusulkan & menyetujui');
r = ok(tanya([{ jawab: 'Siap.', usul: [{ aksi: 'pasien.simpan', isi: { data: { nama: 'Sari Dewi', wa: '081233334444' } } }] }], TA), 'usul tambah pasien');
cek('belum ditulis sebelum disetujui', n('Pasien') === 2 && r.usulan.item[0].jenis === 'Tambah' && r.usulan.item[0].judul === 'Tambah pasien Sari Dewi', r.usulan);
cek('akun lain tidak bisa menyetujui', setuju(r.usulan.kode, TP).error.code === 'KEDALUWARSA' && n('Pasien') === 2);
cek('setelah Setujui baru tersimpan', ok(setuju(r.usulan.kode, TA), 'Setujui').hasil[0].ok && n('Pasien') === 3);
cek('usulan hanya sekali pakai', setuju(r.usulan.kode, TA).error.code === 'KEDALUWARSA' && n('Pasien') === 3);
cek('tercatat di Log Audit', S.sheets.Audit_Log.data.some(x => x.includes('AI_DISETUJUI')));
r = tanya([{ usul: [{ aksi: 'pasien.simpan', isi: { data: { id: P1, alamat: 'Jl. Kenanga 9' } } }] }]).data;
cek('ubah: isi lama dan baru tampil', JSON.stringify(r.usulan.item[0].rinci) === JSON.stringify([{ k: 'Alamat', dari: 'Jl. Mawar', jadi: 'Jl. Kenanga 9' }]), r.usulan);
ok(setuju(r.usulan.kode), 'Setujui ubah'); cek('kolom lain tidak hilang', sel('Pasien', P1, 'alamat') === 'Jl. Kenanga 9' && sel('Pasien', P1, 'nik') === '3201234567890123' && sel('Pasien', P1, 'tgl_lahir') === '1990-01-02');
r = tanya([{ usul: [{ aksi: 'pasien.simpan', isi: { data: { id: P1, alamat: 'Jl. A' } } }] }]).data;
S.post('pasien.simpan', { data: { id: P1, nama: 'Budi Santoso', wa: '081211112222', tgl_lahir: '1990-01-02', alamat: 'Jl. Diubah Orang Lain' } }, TA);
cek('data keburu berubah → batal', setuju(r.usulan.kode).error.code === 'BERUBAH' && sel('Pasien', P1, 'alamat') === 'Jl. Diubah Orang Lain');
r = tanya([{ usul: [{ aksi: 'jadwal.simpan', isi: { data: { pasien_id: P1, dokter_id: D1, tanggal: tgl(2), jam: '10:00', jenis: 'Kontrol' } } }] }], TA).data;
ok(setuju(r.usulan.kode, TA), 'jadwal dibuat lewat AI'); cek('jadwal tersimpan', n('Jadwal') === 2);
r = tanya([{ usul: [{ aksi: 'pasien.simpan', isi: { data: { nama: 'Satu Baru', wa: '081255556666' } } }, { aksi: 'jadwal.simpan', isi: { data: { pasien_id: P1, dokter_id: D1, tanggal: tgl(2), jam: '10:00', jenis: 'Kontrol' } } }] }], TA).data;
const np = n('Pasien'), bentrok = setuju(r.usulan.kode, TA);
cek('satu gagal → semua batal (tidak setengah jadi)', !bentrok.ok && n('Pasien') === np && !S.post('pasien.cari', { q: 'Satu Baru' }, T).data.length, bentrok);

console.log('\n# Batas AI');
for (const [a, i] of [['akun.simpan', { nama: 'X' }], ['kasir.bayar', {}], ['pasien.hapus', { id: P1 }], ['rm.simpan', {}], ['integrasi.simpanRahasia', {}], ['db.pindah', { tujuan: 'supabase' }]]) { r = tanya([0, 1, 2].map(() => ({ jawab: '', usul: [{ aksi: a, isi: i }] }))).data || {}; cek(a + ' tidak bisa lewat AI', !r.usulan, r); }
r = tanya([0, 1, 2].map(() => ({ jawab: 'ok', usul: [{ aksi: 'bdh.pengeluaranSimpan', isi: { data: { tanggal: tgl(0), kategori: 'Listrik', nominal: 1000 } } }] })), TA).data; cek('Admin tidak bisa mengusulkan keuangan', !r.usulan);
r = tanya([0, 1, 2].map(() => ({ jawab: 'ok', usul: [{ aksi: 'pasien.simpan', isi: { data: { id: P1, nama: 'Ubah' } } }] })), TD).data; cek('Dokter tidak bisa mengubah pasien', !r.usulan);
r = tanya([0, 1, 2].map(() => ({ jawab: 'ok', usul: [{ aksi: 'pasien.simpan', isi: { data: { id: 'PSN-NGARANG', nama: 'Ubah' } } }] }))).data; cek('id karangan ditolak', !r.usulan && /tidak ditemukan/.test(r.jawab), r);

console.log('\n# Periksa dan rapikan data');
S.post('pasien.simpan', { data: { nama: 'RUDI HARTONO', wa: '081277778888' } }, T); prompt = [];
r = ok(tanya([], TA, 'Periksa dan rapikan data'), 'pemeriksaan data'); cek('tanpa memanggil AI', prompt.length === 0 && !!r.usulan, r);
ok(setuju(r.usulan.kode, TA), 'Setujui rapikan'); cek('nama dirapikan', S.sheets.Pasien.data.some(x => x.includes('Rudi Hartono')) && !S.sheets.Pasien.data.some(x => x.includes('RUDI HARTONO')));
cek('Perawat tidak bisa merapikan', S.post('data.rapikan', {}, TP).error.code === 'FORBIDDEN');

console.log('\n# Menu Reservasi');
const kirim = (d, jam) => S.post('resv.kirim', { data: { tipe: 'baru', nama: 'Siti Aminah', wa: '0812700010' + jam.slice(0, 2), tgl_lahir: '1990-05-17', jk: 'P', alamat: 'Jl. Melati 5', alergi: 'Tidak ada', keluhan: 'Gigi berlubang', dokter_id: d, jenis: 'Konsultasi', tanggal: tgl(1), jam, kunci: 'uji-kunci-0000000000' + jam.slice(0, 2) } });
const R1 = ok(kirim(D1, '09:00'), 'pasien reservasi'); r = S.post('resv.list', {}, TA).data;
cek('Admin melihat & bisa memproses', r.menunggu === 1 && r.bisa_proses === true && r.items[0].id === R1.id, r);
r = S.post('resv.list', {}, TP).data; cek('Perawat hanya melihat', r.menunggu === 1 && r.bisa_proses === false && S.post('resv.konfirmasi', { id: R1.id }, TP).error.code === 'FORBIDDEN');
cek('Dokter melihat miliknya, dokter lain tidak', S.post('resv.list', {}, TD).data.menunggu === 1 && S.post('resv.list', {}, TD2).data.menunggu === 0);
cek('Bendahara tidak punya akses', S.post('resv.list', {}, TB).error.code === 'FORBIDDEN');
const boot = t => S.post('auth.boot', {}, t).data;
cek('menu & angka muncul', boot(TA).badge.reservasi === 1 && boot(TA).menu.some(m => m.id === 'reservasi') && boot(TA).bawah.join().includes('reservasi') && !boot(TB).menu.some(m => m.id === 'reservasi'));
r = tanya([{ usul: [{ aksi: 'resv.konfirmasi', isi: { id: R1.id } }] }], TA).data; r = ok(setuju(r.usulan.kode, TA), 'konfirmasi lewat AI');
cek('reservasi terkonfirmasi', r.hasil[0].ok && sel('Reservasi_WA', R1.id, 'status') === 'Dikonfirmasi' && S.post('resv.list', {}, TA).data.menunggu === 0, r);
console.log(`\n${gagal ? '✗' : '✓'} ${lulus} lulus, ${gagal} gagal`); process.exit(gagal ? 1 : 0);
