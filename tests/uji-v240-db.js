/* Uji v2.4.0: database Supabase ↔ Google Sheets + pengingat. node tests/uji-v240-db.js */
const { buatSimulator } = require('./sim-gas'), pg = require('./pg-lokal').mulai();
if (!pg) { console.log('PostgreSQL lokal tidak ada, uji Supabase dilewati.'); process.exit(0); }
let ok = 0, gagal = 0; const cek = (n, b, d) => { b ? ok++ : gagal++; console.log((b ? '  ✓ ' : '  ✗ ') + n + (b || d === undefined ? '' : ' → ' + JSON.stringify(d).slice(0, 400))); };
process.on('exit', () => pg.berhenti());
const surel = [], wa = [];
let emailRusak = false;
const sim = buatSimulator({ diam: true, email: m => { if (emailRusak) throw new Error('no permission'); surel.push(m); }, fetch: (u, o) => u.includes('supabase.co') ? pg.fetch(u, o) : u.includes('fonnte.com/send') ? (wa.push(o.payload), { code: 200, body: { status: true } }) : null });
const log = []; sim.ctx.Logger.log = s => log.push(s);
sim.jalankan('setupAppEnvironment');
const sandi = (log.join('\n').match(/Username : owner\s+.*?Sandi\s+: (\S+)/s) || [])[1];
const L = sim.post('auth.login', { username: 'owner', password: sandi }); let T = L.data.token;
const P = (a, p) => { const r = sim.post(a, p || {}, T); if (r.tokenBaru) T = r.tokenBaru; return r; };
sim.jalankan('isiDataContoh');
const aneh = 'O\'Brien "tes" \\ =1+1\nbaris 2 é 😀 ; drop table x';
const psn = P('pasien.simpan', { data: { nama: 'Uji Aneh', wa: '081200000001', alamat: aneh, alergi: "'kutip depan" } }).data.id;
const tabel = P('db.status').data.tabel;
const isiSheet = t => sim.eks ? 0 : JSON.stringify(sim.ctx.bacaSheet_(t).rows.map(r => r.__kosong ? 0 : r));

console.log('# 1. Menghubungkan');
cek('mode awal Spreadsheet', P('db.status').data.mode === 'sheets');
cek('kunci secret ditolak', P('db.hubungkan', { url: 'https://abc.supabase.co', key: 'sb_secret_abcdefghijkl' }).error.fields.key.includes('rahasia'));
cek('service_role lama ditolak', /rahasia/.test(P('db.hubungkan', { url: 'https://abc.supabase.co', key: 'eyJh.' + Buffer.from('{"role":"service_role"}').toString('base64url') + '.x1' }).error.fields.key));
cek('url salah ditolak', !!P('db.hubungkan', { url: 'http://jahat.com', key: pg.KEY }).error.fields.url);
cek('tersambung', P('db.hubungkan', { url: 'https://abc.supabase.co/', key: pg.KEY }).data.siap);
cek('SQL belum dijalankan → pesan jelas', P('db.uji').error.code === 'DB_SQL', P('db.uji'));
const sql = P('db.sql').data.sql;
cek('SQL tidak memuat kunci asli', !sql.includes(sim.props.SUPABASE_KUNCI) && !JSON.stringify(P('db.status').data).includes(sim.props.SUPABASE_KUNCI));
let r = pg.psql(sql); cek('SQL jalan', r.ok, r.err); r = pg.psql(sql); cek('SQL aman diulang', r.ok, r.err);
r = P('db.uji'); cek('sambungan + tabel dibuat', r.ok && r.data.sambung.ok && r.data.sambung.tabel === tabel.length, r);
cek('non-owner ditolak', (() => { const a = P('akun.simpan', { nama: 'Admin Uji', peran: 'admin', username: 'adminuji', sandi: 'rahasia123' }); const l = sim.post('auth.login', { username: 'adminuji', password: 'rahasia123' }); return a.ok && l.ok && sim.post('db.status', {}, l.data.token).error.code === 'FORBIDDEN'; })());

console.log('# 2. Keamanan Supabase');
cek('anon tidak bisa membaca tabel', !pg.psql('select * from public."Pasien";', 'anon').ok);
cek('authenticated tidak bisa membaca tabel', !pg.psql('select * from public."Pasien";', 'authenticated').ok);
cek('anon tidak bisa membuka skema privat', !pg.psql('select * from mdcms_privat.pengaturan;', 'anon').ok);
cek('kunci salah ditolak', /KUNCI_SALAH/.test(pg.psql(`select public.mdcms_baca('salah', array['Pasien']);`, 'anon').err));
cek('authenticated tidak bisa memanggil fungsi', !pg.psql(`select public.mdcms_status('x');`, 'authenticated').ok);
cek('RLS aktif di semua tabel', pg.psql(`select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity;`).out === '0');

console.log('# 3. Pindah ke Supabase');
const sebelum = {}; tabel.forEach(t => sebelum[t] = isiSheet(t));
tabel.forEach(t => { const x = P('db.salin', { tujuan: 'supabase', tabel: t }); if (!x.ok) cek('salin ' + t, false, x); });
P('inv.simpan', { data: { nama: 'Barang sela', stok: 3 } });                       // berubah di antara salin dan pindah
r = P('db.pindah', { tujuan: 'supabase' }); cek('mode Supabase', r.ok && r.data.mode === 'supabase', r);
cek('data sela ikut', pg.psql(`select count(*) from "Inventaris" where nama='Barang sela';`).out === '1');
cek('Sheets tidak dihapus', JSON.parse(isiSheet('Pasien')).length === JSON.parse(sebelum.Pasien).length);
cek('teks aneh utuh', pg.psql(`select alamat from "Pasien" where id='${psn}';`).out === aneh);
const g = P('pasien.get', { id: psn }).data.pasien; cek('terbaca di aplikasi', g.alamat === aneh && g.alergi === 'kutip depan', g);

console.log('# 4. Tulis di Supabase');
const w0 = sim.hitung.tulis, n0 = +pg.psql('select count(*) from "Pasien";').out;
const p2 = P('pasien.simpan', { data: { nama: 'Pasien Supabase', wa: '081200000002' } }); cek('tambah', p2.ok, p2);
cek('masuk ke Supabase, belum ke Sheets', +pg.psql('select count(*) from "Pasien";').out === n0 + 1 && sim.hitung.tulis === w0);
cek('ubah', P('pasien.simpan', { data: { id: p2.data.id, nama: 'Pasien Supabase 2', wa: '081200000002' } }).ok && pg.psql(`select nama from "Pasien" where id='${p2.data.id}';`).out === 'Pasien Supabase 2');
const m1 = P('master.simpan', { tabel: 'lain', data: { grup: 'satuan', nama: 'Uji satuan' } }); cek('hapus baris', P('master.hapus', { tabel: 'lain', id: m1.data.id }).ok && pg.psql(`select count(*) from "Master_Lain" where id='${m1.data.id}';`).out === '0');
sim.ctx.CacheService.getScriptCache().remove('vers'); const nP = pg.panggil.length;
r = P('pasien.list', { q: 'Supabase 2' }); cek('baca setelah cache kosong, 1 kali jalan', r.data.total === 1 && pg.panggil.length === nP + 1, pg.panggil.slice(nP));
const c1 = pg.panggil.length; P('pasien.list', { q: 'Aneh' }); cek('baca berikutnya dari cache', pg.panggil.length === c1);
r = P('pasien.simpan', { data: { nama: '' } }); cek('validasi tetap jalan', r.error.code === 'VALIDATION');
sim.jalankan('hangatkan_');

console.log('# 5. Cermin ke Sheets');
const dulu = JSON.parse(isiSheet('Pasien')).length;
cek('cermin jalan', sim.jalankan('cerminkanSupabase_') === 'ok');
cek('pasien baru ada di Sheets', JSON.parse(isiSheet('Pasien')).length === dulu + 1 && isiSheet('Pasien').includes('Pasien Supabase 2'));
const w1 = sim.hitung.tulis; sim.jalankan('cerminkanSupabase_'); cek('tanpa perubahan → tidak menulis', sim.hitung.tulis === w1);
pg.psql('create table cad as select * from "Pasien"; delete from "Pasien"; update mdcms_privat.tabel set diubah=clock_timestamp() where nama=\'Pasien\';');
sim.jalankan('cerminkanSupabase_'); cek('Supabase kosong mendadak → Sheets TIDAK ikut kosong', JSON.parse(isiSheet('Pasien')).length === dulu + 1 && /tidak diubah/.test(sim.props.DB_CERMIN_GALAT));
pg.psql('insert into "Pasien" select * from cad; drop table cad;'); sim.jalankan('cerminkanSupabase_'); cek('pulih', sim.props.DB_CERMIN_GALAT === '');

console.log('# 6. Supabase terjeda');
pg.mati = true; sim.ctx.CacheService.getScriptCache().remove('vers');
r = P('pasien.list', { q: 'Supabase 2' }); cek('tetap bisa membaca (cermin)', r.ok && r.data.total === 1, r);
r = P('pasien.simpan', { data: { nama: 'Tidak boleh hilang', wa: '081200000003' } }); cek('simpan ditolak jujur', r.error && r.error.code === 'DB_JEDA', r);
r = sim.post('auth.login', { username: 'owner', password: sandi }); cek('masih bisa masuk', r.ok, r); T = r.ok ? r.data.token : T;
cek('kembali biasa ditolak saat putus', !P('db.pindah', { tujuan: 'sheets' }).ok);
r = P('db.status', { cek: true }); cek('status menyebut Resume', /Resume/.test(r.data.sambung.pesan));
sim.ctx.CacheService.getScriptCache().remove('sb_mati'); pg.mati = false;
r = P('db.pindah', { tujuan: 'sheets', paksa: true }); cek('paksa ditolak bila Supabase hidup', !r.ok);
r = P('pasien.simpan', { data: { nama: 'Setelah pulih', wa: '081200000004' } }); cek('pulih → bisa menulis lagi', r.ok, r);

console.log('# 7. Kembali ke Spreadsheet');
tabel.forEach(t => { const x = P('db.salin', { tujuan: 'sheets', tabel: t }); if (!x.ok) cek('cermin ' + t, false, x); });
P('pasien.simpan', { data: { nama: 'Detik terakhir', wa: '081200000005' } });
r = P('db.pindah', { tujuan: 'sheets' }); cek('mode Spreadsheet', r.ok && r.data.mode === 'sheets', r);
cek('data Supabase ikut pulang', ['Pasien Supabase 2', 'Setelah pulih', 'Detik terakhir'].every(n => isiSheet('Pasien').includes(n)));
const c2 = pg.panggil.length, q1 = P('pasien.simpan', { data: { nama: 'Di Sheets lagi', wa: '081200000006' } }); cek('menulis ke Sheets tanpa Supabase', q1.ok && pg.panggil.length === c2 && isiSheet('Pasien').includes('Di Sheets lagi'));
cek('data Supabase tidak dihapus', +pg.psql('select count(*) from "Pasien";').out > 60);
r = P('db.pindah', { tujuan: 'supabase' }); cek('bolak-balik lagi', r.ok && pg.psql(`select count(*) from "Pasien" where nama='Di Sheets lagi';`).out === '1', r);
pg.mati = true; r = P('db.pindah', { tujuan: 'sheets', paksa: true }); cek('darurat: kembali memakai cermin', r.ok && r.data.mode === 'sheets', r);
pg.mati = false; sim.ctx.CacheService.getScriptCache().remove('sb_mati'); P('db.pindah', { tujuan: 'supabase' });
sim.jalankan('kembaliKeSpreadsheet'); cek('fungsi editor kembaliKeSpreadsheet', P('db.status').data.mode === 'sheets'); P('db.pindah', { tujuan: 'supabase' });

console.log('# 8. Pengingat');
r = P('db.ingat', { aktif: true, hari: 3, jam: 6, email: 'salah', wa: '123' }); cek('validasi', r.error.fields.email && r.error.fields.wa);
r = P('db.ingat', { aktif: true, hari: 3, jam: 6, email: 'owner@contoh.id', wa: '081234567890' }); cek('tersimpan', r.ok && r.data.wa === '6281234567890');
sim.ctx.setRahasia_('FONNTE_TOKEN', 'tokenuji');
const asliNow = sim.ctx.CC.env.nowStr, FD = sim.ctx.Utilities.formatDate;
const maju = n => { sim.ctx.CC.env.nowStr = () => FD(new Date(Date.now() + n * 864e5), 'x', 'yyyy-MM-dd HH:mm:ss'); sim.ctx.Utilities.formatDate = (d, z, f) => f === 'H' ? '10' : FD(new Date(d.getTime() + n * 864e5), z, f); };
maju(0); cek('baru saja dipakai → tidak mengirim', sim.jalankan('ingatkanDb_') === 'aman' && !surel.length);
maju(2); cek('2 hari → belum', sim.jalankan('ingatkanDb_') === 'aman');
maju(3.1); cek('3 hari → email + WhatsApp', sim.jalankan('ingatkanDb_') === 'terkirim' && surel.length === 1 && wa.length === 1 && /3 hari/.test(surel[0].isi), surel);
cek('tidak dobel di hari sama', sim.jalankan('ingatkanDb_') === 'sudah'); maju(4.1); cek('satu pesan per masa sepi', sim.jalankan('ingatkanDb_') === 'aman' && surel.length === 1);
P('inv.simpan', { data: { nama: 'Aktif lagi' } }); maju(8.3); emailRusak = true; cek('email gagal → WhatsApp tetap', sim.jalankan('ingatkanDb_') === 'terkirim' && wa.length === 2 && surel.length === 1); emailRusak = false;
maju(9.3); pg.mati = true; cek('Supabase putus → diberi tahu', sim.jalankan('ingatkanDb_') === 'terkirim' && /Resume/.test(surel[1].isi), surel); pg.mati = false;
cek('tes kirim', P('db.ingatUji').ok);
sim.ctx.CC.env.nowStr = asliNow; sim.ctx.Utilities.formatDate = FD;
console.log(`✓ ${ok} lulus, ${gagal} gagal`); process.exit(gagal ? 1 : 0);
