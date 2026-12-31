/* Uji v2.7.0 (PRD F24): uang kas Admin, jumlah tindakan, biaya lab, BHP, diskon, lunas, GF, dokter pengganti, persetujuan dokter, gaji staf.
 * Dijalankan di mode Spreadsheet, mode Supabase, dan setelah kembali. Jam disetel tetap ke 25 Februari 2027 pukul 22.00 WIB.
 * Jalankan: node tests/uji-v270.js (bagian Supabase butuh PostgreSQL lokal) */
const { buatSimulator } = require('./sim-gas'), pg = require('./pg-lokal').mulai(), vm = require('vm');
let lulus = 0, gagal = 0;
const cek = (n, b, d) => { if (b) { lulus++; console.log('  ✓ ' + n); } else { gagal++; console.log('  ✗ ' + n, d === undefined ? '' : JSON.stringify(d).slice(0, 700)); } };
process.on('exit', () => pg && pg.berhenti());
let sandi = ''; const S = buatSimulator({ diam: true, fetch: (u, o) => u.includes('supabase.co') ? pg.fetch(u, o) : { code: 200, body: { status: true } }, log: s => { const m = /Sandi\s+: (\S+)\s+\(wajib/.exec(s); if (m) sandi = m[1]; } });
let kini = 0; S.ctx.__jam = () => kini;
vm.runInContext('Date = (function (D) { function X() { return arguments.length ? new (Function.prototype.bind.apply(D, [null].concat([].slice.call(arguments))))() : new D(__jam()); } X.prototype = D.prototype; X.now = function () { return __jam(); }; X.UTC = D.UTC; X.parse = D.parse; return X; })(Date)', S.ctx);
const jam = (t) => { kini = new Date(t.replace(' ', 'T') + ':00+07:00').getTime(); Object.keys(S.cache).forEach(k => { if (/^r_|^resp|^a_/.test(k)) delete S.cache[k]; }); }; jam('2027-02-25 22:00');
S.jalankan('setupAppEnvironment');
const T = 'owner';
const tok = {};   // akun → token; jam melompat berbulan-bulan, jadi sesi yang habis dimasukkan lagi
const P = (a, p, t) => { t = t || 'owner'; let r = S.post(a, p || {}, tok[t]); if (!r.ok && /AUTH|SESSION|EXPIRED/.test(r.error.code)) { tok[t] = S.post('auth.login', { username: t, password: t === 'owner' ? sandi : 'Rahasia123' }).data.token; r = S.post(a, p || {}, tok[t]); } return r; };
const wajib = (r, n) => { if (!r.ok) throw new Error(n + ': ' + JSON.stringify(r.error)); return r.data; };
const kode = r => r.ok ? 'OK' : r.error.code;
const tim = (tipe, data, u, peran) => { const r = wajib(P('tim.simpan', { tipe, data, akun: { username: u, peran, sandi: 'Rahasia123' } }), u); return { id: r.id, u }; };
const masuk = u => u;
S.ctx.DB_UJI = vm.runInContext('(function (t) { return DB.all(t); })', S.ctx);
const dalam = fn => { S.ctx.__tes = fn; return S.jalankan('__tes'); };
const semua = (tab, f) => dalam(() => JSON.parse(JSON.stringify(S.ctx.DB_UJI(tab)))).filter(f || (() => true));
const tulis = (cara, tab, a, b) => dalam(() => { S.ctx.__arg = [tab, a, b]; return vm.runInContext('kunci_(function () { DB.' + cara + '.apply(DB, __arg); })', S.ctx); });
const isi = (tab, baris) => tulis('insert', tab, baris), ubah = (tab, id, p) => tulis('update', tab, id, p);

tim('pegawai', { nama: 'Sari', jabatan: 'Admin' }, 'sari', 'admin'); tim('pegawai', { nama: 'Bella', jabatan: 'Admin' }, 'bella', 'admin'); tim('pegawai', { nama: 'Sinta', jabatan: 'Bendahara' }, 'sinta', 'bendahara'); tim('pegawai', { nama: 'Rina', jabatan: 'Perawat' }, 'rina', 'perawat');
const tdk = P('master.list').data.tindakan.map(t => t.id), LAB = tdk.find(x => /CROWN|VENEER|GIGI/.test(x)) || tdk[5], TB = 'TDK-TAMBAL', KON = 'TDK-KONSUL';

function semuaPoin(mode, k) {
  console.log('\n# ' + mode);
  jam('2027-02-25 22:00');
  const TA = masuk('sari'), TA2 = masuk('bella'), TB_ = masuk('sinta'), TPr = masuk('rina');
  // dokter baru tiap putaran, tanpa jadwal praktik dulu supaya GF tidak ikut terhitung
  const A = tim('dokter', { nama: 'Andi' + k, gelar: 'drg.', wa: '0812000000' + k + '1' }, 'andi' + k, 'dokter'), B = tim('dokter', { nama: 'Budi' + k, gelar: 'drg.' }, 'budi' + k, 'dokter');
  const DA = masuk(A.u), DB_ = masuk(B.u), ps = wajib(P('pasien.simpan', { abaikanDuplikat: true, data: { nama: 'Pasien Uji ' + k, wa: '0812999000' + k } }), 'pasien').id;
  wajib(P('bdh.aturanSimpan', { default: 40, gf: 100000, gf_mulai: '2027-01-01', tindakan: [{ id: LAB, persen: 60, pakai_lab: true, bhp: 0 }, { id: TB, persen: 40, bhp: 15000 }, { id: KON, persen: 40, bhp: 0 }] }), 'aturan');
  let no = 0;
  const tag = (dok, tgl, pukul, rincian, lain) => { const id = 'TGH-' + k + '-' + (++no), jid = 'JDW-' + k + '-' + no; isi('Jadwal', [{ id: jid, pasien_id: ps, tanggal: tgl, jam: pukul, dokter_id: dok, status: 'Selesai' }]);
    const sub = rincian.reduce((n, r) => n + r.harga * (r.qty || 1), 0); lain = Object.assign({ diskon: 0, status: 'Lunas' }, lain);
    isi('Tagihan', [{ id, pasien_id: ps, jadwal_id: jid, dokter_id: dok, tanggal: tgl, rincian: JSON.stringify(rincian), subtotal: sub, diskon: lain.diskon, total: sub - lain.diskon, dibayar: lain.status === 'Lunas' ? sub - lain.diskon : 0, status: lain.status, lab: lain.lab ? JSON.stringify(lain.lab) : '', dibuat: tgl + ' ' + pukul + ':00' }]);
    if (lain.status === 'Lunas') isi('Pembayaran', [{ id: 'BYR-' + id, ref_id: id, tanggal: lain.bayar || tgl, nominal: sub - lain.diskon, metode: 'Tunai', jenis: 'Pelunasan' }]); return id; };
  const lunasi = (id, tgl) => { ubah('Tagihan', id, { status: 'Lunas' }); isi('Pembayaran', [{ id: 'BYR-' + id, ref_id: id, tanggal: tgl, nominal: 1, metode: 'Tunai', jenis: 'Pelunasan' }]); };
  const r = (id, harga, qty) => ({ id, nama: id === LAB ? 'Crown' : id === TB ? 'Tambal' : 'Konsultasi', harga, qty: qty || 1 }), L = n => ({ [LAB]: { n, p: 'owner', o: 'Owner' } });
  const fee = (d, per, t) => P('bdh.fee', { periode: per || '2027-02' }, t).data.dokter.find(x => x.dokter_id === d) || { fee: 0, biaya: 0, gf: 0, baris: [], belum: [], kosong: 0 };

  // ---- F24.4 rumus
  const c1 = tag(A.id, '2027-02-02', '10:00', [r(LAB, 1800000)], { lab: L(500000) });
  cek('jasa: (1.800.000 − lab 500.000) × 60% = 780.000', fee(A.id).biaya === 780000, fee(A.id));
  tag(A.id, '2027-02-02', '10:30', [r(KON, 60000)]); cek('konsultasi 40% × 60.000 = 24.000', fee(A.id).biaya === 804000);
  tag(A.id, '2027-02-03', '10:00', [r(TB, 200000, 3)]); let f = fee(A.id);
  cek('jumlah 3: (600.000 − BHP 15.000 × 3) × 40% = 222.000', f.biaya === 804000 + 222000 && f.baris.some(x => x.qty === 3 && x.bhp === 45000), f.baris);
  tag(A.id, '2027-02-03', '11:00', [r(TB, 200000), r(KON, 100000), { id: 'OBT:1', nama: 'Obat', harga: 50000, qty: 1 }], { diskon: 30000 }); f = fee(A.id);
  cek('diskon 30.000 dibagi ke tindakan (20.000 + 10.000), obat tidak ikut', f.biaya === 1026000 + 66000 + 36000 && !f.baris.some(x => x.tindakan === 'Obat'), f.biaya);
  tag(A.id, '2027-02-04', '10:00', [r(LAB, 300000)], { lab: L(900000) }); cek('biaya lab lebih besar dari harga: jasa 0, tidak minus', fee(A.id).biaya === 1128000);
  const n1 = tag(A.id, '2027-02-05', '10:00', [r(KON, 500000)], { status: 'Belum Lunas' }); f = fee(A.id);
  cek('belum lunas: terlihat terpisah, belum dihitung', f.biaya === 1128000 && f.belum.length === 1 && f.belum[0].fee === 200000);
  ubah('Tagihan', n1, { status: 'Batal' }); cek('tagihan Batal hilang dari hitungan', fee(A.id).belum.length === 0);
  tag(A.id, '2027-02-05', '11:00', [r(KON, 0)]); cek('tindakan gratis: jasa 0 dan tidak menghalangi', fee(A.id).biaya === 1128000);

  // ---- F24.3 biaya lab
  const c2 = tag(A.id, '2027-02-06', '10:00', [r(LAB, 1000000)]); f = fee(A.id);
  cek('biaya lab kosong ditandai', f.kosong === 1 && f.langkah === 'kurang');
  cek('biaya lab kosong: tidak bisa dikirim atau dibayar, Owner pun tidak', kode(P('bdh.jasaKirim', { periode: '2027-02', dokter_id: A.id })) === 'VALIDATION' && kode(P('bdh.bayarFee', { periode: '2027-02', dokter_id: A.id })) === 'VALIDATION');
  let lb = P('bdh.lab', { periode: '2027-02' }, TB_).data; cek('tab Biaya lab memuat yang kosong', lb.items.some(x => x.tagihan_id === c2 && x.kosong) && lb.items.some(x => x.tagihan_id === c1 && x.lab === 500000));
  cek('biaya lab negatif/bukan angka ditolak', kode(P('bdh.labSimpan', { tagihan_id: c2, kode: LAB, nominal: -1 })) === 'VALIDATION' && kode(P('bdh.labSimpan', { tagihan_id: c2, kode: LAB, nominal: 'abc' })) === 'VALIDATION');
  wajib(P('bdh.labSimpan', { tagihan_id: c2, kode: LAB, nominal: 0 }, TB_), 'lab 0'); cek('isi 0 dianggap sudah diisi', fee(A.id).kosong === 0 && fee(A.id).biaya === 1128000 + 600000);
  wajib(P('bdh.labSimpan', { tagihan_id: c2, kode: LAB, nominal: 400000 }, TB_), 'lab'); cek('biaya lab berbeda untuk tindakan yang sama', fee(A.id).biaya === 1128000 + 360000);

  // ---- F24.6 kirim, setuju, bayar
  cek('dokter belum melihat apa pun sebelum dikirim', P('jasa.saya', {}, DA).data.jasa === null);
  cek('bendahara tidak bisa membayar sebelum dokter setuju', kode(P('bdh.bayarFee', { periode: '2027-02', dokter_id: A.id }, TB_)) === 'VALIDATION');
  cek('nominal yang berubah ditolak saat mengirim', kode(P('bdh.jasaKirim', { periode: '2027-02', dokter_id: A.id, nominal: 1 })) === 'VALIDATION');
  let kr = wajib(P('bdh.jasaKirim', { periode: '2027-02', dokter_id: A.id, nominal: 1488000, app_url: 'https://contoh.vercel.app' }, TB_), 'kirim');
  let teks = decodeURIComponent(kr.url.split('text=')[1]);
  cek('pesan WA rincian: total, tanpa isian tersisa', /1\.488\.000/.test(teks) && !/[{}]|undefined/.test(teks) && /Crown 1x/.test(teks), teks);
  cek('pesan jasa tidak terlihat Admin di Log WA', !JSON.stringify(P('wa.data', {}, TA).data).includes('1.488.000'));
  let js = P('jasa.saya', {}, DA).data; cek('dokter melihat rincian miliknya', js.jasa.total === 1488000 && js.jasa.status === 'dikirim' && js.jasa.baris.length === 8, js.jasa && js.jasa.baris.length);
  cek('dokter lain tidak melihatnya', P('jasa.saya', { periode: '2027-02', dokter_id: A.id }, DB_).data.jasa === null && kode(P('jasa.jawab', { periode: '2027-02', dokter_id: A.id, sidik: js.jasa.sidik, jawaban: 'setuju' }, DB_)) === 'NOT_FOUND');
  wajib(P('jasa.jawab', { periode: '2027-02', sidik: js.jasa.sidik, jawaban: 'tanya', pesan: 'Crown kok 500 ribu?' }, DA), 'tanya'); cek('pertanyaan dokter terlihat', fee(A.id).langkah === 'tanya' && fee(A.id).kirim.pesan === 'Crown kok 500 ribu?');
  wajib(P('jasa.jawab', { periode: '2027-02', sidik: js.jasa.sidik, jawaban: 'setuju' }, DA), 'setuju'); cek('setelah setuju', fee(A.id).langkah === 'setuju');
  wajib(P('bdh.labSimpan', { tagihan_id: c2, kode: LAB, nominal: 300000 }), 'lab'); f = fee(A.id);
  cek('angka berubah setelah setuju: harus dikirim ulang', f.langkah === 'siap' && f.kirim.berubah && kode(P('bdh.bayarFee', { periode: '2027-02', dokter_id: A.id }, TB_)) === 'VALIDATION');
  wajib(P('bdh.jasaKirim', { periode: '2027-02', dokter_id: A.id }, TB_), 'kirim ulang');
  cek('jawaban atas rincian lama ditolak', kode(P('jasa.jawab', { periode: '2027-02', sidik: js.jasa.sidik, jawaban: 'setuju' }, DA)) === 'VALIDATION');
  js = P('jasa.saya', {}, DA).data; wajib(P('jasa.jawab', { periode: '2027-02', sidik: js.jasa.sidik, jawaban: 'setuju' }, DA), 'setuju lagi');
  const telat = tag(A.id, '2027-02-10', '10:00', [r(KON, 100000)], { status: 'Belum Lunas' });
  const labaAwal = P('bdh.ringkas', { periode: '2027-02' }).data;
  const by = wajib(P('bdh.bayarFee', { periode: '2027-02', dokter_id: A.id, nominal: 1548000, tanggal: '2027-02-25', cara_bayar: 'Transfer' }, TB_), 'bayar');
  cek('dibayar: laba berkurang sebesar jasa', P('bdh.ringkas', { periode: '2027-02' }).data.laba === labaAwal.laba - 1548000);
  cek('tidak bisa dibayar dua kali', kode(P('bdh.bayarFee', { periode: '2027-02', dokter_id: A.id })) === 'VALIDATION');
  cek('biaya lab yang sudah dibayar terkunci', kode(P('bdh.labSimpan', { tagihan_id: c2, kode: LAB, nominal: 1 })) === 'VALIDATION');
  P('bdh.aturanSimpan', { default: 40, gf: 100000, gf_mulai: '2027-01-01', tindakan: [{ id: LAB, persen: 10, pakai_lab: true, bhp: 0 }, { id: TB, persen: 40, bhp: 15000 }] });
  cek('aturan diubah: yang sudah dibayar tidak ikut berubah', fee(A.id).fee === 1548000 && P('jasa.saya', {}, DA).data.jasa.total === 1548000 && P('jasa.saya', {}, DA).data.jasa.status === 'dibayar');
  // lunas belakangan masuk bulan berikutnya, sekali saja
  jam('2027-03-10 12:00'); lunasi(telat, '2027-03-09');
  cek('lunas setelah dibayar: masuk Maret, Februari tetap', fee(A.id, '2027-03').biaya === 40000 && fee(A.id, '2027-03').baris[0].susulan === true && fee(A.id).fee === 1548000, fee(A.id, '2027-03'));
  wajib(P('bdh.bayarFee', { periode: '2027-03', dokter_id: A.id }), 'bayar maret'); jam('2027-04-10 12:00');
  cek('sudah dibayar di Maret: tidak muncul lagi di April', fee(A.id, '2027-04').fee === 0);
  cek('membatalkan Februari ditolak selama Maret sudah dibayar', kode(P('bdh.gajiBatal', { id: by.id })) === 'VALIDATION');
  wajib(P('bdh.gajiBatal', { id: fee(A.id, '2027-03').bayar_id }), 'batal maret'); wajib(P('bdh.gajiBatal', { id: by.id }), 'batal feb');
  cek('setelah dibatalkan bisa dihitung ulang tanpa hilang', fee(A.id).baris.length === 9 && !fee(A.id).dibayar, fee(A.id).baris.length);
  wajib(P('bdh.aturanSimpan', { default: 40, gf: 100000, gf_mulai: '2027-01-01', tindakan: [{ id: LAB, persen: 60, pakai_lab: true, bhp: 0 }, { id: TB, persen: 40, bhp: 0 }] }), 'aturan');

  // ---- F24.5 GF dan dokter pengganti (Juni 2027). Dokter C dan D praktik Selasa: C kedua shift, D malam saja
  jam('2027-05-30 08:00');
  const C = tim('dokter', { nama: 'Citra' + k, gelar: 'drg.', jadwal_praktik: { sel: 'S12' } }, 'citra' + k, 'dokter'), D = tim('dokter', { nama: 'Dodi' + k, gelar: 'drg.', jadwal_praktik: { sel: 'S2', rab: 'S1' } }, 'dodi' + k, 'dokter');
  jam('2027-06-01 23:59'); const J = '2027-06', sh = (d, t) => (P('bdh.shift', { periode: J }, t).data.dokter.find(x => x.dokter_id === d) || { shift: [] }).shift, pagi = `SHF-2027-06-01-S1-${C.id}`, malam = `SHF-2027-06-01-S2-${C.id}`;
  cek('dua shift tanpa pasien: GF 2 × 100.000', fee(C.id, J).gf === 200000 && fee(C.id, J).gf_shift === 2, fee(C.id, J));
  const g1 = tag(C.id, '2027-06-01', '10:00', [r(KON, 60000)]); cek('satu konsultasi pagi: GF pagi 76.000, malam tetap 100.000', fee(C.id, J).biaya === 24000 && fee(C.id, J).gf === 176000);
  const g2 = tag(C.id, '2027-06-01', '19:00', [r(KON, 500000)]); cek('malam sudah lewat batas: GF 0, kelebihan tidak mengurangi GF pagi', fee(C.id, J).gf === 76000 && fee(C.id, J).fee === 300000, fee(C.id, J));
  ubah('Tagihan', g2, { status: 'Belum Lunas' }); f = fee(C.id, J); cek('belum lunas tetap diperhitungkan untuk GF, tidak dibayar dobel', f.gf === 76000 && f.biaya === 24000, f); ubah('Tagihan', g2, { status: 'Lunas' });
  const s1 = p => P('bdh.shiftSimpan', p);
  cek('pengganti wajib dipilih dan bukan dirinya sendiri', kode(s1({ id: pagi, status: 'ganti' })) === 'VALIDATION' && kode(s1({ id: pagi, status: 'ganti', pengganti_id: C.id })) === 'VALIDATION');
  wajib(s1({ id: pagi, status: 'ganti', pengganti_id: D.id, catatan: 'Sakit' }), 'ganti pagi');
  cek('digantikan: jasa dan GF pagi pindah ke pengganti', fee(C.id, J).fee === 200000 && fee(D.id, J).biaya === 24000 && fee(D.id, J).gf === 76000 + 100000, [fee(C.id, J), fee(D.id, J)]);
  cek('layar Per shift menunjukkan pengganti di kedua dokter', sh(C.id).find(x => x.id === pagi).status === 'ganti' && sh(D.id).some(x => x.id === pagi && x.pengganti && x.gf === 76000));
  tag(D.id, '2027-06-01', '11:00', [r(KON, 100000)]); cek('pasien atas nama pengganti ikut shift yang digantikan', fee(D.id, J).biaya === 64000 && fee(D.id, J).gf === 36000 + 100000, fee(D.id, J));
  wajib(s1({ id: malam, status: 'ganti', pengganti_id: D.id }), 'ganti malam'); f = fee(D.id, J);
  cek('pengganti yang sudah praktik di jam sama: satu GF saja, tindakan pindah', f.biaya === 264000 && f.gf === 36000 && fee(C.id, J).fee === 0, f);
  wajib(s1({ id: malam, status: 'praktik' }), 'balik'); wajib(s1({ id: pagi, status: 'kosong' }), 'kosong'); cek('tidak ada yang praktik: GF 0, jasa pasien tetap', fee(C.id, J).gf === 0 && fee(C.id, J).biaya === 224000, fee(C.id, J));
  wajib(s1({ id: pagi, status: 'praktik' }), 'balik');
  cek('shift tambahan yang bentrok atau di masa depan ditolak', kode(s1({ status: 'tambah', tanggal: '2027-06-01', shift: 'S1', dokter_id: C.id })) === 'VALIDATION' && kode(s1({ status: 'tambah', tanggal: '2027-06-02', shift: 'S1', dokter_id: C.id })) === 'VALIDATION');
  jam('2027-06-02 15:00'); cek('shift berikutnya belum selesai belum diberi GF; yang selesai diberi', sh(D.id).filter(x => x.tanggal === '2027-06-02').every(x => x.lewat && x.gf === 100000));
  jam('2027-06-02 10:00'); cek('shift yang sedang berjalan belum dihitung GF', sh(D.id).filter(x => x.tanggal === '2027-06-02').every(x => !x.lewat && x.gf === 0));
  jam('2027-06-03 08:00'); wajib(s1({ status: 'tambah', tanggal: '2027-06-02', shift: 'S2', dokter_id: C.id }), 'tambah'); cek('shift tambahan dapat GF', fee(C.id, J).gf === 176000);
  const tb = sh(C.id).find(x => x.tanggal === '2027-06-02'); wajib(s1({ id: tb.id, status: 'hapus' }), 'hapus'); cek('shift tambahan bisa dihapus', fee(C.id, J).gf === 76000);
  cek('GF sebelum tanggal mulai tidak dihitung', (wajib(P('bdh.aturanSimpan', { default: 40, gf: 100000, gf_mulai: '2027-07-01', tindakan: [] }), 'a'), fee(C.id, J).gf === 0)); wajib(P('bdh.aturanSimpan', { default: 40, gf: 100000, gf_mulai: '2027-01-01', tindakan: [] }), 'a');
  // jadwal praktik diubah: shift yang lampau tetap
  const dc = P('tim.list').data.dokter.find(x => x.id === C.id); wajib(P('tim.simpan', { tipe: 'dokter', data: Object.assign({}, dc, { jadwal_praktik: { jum: 'S1' } }) }), 'ubah jadwal'); jam('2027-06-09 08:00');
  cek('jadwal praktik diubah: shift lampau tetap, yang baru ikut jadwal baru', sh(C.id).filter(x => x.tanggal === '2027-06-01').length === 2 && sh(C.id).some(x => x.tanggal === '2027-06-04') && !sh(C.id).some(x => x.tanggal === '2027-06-08'), sh(C.id).map(x => x.tanggal));
  wajib(P('bdh.bayarFee', { periode: J, dokter_id: C.id }), 'bayar C'); cek('shift yang sudah dibayar tidak bisa diubah', kode(s1({ id: pagi, status: 'kosong' })) === 'VALIDATION');
  jam('2027-07-01 08:00'); f = fee(C.id, '2027-07'); cek('shift setelah hari pembayaran masuk bulan berikutnya', f.gf === 300000 && f.baris.length === 0, f);

  // ---- F24.2 rekam medis
  const rm = wajib(P('rm.simpan', { data: { pasien_id: ps, jenis: 'Baru', diagnosa: 'Karies', tindakan_kode: [TB, LAB], rincian_tindakan: [{ id: TB, harga: 200000, qty: 3 }, { id: LAB, harga: 1800000, qty: 1, lab: 450000 }] } }, DA), 'rm');
  let t = semua('Tagihan', x => x.id === rm.tagihan_id)[0]; cek('RM: jumlah × harga masuk tagihan (3 × 200.000 + 1.800.000)', Number(t.total) === 2400000 && JSON.parse(t.lab)[LAB].n === 450000, t);
  cek('jumlah 0 atau pecahan ditolak', [0, 1.5, 100].every(q => kode(P('rm.simpan', { data: { pasien_id: ps, jenis: 'Baru', diagnosa: 'x', tindakan_kode: [TB], rincian_tindakan: [{ id: TB, harga: 1, qty: q }] } }, DA)) === 'VALIDATION'));
  const det = tk => JSON.stringify(P('rm.list', { pasien_id: ps }, tk).data || ''); cek('biaya lab tidak terkirim ke Admin, Perawat, dokter lain, Bendahara lewat rekam medis', [TA, TPr, DB_].every(x => !det(x).includes('450000')) && det(DA).includes('450000') && det(T).includes('450000'));
  cek('biaya lab tidak ikut ke layar Kasir Admin', !JSON.stringify([P('kasir.list', {}, TA).data, P('kasir.detail', { id: rm.tagihan_id }, TA).data || '']).includes('450000'));
  wajib(P('bdh.labSimpan', { tagihan_id: rm.tagihan_id, kode: LAB, nominal: 475000 }, TB_), 'lab bendahara');
  P('rm.simpan', { data: { id: rm.id, pasien_id: ps, jenis: 'Baru', diagnosa: 'Karies', tindakan_kode: [TB, LAB], rincian_tindakan: [{ id: TB, harga: 200000 }, { id: LAB, harga: 1800000, lab: 1000 }] } }, DA);
  t = semua('Tagihan', x => x.id === rm.tagihan_id)[0]; cek('angka lab dari Bendahara tidak tertimpa dokter; layar lama tanpa jumlah tidak mengembalikan ke 1', JSON.parse(t.lab)[LAB].n === 475000 && Number(t.total) === 2400000, t);

  // ---- F24.1 uang kas
  const k1 = wajib(P('kas.simpan', { data: { arah: 'keluar', keperluan: 'Beli galon', nominal: 20000, kategori: 'Operasional' } }, TA), 'kas'), k2 = wajib(P('kas.simpan', { data: { arah: 'masuk', keperluan: 'Jual sikat', nominal: 25000, kategori: 'Penjualan produk' } }, TA), 'kas');
  let ks = P('kas.list', {}, TA).data; cek('Admin melihat catatannya, tanpa total', ks.items.filter(x => [k1.id, k2.id].includes(x.id)).length === 2 && !('total' in ks) && !JSON.stringify(ks).includes('"laba"'));
  cek('Admin lain tidak melihat dan tidak bisa mengubah', !P('kas.list', {}, TA2).data.items.some(x => x.id === k1.id) && kode(P('kas.simpan', { data: { id: k1.id, arah: 'keluar', keperluan: 'x', nominal: 1, kategori: 'x' } }, TA2)) === 'NOT_FOUND' && kode(P('kas.hapus', { id: k1.id, arah: 'keluar' }, TA2)) === 'NOT_FOUND');
  const rg = P('bdh.ringkas', { periode: '2027-07' }).data; cek('uang kas masuk laporan Owner', rg.pengeluaran >= 20000 && rg.pemasukan_lain >= 25000);
  cek('Bendahara melihat pencatatnya', P('bdh.pengeluaran', { periode: '2027-07' }, TB_).data.items.some(x => x.id === k1.id && x.kas === 'Sari'), P('bdh.pengeluaran', { periode: '2027-07' }, TB_).data.items);
  wajib(P('kas.simpan', { data: { id: k1.id, arah: 'keluar', keperluan: 'Beli 2 galon', nominal: 40000, kategori: 'Operasional' } }, TA), 'ubah');
  jam('2027-07-02 08:00'); cek('besoknya terkunci untuk Admin, terbuka untuk Owner', kode(P('kas.simpan', { data: { id: k1.id, arah: 'keluar', keperluan: 'x', nominal: 1, kategori: 'x' } }, TA)) === 'FORBIDDEN' && kode(P('kas.hapus', { id: k1.id, arah: 'keluar' }, TA)) === 'FORBIDDEN' && P('kas.hapus', { id: k1.id, arah: 'keluar' }).ok);
  cek('masa depan, nominal 0, dan keperluan kosong ditolak', [{ tanggal: '2027-07-03' }, { nominal: 0 }, { keperluan: '' }].every(x => kode(P('kas.simpan', { data: Object.assign({ arah: 'keluar', keperluan: 'a', nominal: 1, kategori: 'b' }, x) }, TA)) === 'VALIDATION'));

  // ---- F24.7 gaji
  const pg_ = P('bdh.gaji', { periode: '2027-07' }).data.pegawai.find(x => x.nama === 'Rina').pegawai_id, laba0 = P('bdh.ringkas', { periode: '2027-07' }).data.laba;
  const gj = wajib(P('bdh.gajiSimpan', { periode: '2027-07', pegawai_id: pg_, nominal: 2500000 }, TB_), 'gaji'); cek('gaji baru: Belum dibayar, laba tidak berubah', P('bdh.gaji', { periode: '2027-07' }).data.belum.n === 2500000 && P('bdh.ringkas', { periode: '2027-07' }).data.laba === laba0);
  wajib(P('bdh.gajiBayar', { id: gj.id, cara_bayar: 'Tunai', tanggal: '2027-07-01' }, TB_), 'bayar'); cek('dibayar: laba berkurang, angka terkunci', P('bdh.ringkas', { periode: '2027-07' }).data.laba === laba0 - 2500000 && kode(P('bdh.gajiSimpan', { periode: '2027-07', pegawai_id: pg_, nominal: 1 })) === 'VALIDATION' && kode(P('bdh.gajiBayar', { id: gj.id })) === 'VALIDATION');
  wajib(P('bdh.gajiBatal', { id: gj.id }), 'batal'); cek('dibatalkan: kembali Belum dibayar dengan angka yang sama', P('bdh.gaji', { periode: '2027-07' }).data.belum.n === 2500000); P('bdh.gajiSimpan', { periode: '2027-07', pegawai_id: pg_, nominal: 0 });

  // ---- F24.8 hak akses
  const uang = ['bdh.ringkas', 'bdh.fee', 'bdh.shift', 'bdh.shiftSimpan', 'bdh.lab', 'bdh.labSimpan', 'bdh.jasaKirim', 'bdh.bayarFee', 'bdh.gaji', 'bdh.gajiSimpan', 'bdh.gajiBayar', 'bdh.gajiBatal', 'bdh.aturan', 'bdh.aturanSimpan', 'bdh.pengeluaran', 'bdh.pemasukan'];
  cek('Admin, Dokter, Perawat ditolak di semua menu keuangan', [TA, DA, TPr].every(x => uang.every(a => kode(P(a, {}, x)) === 'FORBIDDEN')));
  cek('Uang Kas ditolak untuk Dokter, Perawat; Jasa Saya ditolak untuk Admin, Perawat, Bendahara', [DA, TPr].every(x => ['kas.list', 'kas.simpan', 'kas.hapus'].every(a => kode(P(a, {}, x)) === 'FORBIDDEN')) && [TA, TPr, TB_].every(x => ['jasa.saya', 'jasa.jawab'].every(a => kode(P(a, {}, x)) === 'FORBIDDEN')));
  [A, B, C, D].forEach(x => { const d = P('tim.list').data.dokter.find(y => y.id === x.id); P('tim.simpan', { tipe: 'dokter', data: Object.assign({}, d, { jadwal_praktik: {}, status: 'Nonaktif' }) }); });
}

function dataLama() {
  console.log('\n# Data dari v2.6.0'); jam('2027-02-25 22:00');
  const L = tim('dokter', { nama: 'Lama', gelar: 'drg.' }, 'lama', 'dokter');
  isi('Tagihan', [{ id: 'TGH-L1', pasien_id: 'x', dokter_id: L.id, tanggal: '2026-12-05', rincian: JSON.stringify([{ id: KON, nama: 'Konsul', harga: 100000 }]), subtotal: 100000, diskon: 0, total: 100000, status: 'Lunas', dibuat: '2026-12-05 10:00:00' }]);
  isi('Gaji_Bayar', [{ id: 'GJI-L1', periode: '2026-12', tipe: 'dokter', penerima_id: L.id, nama: 'drg. Lama', nominal: 40000, rincian: JSON.stringify([{ tindakan: 'Konsul', harga: 100000, lab: 0, persen: 40, fee: 40000 }]), tanggal: '2026-12-28' }, { id: 'GJI-L2', periode: '2026-12', tipe: 'pegawai', penerima_id: 'PGW-L', nama: 'Staf Lama', nominal: 700000, tanggal: '2026-12-28' }]);
  const o = P('bdh.fee', { periode: '2026-12' }).data.dokter.find(x => x.dokter_id === L.id); cek('jasa yang dibayar di versi lama tetap dibayar, angkanya sama', o.dibayar && o.fee === 40000 && o.baris.length === 1);
  cek('tidak ditagihkan lagi di bulan berikutnya', !P('bdh.fee', { periode: '2027-01' }).data.dokter.some(x => x.dokter_id === L.id));
  const r = P('bdh.ringkas', { periode: '2026-12' }).data; cek('laba bulan lama tidak berubah', r.gaji_pegawai === 700000 && r.sharing_dokter === 40000);
  cek('gaji lama tetap Sudah dibayar', P('bdh.gaji', { periode: '2026-12' }).data.sudah.n === 700000);
  ubah('Pengaturan', 'bdh_fee_tindakan', {}); const at = P('bdh.aturan').data.tindakan; cek('aturan terbaca', at.length > 5);
}
const pindah = ke => { const x = P('db.status').data.tabel.map(t => P('db.salin', { tujuan: ke, tabel: t })).find(r => !r.ok); if (x) throw new Error(JSON.stringify(x.error)); wajib(P('db.pindah', { tujuan: ke }), 'pindah'); };
semuaPoin('Mode Spreadsheet', 1); try { dataLama(); } catch (e) { cek('data lama', false, e.message); }
if (!pg) console.log('\nPostgreSQL lokal tidak ada, bagian Supabase dilewati.');
else {
  wajib(P('db.hubungkan', { url: 'https://abc.supabase.co/', key: pg.KEY }), 'hubungkan'); const q = pg.psql(P('db.sql').data.sql); if (!q.ok) throw new Error(q.err); wajib(P('db.uji'), 'uji'); pindah('supabase');
  // keadaan database v2.6.0: tabel dan kolom baru belum ada
  pg.psql('drop table "Shift_Jasa"; drop table "Jasa_Kirim"; alter table "Tagihan" drop column lab, drop column jasa_id; alter table "Gaji_Bayar" drop column status, drop column cara_bayar, drop column sampai; alter table "Pengeluaran" drop column oleh_id, drop column dibuat;');
  S.props.SKEMA_VERSI = '2.6.0'; S.jalankan('bersihkanCache'); P('dash.data');
  cek('naik versi di Supabase: tabel dan kolom baru dibuat sendiri, tanpa SQL ulang', pg.psql("select count(*) from information_schema.columns where (table_name='Tagihan' and column_name in ('lab','jasa_id')) or (table_name='Gaji_Bayar' and column_name in ('status','sampai')) or (table_name in ('Shift_Jasa','Jasa_Kirim') and column_name='id')").out === '6');
  semuaPoin('Mode Supabase', 2); pindah('sheets'); semuaPoin('Mode Spreadsheet setelah kembali', 3);
}
console.log('\n' + (gagal ? '✗' : '✓') + ' ' + lulus + ' lulus, ' + gagal + ' gagal'); process.exitCode = gagal ? 1 : 0;
