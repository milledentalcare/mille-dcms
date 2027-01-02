#!/usr/bin/env node
/* Build Mille DCMS:
 *  1. Salin shared/logika.js → backend/Logika.gs & docs/js/logika.js
 *  2. Bangun sprite ikon SVG (docs/js/ikon.js) dari daftar IKON (sumber: lucide-static)
 *  3. Samakan versi aset di docs/sw.js & index.html (?v=)
 *  4. Cek sintaks semua berkas JS/GS
 * Pakai: node tools/build.js [--ikon /path/lucide-static/icons]
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const R = path.join(__dirname, '..');
const baca = p => fs.readFileSync(path.join(R, p), 'utf8');
const tulis = (p, s) => fs.writeFileSync(path.join(R, p), s);

// 1. logika bersama
const logika = baca('shared/logika.js');
const VERSI = (logika.match(/CC\.VERSI = '([^']+)'/) || [])[1];
// Versi aset frontend. Rilis yang hanya mengubah tampilan menaikkan nomor ini saja; logika & backend tetap memakai VERSI.
const VERSI_ASET = '2.11.0';
const kepala = '/* SALINAN OTOMATIS dari shared/logika.js — JANGAN DIEDIT. Jalankan: node tools/build.js */\n';
tulis('backend/Logika.gs', kepala + logika);
tulis('docs/js/logika.js', kepala + logika);

// 2. sprite ikon
const IKON = ('layout-dashboard calendar users file-heart receipt credit-card message-circle package chart-column database user-cog building-2 circle-user ' +
  'search sun moon bell menu x plus chevron-left chevron-right chevron-down chevron-up panel-left panel-left-close power log-out eye eye-off info ' +
  'triangle-alert circle-alert circle-check check phone pencil trash-2 archive archive-restore upload download camera image paperclip file-text ' +
  'clock calendar-check calendar-plus user-plus user-round stethoscope pill package-x more-horizontal more-vertical grid-2x2 list kanban ' +
  'arrow-right arrow-left move-right refresh-cw filter history sparkles shield-check key-round lock wifi-off loader-circle copy external-link ' +
  'smartphone hospital hand-coins wallet file-spreadsheet palette toggle-left toggle-right circle-dot users-round badge-check scroll-text package-check printer send banknote trending-up trending-down arrow-down-to-line arrow-up-from-line qr-code minus rotate-ccw settings-2 bell-off ban list-checks calendar-clock plug bot log-in link-2 tooth map-pin monitor').split(/\s+/).filter(Boolean);
const iArg = process.argv.indexOf('--ikon');
const dirIkon = iArg > 0 ? process.argv[iArg + 1] : '/tmp/lucide/package/icons';
if (fs.existsSync(dirIkon)) {
  const simbol = [];
  IKON.forEach(n => {
    let f = path.join(dirIkon, n + '.svg');
    if (n === 'tooth') {   // ikon gigi buatan sendiri (Lucide tidak punya)
      simbol.push('<symbol id="i-tooth" viewBox="0 0 24 24"><path d="M7 3C4.8 3 3 4.8 3 7c0 2.6 1.2 4.8 1.8 7.4.5 2.1.8 4.6 2.2 6.1.7.7 1.7.3 2-.6l1.5-4.4c.3-.9 1.2-1.5 1.5-1.5s1.2.6 1.5 1.5l1.5 4.4c.3.9 1.3 1.3 2 .6 1.4-1.5 1.7-4 2.2-6.1.6-2.6 1.8-4.8 1.8-7.4 0-2.2-1.8-4-4-4-1.6 0-3 .9-4 2.1C10 3.9 8.6 3 7 3Z"/></symbol>');
      return;
    }
    if (!fs.existsSync(f)) { console.warn('⚠️  ikon tidak ada:', n); return; }
    const isi = fs.readFileSync(f, 'utf8').replace(/<!--.*?-->/gs, '').match(/<svg[^>]*>([\s\S]*?)<\/svg>/)[1].replace(/\s*\n\s*/g, '');
    simbol.push(`<symbol id="i-${n}" viewBox="0 0 24 24">${isi}</symbol>`);
  });
  const sprite = `<svg xmlns="http://www.w3.org/2000/svg" style="display:none" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${simbol.join('')}</svg>`;
  tulis('docs/js/ikon.js', '/* Sprite ikon (Lucide, ISC License) — dibangun tools/build.js */\n(function(){var d=document.createElement("div");d.innerHTML=' + JSON.stringify(sprite) + ';document.body.insertBefore(d.firstChild,document.body.firstChild);})();\n');
  console.log('✓ ikon:', simbol.length);
} else console.warn('⚠️  folder ikon tidak ditemukan, ikon.js tidak diperbarui');

// 3. versi aset
let sw = baca('docs/sw.js').replace(/const VERSI = '[^']*'/, `const VERSI = '${VERSI_ASET}'`);
tulis('docs/sw.js', sw);
['docs/index.html'].forEach(f => {
  if (fs.existsSync(path.join(R, f))) tulis(f, baca(f).replace(/\?v=[\w.\-]+/g, '?v=' + VERSI_ASET));
});

// 3b. v2.4.0: halaman reservasi pasien dirakit jadi SATU berkas (CSS, ikon yang dipakai, isi awal, dan skrip di dalam HTML)
//     Sumber: tools/reservasi.html + docs/css/reservasi.css + docs/js/reservasi.js. Jangan mengedit docs/reservasi/index.html langsung.
(function () {
  const js = baca('docs/js/reservasi.js'), css = baca('docs/css/reservasi.css');
  const rapat = s => s.replace(/^\s*\/\*[\s\S]*?\*\/\s*$/gm, '').replace(/^\s*\/\/.*$/gm, '').replace(/^\s+|\s+$/gm, '').replace(/\n{2,}/g, '\n').trim();
  if (/<\/script|`/i.test(js)) throw new Error('reservasi.js tidak boleh memuat </script> atau template literal (disisipkan ke HTML).');
  const cssRapat = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/ ?([{};]) ?/g, '$1').replace(/;}/g, '}').trim();
  // isi awal = hasil skrip yang sama, jadi tidak pernah berbeda dari tampilan sesudah skrip jalan
  const el = { innerHTML: '', addEventListener() { } }, kosong = () => null;
  const win = { CONFIG: { GAS_API_URL: 'https://contoh' }, addEventListener() { }, scrollTo() { } };
  const dok = { getElementById: () => el, querySelector: kosong, querySelectorAll: () => [], addEventListener() { }, head: { appendChild() { } }, createElement: () => ({}) };
  vm.runInNewContext(js, { window: win, document: dok, history: { replaceState() { }, pushState() { }, state: null }, setInterval() { }, setTimeout() { }, clearTimeout() { }, fetch: () => new Promise(() => { }), console });
  const sprite = JSON.parse(baca('docs/js/ikon.js').match(/d\.innerHTML=("(?:[^"\\]|\\.)*")/)[1]);
  const pakai = Array.from(new Set((js.match(/(?:ik\('|', ')([a-z0-9-]+)'/g) || []).map(x => x.replace(/^.*'([a-z0-9-]+)'$/, '$1'))));
  const simbol = sprite.match(/<symbol[\s\S]*?<\/symbol>/g).filter(s => pakai.indexOf(s.match(/id="i-([^"]+)"/)[1]) >= 0);
  const isi = { VERSI: VERSI_ASET, CSS: cssRapat, IKON: '<svg xmlns="http://www.w3.org/2000/svg" style="display:none">' + simbol.join('') + '</svg>', AWAL: el.innerHTML, JS: rapat(js) };
  if (!isi.AWAL || simbol.length < 8) throw new Error('Isi awal halaman reservasi gagal dibuat.');
  new vm.Script(isi.JS);
  tulis('docs/reservasi/index.html', baca('tools/reservasi.html').replace(/^  <title>/m, '  <!-- Dibuat tools/build.js, jangan diedit langsung -->\n  <title>').replace(/__(VERSI|CSS|IKON|AWAL|JS)__/g, (m, k) => isi[k]));
  console.log('✓ halaman reservasi:', simbol.length, 'ikon,', (fs.statSync(path.join(R, 'docs/reservasi/index.html')).size / 1024).toFixed(1), 'KB');
})();

// 4. cek sintaks
let gagal = 0;
const cek = d => fs.readdirSync(path.join(R, d)).filter(f => /\.(js|gs)$/.test(f)).forEach(f => {
  try { new vm.Script(baca(d + '/' + f), { filename: d + '/' + f }); } catch (e) { gagal++; console.error('✗', d + '/' + f, e.message); }
});
['backend', 'docs', 'docs/js', 'shared', 'tools', 'tests'].forEach(d => fs.existsSync(path.join(R, d)) && cek(d));
console.log(gagal ? `✗ ${gagal} berkas gagal cek sintaks` : `✓ build ${VERSI} (aset ${VERSI_ASET}) selesai, sintaks OK`);
process.exit(gagal ? 1 : 0);
