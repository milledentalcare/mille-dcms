#!/usr/bin/env node
/* =====================================================================
 * MILLE DCMS — PERAKIT DEMO MANDIRI (HTML tunggal & paket GitHub Pages)
 * ---------------------------------------------------------------------
 * Merakit aplikasi staf & halaman reservasi pasien menjadi:
 *   1. Demo/demo-staf.html & Demo/demo-reservasi.html (buka langsung di Chrome)
 *   2. Demo/mille-dcms-demo/ (index.html + reservasi/index.html + .nojekyll)
 *   3. Demo/mille-dcms-demo.zip (siap diunggah ke repo GitHub Pages terpisah)
 *
 * Logika bisnis memakai docs/js/logika.js (salinan resmi backend/Logika.gs)
 * dan adaptor docs/js/demo.js — tidak menyentuh docs/js/config.js produksi.
 *
 * Pakai: node tools/bangun-demo.js [folder-keluaran]
 * ===================================================================== */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');

const REPO = path.join(__dirname, '..');
const DOCS = path.join(REPO, 'docs');
const OUT = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(REPO, '..', '..', 'Demo');
const HOST = path.join(OUT, 'mille-dcms-demo');

const baca = p => fs.readFileSync(p, 'utf8');
const tulis = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s, 'utf8'); };
const skrip = js => '<script>\n' + js.replace(/<\/script/gi, '<\\/script') + '\n</script>\n';

// Pastikan docs/ segar (logika.js, reservasi/index.html, cek sintaks)
execFileSync(process.execPath, [path.join(__dirname, 'build.js')], { stdio: 'inherit' });

const ikon192 = 'data:image/png;base64,' + fs.readFileSync(path.join(DOCS, 'icons', 'mille-192.png')).toString('base64');
const logikaJs = baca(path.join(DOCS, 'js', 'logika.js'));
const demoJs = baca(path.join(DOCS, 'js', 'demo.js'));
const appCss = baca(path.join(DOCS, 'css', 'app.css'));

function rakitStaf(tujuan, demoResvUrl) {
  let h = baca(path.join(DOCS, 'index.html'));
  // Hapus link PWA / preconnect GAS yang tidak dipakai di demo mandiri
  h = h.replace(/\s*<link rel="(manifest|apple-touch-icon|preload|modulepreload)"[^>]*>/g, '');
  h = h.replace(/\s*<link rel="preconnect" href="https:\/\/script\.google\.com"[^>]*>/g, '');
  // Tanam ikon & CSS (termasuk logo awal di #app)
  h = h.replace(/(<link rel="icon"[^>]*href=")[^"]+(")/, '$1' + ikon192 + '$2');
  h = h.replace(/src="\.\/icons\/mille-192\.png"/g, 'src="' + ikon192 + '"');
  h = h.replace(/<link rel="stylesheet" href="\.\/css\/app\.css[^"]*"[^>]*>/, () => '<style>\n' + appCss + '\n</style>');
  h = h.replace(/(<title>[^<]*)(<\/title>)/, '$1 (Demo)$2');

  // Ambil daftar skrip lokal berurutan dari index.html
  const srcs = [];
  const re = /<script src="\.\/([^"?]+)(?:\?[^"]*)?"[^>]*><\/script>/g;
  let m;
  while ((m = re.exec(h)) !== null) srcs.push(m[1]);
  h = h.replace(/\s*<script src="\.\/[^"]+"[^>]*><\/script>/g, '');

  // Rakit blok skrip tertanam
  let blok = skrip('window.CONFIG = ' + JSON.stringify({ GAS_API_URL: '', DEMO: true, DEMO_RESV_URL: demoResvUrl, LOGO_DATA: ikon192 }) + ';');
  for (const s of srcs) {
    if (s === 'js/config.js') continue;
    blok += skrip(baca(path.join(DOCS, s)));
    if (s === 'js/logika.js') blok += skrip(demoJs);
  }
  h = h.replace('</body>', () => blok + '</body>');
  tulis(tujuan, h);
  const kb = Math.round(Buffer.byteLength(h, 'utf8') / 1024);
  console.log(`✓ ${path.relative(OUT, tujuan)} · ${kb} KB (${srcs.length} skrip)`);
}

function rakitReservasi(tujuan, demoStafUrl) {
  let h = baca(path.join(DOCS, 'reservasi', 'index.html'));
  h = h.replace(/\s*<link rel="preconnect" href="https:\/\/script\.google[^>]*>/g, '');
  h = h.replace(/(<link rel="icon"[^>]*href=")[^"]+(")/, '$1' + ikon192 + '$2');
  h = h.replace(/src="\.\.\/icons\/mille-192\.png"/g, 'src="' + ikon192 + '"');
  h = h.replace(/(<title>[^<]*)(<\/title>)/, '$1 (Demo)$2');
  h = h.replace(
    /<script id="cfg"[^>]*><\/script>/,
    skrip('window.CONFIG = ' + JSON.stringify({ GAS_API_URL: '', DEMO: true, DEMO_STAF_URL: demoStafUrl, LOGO_DATA: ikon192 }) + ';').trim()
  );
  // Tanam logika.js + demo.js tepat sebelum skrip reservasi utama
  const sisip = skrip(logikaJs) + skrip(demoJs);
  h = h.replace(/(<noscript>[\s\S]*?<\/noscript>\s*)/, (_, a) => a + '\n' + sisip);
  tulis(tujuan, h);
  const kb = Math.round(Buffer.byteLength(h, 'utf8') / 1024);
  console.log(`✓ ${path.relative(OUT, tujuan)} · ${kb} KB`);
}

fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(HOST, { recursive: true });

// 1. Mode berkas (buka langsung di Chrome/Edge dari folder)
rakitStaf(path.join(OUT, 'demo-staf.html'), 'demo-reservasi.html');
rakitReservasi(path.join(OUT, 'demo-reservasi.html'), 'demo-staf.html');

// 2. Paket hosting GitHub Pages (index.html + reservasi/index.html)
rakitStaf(path.join(HOST, 'index.html'), './reservasi/');
rakitReservasi(path.join(HOST, 'reservasi', 'index.html'), '../');
tulis(path.join(HOST, '.nojekyll'), '');

// 3. Arsip ZIP untuk unggah/ekstrak ke repo GitHub Pages terpisah
const zipPath = path.join(OUT, 'mille-dcms-demo.zip');
const pyZip = [
  'import os, sys, zipfile',
  'src, dst = sys.argv[1], sys.argv[2]',
  'with zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:',
  '  for r, ds, fs in os.walk(src):',
  '    ds[:] = [d for d in ds if d != ".git"]',
  '    for f in sorted(fs):',
  '      p = os.path.join(r, f)',
  '      z.write(p, os.path.relpath(p, src).replace(os.sep, "/"))',
  'print("✓ " + os.path.basename(dst) + " · " + str(round(os.path.getsize(dst)/1024)) + " KB")'
].join('\n');
execFileSync('python', ['-c', pyZip, HOST, zipPath], { stdio: 'inherit' });

console.log('\nSelesai! Semua berkas demo tersimpan di:', OUT);
