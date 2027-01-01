/* Uji ImporPasienLama.gs di mode Spreadsheet dan Supabase. node tests/uji-impor-pasien-lama.js
 * Data di sini karangan. Untuk mencoba CSV asli tanpa menyalinnya ke folder ini: CSV_LAMA=/jalur/berkas.csv node tests/uji-impor-pasien-lama.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const { buatSimulator } = require('./sim-gas'), pg = require('./pg-lokal').mulai();
process.on('exit', () => pg && pg.berhenti());
let ok = 0, gagal = 0; const cek = (n, b, d) => { b ? ok++ : gagal++; console.log((b ? '  ✓ ' : '  ✗ ') + n + (b || d === undefined ? '' : ' → ' + JSON.stringify(d).slice(0, 900))); };
const JUDUL = ['NRM', 'NIK', 'NAMA LENGKAP', 'TEMPAT LAHIR', 'TANGGAL LAHIR', 'Column 6', 'ALAMAT', 'NO WHATSAPP AKTIF', 'EMAIL ADDRESS', '', ''];
const B = (nrm, nik, nama, lahir, jk, wa, alamat) => [nrm, nik, nama, 'Kota', lahir, jk || 'Perempuan', alamat || 'Jl. Uji 1', wa === undefined ? '081200000' + nrm.slice(-3) : wa, '', '', ''];
const DATA = [
  B('25020101', '3200000000000001', ' Uji  Satu ', '7 Agustus 1990'),
  B('25020102', ' -', 'Uji Dua', '18/08/1991', 'Laki-laki', '\u202a+62\u00a0812‑3456‑7890\u202c', '=1+1'),
  B('25020103', '320000000000000', 'Beta Tiga', '31 Februari 1992', undefined, ' -'),
  B('25020104', '3200000000000009', 'Gama Empat', '1 Mei 0986', undefined, '0912'),
  B('25020105', '3200000000000009', 'Delta Lima', '1990', undefined, '8123456789012'),
  B('25020106', '-', 'Siti Kembar Rahayu', '2 Maret 1980', undefined, ''),
  B('26020107', '-', 'Siti Kembar Rahayu', '2 Maret 1980'),
  B('26020108', '-', 'Sudah Terdaftar', '5 Juni 1985'),
  B('26020109', '-', 'Tanpa Lahir', ''),
  B('26020109', '-', 'Nomor Dobel', '6 Juni 1985'),
  B('26020110', '-', 'Bayi Baru', '1 Januari ' + new Date().getFullYear()),
  ['', '', '', '', '', '', '', '', '', '', '']
];
function csv(t) { const out = []; let r = [''], q = false; t = t.replace(/^\ufeff/, ''); for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { r[r.length - 1] += c; i++; } else q = false; } else r[r.length - 1] += c; } else if (c === '"') q = true; else if (c === ',') r.push(''); else if (c === '\n') { out.push(r); r = ['']; } else if (c !== '\r') r[r.length - 1] += c; } if (r.length > 1) out.push(r); return out; }

function uji(mode, asli) {
  console.log('# Mode ' + mode + (asli ? ' (CSV)' : ''));
  const sim = buatSimulator({ diam: true, fetch: (u, o) => u.includes('supabase.co') ? pg.fetch(u, o) : null }), C = sim.ctx;
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../backend/ImporPasienLama.gs'), 'utf8'), C);
  let log = []; C.Logger.log = s => log.push(s);
  const sumber = asli || [JUDUL].concat(DATA), utuh = JSON.stringify(sumber);
  let salinan = null, rusak = false, daftar = null, dibuat = 0; const drive = C.DriveApp.getFileById, buka = C.SpreadsheetApp.openById;
  const akhir = a => { let n = a.length; while (n && (!a[n - 1] || a[n - 1].every(v => v === '' || v === undefined))) n--; return n; };
  C.SpreadsheetApp.flush = () => { };
  const ssDaftar = { getId: () => 'DAFTAR', getUrl: () => 'https://daftar', getSheets: () => [{ clear: () => { daftar = []; }, getMaxRows: () => 1000, insertRowsAfter() { }, setFrozenRows() { }, getRange: () => ({ setNumberFormat() { return this; }, setFontWeight() { return this; }, setValues(v) { if (v.some(r => r.length !== 5)) throw new Error('lebar'); daftar = v; } }) }] };
  C.DriveApp.getFileById = id => id === 'DAFTAR' ? { isTrashed: () => false, moveTo() { } } : id !== 'SS-ID' ? drive(id) : { getId: () => id, moveTo() { }, makeCopy: nama => {
    salinan = { nama, isi: {} }; Object.keys(sim.sheets).forEach(t => salinan.isi[t] = JSON.parse(JSON.stringify(sim.sheets[t].data))); if (rusak) salinan.isi.Pasien.length = 1; return { getId: () => 'SALINAN' }; } };
  C.SpreadsheetApp.openById = id => id === 'SALINAN' ? { getUrl: () => 'https://salinan', getSheetByName: t => ({ getLastRow: () => akhir(salinan.isi[t]) }) } : id === 'DAFTAR' ? ssDaftar :
    id === C.IPL_ID_LAMA ? { getSheetByName: t => t === 'DATA REKAM MEDIS' ? { getDataRange: () => ({ getDisplayValues: () => JSON.parse(JSON.stringify(sumber)) }) } : null } : buka(id);

  sim.jalankan('setupAppEnvironment');
  C.SpreadsheetApp.create = () => { dibuat++; return ssDaftar; };
  const sandi = (log.join('\n').match(/Username : owner\s+.*?Sandi\s+: (\S+)/s) || [])[1];
  let T = sim.post('auth.login', { username: 'owner', password: sandi }).data.token;
  const P = (a, p) => { const r = sim.post(a, p || {}, T); if (r.tokenBaru) T = r.tokenBaru; return r; };
  const ada = P('pasien.simpan', { data: { nama: 'sudah terdaftar', wa: '081277777777', tgl_lahir: '1985-06-05', alamat: 'Alamat Baru' } }).data;
  P('pasien.simpan', { data: { nama: 'Pasien Aplikasi', wa: '081277777778' } });
  if (mode === 'supabase') {
    pg.psql('drop schema if exists mdcms_privat cascade; drop schema public cascade; create schema public; grant usage on schema public to anon, authenticated, service_role;');
    P('db.hubungkan', { url: 'https://abc.supabase.co', key: pg.KEY }); pg.psql(P('db.sql').data.sql); P('db.uji');
    cek('pindah ke Supabase', P('db.pindah', { tujuan: 'supabase' }).data.mode === 'supabase');
  }
  const tabel = Object.keys(C.CC.SKEMA);
  const isi = () => { const h = {}; tabel.forEach(t => { h[t] = mode === 'supabase' ? pg.psql(`select coalesce(jsonb_agg(to_jsonb(x) - '_diubah' order by _no), '[]') from public."${t}" x;`).out : JSON.stringify(C.bacaSheet_(t).rows.filter(r => !r.__kosong)); }); return h; };
  const pas = () => JSON.parse(isi().Pasien), jalan = f => { log = []; try { sim.jalankan(f); return ''; } catch (e) { return e.message; } };
  let a = isi(), e;

  e = jalan('lihatPasienLama'); const lapor = log.join('\n'); if (asli) console.log(lapor);
  cek('uji coba tidak mengubah database', !e && JSON.stringify(isi()) === JSON.stringify(a), e || log);
  cek('Log tidak memuat nama, NIK, atau nomor WA', !sumber.slice(1).some(r => (r[2].trim().length > 4 && lapor.includes(r[2].trim())) || (r[1].length > 9 && lapor.includes(r[1])) || (r[7].length > 9 && lapor.includes(r[7]))));
  rusak = true; e = jalan('imporPasienLama'); rusak = false; cek('cadangan rusak → tidak ada yang masuk', /tidak lengkap/.test(e) && JSON.stringify(isi()) === JSON.stringify(a), e);
  if (mode === 'supabase') { pg.mati = true; e = jalan('imporPasienLama'); pg.mati = false; C.CacheService.getScriptCache().remove('sb_mati'); cek('Supabase mati → tidak ada yang masuk', !!e && JSON.stringify(isi()) === JSON.stringify(a), e); }
  a = isi(); const t0 = Date.now(); e = jalan('imporPasienLama'); const p = pas(), by = n => p.find(x => x.no_rm_lama === n), masuk = p.filter(x => x.no_rm_lama);
  cek('impor selesai dan cocok', !e && /✅ Selesai/.test(log.join('\n')), e || log); console.log('    ' + masuk.length + ' pasien, ' + (Date.now() - t0) + ' ms');
  const b = isi(); cek('tabel lain tidak berubah (kecuali Audit_Log)', tabel.every(t => t === 'Pasien' || t === 'Audit_Log' || a[t] === b[t]));
  cek('pasien yang sudah ada tidak diubah', JSON.parse(a.Pasien).every(x => JSON.stringify(x) === JSON.stringify(p.find(y => y.id === x.id))));
  cek('spreadsheet lama tidak berubah', JSON.stringify(sumber) === utuh);
  cek('no_rm unik dan berurutan', new Set(p.map(x => x.no_rm)).size === p.length && p.every((x, i) => x.no_rm === 'RM-' + String(i + 1).padStart(6, '0')));
  cek('isian sah menurut aplikasi', masuk.every(x => (!x.nik || /^\d{16}$/.test(x.nik)) && (!x.wa || /^628\d+$/.test(x.wa)) && (!x.tgl_lahir || /^(19|20)\d\d-\d\d-\d\d$/.test(x.tgl_lahir)) && /^[LP]$/.test(x.jk) && x.pasien_lama === 'Ya'));
  cek('daftar cek dibuat sekali saja', dibuat === 1 && daftar.length > 1);
  if (asli) {
    const src = sumber.slice(1), cocok = src.every(r => { const x = by(r[0].trim()); return x && x.nama === r[2].replace(/\s+/g, ' ').trim() && (x.jk === 'P') === (r[5] === 'Perempuan'); });
    cek('semua baris CSV masuk dengan NRM, nama, jenis kelamin yang sama', cocok && masuk.length === src.length);
    const s = {}; daftar.slice(1).forEach(d => s[d[3].replace(/(RM-|NRM )\d+/, '…')] = (s[d[3].replace(/(RM-|NRM )\d+/, '…')] || 0) + 1); console.log(s);
  } else {
    cek('nama dirapikan, tanggal & NIK benar', by('25020101').nama === 'Uji Satu' && by('25020101').tgl_lahir === '1990-08-07' && by('25020101').nik === '3200000000000001', by('25020101'));
    cek('dd/mm/yyyy, WA berkarakter aneh, alamat aman dari formula', by('25020102').tgl_lahir === '1991-08-18' && by('25020102').wa === '6281234567890' && by('25020102').jk === 'L' && /=1\+1$/.test(by('25020102').alamat), by('25020102'));
    cek('NIK 15 angka, 31 Februari, WA "-" dikosongkan', !by('25020103').nik && !by('25020103').tgl_lahir && !by('25020103').wa);
    cek('NIK ganda, tahun 0986, WA salah dikosongkan', !by('25020104').nik && !by('25020105').nik && !by('25020104').tgl_lahir && !by('25020104').wa && !by('25020105').tgl_lahir && by('25020105').wa === '628123456789012');
    cek('pasangan mirip masuk terpisah dan ditandai', by('25020106') && by('26020107') && daftar.some(d => d[0] === '26020107' && /25020106/.test(d[3])));
    cek('yang sudah terdaftar tidak digandakan, tetapi tercatat', !by('26020108') && daftar.some(d => d[0] === '26020108' && d[2] === ada.no_rm));
    cek('NRM dobel dilewati dan tercatat', p.filter(x => x.no_rm_lama === '26020109').length === 1 && masuk.length === 9 && daftar.some(d => /dua kali/.test(d[3])));
    cek('NRM tetap tercatat lengkap di daftar cek', daftar.some(d => d[0] === '25020103' && d[4] === '320000000000000'));
  }
  // dipakai di aplikasi
  const x1 = masuk.find(x => x.tgl_lahir && x.nik && x.wa), c = P('pasien.cari', { q: x1.no_rm_lama });
  cek('bisa dicari dengan nomor RM lama', c.ok && c.data.length === 1 && c.data[0].id === x1.id, c);
  cek('halaman reservasi mengenali pasien lama', P('resv.cekPasien', { nama: x1.nama, tgl_lahir: x1.tgl_lahir }).data.cocok === true);
  cek('daftar, profil, overview, WA, kasir terbuka', [['pasien.list', { filter: 'lama' }], ['pasien.get', { id: x1.id }], ['dash.data'], ['wa.data'], ['kasir.list']].every(q => P(q[0], q[1]).ok) && P('pasien.list', { filter: 'lama' }).data.total === masuk.length);
  cek('tidak ada pesan WA yang antre karena impor', P('wa.data').data.antrean.length === 0 && JSON.parse(isi().Log_WA).length === 0);
  const bl = p.length + 1, n1 = P('pasien.simpan', { data: { nama: 'Pasien Sesudah Impor', wa: '081299999999' } }), n2 = P('pasien.simpan', { data: { nama: 'Pasien Berikutnya', wa: '081299999998' } });
  cek('nomor pasien baru lanjut tanpa bentrok', n1.data.no_rm === 'RM-' + String(bl).padStart(6, '0') && n2.data.no_rm === 'RM-' + String(bl + 1).padStart(6, '0'), [n1.data, n2.data]);
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1100);                       // supaya waktu ubah berbeda dari waktu impor
  const ub = P('pasien.simpan', { data: Object.assign({}, x1, { alergi: 'Lateks' }) }); cek('profil hasil impor bisa diubah', ub.ok, ub);
  a = isi(); e = jalan('imporPasienLama'); cek('diulang → tidak ada data ganda', !e && /Tidak ada pasien baru/.test(log.join('\n')) && JSON.stringify(isi()) === JSON.stringify(a), e || log);
  // pembatalan
  e = jalan('batalkanImporPasienLama'); const kata = (log.join('\n').match(/'(BATALKAN [\d-]+)'/) || [])[1]; cek('batal tanpa konfirmasi ditolak', !e && !!kata && JSON.stringify(isi()) === JSON.stringify(a), e || log);
  C.KONFIRMASI_BATAL_IMPOR = kata; e = jalan('batalkanImporPasienLama'); const s = pas();
  cek('batal: hasil impor hilang, yang sudah diubah dan pasien aplikasi tetap', !e && s.length === 5 && s.filter(x => x.no_rm_lama).map(x => x.id).join() === x1.id, e || s);
  if (mode === 'supabase') cek('salinan di Spreadsheet ikut sama, cermin normal', C.bacaSheet_('Pasien').rows.filter(x => !x.__kosong).length === 5 && sim.jalankan('cerminkanSupabase_') === 'ok' && !sim.props.DB_CERMIN_GALAT);
}
const asli = process.env.CSV_LAMA ? csv(fs.readFileSync(process.env.CSV_LAMA, 'utf8')) : null;
uji('sheets', asli); if (pg) uji('supabase', asli); else console.log('PostgreSQL lokal tidak ada, uji Supabase dilewati.');
console.log(`✓ ${ok} lulus, ${gagal} gagal`); process.exit(gagal ? 1 : 0);
