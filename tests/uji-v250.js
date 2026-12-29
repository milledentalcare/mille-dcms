/* Uji v2.5.0: alur status pasien wajib berurutan, di mode Spreadsheet, mode Supabase, dan setelah pindah bolak-balik.
 * Jalankan: node tests/uji-v250.js  (bagian Supabase butuh PostgreSQL lokal; tanpa itu dilewati) */
const { buatSimulator } = require('./sim-gas'), pg = require('./pg-lokal').mulai();
let lulus = 0, gagal = 0, balas = [];
const cek = (n, b, d) => { if (b) { lulus++; console.log('  ✓ ' + n); } else { gagal++; console.log('  ✗ ' + n, d === undefined ? '' : JSON.stringify(d).slice(0, 500)); } };
process.on('exit', () => pg && pg.berhenti());
const http = (u, o) => {
  if (u.includes('supabase.co')) return pg.fetch(u, o);
  if (/generativelanguage/.test(u)) return { code: 200, body: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(balas.shift() || { jawab: 'habis' }) }] } }] }) };
  return { code: 200, body: { status: true } };
};
let sandi = ''; const S = buatSimulator({ diam: true, fetch: http, log: s => { const m = /Sandi\s+: (\S+)\s+\(wajib/.exec(s); if (m) sandi = m[1]; } });
S.jalankan('setupAppEnvironment');
const T = S.post('auth.login', { username: 'owner', password: sandi }).data.token;
const P = (a, p, t) => S.post(a, p || {}, t || T);
const wajib = (r, n) => { if (!r.ok) throw new Error(n + ': ' + JSON.stringify(r.error)); return r.data; };
const semua = ['min', 'sen', 'sel', 'rab', 'kam', 'jum', 'sab'].reduce((o, h) => (o[h] = 'S12', o), {});
const tim = (tipe, data, u, peran) => { wajib(P('tim.simpan', { tipe, data, akun: { username: u, peran, sandi: 'Rahasia123' } }), u); return S.post('auth.login', { username: u, password: 'Rahasia123' }).data.token; };
const AK = { owner: T, dokter: tim('dokter', { nama: 'Andi', gelar: 'drg.', jadwal_praktik: semua }, 'andi', 'dokter'), admin: tim('pegawai', { nama: 'Dewi', jabatan: 'Admin' }, 'dewi', 'admin'), perawat: tim('pegawai', { nama: 'Rina', jabatan: 'Perawat' }, 'rina', 'perawat'), bendahara: tim('pegawai', { nama: 'Beni', jabatan: 'Bendahara' }, 'beni', 'bendahara') };
const TD2 = tim('dokter', { nama: 'Bela', gelar: 'drg.', jadwal_praktik: semua }, 'bela', 'dokter');
const dok = P('tim.list').data.dokter.find(d => d.nama === 'Andi').id;
const hari = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
wajib(P('master.simpan', { tabel: 'tindakan', data: { id: 'TDK-TAMBAL', nama: 'Tambal', kategori_id: 'KAT-ORTHO', tarif: 250000 } }), 'tarif');
const BANK = wajib(P('metode.simpan', { data: { jenis: 'Transfer Bank', nama: 'BCA Klinik', bank: 'BCA', nomor: '1234 5678 90', atas_nama: 'Klinik Uji' } }), 'bank').id;
P('ai.kunci', { id: P('ai.list').data[0].id, nilai: 'AIzaUjiUjiUjiUjiUji123456' });

const URUT = ['Terjadwal', 'Hadir', 'Sedang Tindakan', 'Menunggu Kasir', 'Selesai', 'Batal'];
let no = 0;
const st = id => P('jadwal.list', { dari: hari, sampai: hari, tanggal: hari }).data.items.find(j => j.id === id);
const ubah = (id, s, peran) => P('jadwal.status', { id, status: s }, AK[peran] || peran);
function baru() {
  const i = ++no, psn = wajib(P('pasien.simpan', { data: { nama: 'Pasien ' + i, wa: '08120000' + String(1000 + i), jk: 'L' } }), 'pasien').id;
  const m = 6 * 60 + i * 5;
  const jam = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  return { psn, id: wajib(P('jadwal.simpan', { data: { pasien_id: psn, dokter_id: dok, tanggal: hari, jam, durasi: 5, jenis: 'Kontrol' } }), 'jadwal').id };
}
const rm = (j, x, t) => P('rm.simpan', { data: Object.assign({ pasien_id: j.psn, jenis: 'Baru', diagnosa: 'Karies', jadwal_id: j.id, tindakan_kode: ['TDK-TAMBAL'] }, x) }, t || AK.dokter);
const gratis = { tindakan_kode: ['TDK-KONSUL'], rincian_tindakan: [{ id: 'TDK-KONSUL', harga: 0 }] };
function sampai(s) {
  const j = baru(), n = URUT.indexOf(s);
  if (s === 'Batal') { wajib(ubah(j.id, 'Batal', 'admin'), 'batal'); return j; }
  if (n >= 1) wajib(ubah(j.id, 'Hadir', 'perawat'), 'hadir');
  if (n >= 2) wajib(ubah(j.id, 'Sedang Tindakan', 'perawat'), 'tindakan');
  if (n >= 3) j.rm = wajib(rm(j, gratis), 'rm');
  if (n >= 4) wajib(ubah(j.id, 'Selesai', 'admin'), 'selesai');
  return j;
}

function aturan(nama) {
  console.log('\n# Aturan status di ' + nama);
  // Semua pasangan status × semua peran, dibandingkan dengan aturan dari Hanafi
  const SEMUA = ['owner', 'admin', 'dokter', 'perawat'], KSR = ['owner', 'admin'];
  const BOLEH = { 'Terjadwal>Hadir': SEMUA, 'Hadir>Sedang Tindakan': SEMUA, 'Menunggu Kasir>Selesai': KSR, 'Terjadwal>Batal': KSR, 'Hadir>Batal': KSR, 'Batal>Terjadwal': KSR };
  const salah = []; let jumlah = 0, diizinkan = 0;
  URUT.forEach(dari => { let j = sampai(dari); URUT.filter(x => x !== dari).forEach(ke => Object.keys(AK).forEach(p => {
    const harus = (BOLEH[dari + '>' + ke] || []).includes(p), r = ubah(j.id, ke, p), kini = st(j.id).status; jumlah++; if (harus) diizinkan++;
    if (r.ok !== harus || kini !== (harus ? ke : dari)) salah.push([dari, ke, p, r.ok, kini]);
    if (kini !== dari) j = sampai(dari);
  })); });
  cek('1. semua ' + jumlah + ' kombinasi status × peran sesuai (' + diizinkan + ' boleh, sisanya ditolak dan status tetap)', !salah.length, salah);

  let j = sampai('Terjadwal');
  cek('1. pesan penolakan menjelaskan urutan', /berurutan/.test(ubah(j.id, 'Selesai', 'owner').error.message));
  cek('1. menekan tombol dua kali tidak menjadi galat', ubah(j.id, 'Hadir', 'admin').ok && ubah(j.id, 'Hadir', 'admin').ok && st(j.id).status === 'Hadir');
  cek('1. dokter lain tidak bisa mengubah', ubah(j.id, 'Sedang Tindakan', TD2).error.code === 'FORBIDDEN');
  cek('2. Batal: dokter dan perawat ditolak dengan alasan', ['dokter', 'perawat'].every(p => /Admin\/Owner/.test(ubah(j.id, 'Batal', p).error.message)));
  j = sampai('Sedang Tindakan');
  cek('2. Batal saat Sedang Tindakan ditolak walau oleh owner', ubah(j.id, 'Batal', 'owner').error.code === 'ALUR');
  cek('5. tidak ada pindah manual ke kasir', /rekam medis/.test(ubah(j.id, 'Menunggu Kasir', 'dokter').error.message));

  let r = rm(j); cek('6. RM berbayar → otomatis Menunggu Kasir', r.ok && r.data.ke_kasir && st(j.id).status === 'Menunggu Kasir', r);
  cek('3. tagihan belum dibayar ditandai untuk admin', st(j.id).belum_bayar === true);
  const tag = r.data.tagihan_id;
  // 7. rekening lewat WhatsApp
  const rek = (x, p) => P('kasir.rekeningWA', Object.assign({ tagihan_id: tag, metode_id: BANK, nominal: 250000 }, x), AK[p || 'admin']);
  const mt = P('metode.list', {}, AK.admin).data.items, tunai = mt.find(m => m.jenis === 'Tunai'), qris = mt.find(m => /QRIS/.test(m.jenis));
  r = rek(); const psn = r.ok ? decodeURIComponent(r.data.url) : '';
  cek('7. pesan memuat bank, nomor, atas nama, dan nominal dari Profil Klinik', r.ok && r.data.mode === 'semi' && /wa\.me\/62812/.test(psn) && /BCA/.test(psn) && /1234 ?5678 ?90/.test(psn) && /Klinik Uji/.test(psn) && /250\.000/.test(psn), r);
  cek('7. metode Tunai dan QRIS ditolak', [tunai, qris].filter(Boolean).every(m => !rek({ metode_id: m.id }).ok));
  cek('7. dokter, perawat, bendahara ditolak', ['dokter', 'perawat', 'bendahara'].every(p => !rek({}, p).ok));
  cek('7. nominal melebihi tagihan ditolak', !rek({ nominal: 9e8 }).ok);
  cek('7. mengirim rekening tidak mengubah status atau tagihan', st(j.id).status === 'Menunggu Kasir' && st(j.id).belum_bayar === true);
  S.props.FONNTE_TOKEN = 'tokenuji'; P('wa.mode', { mode: 'otomatis' }); r = rek(); P('wa.mode', { mode: 'semi' }); delete S.props.FONNTE_TOKEN;
  cek('7. dengan Fonnte masuk antrean otomatis', r.ok && r.data.mode === 'otomatis' && !r.data.url, r);
  r = P('kasir.bayar', { tagihan_id: tag, metode: 'Tunai' }, AK.admin);
  cek('3. pembayaran oleh admin → Selesai', r.ok && st(j.id).status === 'Selesai', r);
  cek('7. tagihan lunas tidak bisa dikirimi rekening', !rek().ok);

  j = sampai('Sedang Tindakan'); r = rm(j, gratis);
  cek('6. RM tanpa biaya → Menunggu Kasir, bukan Selesai', r.ok && !r.data.tagihan_id && st(j.id).status === 'Menunggu Kasir', r);
  cek('3. tanpa tagihan: dokter ditolak, admin bisa Selesai', !ubah(j.id, 'Selesai', 'dokter').ok && st(j.id).belum_bayar === false && ubah(j.id, 'Selesai', 'admin').ok);
  ['Terjadwal', 'Hadir'].forEach(s => { const x = sampai(s), h = rm(x); cek('6. RM saat ' + s + ' tersimpan tanpa memindahkan status', h.ok && !h.data.ke_kasir && st(x.id).status === s, h); x.rm = h.data; if (s === 'Hadir') j = x; });
  ubah(j.id, 'Sedang Tindakan', 'dokter'); r = rm(j, { id: j.rm.id, diagnosa: 'Karies dalam' });
  cek('6. RM yang dibuat lebih awal disimpan lagi saat Sedang Tindakan → Menunggu Kasir', r.ok && st(j.id).status === 'Menunggu Kasir', r);
  j = sampai('Terjadwal'); r = rm(j); const by = P('kasir.bayar', { tagihan_id: r.data.tagihan_id, metode: 'Tunai' }, AK.admin);
  cek('1. pembayaran lebih awal tidak melompatkan status', by.ok && st(j.id).status === 'Terjadwal', by);

  // Tanya AI tidak boleh menjadi jalan pintas
  j = sampai('Terjadwal'); const ai = (s, p) => { balas = [{ jawab: 'ok', usul: [{ aksi: 'jadwal.status', isi: { id: j.id, status: s } }] }, { jawab: 'ok' }]; return P('ai.tanya', { pesan: 'ubah status', riwayat: [] }, AK[p]).data; };
  cek('1. Tanya AI: usul melompat ditolak', !(ai('Selesai', 'owner') || {}).usulan && st(j.id).status === 'Terjadwal');
  r = ai('Hadir', 'admin'); cek('1. Tanya AI: usul langkah yang benar tetap bisa', r && r.usulan && P('ai.setuju', { kode: r.usulan.kode }, AK.admin).ok && st(j.id).status === 'Hadir', r);
}

const pindah = ke => { const x = P('db.status').data.tabel.map(t => P('db.salin', { tujuan: ke, tabel: t })).find(r => !r.ok); if (x) throw new Error(JSON.stringify(x.error)); const r = P('db.pindah', { tujuan: ke }); if (!r.ok) throw new Error(JSON.stringify(r.error)); return P('db.status').data.mode; };
aturan('mode Spreadsheet');
if (!pg) console.log('\nPostgreSQL lokal tidak ada, bagian Supabase dilewati.');
else {
  wajib(P('db.hubungkan', { url: 'https://abc.supabase.co/', key: pg.KEY }), 'hubungkan');
  const q = pg.psql(P('db.sql').data.sql); if (!q.ok) throw new Error(q.err); wajib(P('db.uji'), 'uji');
  const tengah = sampai('Sedang Tindakan'), awal = sampai('Hadir');
  cek('pindah ke Supabase', pindah('supabase') === 'supabase');
  cek('status terbawa ke Supabase', st(tengah.id).status === 'Sedang Tindakan' && st(awal.id).status === 'Hadir');
  cek('langkah dilanjutkan di Supabase', !ubah(tengah.id, 'Selesai', 'owner').ok && rm(tengah).ok && ubah(awal.id, 'Sedang Tindakan', 'perawat').ok && pg.psql(`select status from "Jadwal" where id='${tengah.id}';`).out === 'Menunggu Kasir');
  aturan('mode Supabase');
  cek('kembali ke Spreadsheet', pindah('sheets') === 'sheets');
  cek('status terbawa pulang', st(tengah.id).status === 'Menunggu Kasir' && st(awal.id).status === 'Sedang Tindakan');
  cek('langkah dilanjutkan di Spreadsheet', !ubah(awal.id, 'Hadir', 'owner').ok && rm(awal, gratis).ok && ubah(awal.id, 'Selesai', 'admin').ok && st(awal.id).status === 'Selesai');
  aturan('mode Spreadsheet setelah pindah bolak-balik');
}
console.log('\n' + (gagal ? '✗' : '✓') + ' ' + lulus + ' lulus, ' + gagal + ' gagal'); process.exitCode = gagal ? 1 : 0;
