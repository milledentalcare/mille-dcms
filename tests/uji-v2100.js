/* Uji v2.10.0 (PRD F27): beranda dokter, ulang tahun, kembali satu langkah, kecepatan (catatan ditambah tanpa dimuat, penyegaran terarah, cermin di luar kunci).
 * Spreadsheet, Supabase, lalu kembali. Jalankan: node tests/uji-v2100.js (bagian Supabase butuh PostgreSQL lokal) */
const { buatSimulator } = require('./sim-gas'), pg = require('./pg-lokal').mulai(), vm = require('vm');
let lulus = 0, gagal = 0;
const cek = (n, b, d) => { if (b) { lulus++; console.log('  ✓ ' + n); } else { gagal++; console.log('  ✗ ' + n, d === undefined ? '' : JSON.stringify(d).slice(0, 900)); } };
process.on('exit', () => pg && pg.berhenti());
let catat = '', sandi = '', rpc = [], sela = null;
const S = buatSimulator({ diam: true, fetch: (u, o) => { if (!u.includes('supabase.co')) return null; const a = JSON.parse(o.payload || '{}'), n = u.split('/rpc/')[1]; rpc.push({ n, t: a.p_tabel || Object.keys(a.p_data || {}) }); const r = pg.fetch(u, o); if (sela && n === 'mdcms_baca') { const f = sela; sela = null; f(); } return r; }, log: s => { catat += '\n' + s; const m = catat.match(/Username : owner\s+[\s\S]*?Sandi\s+: (\S+)/); if (m) sandi = m[1]; } });
let kini = 0; S.ctx.__jam = () => kini;
vm.runInContext('Date = (function (D) { function X() { return arguments.length ? new (Function.prototype.bind.apply(D, [null].concat([].slice.call(arguments))))() : new D(__jam()); } X.prototype = D.prototype; X.now = function () { return __jam(); }; X.UTC = D.UTC; X.parse = D.parse; return X; })(Date);', S.ctx);
const jam = t => { kini = new Date(t.replace(' ', 'T') + ':00+07:00').getTime(); Object.keys(S.cache).forEach(k => { if (/^r_/.test(k)) delete S.cache[k]; }); }; jam('2027-05-03 08:00');
S.jalankan('setupAppEnvironment');
const tok = {}, T = 'owner';
const P = (a, p, t) => { t = t || T; let r = S.post(a, p || {}, tok[t]); if (!r.ok && /AUTH|SESSION|EXPIRED/.test(r.error.code)) { tok[t] = S.post('auth.login', { username: t, password: t === T ? sandi : 'Rahasia123' }).data.token; r = S.post(a, p || {}, tok[t]); } if (r.tokenBaru) tok[t] = r.tokenBaru; return r; };
const wajib = (r, n) => { if (!r.ok) throw new Error(n + ': ' + JSON.stringify(r.error)); return r.data; }, kode = r => r.ok ? 'OK' : r.error.code;
S.ctx.DB_UJI = vm.runInContext('(function (t) { return DB.all(t); })', S.ctx);
const dalam = fn => { S.ctx.__tes = fn; return S.jalankan('__tes'); };
const semua = (tab, f) => dalam(() => JSON.parse(JSON.stringify(S.ctx.DB_UJI(tab)))).filter(f || (() => true));
const tulis = (cara, tab, a, b) => dalam(() => { S.ctx.__arg = [tab, a, b]; return vm.runInContext('kunci_(function () { DB.' + cara + '.apply(DB, __arg); })', S.ctx); });
const tim = (tipe, data, u, peran) => { const r = wajib(P('tim.simpan', { tipe, data, akun: { username: u, peran, sandi: 'Rahasia123' } }), u); return { id: r.id, u }; };
const A = tim('dokter', { nama: 'Andi', gelar: 'drg.', tgl_lahir: '1990-06-10' }, 'andi', 'dokter'), B = tim('dokter', { nama: 'Bela', gelar: 'drg.' }, 'bela', 'dokter');
const AD = tim('pegawai', { nama: 'Sari', jabatan: 'Admin', tgl_lahir: '1991-06-10' }, 'sari', 'admin').u, BD = tim('pegawai', { nama: 'Sinta', jabatan: 'Bendahara', tgl_lahir: '1992-06-10' }, 'sinta', 'bendahara').u, PR = tim('pegawai', { nama: 'Rina', jabatan: 'Perawat', tgl_lahir: '1993-06-10' }, 'rina', 'perawat').u;
const TDK = semua('Master_Tindakan')[0].id;
let urut = 0, nj = 0;
const pasien = n => wajib(P('pasien.simpan', { abaikanDuplikat: true, data: { nama: n, wa: '08124440' + String(1000 + urut++), tgl_lahir: '1980-06-1' + (urut % 2 ? 0 : 1) } }), 'pasien').id;
const jadwal = (p, d, t) => { nj++; return wajib(P('jadwal.simpan', { data: { pasien_id: p, dokter_id: d, tanggal: t, jam: ('0' + (9 + Math.floor(nj % 24 / 2))).slice(-2) + (nj % 2 ? ':30' : ':00'), durasi: 30, jenis: 'Konsultasi' } }), 'jadwal').id; };
const st = (id, s, w) => P('jadwal.status', { id, status: s }, w), mundur = (id, dari, w) => P('jadwal.mundur', { id, dari }, w), stKini = id => semua('Jadwal', j => j.id === id)[0];
const auditBaris = () => semua('Audit_Log');

function putaran(mode, tgl) {
  const sb = mode === 'Supabase'; console.log('\n# ' + mode + ': kembali satu langkah'); jam(tgl + ' 08:00'); S.jalankan('bersihkanCache');
  const p1 = pasien('Citra ' + mode), p2 = pasien('Dimas ' + mode), j1 = jadwal(p1, A.id, tgl), j2 = jadwal(p2, B.id, tgl);
  cek('Terjadwal tidak bisa mundur', kode(mundur(j1, 'Terjadwal')) === 'ALUR'); wajib(st(j1, 'Hadir', PR), 'hadir');
  cek('Perawat, Bendahara, dan dokter lain ditolak', [PR, BD, 'bela'].every(w => kode(mundur(j1, 'Hadir', w)) === 'FORBIDDEN') && stKini(j1).status === 'Hadir');
  for (const [w, nama] of [[AD, 'Sari'], ['andi', 'Andi'], [T, '']]) {
    if (stKini(j1).status === 'Terjadwal') wajib(st(j1, 'Hadir', w), 'hadir'); wajib(st(j1, 'Sedang Tindakan', w), 'tindakan');
    cek((w === T ? 'Owner' : nama) + ': Sedang Tindakan ke Hadir, lalu ke Terjadwal', kode(mundur(j1, 'Sedang Tindakan', w)) === 'OK' && stKini(j1).status === 'Hadir' && kode(mundur(j1, 'Hadir', w)) === 'OK' && stKini(j1).status === 'Terjadwal');
    const a = auditBaris().filter(x => x.data_id === j1 && /dikembalikan/.test(x.ringkas)).pop(); cek('siapa yang mengembalikan tercatat', a && a.ringkas === 'Hadir → Terjadwal (dikembalikan)' && a.pengguna.includes(nama) && stKini(j1).status_oleh.includes(nama), a);
  }
  wajib(st(j1, 'Hadir', AD), 'h'); wajib(st(j1, 'Sedang Tindakan', 'andi'), 's');
  cek('tertekan dua kali hanya mundur satu langkah', kode(mundur(j1, 'Sedang Tindakan', 'andi')) === 'OK' && kode(mundur(j1, 'Sedang Tindakan', 'andi')) === 'BERUBAH' && stKini(j1).status === 'Hadir');
  cek('jalan biasa tetap tidak bisa mundur', kode(st(j1, 'Terjadwal', T)) === 'ALUR'); wajib(st(j1, 'Sedang Tindakan', 'andi'), 's');
  const di = () => wajib(P('jadwal.list', { tgl }), 'l').items.find(x => x.id === j1), CC = S.ctx.CC || vm.runInContext('CC', S.ctx);
  cek('layar: bisa dikembalikan sebelum rekam medis', CC.mundurJadwal(di(), 'admin', '') === 'Hadir' && CC.mundurJadwal(di(), 'dokter', A.id) === 'Hadir' && !CC.mundurJadwal(di(), 'dokter', B.id) && !CC.mundurJadwal(di(), 'perawat', '') && !CC.mundurJadwal(di(), 'bendahara', ''));
  wajib(P('rm.simpan', { data: { pasien_id: p1, jenis: 'Baru', diagnosa: 'Karies', jadwal_id: j1, tindakan_kode: [TDK], ke_kasir: false } }, 'andi'), 'rm');
  const s1 = stKini(j1).status; if (s1 !== 'Sedang Tindakan') tulis('update', 'Jadwal', j1, { status: 'Sedang Tindakan' });
  cek('terkunci setelah rekam medis tersimpan, siapa pun', [T, AD, 'andi'].every(w => kode(mundur(j1, 'Sedang Tindakan', w)) === 'TERKUNCI') && di().terkunci === true && !CC.mundurJadwal(di(), 'owner', ''));
  tulis('update', 'Jadwal', j1, { status: 'Menunggu Kasir' }); cek('Menunggu Kasir dan Selesai tidak bisa mundur', kode(mundur(j1, 'Menunggu Kasir')) === 'ALUR' && (tulis('update', 'Jadwal', j1, { status: 'Selesai' }), kode(mundur(j1, 'Selesai')) === 'ALUR'));

  console.log('\n# ' + mode + ': beranda');
  const b = w => wajib(P('dash.beranda', {}, w), 'beranda'), da = b('andi');
  cek('dokter: hanya pasiennya sendiri hari ini', da.pasien.length === 1 && da.pasien[0].id === j1 && b('bela').pasien.map(x => x.id).join() === j2);
  cek('dokter: tanpa total pasien, pasien baru, uang (grafik miliknya sendiri sejak v2.11.0)', Object.keys(da).sort().join() === 'grafik,hari,pasien,ultah', Object.keys(da));
  cek('peran lain: isi Overview sama persis seperti sebelumnya', [T, AD, BD, PR].every(w => { const x = b(w); return x.stat && x.tren && !x.pasien && JSON.stringify(x) === JSON.stringify(wajib(P('dash.data', {}, w), 'd')); }));

  console.log('\n# ' + mode + ': ulang tahun');
  const thn = tgl.slice(0, 4), nm = u => u ? u.tim.map(x => x.nama + (x.saya ? '*' : '')).join() : '';
  jam(thn + '-06-02 09:00'); cek('8 hari sebelumnya belum tampil', !nm(b('bela').ultah));
  jam(thn + '-06-03 09:00'); cek('7 hari sebelumnya tampil untuk semua peran, tanpa umur', ['bela', T].every(w => b(w).ultah.tim.length === 4 && b(w).ultah.tim.every(x => x.lagi === 7)) && !/199\d/.test(JSON.stringify(b('bela').ultah.tim)));
  cek('yang berulang tahun tidak melihat kartunya sendiri sebelum harinya', ['andi', AD, BD, PR].every(w => { const t = b(w).ultah.tim; return t.length === 3 && !t.some(x => x.saya); }));
  cek('pasien hanya untuk Admin dan Owner', [T, AD].every(w => Array.isArray(b(w).ultah.pasien)) && ['andi', BD, PR].every(w => !('pasien' in b(w).ultah)));
  jam(thn + '-06-10 09:00'); cek('di harinya: dokter, Admin, Bendahara, dan Perawat mendapat namanya sendiri', [['andi', 'Andi'], [AD, 'Sari'], [BD, 'Sinta'], [PR, 'Rina']].every(([w, n]) => { const t = b(w).ultah.tim.filter(x => x.saya); return t.length === 1 && t[0].nama.includes(n); }));
  cek('pasien ulang tahun terhitung, tidak ada WhatsApp terkirim sendiri', b(AD).ultah.pasien.length > 0 && semua('Log_WA').filter(x => /^ul:/.test(x.ref_id)).length === 0);

  console.log('\n# ' + mode + ': catatan aktivitas ditambah tanpa dimuat'); jam(tgl + ' 12:00');
  const a0 = auditBaris(), n0 = a0.length; wajib(st(j2, 'Hadir', AD), 'x'); S.jalankan('pemicuHangat'); rpc = []; const k0 = Object.keys(S.cache).filter(k => /^t_Audit_Log/.test(k)).length;
  let bacaAudit = 0; const C = S.ctx.CacheService.getScriptCache(), g = C.get, ga = C.getAll; C.get = k => { if (/^t_Audit_Log/.test(k)) bacaAudit++; return g(k); }; C.getAll = ks => { bacaAudit += [].concat(ks).filter(k => /^t_Audit_Log/.test(k)).length; return ga(ks); };
  wajib(st(j2, 'Sedang Tindakan', AD), 'y'); C.get = g; C.getAll = ga;
  cek('simpan tidak membaca catatan aktivitas sama sekali', bacaAudit === 0 && !rpc.some(x => x.n === 'mdcms_baca' && x.t.includes('Audit_Log')), { bacaAudit, rpc });
  const a1 = auditBaris(); cek('catatan lama utuh, yang baru bertambah di akhir', a1.length === n0 + 2 && JSON.stringify(a1.slice(0, n0)) === JSON.stringify(a0) && a1[n0 + 1].ringkas === 'Hadir → Sedang Tindakan', a1.slice(n0 - 1));
  cek('tampil di menu Log', wajib(P('audit.list', {}), 'log').items.some(x => x.id === a1[n0 + 1].id));
  if (sb) {
    S.cache.akhir_Audit_Log = undefined; delete S.cache.akhir_Audit_Log; wajib(mundur(j2, 'Sedang Tindakan', AD), 'z'); cek('nomor baris hilang dari cache: dihitung ulang', auditBaris().length === n0 + 3);
    C.put('akhir_Audit_Log', '1', 21600); wajib(st(j2, 'Sedang Tindakan', AD), 'z2'); const a2 = auditBaris();
    cek('nomor baris salah: ditolak database, diulang, tidak ada yang tertimpa', a2.length === n0 + 4 && JSON.stringify(a2.slice(0, n0)) === JSON.stringify(a0) && new Set(a2.map(x => x.id)).size === a2.length && stKini(j2).status === 'Sedang Tindakan', a2.length - n0);
    cek('baris di database berurutan tanpa nomor ganda', pg.psql('select count(*) = count(distinct _no) from "Audit_Log"').out === 't', pg.psql('select count(*) = count(distinct _no) from "Audit_Log"'));
  }

  console.log('\n# ' + mode + ': satu simpan hanya menyegarkan yang terkait');
  const c = (a, p, w) => P(a, p, w), kena = (a, p, w) => { c(a, p, w); return c(a, p, w).cached === true; };
  ['master.list', 'jadwal.list', 'tim.list', 'dash.beranda', 'audit.list', 'klinik.get'].forEach(a => kena(a, {}));
  const r = wajib2(mundur(j2, 'Sedang Tindakan', AD)); cek('server menyebut tabel yang berubah', Array.isArray(r.tab) && r.tab.slice().sort().join() === 'Audit_Log,Jadwal', r.tab);
  cek('Tim dan Profil Klinik tetap dari cache', c('tim.list', {}).cached === true && c('klinik.get', {}).cached === true);
  const jl = c('jadwal.list', { tgl }); cek('Jadwal, Beranda, dan Log dihitung ulang', !jl.cached && jl.data.items.find(x => x.id === j2).status === 'Hadir' && !c('dash.beranda', {}).cached && !c('audit.list', {}).cached);
  cek('tiap jawaban menyebut tabel yang dibacanya', jl.dep.includes('Jadwal') && jl.dep.includes('Pasien') && !c('tim.list', {}).dep.includes('Jadwal'));
  const gb = S.post('jadwal.status', { id: j2, status: 'Sedang Tindakan', _sesudah: [['jadwal.list', { tgl }]] }, tok[T]); cek('data sesudah simpan langsung terbaru dan menyebut tabelnya', gb.ok && gb.sesudah[0].data.items.find(x => x.id === j2).status === 'Sedang Tindakan' && gb.sesudah[0].dep.includes('Jadwal'), gb.sesudah);
  kena('master.list', {}); const u0 = wajib2(P('klinik.simpan', { data: { jam_operasional: 'Buka ' + mode } })); cek('profil klinik berubah: layar terkait ikut berubah', wajib(P('klinik.get'), 'k').jam_operasional === 'Buka ' + mode || JSON.stringify(P('klinik.get').data).includes('Buka ' + mode), u0.tab);
  kena('dash.beranda', {}, PR); const ps = pasien('Baru ' + mode); cek('pasien baru langsung ada di daftar', wajib(P('pasien.list', { q: 'Baru ' + mode }), 'pl').items.some(x => x.id === ps));
  kena('auth.boot', {}, PR); tulis('update', 'Pengguna', semua('Pengguna', x => x.username === PR)[0].id, { peran: 'admin' }); const bp = P('auth.boot', {}, PR); cek('peran akun diganti: menu langsung ikut', !bp.cached && (!bp.ok || bp.data.me.peran === 'admin')); tulis('update', 'Pengguna', semua('Pengguna', x => x.username === PR)[0].id, { peran: 'perawat' });

  if (sb) {
    console.log('\n# ' + mode + ': salinan ke Spreadsheet'); const L = S.ctx.LockService.getScriptLock(), isi = t => JSON.stringify(S.sheets[t].data.slice(1).filter(x => x[0]).map(x => x[S.sheets[t].data[0].indexOf('status')]));
    S.jalankan('cerminkanSupabase_'); const sama = () => JSON.stringify(S.sheets.Jadwal.data.slice(1).filter(x => x[0]).map(x => x[S.sheets.Jadwal.data[0].indexOf('status')])) === JSON.stringify(semua('Jadwal').map(x => x.status)); cek('salinan sama dengan database', sama());
    wajib(mundur(j2, 'Sedang Tindakan', AD), 'm'); let terkunci = null; const tl = S.ctx.LockService.getScriptLock; let pegang = false;
    S.ctx.LockService.getScriptLock = () => { const l = tl(); return Object.assign({}, l, { tryLock: n => { const h = l.tryLock(n); pegang = h; return h; }, waitLock: n => { const h = l.waitLock(n); pegang = true; return h; }, releaseLock: () => { pegang = false; return l.releaseLock(); } }); };
    sela = () => { terkunci = pegang; }; S.jalankan('cerminkanSupabase_'); cek('membaca database tidak memegang kunci simpan', terkunci === false && sama(), terkunci);
    wajib(st(j2, 'Sedang Tindakan', AD), 'm2'); let n = 0; sela = () => { n++; pg.psql("update \"Jadwal\" set status='Hadir' where id='" + j2 + "'"); vm.runInContext("naikkanVersi_(['tab_Jadwal'])", S.ctx); }; S.jalankan('cerminkanSupabase_');
    cek('ada yang menyimpan di tengah penyalinan: salinan lama dibuang dan diulang', n === 1 && (S.jalankan('bersihkanCache'), sama()), isi('Jadwal')); S.ctx.LockService.getScriptLock = tl;
  }
}
const wajib2 = r => { if (!r.ok) throw new Error(JSON.stringify(r.error)); return r; };
const pindah = ke => { const x = P('db.status').data.tabel.map(t => P('db.salin', { tujuan: ke, tabel: t })).find(r => !r.ok); if (x) throw new Error(JSON.stringify(x.error)); wajib(P('db.pindah', { tujuan: ke }), 'pindah'); };
const jaga = (n, f) => { try { f(); } catch (e) { cek(n + ' jalan sampai akhir', false, e.stack); } };
const hapusP = () => semua('Pasien').forEach(x => tulis('update', 'Pasien', x.id, { tgl_lahir: '1980-06-10' }));
jaga('Spreadsheet', () => putaran('Spreadsheet', '2027-05-04'));
if (!pg) console.log('\nPostgreSQL lokal tidak ada, bagian Supabase dilewati.');
else {
  wajib(P('db.hubungkan', { url: 'https://abc.supabase.co/', key: pg.KEY }), 'hubungkan'); const q = pg.psql(P('db.sql').data.sql); if (!q.ok) throw new Error(q.err); wajib(P('db.uji'), 'uji'); pindah('supabase');
  jaga('Supabase', () => putaran('Supabase', '2027-05-05')); pindah('sheets'); jaga('kembali', () => putaran('Spreadsheet setelah kembali', '2027-05-06'));
}
console.log('\n' + (gagal ? '✗' : '✓') + ' ' + lulus + ' lulus, ' + gagal + ' gagal'); process.exitCode = gagal ? 1 : 0;
