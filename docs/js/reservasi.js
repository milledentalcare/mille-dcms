/* =====================================================================
 * MILLE DCMS — HALAMAN RESERVASI PASIEN (v2.11.0)
 * ---------------------------------------------------------------------
 * Halaman publik tanpa login, terpisah dari aplikasi agar ringan di HP.
 * Memakai aksi publik resv.* di Logika.gs. Isian disimpan sementara di
 * sessionStorage (hilang saat tab ditutup). localStorage hanya berisi
 * pilihan klinik (publik) dan nomor + kunci reservasi terakhir.
 * ===================================================================== */
(function () {
  'use strict';
  /* v2.4.0: berkas ini disisipkan ke docs/reservasi/index.html oleh tools/build.js supaya halaman tampil dalam satu
     permintaan. Alamat server tetap dibaca dari js/config.js, dimuat bersamaan. Bila config.js gagal dimuat, dianggap
     gangguan jaringan (dicoba lagi), tidak pernah jatuh ke Mode Demo. */
  var URL_API = '', DEMO = false, siapKonf = null;
  function konf() {
    if (siapKonf) return siapKonf;
    var pakai = function () { var c = window.CONFIG; if (!c) throw new Error('config'); URL_API = String(c.GAS_API_URL || ''); DEMO = c.DEMO === true || !URL_API || /XXX/.test(URL_API); };
    siapKonf = new Promise(function (ok, no) {
      if (window.CONFIG) return ok();
      var s = document.getElementById('cfg'); if (!s || s.gagal) { s = document.createElement('script'); s.id = 'cfg'; s.src = '../js/config.js?u=' + Date.now(); document.head.appendChild(s); }
      s.addEventListener('load', ok); s.addEventListener('error', function () { s.gagal = true; s.id = ''; no(); });
      setTimeout(function () { window.CONFIG ? ok() : (s.gagal = true, s.id = '', no()); }, 15000);
    }).then(pakai);
    siapKonf.catch(function () { siapKonf = null; });
    return siapKonf;
  }
  var akar = document.getElementById('resv');
  var HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'], BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

  /* ---------------- Utilitas ---------------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ik(n) { return '<svg class="ik" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function hariKe(t) { return new Date(t + 'T00:00:00Z').getUTCDay(); }
  function tglPanjang(t) { return HARI[hariKe(t)] + ', ' + (+t.slice(8)) + ' ' + BLN[+t.slice(5, 7) - 1] + ' ' + t.slice(0, 4); }
  function acak() { var a = new Uint8Array(16); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function (x, i) { a[i] = Math.random() * 256; }); return 'r-' + Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function simpan(g, k, v) { try { v === null ? g.removeItem(k) : g.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function baca(g, k) { try { return JSON.parse(g.getItem(k) || 'null'); } catch (e) { return null; } }
  function gudang(n) { try { return window[n]; } catch (e) { return null; } }
  var LS = gudang('localStorage'), SS = gudang('sessionStorage');
  function wa62(v) { v = String(v || '').replace(/[^\d]/g, ''); if (v.indexOf('08') === 0) v = '62' + v.slice(1); else if (v.charAt(0) === '8') v = '62' + v; return /^62[1-9]\d{7,12}$/.test(v) ? v : ''; }
  function waTampil(v) { v = wa62(v); return v ? '0' + v.slice(2).replace(/(\d{3})(\d{4})(?=\d)/, '$1-$2-') : ''; }

  /* ---------------- Server (text/plain, tanpa preflight) ---------------- */
  var siapDemo = null;
  function muatSkrip(u) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  function kirimMentah(req) { return konf().then(function () { return kirimSiap(req); }); }
  function kirimSiap(req) {
    if (DEMO) {
      siapDemo = siapDemo || muatSkrip('../js/logika.js').then(function () { return muatSkrip('../js/demo.js'); }).then(function () { window.Demo.pasang(); });
      return siapDemo.then(function () { return window.Demo.kirim(req); });
    }
    var c = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (c) c.abort(); }, 40000);
    return fetch(URL_API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow', signal: c ? c.signal : undefined })
      .then(function (r) { clearTimeout(t); return r.json(); }, function (e) { clearTimeout(t); throw e; });
  }
  /* Aman diulang otomatis: aksi baca, dan resv.kirim memakai kunci sekali-pakai sehingga tidak bisa dobel. */
  function api(aksi, isi, coba) {
    coba = coba || 0;
    var ulang = function () { return new Promise(function (ok) { setTimeout(ok, 900 * (coba + 1)); }).then(function () { return api(aksi, isi, coba + 1); }); };
    return kirimMentah({ action: aksi, payload: isi || {} }).then(function (r) {
      if (r && r.ok) return r.data;
      var er = (r && r.error) || {}; if (er.code === 'SERVER_BUSY' && coba < 2) return ulang();
      var e = new Error(er.message || 'Terjadi kendala. Silakan coba lagi.'); e.code = er.code || 'SERVER'; e.fields = er.fields || {}; throw e;
    }, function () {
      if (coba < 2) return ulang();
      var e = new Error('Belum tersambung ke klinik. Periksa sinyal internet Anda, lalu coba lagi.'); e.code = 'JARINGAN'; e.fields = {}; throw e;
    });
  }

  /* ---------------- Keadaan ---------------- */
  var KOSONG = { tipe: '', nama: '', wa: '', lt: '', lb: '', ly: '', jk: '', alamat: '', nik: '', tahu: '', adaAlergi: '', alergi: '', keluhan: '', perlu: '', perluTeks: '', cara: '', dokter: '', tanggal: '', jam: '', kunci: '' };
  var S = Object.assign({}, KOSONG, baca(SS, 'mdc_resv') || {}), opsi = baca(LS, 'mdc_resv_opsi'), langkah = 'awal', slot = {}, terakhir = baca(LS, 'mdc_resv_akhir'), hasil = null, akhir = null, pesanAtas = null, dariRingkas = false, sibuk = false;
  /* v2.11.0: pasien memilih caranya sendiri. 'dokter' = pilih dokter lalu jam, 'waktu' = pilih tanggal dan jam lalu dokter yang tersedia. */
  var URUT = { baru: ['kenalan', 'lahir', 'alamat', 'sehat', 'perlu', 'cara'], lama: ['cari', 'perlu', 'cara'] };
  function caraWaktu() { return S.cara === 'waktu'; }
  function urut() { return URUT[S.tipe] ? URUT[S.tipe].concat(caraWaktu() ? ['waktu', 'dokter'] : ['dokter', 'waktu'], 'ringkas') : []; }
  /* Langkah yang bahannya belum lengkap (riwayat peramban, muat ulang) dialihkan ke langkah sebelumnya. */
  function langkahSah(l) {
    if (l === 'ringkas' && !(S.jam && S.dokter && opsi)) return 'cara';
    if (l === 'waktu' && !caraWaktu() && !S.dokter) return 'cara';
    return l === 'dokter' && caraWaktu() && !S.jam ? 'waktu' : l;
  }
  function catat() { simpan(SS, 'mdc_resv', S); }
  function lahir() { return S.ly && S.lb && S.lt ? S.ly + '-' + S.lb + '-' + S.lt : ''; }
  function lahirSah() { var t = lahir(); if (!t) return false; var d = new Date(t + 'T00:00:00Z'); return !isNaN(d) && d.toISOString().slice(0, 10) === t && d.getTime() <= Date.now() + 7 * 36e5; }
  function dokterKini() { return opsi && opsi.dokter.filter(function (d) { return d.id === S.dokter; })[0]; }
  /* 'j:Nama' = pilihan klinik, 'lain' = ditulis pasien sendiri (v2.3.0) */
  function namaPerlu() { return S.perlu === 'lain' ? S.perluTeks.trim().replace(/\s+/g, ' ') : S.perlu.indexOf('j:') === 0 ? S.perlu.slice(2) : ''; }
  function urlMaps() { var u = String(((opsi && opsi.klinik) || {}).maps || ''); return /^https:\/\/([a-z.]+\.)?(google\.(com|co\.id)|goo\.gl)\//i.test(u) ? u : ''; }
  function tombolMaps(kelas) { var u = urlMaps(); return u ? '<a class="btn polos ' + kelas + '" href="' + esc(u) + '" target="_blank" rel="noopener">' + ik('map-pin') + 'Buka di Google Maps</a>' : ''; }

  /* ---------------- Data ---------------- */
  var muatOpsi = null;
  function ambilOpsi() {
    muatOpsi = api('resv.opsi').then(function (d) {
      var beda = JSON.stringify(d) !== JSON.stringify(opsi); opsi = d; simpan(LS, 'mdc_resv_opsi', d);
      if (S.dokter && !dokterKini()) S.dokter = '';
      if (S.perlu.indexOf('t:') === 0) S.perlu = '';
      siapkanSlot();
      if (beda && ['awal', 'perlu', 'dokter'].indexOf(langkah) >= 0) gambar(true);
      return d;
    });
    muatOpsi.catch(function () { if (!opsi && (['perlu', 'dokter'].indexOf(langkah) >= 0 || (langkah === 'waktu' && caraWaktu()))) { pesanAtas = { j: 'merah', t: 'Daftar pilihan belum bisa dimuat. Periksa sinyal internet Anda.', ulang: true }; gambar(true); } });
    return muatOpsi;
  }
  /* v2.8.0: hari praktik mingguan + tanggal khusus (hari Minggu, menggantikan dokter lain) */
  function praktik(d) { return d.hari.some(Boolean) || !!(d.khusus && d.khusus.length); }
  function tglPendek(t) { return HARI[hariKe(t)] + ' ' + (+t.slice(8)) + ' ' + BLN[+t.slice(5, 7) - 1].slice(0, 3); }
  function kunciSlot(d) { return d || S.dokter; }
  /* Ambil jadwal lebih dulu untuk semua dokter praktik, supaya layar jam langsung terisi. */
  function siapkanSlot() {
    if (!opsi || !S.tipe) return;                                   // v2.4.0: dimulai begitu pasien memilih Baru/Lama
    var minta = opsi.dokter.filter(function (d) { return praktik(d) && basi(slot[kunciSlot(d.id)]); }); if (!caraWaktu()) minta = minta.slice(0, 10);
    for (var i = 0; i < minta.length; i += 10) ambilBanyak(minta.slice(i, i + 10));      // server melayani paling banyak 10 permintaan sekaligus
  }
  function ambilBanyak(minta) {
    minta.forEach(function (d) { ambilSlot(d.id, minta.length > 1); });
    if (minta.length > 1) {
      var ks = minta.map(function (d) { return kunciSlot(d.id); });
      api('batch', { calls: minta.map(function (d) { return { action: 'resv.slot', payload: { dokter_id: d.id } }; }) }).then(function (h) {
        ks.forEach(function (k, i) { slot[k] = h[i] && h[i].ok ? { t: Date.now(), d: h[i].data } : null; lewati[k] = !slot[k]; }); slotTiba();
      }, function (e) { ks.forEach(function (k) { slot[k] = null; }); if (caraWaktu()) galatSlot(e); else if (langkah === 'waktu') ambilSlot(S.dokter); });
    }
  }
  /* v2.11.0: jadwal semua dokter praktik digabung. null = masih dimuat. Jam terbuka bila minimal satu dokter kosong. */
  var lewati = {};
  function dokterPraktik() { return ((opsi && opsi.dokter) || []).filter(praktik); }
  function jadwalGabungan() {
    var ds = dokterPraktik().filter(function (d) { return !lewati[d.id]; }), per = {};
    if (!opsi || ds.some(function (d) { return !slot[d.id] || !slot[d.id].d; })) return null;
    ds.forEach(function (d) {
      slot[d.id].d.hari.forEach(function (h) {
        var x = per[h.tgl] = per[h.tgl] || { tgl: h.tgl, jam: {} }; if (h.libur) x.libur = h.libur;
        h.slot.forEach(function (s) { x.jam[s.jam] = (x.jam[s.jam] || 0) + (s.buka ? 1 : 0); });
      });
    });
    return { hari: Object.keys(per).sort().map(function (t) { var x = per[t]; return { tgl: t, libur: x.libur, slot: Object.keys(x.jam).sort().map(function (j) { return { jam: j, buka: x.jam[j] > 0, n: x.jam[j] }; }) }; }) };
  }
  function bukaPada(id, tgl, jam) {
    var x = slot[id] && slot[id].d; return !!x && x.hari.some(function (h) { return h.tgl === tgl && !h.libur && h.slot.some(function (s) { return s.jam === jam && s.buka; }); });
  }
  function dokterTersedia() { return dokterPraktik().filter(function (d) { return bukaPada(d.id, S.tanggal, S.jam); }); }
  function pakaiSlot() { return langkah === 'waktu' || (langkah === 'dokter' && caraWaktu()); }
  function segarkanSlot() { if (caraWaktu()) siapkanSlot(); else if (S.dokter && basi(slot[kunciSlot()])) ambilSlot(S.dokter); }
  function galatSlot(e) { if (pakaiSlot() && !sibuk && !jadwalGabungan()) { pesanAtas = { j: 'merah', t: e.message, ulang: true }; gambar(true); } }
  function basi(x) { return !x || (!x.jalan && Date.now() - x.t > 30000); }
  function ambilSlot(id, hanyaTandai) {
    var k = kunciSlot(id), lama = slot[k]; if (lama && lama.jalan) return;
    slot[k] = { t: lama ? lama.t : 0, d: lama && lama.d, jalan: true }; if (hanyaTandai) return;
    api('resv.slot', { dokter_id: id }).then(function (d) { slot[k] = { t: Date.now(), d: d }; lewati[k] = false; slotTiba(); }, function (e) {
      slot[k] = lama && lama.d ? { t: lama.t, d: lama.d } : null;
      if (caraWaktu()) { if (slot[k]) return; if (dokterPraktik().length > 1 && e.code !== 'JARINGAN') { lewati[k] = true; return slotTiba(); } return galatSlot(e); }
      if (langkah === 'waktu' && k === kunciSlot() && !slot[k]) { pesanAtas = { j: 'merah', t: e.message, ulang: true }; gambar(true); }
    });
  }
  var gambarAkhir = '';
  function slotTiba() {
    if (sibuk) return;
    if (caraWaktu() && pakaiSlot() && pesanAtas && pesanAtas.ulang && jadwalGabungan()) { pesanAtas = null; return gambar(true); }
    if (langkah === 'waktu') return gambarWaktu();
    if (pakaiSlot() && gambarAkhir !== tandaTersedia()) gambar(true);
  }
  function tandaTersedia() { return jadwalGabungan() ? 'ada:' + dokterTersedia().map(function (d) { return d.id; }).join() : ''; }
  setInterval(function () { if (pakaiSlot() && !document.hidden) segarkanSlot(); }, 15000);

  /* ---------------- Kerangka layar ---------------- */
  function kepala() {
    var k = (opsi && opsi.klinik) || { nama: 'Mille Dental Care' }, logo = /^(https:|data:image)/.test(k.logo || '') ? '<img src="' + esc(k.logo) + '" alt="" referrerpolicy="no-referrer">' : '<img src="../icons/logo-192.png" alt="">';
    return '<header class="kepala"><div class="logo">' + logo + '</div><div><b>' + esc(k.nama) + '</b><span>Reservasi kunjungan</span></div></header>';
  }
  function layar(isi, kaki) {
    var u = urut(), i = u.indexOf(langkah), p = pesanAtas;
    akar.innerHTML = kepala() + (i >= 0 ? '<div class="maju" style="--p:' + Math.round((i + 1) / u.length * 100) + '%"><small>Langkah ' + (i + 1) + ' dari ' + u.length + '</small><i></i></div>' : '') +
      '<section class="isi" id="isi" tabindex="-1">' + (p ? '<div class="info ' + p.j + '" role="alert">' + (p.i ? ik('circle-check') : ik('triangle-alert')) + '<div>' + esc(p.t) + (p.ulang ? '<br><button class="btn polos" data-a="muat">Coba lagi</button>' : '') + (p.html || '') + '</div></div>' : '') + isi + '</section>' + (kaki || '');
  }
  function simpanSaja() { return dariRingkas && (caraWaktu() ? langkah !== 'waktu' : langkah !== 'dokter'); }
  function kakiLangkah(teks) { return '<div class="kaki"><button class="btn polos" data-a="mundur" aria-label="Kembali ke langkah sebelumnya">' + ik('chevron-left') + 'Kembali</button><button class="btn utama" data-a="lanjut">' + esc(teks || (simpanSaja() ? 'Simpan' : 'Lanjut')) + '</button></div>'; }
  function judul(a, b) { return '<h1>' + a + '</h1>' + (b ? '<p class="sub">' + b + '</p>' : ''); }
  function field(k, label, isi, bantu, ops) { return '<div class="field" data-f="' + k + '"><label' + (/id="/.test(isi) ? ' for="f_' + k + '"' : '') + '>' + label + (ops ? ' <span class="opsional">(boleh dikosongkan)</span>' : '') + '</label>' + isi + (bantu ? '<div class="bantu">' + bantu + '</div>' : '') + '<div class="salah" role="alert"></div></div>'; }
  /* v2.6.0: kalimat pesan WhatsApp ditampilkan apa adanya di halaman: *tebal* dan tautan jadi bisa ditekan. */
  function tampilPesan(t) {
    return esc(t).replace(/https?:\/\/[^\s<]+/g, function (u) {
      var ekor = (u.match(/[.,!?)]+$/) || [''])[0], a = u.slice(0, u.length - ekor.length), nama = /(google\.(com|co\.id)\/maps|maps\.google|goo\.gl)/i.test(a) ? 'Buka di Google Maps' : /\/reservasi/i.test(a) ? 'halaman reservasi' : a;
      return '<a href="' + a + '" rel="noopener"' + (nama === 'halaman reservasi' ? ' data-a="lagi"' : ' target="_blank"') + '>' + nama + '</a>' + ekor;
    }).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
  }
  function warnaStatus(s) { return s === 'dikonfirmasi' ? 'hijau' : 'oranye'; }
  function input(k, atr) { return '<input class="in" id="f_' + k + '" data-k="' + k + '" value="' + esc(S[k]) + '" ' + (atr || '') + '>'; }
  function teksArea(k, ph, atr) { return '<textarea class="in" id="f_' + k + '" data-k="' + k + '" maxlength="300" placeholder="' + esc(ph) + '" ' + (atr || '') + '>' + esc(S[k]) + '</textarea>'; }
  function radio(k, v, isi, kelas, atr) { return '<button type="button" role="radio" aria-checked="' + (S[k] === v) + '" class="' + (kelas || 'pilih') + '" data-r="' + k + '" data-v="' + esc(v) + '" ' + (atr || '') + '>' + isi + '</button>'; }
  function tanda() { return '<span class="tanda">' + ik('check') + '</span>'; }
  function isianLahir() {
    var o = function (a, k, ph) { return '<select class="in" data-k="' + k + '" aria-label="' + ph + '"><option value="">' + ph + '</option>' + a.map(function (x) { return '<option value="' + x[0] + '"' + (S[k] === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>'; };
    var t = [], y = [], n = new Date().getFullYear(); for (var i = 1; i < 32; i++) t.push([('0' + i).slice(-2), i]); for (var j = n; j >= n - 105; j--) y.push([String(j), j]);
    return '<fieldset class="field" data-f="tgl_lahir"><legend>Tanggal lahir</legend><div class="lahir">' + o(t, 'lt', 'Tgl') + o(BLN.map(function (b, x) { return [('0' + (x + 1)).slice(-2), b]; }), 'lb', 'Bulan') + o(y, 'ly', 'Tahun') + '</div><div class="salah" role="alert"></div></fieldset>';
  }
  function isianWA(b, ops) { return field('wa', 'Nomor WhatsApp', input('wa', 'type="tel" inputmode="tel" autocomplete="tel" placeholder="Contoh: 081234567890" maxlength="20"'), b, ops); }

  var LAYAR = {
    awal: function () {
      var k = (opsi && opsi.klinik) || {}, t = terakhir && terakhir.id ? '<div class="info ' + warnaStatus(akhir && akhir.status) + '">' + ik('calendar-check') + '<div>' + (akhir ? 'Reservasi Anda ' + esc(tglPanjang(akhir.tanggal)) + ' pukul ' + esc(akhir.jam) + ': <b>' + esc(akhir.label) + '</b>' : 'Anda punya reservasi yang sudah dikirim dari HP ini.') + '<br><button class="btn polos" data-a="statusAkhir">Lihat status reservasi</button></div></div>' : '';
      layar(judul('Halo, mau periksa gigi?', 'Pilih salah satu untuk mulai. Hanya perlu beberapa menit.') + t +
        '<button class="pilih awal" data-a="baru"><span class="bulat">' + ik('user-plus') + '</span><span class="grow"><b>Pasien Baru</b><small>Belum pernah berobat di klinik ini</small></span>' + ik('chevron-right') + '</button>' +
        '<button class="pilih awal" data-a="lama"><span class="bulat">' + ik('user-round') + '</span><span class="grow"><b>Pasien Lama</b><small>Sudah pernah berobat di sini. Cukup nama lengkap dan tanggal lahir.</small></span>' + ik('chevron-right') + '</button>' +
        '<div class="info" style="margin-top:16px">' + ik('info') + '<div>Reservasi menjadi pasti setelah <b>dikonfirmasi Admin</b>. Data Anda hanya dipakai klinik.</div></div>' +
        (k.alamat || k.jam ? '<p class="alamat">' + [k.alamat, k.jam].filter(Boolean).map(esc).join('<br>') + '</p>' : '') + (urlMaps() ? '<div class="tengah">' + tombolMaps('') + '</div>' : ''));
    },
    kenalan: function () { layar(judul('Siapa nama Anda?', 'Isi data pasien yang akan diperiksa.') + field('nama', 'Nama lengkap', input('nama', 'autocomplete="name" autocapitalize="words" maxlength="80" placeholder="Sesuai KTP"')) + isianWA('Kabar konfirmasi dikirim ke nomor ini.') + '<div class="jebakan" aria-hidden="true"><label>Situs <input id="situs" tabindex="-1" autocomplete="off"></label></div>', kakiLangkah()); },
    lahir: function () { layar(judul('Tanggal lahir dan jenis kelamin') + isianLahir() + '<fieldset class="field" data-f="jk"><legend>Jenis kelamin</legend><div class="dua" role="radiogroup">' + radio('jk', 'P', '<span class="grow"><b>Perempuan</b></span>' + tanda()) + radio('jk', 'L', '<span class="grow"><b>Laki-laki</b></span>' + tanda()) + '</div><div class="salah" role="alert"></div></fieldset>', kakiLangkah()); },
    alamat: function () { layar(judul('Di mana alamat Anda?') + field('alamat', 'Alamat', teksArea('alamat', 'Jalan, nomor rumah, kelurahan, kota', 'autocomplete="street-address"')) + field('nik', 'NIK', input('nik', 'inputmode="numeric" maxlength="16" placeholder="16 angka di KTP"'), '', true) +
        (opsi && opsi.tahu ? field('tahu', 'Tahu klinik dari mana?', '<select class="in" id="f_tahu" data-k="tahu"><option value="">Pilih salah satu</option>' + opsi.tahu.map(function (x) { return '<option' + (S.tahu === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>', '', true) : ''), kakiLangkah()); },
    sehat: function () {
      layar(judul('Kondisi kesehatan', 'Agar dokter bisa merawat Anda dengan aman.') +
        '<fieldset class="field" data-f="alergi"><legend>Apakah ada alergi atau kondisi medis?</legend><div class="dua" role="radiogroup">' + radio('adaAlergi', 'tidak', '<span class="grow"><b>Tidak ada</b></span>' + tanda()) + radio('adaAlergi', 'ada', '<span class="grow"><b>Ada</b></span>' + tanda()) + '</div>' +
        (S.adaAlergi === 'ada' ? '<div style="margin-top:10px">' + teksArea('alergi', 'Contoh: alergi amoksisilin, darah tinggi, sedang hamil', 'aria-label="Tuliskan alergi atau kondisi medis"') + '</div>' : '') + '<div class="salah" role="alert"></div></fieldset>' +
        field('keluhan', 'Apa keluhan Anda?', teksArea('keluhan', 'Contoh: gigi belakang kanan berlubang dan ngilu')), kakiLangkah());
    },
    cari: function () { layar(judul('Selamat datang kembali', 'Isi nama lengkap dan tanggal lahir seperti yang tercatat di klinik. Demi privasi, data Anda tidak ditampilkan di halaman ini.') + field('nama', 'Nama lengkap', input('nama', 'autocomplete="name" autocapitalize="words" maxlength="80" placeholder="Sesuai data di klinik"')) + isianLahir() + isianWA('Hanya untuk mengirim konfirmasi.', true), kakiLangkah()); },
    perlu: function () {
      if (!opsi) return layar(judul('Untuk keperluan apa?') + tulang(4, 1), kakiLangkah());
      var KET = { konsultasi: 'Periksa gigi, atau belum tahu perlu perawatan apa', kontrol: 'Kunjungan lanjutan setelah perawatan' };
      layar(judul('Untuk keperluan apa?', 'Belum yakin? Pilih Konsultasi, nanti dokter yang menentukan.') + '<div class="field" data-f="keperluan"><div class="salah" role="alert" style="margin:0 0 10px"></div><div role="radiogroup" aria-label="Keperluan">' +
        opsi.jenis.map(function (j) { var n = KET[j.toLowerCase()]; return radio('perlu', 'j:' + j, '<span class="grow"><b>' + esc(j) + '</b>' + (n ? '<small>' + n + '</small>' : '') + '</span>' + tanda()); }).join('') +
        radio('perlu', 'lain', '<span class="grow"><b>Tulis sendiri</b><small>Bila keperluan Anda tidak ada di atas</small></span>' + tanda()) + '</div>' +
        (S.perlu === 'lain' ? '<div class="tulis"><label for="f_perluTeks">Keperluan Anda</label>' + input('perluTeks', 'maxlength="60" autocomplete="off" autocapitalize="sentences" placeholder="Contoh: pasang behel"') + '</div>' : '') + '</div>', kakiLangkah());
    },
    cara: function () {
      var t = function (v, i, a, b) { return '<button class="pilih awal" data-a="cara" data-v="' + v + '"><span class="bulat">' + i + '</span><span class="grow"><b>' + a + '</b><small>' + b + '</small></span>' + ik('chevron-right') + '</button>'; };
      layar(judul('Mau pilih yang mana?', 'Pilih cara yang paling mudah untuk Anda.') + t('dokter', ik('user-round'), 'Pilih dokter', 'Lihat jadwal dokter yang Anda inginkan') + t('waktu', ik('calendar-check'), 'Pilih tanggal &amp; jam', 'Lihat dokter yang tersedia di waktu Anda'),
        '<div class="kaki"><button class="btn polos utama" data-a="mundur" aria-label="Kembali ke langkah sebelumnya">' + ik('chevron-left') + 'Kembali</button></div>');
    },
    dokter: function () {
      if (caraWaktu()) return layarTersedia();
      if (!opsi) return layar(judul('Pilih dokter') + tulang(3, 1), kakiLangkah());
      var ada = opsi.dokter.filter(praktik), tak = opsi.dokter.filter(function (d) { return !praktik(d); });
      layar(judul('Pilih dokter', 'Setelah ini Anda memilih tanggal dan jam.') + '<div class="field" data-f="dokter_id"><div class="salah" role="alert" style="margin:0 0 10px"></div><div role="radiogroup" aria-label="Dokter">' + ada.concat(tak).map(function (d) {
        var buka = praktik(d), kh = (d.khusus || []).map(tglPendek), h = d.hari.map(function (x, i) { return x ? HARI[i] : ''; }); h = h.slice(1).concat(h[0]).filter(Boolean);
        return kartuDokter(d, buka ? (h.length === 7 ? 'Praktik setiap hari' : esc(h.join(', '))) + (kh.length ? (h.length ? '. Juga ' : '') + esc(kh.slice(0, 4).join(', ')) + (kh.length > 4 ? ', dan lainnya' : '') : '') : 'Jadwal belum tersedia', !buka);
      }).join('') + '</div></div>', kakiLangkah());
    },
    waktu: function () { layar(judul('Pilih tanggal dan jam', esc(namaPerlu()) + (caraWaktu() ? '. Setelah ini Anda memilih dokter.' : ' dengan ' + esc((dokterKini() || {}).nama || ''))) + '<div class="field" data-f="jam"><div id="wkt"></div><div class="salah" role="alert"></div></div>', kakiLangkah()); gambarWaktu(); },
    ringkas: function () {
      var b = function (l, v, k) { return '<div><span class="grow"><small>' + l + '</small><b>' + esc(v) + '</b></span>' + (k ? '<button class="ubah" data-a="ubah" data-ke="' + k + '" aria-label="Ubah ' + l.toLowerCase() + '">Ubah</button>' : '') + '</div>'; };
      var baru = S.tipe === 'baru';
      layar(judul('Sudah benar semua?', 'Periksa dulu sebelum dikirim.') +
        '<div class="ringkas">' + b('Tanggal dan jam', tglPanjang(S.tanggal) + ', pukul ' + S.jam, 'waktu') + b('Dokter', (dokterKini() || {}).nama, 'dokter') + b('Keperluan', namaPerlu(), 'perlu') + '</div>' +
        '<div class="ringkas">' + b('Nama', S.nama.trim().replace(/\s+/g, ' '), baru ? 'kenalan' : 'cari') + b('WhatsApp', waTampil(S.wa) || 'Memakai nomor di data klinik', baru ? 'kenalan' : 'cari') + b('Tanggal lahir', (+S.lt) + ' ' + BLN[+S.lb - 1] + ' ' + S.ly, baru ? 'lahir' : 'cari') +
        (baru ? b('Jenis kelamin', S.jk === 'P' ? 'Perempuan' : 'Laki-laki', 'lahir') + b('Alamat', S.alamat, 'alamat') + (S.nik ? b('NIK', S.nik, 'alamat') : '') + (S.tahu ? b('Tahu klinik dari', S.tahu, 'alamat') : '') + b('Alergi atau kondisi medis', S.adaAlergi === 'ada' ? S.alergi : 'Tidak ada', 'sehat') + b('Keluhan', S.keluhan, 'sehat') : '') + '</div>' +
        (baru ? '' : field('keluhan', 'Keluhan atau catatan untuk dokter', teksArea('keluhan', 'Contoh: tambalan lepas'), '', true)) +
        '<div class="info">' + ik('info') + '<div>Setelah dikirim, jam ini ditahan untuk Anda sambil <b>menunggu konfirmasi Admin</b>.</div></div>', kakiLangkah('Kirim reservasi'));
    },
    hasil: function () {
      if (!hasil) return layar('<div class="hasil">' + judul('Memeriksa status…') + tulang(3, 1) + '</div>');
      var H = {
        menunggu: ['', 'clock', 'Reservasi terkirim', 'Menunggu konfirmasi', 'Jam ini sudah ditahan untuk Anda, tetapi <b>belum pasti</b>. ' + (hasil.kabar === 'tidak_ada' ? 'Kami belum punya nomor WhatsApp Anda, jadi <b>cek statusnya di halaman ini ya</b>. Halaman ini memperbarui sendiri.' : 'Admin akan memeriksa dan mengabari Anda lewat WhatsApp' + (hasil.kabar === 'data' ? ' ke nomor yang tercatat di klinik' : '') + '. Status di halaman ini juga memperbarui sendiri.')],
        dikonfirmasi: ['ok', 'circle-check', 'Reservasi dikonfirmasi', 'Dikonfirmasi', 'Sampai jumpa di klinik. Mohon datang 10 menit lebih awal.'],
        ditolak: ['tolak', 'info', 'Yuk, pilih jam lain', 'Pilih jam lain', 'Mohon maaf, klinik belum bisa menerima jam ini. Silakan pilih jam lain.'],
        batal: ['tolak', 'info', 'Jadwal dibatalkan', 'Dibatalkan', 'Jadwal ini sudah dibatalkan. Silakan buat reservasi baru bila masih diperlukan.']
      }[hasil.status];
      var k = (opsi && opsi.klinik) || {}, w = wa62(k.telepon), v = { nama_klinik: k.nama || '', tanggal: tglPanjang(hasil.tanggal), jam: hasil.jam, dokter: hasil.dokter },
        t = String((opsi && opsi.tanya) || 'Halo {nama_klinik}, saya mau tanya soal reservasi saya {tanggal} pukul {jam} sama {dokter} ya.').replace(/\{(\w+)\}/g, function (m, n) { return v[n] != null ? v[n] : m; }), pesan = hasil.pesan ? tampilPesan(hasil.pesan) : '';
      layar('<div class="hasil"><div class="lencana ' + H[0] + '">' + ik(H[1]) + '</div><span class="status ' + H[0] + '">' + esc(hasil.label || H[3]) + '</span>' + judul(H[2], pesan ? '' : H[4]) + (pesan ? '<div class="pesan-wa">' + pesan + '</div>' : '') +
        '<div class="ringkas"><div><span class="grow"><small>Tanggal dan jam</small><b>' + esc(tglPanjang(hasil.tanggal)) + ', pukul ' + esc(hasil.jam) + '</b></span></div><div><span class="grow"><small>Dokter</small><b>' + esc(hasil.dokter) + '</b></span></div>' + (k.alamat ? '<div><span class="grow"><small>Alamat klinik</small><b>' + esc(k.alamat) + '</b></span></div>' : '') + '</div><div class="tumpuk">' +
        (hasil.status === 'dikonfirmasi' && pesan.indexOf('Buka di Google Maps') < 0 ? tombolMaps('lebar') : '') +
        (hasil.status === 'menunggu' ? '<button class="btn lebar" data-a="cek">Periksa status sekarang</button>' : hasil.status === 'dikonfirmasi' ? '' : '<button class="btn lebar" data-a="lagi">Pilih jam lain</button>') +
        (w ? '<a class="btn polos lebar" href="https://wa.me/' + w + '?text=' + encodeURIComponent(t) + '" target="_blank" rel="noopener">' + ik('message-circle') + 'Chat klinik</a>' : '') + (hasil.status === 'menunggu' ? tombolMaps('lebar') : '') +
        (hasil.status === 'menunggu' || hasil.status === 'dikonfirmasi' ? '<button class="btn polos lebar" data-a="lagi">Buat reservasi lain</button>' : '') + '</div></div>');
    }
  };
  function kartuDokter(d, ket, mati) {
    var n = d.nama.replace(/^drg\.?\s*/i, '');
    return radio('dokter', d.id, '<span class="bulat">' + (/^(https:|data:image)/.test(d.foto) ? '<img src="' + esc(d.foto) + '" alt="" referrerpolicy="no-referrer">' : esc(n.charAt(0).toUpperCase())) + '</span><span class="grow"><b>' + esc(d.nama) + '</b><small>' + esc(d.spesialisasi || 'Dokter gigi umum') + '</small><small>' + ket + '</small></span>' + tanda(), 'pilih', mati ? 'disabled' : '');
  }
  /* v2.11.0: hanya dokter yang jamnya kosong pada tanggal dan jam pilihan pasien. Server tetap memeriksa ulang saat reservasi dikirim. */
  function layarTersedia() {
    var j = judul('Pilih dokter yang tersedia', esc(tglPanjang(S.tanggal)) + ', pukul ' + esc(S.jam)); gambarAkhir = tandaTersedia();
    if (!gambarAkhir) return layar(j + (pesanAtas && pesanAtas.ulang ? '' : tulang(3, 1)), kakiLangkah());
    var a = dokterTersedia(); if (S.dokter && !a.some(function (d) { return d.id === S.dokter; })) { S.dokter = ''; catat(); }
    layar(j + (a.length ? '<div class="field" data-f="dokter_id"><div class="salah" role="alert" style="margin:0 0 10px"></div><div role="radiogroup" aria-label="Dokter yang tersedia">' + a.map(function (d) { return kartuDokter(d, 'Tersedia pukul ' + esc(S.jam)); }).join('') + '</div></div>' :
      '<div class="info oranye">' + ik('info') + '<div>Jam ini baru saja terisi. Silakan pilih jam lain.<br><button class="btn polos" data-a="keWaktu">Pilih jam lain</button></div></div>'), a.length ? kakiLangkah() : '');
  }
  function tulang(n, kol) { var s = ''; for (var i = 0; i < n; i++) s += '<div class="tulang"></div>'; return '<div class="jam-grid" aria-label="Memuat"' + (kol ? ' style="grid-template-columns:1fr"' : '') + '>' + s + '</div>'; }

  /* v2.9.0: tanggal klinik libur beserta keterangannya. Tanggal berurutan dengan keterangan sama ditulis sekali. */
  function infoLibur(hari) {
    var g = []; hari.forEach(function (h, i) { if (!h.libur) return; var t = g[g.length - 1]; if (t && t.i === i - 1 && t.ket === h.libur) { t.b = h.tgl; t.i = i; } else g.push({ a: h.tgl, b: h.tgl, i: i, ket: h.libur }); });
    var tt = function (t) { return HARI[hariKe(t)] + ', ' + (+t.slice(8)) + ' ' + BLN[+t.slice(5, 7) - 1]; };
    return g.length ? '<div class="info oranye">' + ik('info') + '<div>' + g.slice(0, 3).map(function (x) { return '<b>Klinik libur ' + tt(x.a) + (x.b > x.a ? ' sampai ' + tt(x.b) : '') + '</b><br>' + esc(x.ket) + '.'; }).join('<br>') + ' Silakan pilih tanggal lain.</div></div>' : '';
  }
  function gambarWaktu() {
    var el = $('#wkt'); if (!el) return; var gab = caraWaktu(), x = gab ? { d: jadwalGabungan() } : slot[kunciSlot()], gulir = $('.tgl-baris', el), kiri = gulir ? gulir.scrollLeft : null;
    if (gab && !x.d && pesanAtas && pesanAtas.ulang) { el.innerHTML = ''; return; }
    if (!x || !x.d) { el.innerHTML = '<p class="bantu">Memuat jam yang tersedia…</p>' + tulang(9); return; }
    var hari = x.d.hari.filter(function (h) { return h.slot.length || h.libur; }), adaBuka = function (h) { return h.slot.some(function (s) { return s.buka; }); };
    var tutup = infoLibur(x.d.hari);
    if (!hari.some(adaBuka)) { S.tanggal = S.jam = ''; el.innerHTML = tutup + '<div class="info oranye">' + ik('info') + '<div>Belum ada jam yang tersedia dalam ' + (x.d.hari.length || opsi.hari_maks || 30) + ' hari ke depan. ' + (gab ? 'Silakan hubungi klinik.' : 'Silakan pilih dokter lain.<br><button class="btn polos" data-a="ubah" data-ke="dokter">Pilih dokter lain</button>') + '</div></div>'; return; }
    var kini = hari.filter(function (h) { return h.tgl === S.tanggal && !h.libur; })[0]; if (!kini) { kini = hari.filter(adaBuka)[0]; S.tanggal = kini.tgl; S.jam = ''; }
    if (S.jam && !kini.slot.some(function (s) { return s.jam === S.jam && s.buka; })) { S.jam = ''; $('[data-f=jam]').classList.add('err'); $('[data-f=jam] .salah').textContent = 'Jam yang tadi dipilih baru saja terisi. Silakan pilih jam lain.'; }
    if (gab && S.dokter && S.jam && !bukaPada(S.dokter, S.tanggal, S.jam)) S.dokter = '';
    catat();
    var grup = [['Pagi', 0, 11], ['Siang', 11, 15], ['Sore', 15, 18], ['Malam', 18, 24]];
    el.innerHTML = tutup + '<div class="tgl-baris" role="radiogroup" aria-label="Tanggal">' + hari.map(function (h) {
      var b = adaBuka(h); return radio('tanggal', h.tgl, '<span>' + HARI[hariKe(h.tgl)] + '</span><b>' + (+h.tgl.slice(8)) + '</b><span>' + (b ? BLN[+h.tgl.slice(5, 7) - 1].slice(0, 3) : h.libur ? 'Libur' : 'Penuh') + '</span>', 'tgl' + (b ? '' : ' habis'), 'aria-label="' + tglPanjang(h.tgl) + (b ? '' : h.libur ? ', klinik libur' : ', penuh') + '"' + (h.libur ? ' disabled' : ''));
    }).join('') + '</div><h2 style="margin-top:8px">' + tglPanjang(kini.tgl) + '</h2>' + (kini.ket ? '<div class="info">' + ik('info') + '<div><b>' + esc((dokterKini() || {}).nama || '') + '</b><br>' + esc(kini.ket) + '</div></div>' : '') + grup.map(function (g) {
      var a = kini.slot.filter(function (s) { var j = +s.jam.slice(0, 2); return j >= g[1] && j < g[2]; }); if (!a.length) return '';
      return '<h2>' + g[0] + '</h2><div class="jam-grid" role="radiogroup" aria-label="Jam ' + g[0].toLowerCase() + '">' + a.map(function (s) { return radio('jam', s.jam, '<b>' + s.jam + '</b><span>' + (!s.buka ? 'Penuh' : gab ? s.n + ' dokter' : 'Tersedia') + '</span>', 'jam', s.buka ? '' : 'disabled'); }).join('') + '</div>';
    }).join('');
    var br = $('.tgl-baris', el), pil = $('[aria-checked=true]', br); if (kiri != null) br.scrollLeft = kiri; else if (pil) br.scrollLeft = pil.offsetLeft - br.clientWidth / 2 + 41;
  }

  /* ---------------- Navigasi: tombol Kembali HP = langkah sebelumnya ---------------- */
  function gambar(diam) {
    (LAYAR[langkah] || LAYAR.awal)();
    if (!diam) { window.scrollTo(0, 0); var i = $('#isi'); if (i) i.focus({ preventScroll: true }); }
  }
  function ke(l, ganti) {
    langkah = l; if (l !== 'waktu') pesanAtas = null;
    history[ganti ? 'replaceState' : 'pushState']({ l: l }, ''); gambar();
    if (l === 'dokter' || l === 'waktu') siapkanSlot();
    if (l === 'waktu' && !caraWaktu() && basi(slot[kunciSlot()])) ambilSlot(S.dokter);
  }
  window.addEventListener('popstate', function (e) { var l = (e.state && e.state.l) || 'awal'; if (hasil && l !== 'awal') { l = 'hasil'; } if (l !== 'awal' && l !== 'hasil' && !S.tipe) l = 'awal'; if (l === 'awal') hasil = null; dariRingkas = false; langkah = langkahSah(l); pesanAtas = null; gambar(); if (pakaiSlot()) segarkanSlot(); });

  function salah(f) { var p = null; Object.keys(f).forEach(function (k) { var e = $('[data-f="' + k + '"]'); if (!e) return; e.classList.add('err'); $('.salah', e).textContent = f[k]; p = p || e; }); if (p) { p.scrollIntoView({ block: 'center', behavior: 'smooth' }); var i = $('.in', p); if (i) i.focus({ preventScroll: true }); } return !!p; }
  var PERIKSA = {
    kenalan: function (f) { if (S.nama.trim().length < 2) f.nama = 'Nama belum diisi'; if (!wa62(S.wa)) f.wa = 'Nomor belum benar. Contoh: 081234567890'; },
    lahir: function (f) { if (!lahirSah()) f.tgl_lahir = 'Pilih tanggal, bulan, dan tahun yang benar'; if (!S.jk) f.jk = 'Pilih salah satu'; },
    alamat: function (f) { if (S.alamat.trim().length < 5) f.alamat = 'Alamat belum diisi'; var n = S.nik.replace(/\D/g, ''); if (S.nik && n.length !== 16) f.nik = 'NIK harus 16 angka, atau kosongkan saja'; },
    sehat: function (f) { if (!S.adaAlergi) f.alergi = 'Pilih salah satu'; else if (S.adaAlergi === 'ada' && S.alergi.trim().length < 3) f.alergi = 'Tuliskan alergi atau kondisinya'; if (S.keluhan.trim().length < 3) f.keluhan = 'Tuliskan keluhan singkat'; },
    cari: function (f) { if (S.nama.trim().length < 2) f.nama = 'Nama lengkap belum diisi'; if (S.wa.trim() && !wa62(S.wa)) f.wa = 'Nomor belum benar. Contoh: 081234567890, atau kosongkan saja'; if (!lahirSah()) f.tgl_lahir = 'Pilih tanggal, bulan, dan tahun yang benar'; },
    perlu: function (f) { if (!S.perlu) f.keperluan = 'Pilih salah satu keperluan'; else if (S.perlu === 'lain' && namaPerlu().length < 3) f.keperluan = 'Tuliskan keperluan Anda'; },
    dokter: function (f) { if (!S.dokter) f.dokter_id = 'Pilih salah satu dokter'; },
    waktu: function (f) { if (!S.jam) f.jam = caraWaktu() ? 'Pilih salah satu jam yang tersedia' : 'Pilih salah satu jam yang bertanda Tersedia'; },
    ringkas: function () { }
  };
  function tunggu(ya, teks) { sibuk = ya; $$('.kaki .btn').forEach(function (b) { b.disabled = ya; }); var b = $('[data-a=lanjut]'); if (b && ya) b.innerHTML = '<span class="putar"></span>' + teks; }
  function maju() {
    var u = urut(), i = u.indexOf(langkah);
    // sesudah "Ubah" dari ringkasan: kembali ke ringkasan bila semua masih lengkap
    if (dariRingkas && S.jam && S.dokter && (caraWaktu() || langkah !== 'dokter')) { dariRingkas = false; return ke('ringkas'); }
    ke(u[i + 1]);
  }
  function lanjut() {
    if (sibuk) return; var f = {}; $$('.err').forEach(function (e) { e.classList.remove('err'); });
    PERIKSA[langkah](f); if (salah(f)) return;
    if (langkah === 'kenalan' && $('#situs') && $('#situs').value) S.situs = $('#situs').value;
    if (langkah === 'cari') {
      tunggu(true, 'Memeriksa…');
      return api('resv.cekPasien', { nama: S.nama, wa: S.wa, tgl_lahir: lahir() }).then(function (d) {
        tunggu(false); if (d.cocok) { maju(); if (langkah === 'perlu') { pesanAtas = { j: 'hijau', i: 'circle-check', t: 'Data Anda ditemukan. Silakan lanjutkan.' }; gambar(); } return; }
        alihBaru();
      }, galat);
    }
    if (langkah === 'ringkas') return kirim();
    maju();
  }
  /* Data pasien lama tidak ditemukan → langsung diteruskan sebagai Pasien Baru; nama, nomor, tanggal lahir, dan pilihan jam tetap terisi. */
  function alihBaru() {
    S.tipe = 'baru'; dariRingkas = false; catat(); ke('kenalan');
    pesanAtas = { j: 'biru', t: 'Data Anda belum ada di sistem kami, jadi kami lanjutkan sebagai Pasien Baru. Isian Anda tadi sudah terbawa.', html: '<br><button class="btn polos" data-a="lama">Salah ketik? Periksa lagi</button>' };
    gambar();
  }
  function galat(e) { tunggu(false); pesanAtas = { j: 'merah', t: e.message }; gambar(); }
  function kirim() {
    if (!S.kunci) S.kunci = acak(); catat(); tunggu(true, 'Mengirim…');
    var d = { tipe: S.tipe, nama: S.nama, wa: S.wa, tgl_lahir: lahir(), keluhan: S.keluhan, dokter_id: S.dokter, jenis: namaPerlu(), tanggal: S.tanggal, jam: S.jam, kunci: S.kunci, situs: S.situs || '' };
    if (S.tipe === 'baru') { d.jk = S.jk; d.alamat = S.alamat; d.nik = S.nik; d.tahu_dari = S.tahu; d.alergi = S.adaAlergi === 'ada' ? S.alergi : 'Tidak ada'; }
    api('resv.kirim', { data: d }).then(function (r) {
      tunggu(false); hasil = akhir = r; mulaiPantau = Date.now(); terakhir = { id: r.id, kunci: S.kunci }; simpan(LS, 'mdc_resv_akhir', terakhir);
      S = Object.assign({}, KOSONG); simpan(SS, 'mdc_resv', null); slot = {}; ke('hasil');
      api('resv.kabari').catch(function () { });                       // Telegram staf, tanpa ditunggu pasien
    }, function (e) {
      if (e.code === 'SLOT_PENUH') { tunggu(false); slot = {}; S.jam = ''; catat(); pesanAtas = { j: 'oranye', t: e.message }; return ke('waktu'); }
      if (e.code === 'TIDAK_COCOK') { tunggu(false); return alihBaru(); }
      galat(e);
    });
  }
  /* v2.6.0: status memperbarui sendiri. Menunggu: tiap 20 detik (setelah 10 menit tiap 60 detik); sudah dikonfirmasi: tiap 60 detik,
     karena Admin bisa memindah atau membatalkan jadwal. Berhenti saat halaman tidak dilihat. */
  var mulaiPantau = Date.now(), cekAkhir = 0;
  function pantauStatus(segera) {
    if (document.hidden || !terakhir || (langkah !== 'hasil' && langkah !== 'awal')) return;
    var kini = langkah === 'hasil' ? hasil : akhir; if (kini && (kini.status === 'ditolak' || kini.status === 'batal')) return;
    var jeda = langkah === 'hasil' && (!kini || kini.status === 'menunggu') && Date.now() - mulaiPantau < 600000 ? 19000 : 59000;
    if (segera || Date.now() - cekAkhir > jeda) cekStatus(true);
  }
  function cekStatus(diam) {
    if (!terakhir) return; cekAkhir = Date.now(); var b = $('[data-a=cek]'); if (b && !diam) { b.disabled = true; b.textContent = 'Memeriksa…'; }
    api('resv.status', terakhir).then(function (r) { var sama = JSON.stringify(langkah === 'hasil' ? hasil : akhir) === JSON.stringify(r); akhir = r; if (langkah === 'awal' && !sama) return gambar(true); if (langkah === 'hasil') hasil = r; if (langkah === 'hasil' && !(diam && sama)) { gambar(true); var c = $('[data-a=cek]'); if (c) c.textContent = 'Masih menunggu. Periksa lagi'; } },
      function (e) { if (e.code === 'NOT_FOUND') { terakhir = akhir = null; simpan(LS, 'mdc_resv_akhir', null); } if (langkah !== 'hasil') { if (langkah === 'awal' && !terakhir) gambar(true); return; } if (!diam || !hasil) { if (e.code === 'NOT_FOUND') return ke('awal', true); pesanAtas = { j: 'merah', t: e.message, ulang: true }; gambar(true); } });
  }
  setInterval(function () { pantauStatus(); }, 5000);
  document.addEventListener('visibilitychange', function () { if (document.hidden) return; mulaiPantau = Date.now(); pantauStatus(true); if (pakaiSlot()) segarkanSlot(); });

  /* ---------------- Peristiwa ---------------- */
  var AKSI = {
    baru: function () { S.tipe = 'baru'; catat(); ke('kenalan'); siapkanSlot(); }, lama: function () { S.tipe = 'lama'; catat(); ke('cari'); siapkanSlot(); },
    cara: function (b) { var v = b.getAttribute('data-v'); if (S.cara !== v) S.dokter = S.tanggal = S.jam = ''; S.cara = v; catat(); maju(); },
    keWaktu: function () { S.jam = ''; catat(); ke('waktu', true); },
    lanjut: lanjut, mundur: function () { if (!sibuk) { var u = urut(), i = u.indexOf(langkah); if (dariRingkas) { dariRingkas = false; if (S.jam && S.dokter) return ke('ringkas', true); } ke(i > 0 ? u[i - 1] : 'awal', true); } },
    ubah: function (b) { dariRingkas = langkah === 'ringkas'; ke(b.getAttribute('data-ke')); },
    muat: function () { pesanAtas = null; if (langkah === 'hasil') { gambar(true); return cekStatus(); } gambar(true); if (!opsi) ambilOpsi(); else if (caraWaktu() && pakaiSlot()) siapkanSlot(); else if (langkah === 'waktu') ambilSlot(S.dokter); else ambilOpsi(); },
    cek: function () { cekStatus(); }, statusAkhir: function () { mulaiPantau = Date.now(); hasil = akhir; ke('hasil'); cekStatus(!!hasil); },
    lagi: function () { hasil = null; ke('awal'); }
  };
  akar.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]'); if (b) { if (b.tagName === 'A') e.preventDefault(); if (!b.disabled) AKSI[b.getAttribute('data-a')](b); return; }
    b = e.target.closest('[data-r]'); if (!b || b.disabled) return;
    var k = b.getAttribute('data-r'), v = b.getAttribute('data-v'); if (S[k] !== v && k === 'dokter' && !caraWaktu()) { S.jam = ''; }
    if (k === 'tanggal' && S.tanggal !== v) S.jam = '';
    S[k] = v; if (k === 'jam' && caraWaktu() && S.dokter && !bukaPada(S.dokter, S.tanggal, v)) S.dokter = '';
    catat(); var f = b.closest('[data-f]'); if (f) f.classList.remove('err');
    if (k === 'tanggal') { gambarWaktu(); return; }
    if (k === 'adaAlergi') { gambar(true); if (v === 'ada') $('#f_alergi').focus(); return; }
    if (k === 'perlu') { gambar(true); if (v === 'lain') { var ip = $('#f_perluTeks'); ip.focus(); ip.scrollIntoView({ block: 'center' }); } siapkanSlot(); return; }   // jadwal diambil lebih dulu, sebelum pasien sampai di layar jam
    $$('[data-r="' + k + '"]').forEach(function (x) { x.setAttribute('aria-checked', String(x === b)); });
  });
  function ubahIsian(e) { var k = e.target.getAttribute && e.target.getAttribute('data-k'); if (!k) return; S[k] = e.target.value; catat(); var f = e.target.closest('[data-f]'); if (f) f.classList.remove('err'); }
  akar.addEventListener('input', ubahIsian); akar.addEventListener('change', ubahIsian);
  akar.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); lanjut(); } });

  // Muat ulang di tengah pengisian: isian tetap ada, mulai lagi dari langkah terakhir yang tercatat di riwayat
  var h = history.state && history.state.l; if (h && h !== 'hasil' && S.tipe && urut().indexOf(h) >= 0) langkah = langkahSah(h);
  ke(langkah, true); ambilOpsi(); pantauStatus(true);
})();
