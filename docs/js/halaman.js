/* =====================================================================
 * MILLE DCMS — HALAMAN 1: Dashboard, Jadwal & Antrean, Pasien, Rekam Medis (form)
 * Setiap halaman mendeklarasikan muat(q, param) dengan kunci yang SAMA
 * dengan render → prefetch per peran & per niat bekerja (turbo2 §4.4).
 * ===================================================================== */
(function (W) {
  'use strict';
  var M = W.MD, $ = M.$, $$ = M.$$, esc = M.esc, ik = M.ik, F = M.F, D = document;
  var STATUS = ['Terjadwal', 'Hadir', 'Sedang Tindakan', 'Menunggu Kasir', 'Selesai'];
  /* v2.0.0: identitas tiap status (kelas warna, ikon, tombol langkah berikutnya) dipakai di papan, daftar, dan strip */
  var GAYA_STATUS = {
    'Terjadwal': { k: 'st-terjadwal', i: 'calendar-clock', lanjut: 'Pasien Hadir', il: 'user-round' },
    'Hadir': { k: 'st-hadir', i: 'user-round', lanjut: 'Mulai Tindakan', il: 'stethoscope', ket: 'Menunggu dipanggil' },
    'Sedang Tindakan': { k: 'st-tindakan', i: 'stethoscope' },
    'Menunggu Kasir': { k: 'st-kasir', i: 'receipt', lanjut: 'Selesai', il: 'check' },
    'Selesai': { k: 'st-selesai', i: 'circle-check' }, 'Batal': { k: 'st-batal', i: 'ban' }
  };
  function pilStatus(s) { var g = GAYA_STATUS[s] || {}; return '<span class="pil-status ' + (g.k || '') + '">' + ik(g.i || 'circle-dot', 'k') + esc(s) + '</span>'; }
  var WARNA_STATUS = { 'Terjadwal': '', 'Hadir': 'hijau', 'Sedang Tindakan': 'biru', 'Menunggu Kasir': 'kuning', 'Selesai': 'hijau', 'Batal': 'merah' };
  function peran() { return Sesi.me ? Sesi.me.peran : ''; }
  function bisa(roles) { return roles.indexOf(peran()) >= 0; }
  function master() { return Sesi.boot.master; }
  function kosong(ikon, teks, tombol) { return '<div class="kosong"><div class="bulat">' + ik(ikon, 'b') + '</div><div>' + teks + '</div>' + (tombol || '') + '</div>'; }
  function badgeStatus(s) { return GAYA_STATUS[s] ? pilStatus(s) : '<span class="badge ' + (WARNA_STATUS[s] || '') + '">' + esc(s) + '</span>'; }
  function tag(j) { return '<span class="tag tag-' + esc(String(j || '').split(' ')[0]) + '">' + esc(j || '-') + '</span>'; }
  function opsi(arr, nilai, kosongLbl) { return (kosongLbl ? '<option value="">' + esc(kosongLbl) + '</option>' : '') + arr.map(function (o) { var v = typeof o === 'string' ? o : o.v, l = typeof o === 'string' ? o : o.l; return '<option value="' + esc(v) + '"' + (String(v) === String(nilai == null ? '' : nilai) ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join(''); }
  function opsiDokter(nilai, kosongLbl) { return opsi(master().dokter.map(function (d) { return { v: d.id, l: (d.gelar ? d.gelar + ' ' : '') + d.nama }; }), nilai, kosongLbl); }
  function telat(j) { return j.status === 'Terjadwal' && j.tanggal === F.hariIni() && j.jam < F.jamKini(); }
  function menitTelat(j) { var k = F.jamKini().split(':'), a = j.jam.split(':'); return (+k[0] * 60 + +k[1]) - (+a[0] * 60 + +a[1]); }

  /* =====================================================================
   * GRAFIK SVG (tanpa pustaka)
   * ===================================================================== */
  /* v2.1.0: warna kategori BAWAAN ditampilkan dalam palet baru; warna yang dipilih Owner sendiri tetap dipakai apa adanya. */
  var PAI = { '#4E7A93': '#3F6F6C', '#2F5DA8': 'var(--pai-kopi)', '#3E8E6E': '#86AFA6', '#D9825B': '#D98E4E', '#5FAE8F': '#B5C7BE', '#E9B949': '#E8C9A0', '#526878': '#3F6F6C', '#1D5FBF': 'var(--pai-kopi)', '#1B7A4B': '#86AFA6', '#B3362B': '#D98E4E', '#0F6B78': '#B5C7BE', '#7A4A9E': '#E8C9A0', '#8A6FB0': '#24474A', '#B8CAD6': '#EFE3D0' };
  /* v2.6.0: warna kategori untuk tulisan & tombol di rekam medis. Warna muda pilihan Owner digelapkan sampai terbaca (kontras 4,5:1 dengan putih). */
  function warnaPekat(w) {
    var m = /^#([0-9a-f]{6})$/i.exec(String(w || '').trim()) || [0, '526878'], c = [0, 2, 4].map(function (i) { return parseInt(m[1].substr(i, 2), 16); });
    var terang = function () { var l = c.map(function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * l[0] + .7152 * l[1] + .0722 * l[2]; };
    while (1.05 / (terang() + .05) < 4.5) c = c.map(function (v) { return Math.floor(v * .94); });
    return 'rgb(' + c.join(',') + ')';
  }
  function warnaPai(w) { return PAI[String(w || '').toUpperCase()] || w; }
  var Grafik = {
    area: function (data, seri) {
      var lebarL = W.innerWidth || 390, w = Math.round(Math.max(300, Math.min(760, lebarL < 900 ? lebarL - 64 : (lebarL - (Shell.sb === 'penuh' ? 248 : 76) - 48) * (lebarL >= 1100 ? .62 : 1) - 40))), h = 170, kiri = 28, bawah = 140, atas = 18, n = data.length;
      var maks = Math.max(1, Math.max.apply(null, data.map(function (d) { return Math.max.apply(null, seri.map(function (s) { return d[s.k] || 0; })); })));
      maks = Math.ceil(maks * 1.2);
      var x = function (i) { return kiri + 8 + i * ((w - kiri - 16) / Math.max(1, n - 1)); }, y = function (v) { return bawah - (v / maks) * (bawah - atas); };
      var garis = [0, .5, 1].map(function (f) { var yy = y(maks * f); return '<line x1="' + kiri + '" x2="' + (w - 4) + '" y1="' + yy + '" y2="' + yy + '" stroke="var(--border)" stroke-dasharray="3 3"/><text x="0" y="' + (yy + 3) + '">' + Math.round(maks * f) + '</text>'; }).join('');
      var jalur = function (k) { return data.map(function (d, i) { var px = x(i), py = y(d[k] || 0); if (!i) return 'M' + px + ' ' + py; var p0 = x(i - 1), q0 = y(data[i - 1][k] || 0), cx = (p0 + px) / 2; return 'C' + cx + ' ' + q0 + ',' + cx + ' ' + py + ',' + px + ' ' + py; }).join(' '); };
      var isi = seri.map(function (s, si) {
        var j = jalur(s.k), puncak = 0; data.forEach(function (d, i) { if ((d[s.k] || 0) > (data[puncak][s.k] || 0)) puncak = i; });
        var px = x(puncak), py = y(data[puncak][s.k] || 0);
        return '<defs><linearGradient id="g' + si + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + s.w + '" stop-opacity=".72"/><stop offset="1" stop-color="' + s.w + '" stop-opacity=".12"/></linearGradient></defs>' +
          '<path d="' + j + ' L' + x(n - 1) + ' ' + bawah + ' L' + x(0) + ' ' + bawah + ' Z" fill="url(#g' + si + ')"/><path d="' + j + '" fill="none" stroke="' + s.w + '" stroke-width="2.4" stroke-linecap="round"/>' +
          (data[puncak][s.k] ? '<circle cx="' + px + '" cy="' + py + '" r="3.5" fill="' + s.w + '"/><rect x="' + Math.min(w - 64, Math.max(kiri, px - 30)) + '" y="' + Math.max(0, py - 22) + '" width="60" height="16" rx="8" fill="' + s.w + '"/><text x="' + (Math.min(w - 64, Math.max(kiri, px - 30)) + 30) + '" y="' + (Math.max(0, py - 22) + 11) + '" text-anchor="middle" style="fill:var(--g-teks);font-weight:600;font-size:9px">Puncak ' + data[puncak][s.k] + '</text>' : '');
      }).join('');
      var label = data.map(function (d, i) { return '<text x="' + x(i) + '" y="' + (bawah + 16) + '" text-anchor="middle">' + F.bulan(d.bulan + '-01') + '</text>'; }).join('');
      return '<svg class="grafik" viewBox="0 0 ' + w + ' ' + h + '" width="100%" role="img" aria-label="Grafik tren">' + garis + isi + label + '</svg>' +
        '<div class="baris wrap" style="gap:16px;margin-top:6px">' + seri.map(function (s) { return '<span class="baris kecil muted"><i style="width:12px;height:12px;border-radius:50%;background:' + s.w + ';display:inline-block"></i>' + esc(s.l) + '</span>'; }).join('') + '</div>';
    },
    donat: function (data) {
      var total = data.reduce(function (a, d) { return a + d.jumlah; }, 0);
      if (!total) return kosong('chart-column', 'Belum ada tindakan tercatat 6 bulan terakhir.');
      var sudut = -Math.PI / 2, ttk = function (a) { return (60 + 56 * Math.cos(a)).toFixed(2) + ' ' + (60 + 56 * Math.sin(a)).toFixed(2); };   // v2.1.0: pai penuh
      var irisan = data.map(function (d) {
        var p = d.jumlah / total, a = sudut, b = a + p * 2 * Math.PI; sudut = b;
        if (p >= .9999) return '<circle cx="60" cy="60" r="56" fill="' + esc(warnaPai(d.warna)) + '"/>';
        return p > 0 ? '<path d="M60 60L' + ttk(a) + 'A56 56 0 ' + (p > .5 ? 1 : 0) + ' 1 ' + ttk(b) + 'Z" fill="' + esc(warnaPai(d.warna)) + '" stroke="var(--surface)" stroke-width="1.5" stroke-linejoin="round"/>' : '';
      }).join('');
      return '<div class="muted kecil" style="margin:-8px 0 14px 18px">Total ' + total + ' tindakan</div><div class="komposisi"><svg viewBox="0 0 120 120" class="grafik" role="img" aria-label="Komposisi tindakan">' + irisan + '</svg>' +
        '<div class="legenda grow">' + data.map(function (d) { return '<span><i style="background:' + esc(warnaPai(d.warna)) + '"></i><span class="grow">' + esc(d.nama) + '</span><b class="num">' + Math.round(d.jumlah / total * 100) + '%</b></span>'; }).join('') + '</div></div>';
    },
    batang: function (data) {
      if (!data.length) return kosong('chart-column', 'Belum ada data.');
      var maks = Math.max.apply(null, data.map(function (d) { return d.nilai == null ? d.jumlah : d.nilai; })) || 1;   // v2.2.0: Admin menerima jumlah saja, tanpa nilai rupiah
      return '<div class="bar-h">' + data.map(function (d) { return '<div class="r"><span class="trunc">' + esc(d.nama) + (d.nilai == null ? '' : ' <span class="muted kecil">×' + d.jumlah + '</span>') + '</span><b class="num">' + (d.nilai == null ? d.jumlah + '×' : F.rpK(d.nilai)) + '</b><div class="trek"><i style="width:' + Math.max(4, (d.nilai == null ? d.jumlah : d.nilai) / maks * 100) + '%"></i></div></div>'; }).join('') + '</div>';
    }
  };
  W.Grafik = Grafik;

  /* v2.10.0: kartu Ulang tahun. Keluarga Mille: semua staf. Pasien: pilihan kedua, hanya Owner dan Admin (server tidak mengirimnya ke peran lain).
     Yang sedang berulang tahun melihat ucapan besar (ucapanSaya), bukan barisnya sendiri. */
  function kartuUltah(u) {
    if (!u) return '';
    var br = function (nama, ket, kanan) { return '<div class="ul-baris"><div class="grow"><b>' + esc(nama) + '</b><div class="muted kecil">' + ket + '</div></div>' + kanan + '</div>'; };
    var tombol = function (x, g, i) { return x.sudah ? '<span class="badge hijau">Sudah diucapkan</span>' : x.optout ? '<span class="muted kecil">Menolak WA</span>' : x.wa ? '<button class="btn kecil ghost" data-ucap="' + g + ':' + i + '">Ucapkan</button>' : x.wa === '' ? '<span class="muted kecil">Belum ada nomor WA</span>' : ''; };
    var nTim = 0, tim = u.tim.map(function (x, i) { if (x.saya) return ''; nTim++; return br(x.nama + (x.tipe === 'pegawai' ? ' · ' + x.jabatan : ''), x.lagi ? esc(F.hariPanjang(x.tgl).replace(/ \d{4}$/, '')) + ' · siapkan kado' : 'Hari ini', x.lagi ? '<span class="badge kuning">' + x.lagi + ' hari lagi</span>' : tombol(x, 'tim', i)); }).join('');
    var kepala = function (k) { return '<div class="kartu-head"><h2>Ulang tahun</h2><span class="muted kecil">' + k + '</span></div>'; };
    if (!u.pasien) return tim ? '<section class="kartu ul-kartu" aria-label="Ulang tahun Keluarga Mille">' + kepala('7 hari ke depan') + '<div class="muted kecil">Keluarga Mille</div>' + tim + '</section>' : '';
    var a = u.pasien; if (!nTim && !a.length) return '';
    var diPasien = W.HST.ultahTab === 'pasien', maks = W.HST.ultah ? a.length : 5;
    var pas = a.slice(0, maks).map(function (x, i) { return br(x.nama, 'Hari ini', tombol(x, 'pasien', i)); }).join('') + (a.length > maks ? '<button class="btn teks kecil" data-ultah-semua>Lihat ' + (a.length - maks) + ' lainnya</button>' : '');
    var pil = function (k, l, n, on) { return '<button type="button" role="tab" aria-selected="' + on + '" data-ultah-tab="' + k + '" class="' + (on ? 'aktif' : '') + '">' + l + '<span class="jm">' + n + '</span></button>'; };
    return '<section class="kartu ul-kartu ul2" aria-label="Ulang tahun">' + kepala(diPasien ? 'Hari ini' : '7 hari ke depan') + '<div class="seg" role="tablist">' + pil('tim', 'Keluarga Mille', nTim, !diPasien) + pil('pasien', 'Pasien', a.length, diPasien) + '</div>' +
      (diPasien ? pas || '<div class="muted ul-kosong">Tidak ada pasien yang berulang tahun hari ini.</div>' : tim || '<div class="muted ul-kosong">Tidak ada yang berulang tahun dalam 7 hari ke depan.</div>') + '</section>';
  }
  function kartuSapa(atas, kt, kc, kelas) { return '<section class="sm ' + (kelas || '') + '"><div class="hi">' + esc(atas) + '</div><p class="kt">' + esc(kt) + '</p><div class="kc">' + esc(kc) + '</div></section>'; }
  /* v2.10.0: di hari ulang tahunnya, siapa pun (apa pun perannya) melihat ucapan besar dengan namanya di paling atas */
  function ucapanSaya(u) {
    var x = u && u.tim.filter(function (t) { return t.saya; })[0];
    return x ? kartuSapa('Hari ini hari istimewamu', 'Selamat ulang tahun, ' + x.nama + '!', 'Semoga sehat, bahagia, dan dilancarkan semua urusannya. Terima kasih sudah menjadi bagian dari Keluarga Mille.', 'ultah') : '';
  }
  /* v2.11.0: motivasi beranda dokter, kalimat yang disetujui Owner. Berganti tiap hari, mengikuti keadaan: datang, sedang merawat, semua selesai, atau tidak ada pasien.
     Nadanya mengapresiasi perawatan pasien dan memperhatikan dokternya, bukan bekerja untuk klinik. */
  var SEMANGAT = {
    pagi: [['Dokter luar biasa sudah hadir hari ini.', 'Terima kasih sudah datang untuk setiap pasien yang menunggu, juga saat pagi terasa berat. Semangat ya, Dok. Kehadiran Dokter sangat berarti bagi mereka.'],
      ['Pagi, Dok. Sudah sarapan?', 'Hari ini akan ada pasien yang lega karena Dokter datang. Isi tenaga dulu, ya. Dokter sangat berharga.'],
      ['Pagi, Dok. Tidurnya cukup?', 'Terima kasih sudah tetap datang untuk merawat, apa pun yang sedang Dokter pikirkan. Pelan-pelan saja memulainya.'],
      ['Dokter hebat, sudah sampai juga.', 'Ada orang yang menahan nyeri dan menunggu tangan Dokter. Terima kasih. Minum dulu sebelum mulai, ya.'],
      ['Senang lihat Dokter pagi ini.', 'Ilmu yang Dokter kumpulkan bertahun-tahun akan menolong orang lagi hari ini. Semoga badan Dokter enak dibawa bekerja.'],
      ['Gimana kabarnya, Dok?', 'Kalau hari ini agak berat, tidak apa-apa. Kesediaan Dokter untuk merawat sudah luar biasa.'],
      ['Pagi, Dokter yang sabar.', 'Pasien yang takut hari ini beruntung ditangani Dokter. Jaga diri juga, ya.']],
    jalan: [['Dokter hebat sekali hari ini.', 'Terima kasih untuk setiap pasien yang ditenangkan dan dirawat dengan teliti, juga saat punggung sudah pegal. Minum dulu ya, Dok. Dokter sangat pantas dihargai.'],
      ['Luruskan punggung dulu, Dok.', 'Terima kasih sudah tetap lembut dan teliti, pasien demi pasien. Kesehatan Dokter penting sekali.'],
      ['Sudah minum belum, Dok?', 'Dari tadi Dokter fokus merawat orang lain. Itu luar biasa, dan Dokter juga perlu dirawat.'],
      ['Tarik napas sebentar, Dok.', 'Pasien yang tadi tegang bisa tenang karena cara Dokter. Terima kasih sudah sesabar itu.'],
      ['Matanya istirahat sebentar, ya.', 'Ketelitian Dokter menjaga senyum banyak orang. Pejamkan mata sejenak, Dokter pantas mendapat jeda.'],
      ['Capek itu wajar, Dok.', 'Merawat dengan hati-hati memang menguras tenaga. Dokter tetap melakukannya, dan itu mengagumkan.'],
      ['Jangan lupa makan siang, Dok.', 'Terima kasih untuk setiap rasa sakit yang Dokter ringankan. Perut Dokter juga perlu diperhatikan.']],
    selesai: [['Dokter luar biasa hari ini.', 'Terima kasih untuk setiap pasien yang dirawat dengan sabar, juga saat badan sudah capek. Sekarang istirahat ya, Dok. Dokter sangat pantas mendapatkannya.'],
      ['Hari ini Dokter hebat sekali.', 'Terima kasih sudah memberikan perawatan terbaik sampai pasien terakhir. Hati-hati di jalan pulang. Dokter pantas tidur nyenyak.'],
      ['Beres semua, Dok. Makasih ya.', 'Ada orang yang pulang tanpa rasa sakit karena Dokter. Sekarang giliran Dokter makan enak.'],
      ['Gimana, Dok, pegal ya?', 'Wajar, seharian merawat dengan sepenuh hati. Regangkan badan dulu. Kerja Dokter luar biasa.'],
      ['Sudah, Dok, waktunya santai.', 'Terima kasih untuk kesabaran menghadapi setiap keluhan dan rasa takut. Dokter hebat.'],
      ['Dokter sudah melakukan yang terbaik.', 'Kalau ada kasus yang masih kepikiran, itu tanda Dokter peduli. Istirahatkan dulu pikirannya, ya.'],
      ['Selamat beristirahat, Dok.', 'Hari ini banyak senyum yang Dokter jaga. Luangkan waktu untuk hal yang bikin Dokter senang.']],
    kosong: [['Hari ini santai dulu, Dok.', 'Dokter juga butuh hari seperti ini. Nikmati tanpa merasa bersalah.'],
      ['Belum ada pasien. Ngopi dulu?', 'Tenaga yang terkumpul hari ini akan berguna untuk pasien berikutnya.'],
      ['Jadwalnya kosong, Dok.', 'Biasanya Dokter mengurus orang lain. Hari ini urus diri sendiri, ya.'],
      ['Lagi tenang nih, Dok.', 'Kesabaran Dokter saat merawat itu luar biasa. Isi ulang pelan-pelan.'],
      ['Gimana badannya, Dok?', 'Kalau masih pegal, ini waktu yang pas untuk meregangkannya. Dokter pantas merasa nyaman.'],
      ['Napas dulu yang panjang.', 'Sudah banyak pasien yang Dokter tolong. Jeda ini hak Dokter.'],
      ['Selamat menikmati jeda, Dok.', 'Dokter hebat, dan orang hebat juga perlu istirahat.']]
  };
  /* Kutipan asli beserta sumbernya, satu hari setiap minggu. Harinya bergeser tiap minggu (Senin sampai Sabtu) supaya semua dokter kebagian. */
  var KUTIPAN = [['“Siapa tidak berani, tidak akan menang.”', 'R.A. Kartini, surat kepada Stella, 6 November 1899'],
    ['“Rahasia merawat pasien adalah peduli kepada pasien.”', 'dr. Francis W. Peabody, The Care of the Patient, 1927'],
    ['“Aku yang membalut, Tuhan yang menyembuhkan.”', 'Ambroise Paré, ahli bedah Prancis, abad ke-16'],
    ['“Hidup itu singkat, ilmunya panjang.”', 'Hippocrates, Aphorisms I.1']];
  function kataHariIni(pasien, hari, jam) {
    var n = Math.floor(Date.parse(hari + 'T00:00:00Z') / 864e5) + 3, minggu = Math.floor(n / 7), h = n % 7, kutip = minggu % 6;      // h: 0 = Senin
    if (h === kutip) return KUTIPAN[minggu % KUTIPAN.length];
    var sisa = pasien.filter(belumDitangani).length, d = SEMANGAT[!pasien.length ? 'kosong' : !sisa ? 'selesai' : jam < 11 ? 'pagi' : 'jalan'];
    return d[(minggu * 6 + (h < kutip ? h : h - 1)) % d.length];                                                                     // enam hari sisanya berurutan, jadi ketujuh kalimat selalu kebagian
  }
  /* v2.11.0: kalimat beranda Perawat dan Admin (Owner dan Bendahara tidak). Berganti tiap hari, tujuh per peran. */
  var SEMANGAT_STAF = {
    perawat: [['Makasih sudah sesigap itu.', 'Terima kasih sudah menemani pasien yang tegang hari ini. Tangan yang sigap dan senyummu bikin mereka lebih tenang. Jangan lupa minum, ya.'],
      ['Kakinya pegal, ya?', 'Mondar-mandir menyiapkan alat dan menemani pasien itu tidak ringan. Kalau ada jeda, duduk dulu sebentar.'],
      ['Teliti sekali kamu.', 'Alat yang bersih dan siap pakai bikin pasien aman, walau mereka jarang tahu siapa yang menyiapkannya. Terima kasih, ya.'],
      ['Sudah makan belum?', 'Kamu sering mendahulukan pasien daripada perutmu sendiri. Makan dulu kalau sempat, badanmu juga perlu dirawat.'],
      ['Untung ada kamu.', 'Anak kecil yang takut, orang tua yang bingung, semuanya kamu temani dengan sabar. Itu luar biasa.'],
      ['Tarik napas dulu, ya.', 'Hari yang ramai memang melelahkan. Kamu tetap lembut ke setiap pasien, dan itu tidak mudah.'],
      ['Semoga harimu enak.', 'Pasien mungkin lupa nama alatnya, tapi mereka ingat siapa yang baik kepada mereka. Kamu salah satunya.']],
    admin: [['Sabar sekali kamu.', 'Terima kasih sudah menyambut setiap pasien dengan sabar, juga saat chat dan antrean datang bersamaan. Tarik napas dulu, ya. Kamu hebat.'],
      ['Sudah minum belum?', 'Dari tadi kamu menjawab pertanyaan orang lain. Minum dulu sebentar, chat berikutnya bisa menunggu satu menit.'],
      ['Sambutanmu berarti sekali.', 'Banyak yang datang dengan gigi sakit dan perasaan cemas. Senyummu bikin mereka merasa diterima. Terima kasih, ya.'],
      ['Rapi sekali kerjamu.', 'Jadwal, data pasien, pembayaran, semuanya kamu urus satu per satu. Tidak semua orang sanggup seteliti itu.'],
      ['Ada yang ketus? Jangan dibawa pulang.', 'Orang yang menahan sakit kadang lupa bersikap ramah. Kamu sudah melayani mereka dengan baik.'],
      ['Istirahatkan jarimu dulu.', 'Seharian mengetik dan mengangkat telepon itu capek. Regangkan tangan sebentar, kamu pantas dapat jeda.'],
      ['Makasih sudah datang hari ini.', 'Pasien yang bingung jadi tahu harus ke mana karena kamu. Semoga harimu lancar.']]
  };
  function kataStaf(peran, hari) {
    var d = SEMANGAT_STAF[peran], n = Math.floor(Date.parse(hari + 'T00:00:00Z') / 864e5) + 3;
    return d ? d[(n + Math.floor(n / 7)) % d.length] : null;                                // bergeser satu tiap minggu, jadi hari yang sama tidak selalu mendapat kalimat yang sama
  }
  function sapaStaf(hari) { var k = kataStaf(peran(), hari); return k ? kartuSapa(F.salam() + ', ' + Sesi.me.nama.split(' ').slice(0, 2).join(' '), k[0], k[1], 'staf') : ''; }
  function belumDitangani(j) { return j.status !== 'Selesai' && j.status !== 'Menunggu Kasir'; }
  W.BerandaDokter = { staf: kataStaf, semangatStaf: SEMANGAT_STAF, kata: kataHariIni, semangat: SEMANGAT, kutipan: KUTIPAN };
  /* v2.11.0: grafik pasien dan jenis perawatan milik dokter itu sendiri. Batang bisa diketuk. */
  function grafikDokter(g) {
    var per = W.HST.grafikDokter === 'b' ? 'b' : 'm', d = g[per], minggu = per === 'm', bagian = ['1–7', '8–14', '15–21', '22–28', g.akhir > 29 ? '29–' + g.akhir : '29'];
    var x = minggu ? ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'] : bagian, nama = minggu ? ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'] : bagian.map(function (b) { return 'Tanggal ' + b; });
    var total = d.v.reduce(function (a, v) { return a + (v || 0); }, 0), maks = Math.max.apply(null, d.v.map(function (v) { return v || 0; })), kata = minggu ? 'minggu ini' : 'bulan ini';
    var apresiasi = !total ? 'Belum ada pasien yang tercatat ' + kata + '. Santai dulu, Dok.' : minggu || total < 10 ? 'Terima kasih, Dok. Setiap pasien ini sudah merasakan perhatian dan perawatan Dokter.' : 'Luar biasa, Dok. Begitu banyak pasien yang terbantu karena Dokter rawat dengan sepenuh hati.';
    var pil = function (k, l) { return '<button type="button" data-gp="' + k + '" aria-pressed="' + (per === k) + '" class="' + (per === k ? 'aktif' : '') + '">' + l + '</button>'; };
    return '<div class="tumpuk" id="gpDokter"><section class="kartu" aria-label="Pasien yang Dokter rawat"><div class="gp-atas"><h2>Pasien yang Dokter rawat</h2><div class="seg" role="group" aria-label="Rentang waktu">' + pil('m', 'Minggu ini') + pil('b', 'Bulan ini') + '</div></div>' +
      '<div class="gp-angka"><b>' + total + '</b><span>pasien ' + kata + '</span></div><div class="muted">' + apresiasi + '</div>' +
      '<div class="gp-plot">' + d.v.map(function (v, i) {
        var ket = nama[i] + ': ' + (v == null ? 'belum berjalan.' : v + ' pasien dirawat.');
        return '<button type="button" class="gp-kol' + (i === d.ini ? ' ini' : '') + '" data-gp-ket="' + esc(ket) + '" aria-label="' + esc(ket) + '"><em>' + (v == null ? '' : v) + '</em><span class="gp-alas"><i style="height:' + (v ? Math.round(v / maks * 100) : 0) + '%"></i></span><small>' + x[i] + '</small></button>';
      }).join('') + '</div><div class="muted kecil gp-ket" aria-live="polite">Ketuk batang untuk melihat rinciannya.</div></section>' +
      '<section class="kartu" aria-label="Perawatan yang Dokter lakukan"><div class="kartu-head"><h2>Perawatan yang Dokter lakukan</h2><span class="badge">' + (minggu ? 'Minggu ini' : 'Bulan ini') + '</span></div>' +
      (d.t.length ? '<div class="gp-top">Paling banyak: <b>' + esc(d.t[0][0]) + '</b>, ' + d.t[0][1] + ' tindakan.</div>' + d.t.map(function (t) { return '<div class="gp-brs"><span>' + esc(t[0]) + '</span><b>' + t[1] + '</b><i style="width:' + Math.round(t[1] / d.t[0][1] * 100) + '%"></i></div>'; }).join('') : '<div class="muted gp-top">Belum ada perawatan yang tercatat ' + kata + '.</div>') + '</section></div>';
  }
  function pasangGrafikDokter(ctx, g) {
    ctx.on('click', '[data-gp]', function (e, b) {
      var k = b.getAttribute('data-gp'); if (k === (W.HST.grafikDokter || 'm')) return;
      W.HST.grafikDokter = k; $('#gpDokter', ctx.el).outerHTML = grafikDokter(g); var f = $('[data-gp="' + k + '"]', ctx.el); if (f) f.focus({ preventScroll: true });
    });
    ctx.on('click', '[data-gp-ket]', function (e, b) { $$('.gp-kol', ctx.el).forEach(function (c) { c.classList.toggle('pilih', c === b); }); $('.gp-ket', ctx.el).textContent = b.getAttribute('data-gp-ket'); });
  }
  function berandaDokter(ctx, d) {
    var a = d.pasien, sisa = a.filter(belumDitangani), k = kataHariIni(a, d.hari, +F.jamKini().slice(0, 2)), me = Sesi.me, beres = a.length - sisa.length;
    ctx.el.innerHTML = '<div class="tumpuk">' + (ucapanSaya(d.ultah) || kartuSapa(F.salam() + ', ' + me.nama.split(' ').slice(0, 2).join(' '), k[0], k[1])) +
      (((Sesi.boot || {}).badge || {}).praktik ? '<a class="banner kuning" href="#/praktik?b=ganti">' + ik('stethoscope') + '<span class="grow">Ada dokter yang minta kamu menggantikan. Lihat dan jawab ya.</span>' + ik('chevron-right', 'k') + '</a>' : '') +
      '<section class="kartu" aria-label="Pasien saya hari ini"><div class="kartu-head"><h2>Pasien saya hari ini</h2><a class="btn teks kecil" href="#/jadwal">Lihat jadwal</a></div>' +
      (sisa.length ? '<div class="antrean-mini" style="max-height:none">' + sisa.map(function (j) {
        return '<div><span class="no-ant">' + j.no_antrean + '</span><a class="grow" href="#/pasien/' + esc(j.pasien_id) + '" style="min-width:0"><div class="tebal trunc">' + esc(j.pasien) + '</div><div class="muted kecil trunc">' + esc(j.jam) + ' · ' + esc(j.jenis) + '</div></a>' + (telat(j) ? '<span class="badge merah">Terlambat</span>' : '<span class="badge">' + esc(j.status) + '</span>') + '</div>';
      }).join('') + '</div>' + (beres ? '<div class="muted kecil" style="padding-top:10px">' + beres + ' pasien sudah ditangani.</div>' : '') : '<div class="muted" style="padding:6px 0 4px">' + (a.length ? 'Semua pasien hari ini sudah ditangani.' : 'Belum ada pasien di jadwalmu hari ini.') + '</div>') + '</section>' +
      (d.grafik ? grafikDokter(d.grafik) : '') + kartuUltah(d.ultah) + '</div>';
    if (d.grafik) pasangGrafikDokter(ctx, d.grafik);
  }
  function sheetUcapan(u, b) {
    var k = b.getAttribute('data-ucap').split(':'), x = u[k[0]][+k[1]]; if (!x) return;
    UI.sheet({ judul: 'Ucapan ulang tahun', isi: '<div class="tumpuk"><div class="muted kecil">Untuk ' + esc(x.nama) + '</div><div class="jd-pesan">' + esc(x.pesan) + '</div><div class="muted kecil">Isi pesan bisa diubah di WhatsApp, Template.</div></div>',
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Kirim WA', ikon: 'send', aksi: function (api, btn) {
        if (!waOto()) W.open('https://wa.me/' + x.wa + '?text=' + encodeURIComponent(x.pesan), '_blank', 'noopener');      // dibuka di dalam klik supaya tidak diblokir peramban
        UI.kirim(btn, null, function () { return T('ultah.kirim', { tipe: x.tipe, id: x.id }); }).then(function (r) { api.tutup(); UI.toast(r.mode === 'otomatis' ? 'Ucapan masuk antrean WhatsApp.' : r.mode === 'sudah' ? 'Ucapannya sudah pernah dikirim.' : 'Ucapan dibuka di WhatsApp.'); Router.muatUlang(); }).catch(function () { });
      } }] });
    function waOto() { return !!u.otomatis; }
  }

  /* =====================================================================
   * DASHBOARD (F1)
   * ===================================================================== */
  Router.daftar('dashboard', {
    judul: 'Overview', kerangka: 'dash',
    muat: function () { return [['dash.beranda', {}]]; },
    render: function (ctx) {
      return Q('dash.beranda', {}).then(function (d) {
        if (ctx.basi()) return;
        if (d.pasien) { berandaDokter(ctx, d); return; }                       // v2.10.0
        if (d.resv && W.InboxWA) InboxWA.tpl(d.resv.tpl);
        var s = d.stat, me = Sesi.me;
        var belum = (d.status['Terjadwal'] || 0), selisihKunj = s.kunjungan_hari_ini - s.kunjungan_kemarin;
        var delta = function (v, teks) { return v === 0 ? '' : '<span class="delta ' + (v > 0 ? 'naik' : 'turun') + '">' + (v > 0 ? '▲ ' : '▼ ') + Math.abs(v) + (teks || '') + '</span>'; };
        var stat = function (ikon, nilai, label, peach, dlt) { return '<article class="stat ' + (peach ? 'peach' : '') + '"><div class="baris antara"><div class="kotak">' + ik(ikon) + '</div>' + (peach ? '<span class="kotak" style="width:22px;height:22px;border-radius:50%">' + ik('info', 'k') + '</span>' : '') + '</div><div><div class="nilai">' + nilai + '</div><div class="label">' + label + '</div></div>' + (dlt || '') + '</article>'; };
        ctx.el.innerHTML = (ucapanSaya(d.ultah) || sapaStaf(d.hari)) +
          '<div class="hal-head" style="margin-bottom:12px"><div><div class="h1 sapa-m">' + 'Overview' + '</div><div class="sub">' + esc(F.hariPanjang(d.hari)) + ' • ' + s.kunjungan_hari_ini + ' kunjungan terjadwal</div></div>' +
          (bisa(['owner', 'admin']) ? '<a class="btn kecil" href="#/jadwal" data-baru-jadwal>' + ik('calendar-plus') + 'Jadwal Baru</a>' : '') + '</div>' +
          '<div class="tumpuk">' + kartuUltah(d.ultah) + (d.resv && d.resv.total && W.InboxWA ? '<section class="dash-resv" aria-label="Reservasi menunggu konfirmasi"><div class="kartu-head"><h2>Reservasi menunggu konfirmasi <span class="jml-ib">' + d.resv.total + '</span></h2><a class="btn teks kecil" href="#/reservasi">Lihat semua</a></div><div class="resv-grid">' + d.resv.items.map(function (r) { return InboxWA.kartu(r, false, true); }).join('') + '</div></section>' : d.resv && W.InboxWA ? '<section class="kartu resv-pintas" aria-label="Reservasi online"><span class="kotak-ik">' + ik('calendar-check') + '</span><a class="grow" href="#/reservasi" style="min-width:0"><b>Reservasi online</b><span class="muted kecil" style="display:block">Tidak ada yang menunggu</span></a><button class="btn ghost kecil" data-salin-resv>' + ik('copy', 'k') + 'Salin tautan</button></section>' : '') +   // v2.3.0
          '<section class="kartu dash-stat"><div class="kartu-head"><h2>Overview</h2><span class="muted kecil">Hari ini</span></div><div class="stats">' +
          stat('users', s.total_pasien.toLocaleString('id-ID'), 'Total Pasien', false, delta(s.pasien_baru_bulan, ' bln ini')) +
          stat('calendar-check', s.kunjungan_hari_ini, 'Kunjungan Hari Ini', false, delta(selisihKunj, ' vs kemarin')) +
          stat('user-plus', s.pasien_baru_bulan, 'Pasien Baru Bulan Ini', false, delta(s.pasien_baru_bulan - s.pasien_baru_bulan_lalu)) +
          stat('clock', belum, 'Belum Hadir Hari Ini', belum > 0) +
          '</div></section>' +
          '<div class="dash-grid">' +
          '<div><div class="karusel" id="karusel">' +
          '<section class="kartu lebar"><div class="kartu-head"><h2>Tren Kunjungan</h2><span class="badge">6 bulan</span></div>' + Grafik.area(d.tren, [{ k: 'kunjungan', l: 'Kunjungan (rekam medis baru)', w: 'var(--g-teal)' }, { k: 'pasien_baru', l: 'Pasien baru', w: 'var(--g-tembaga)' }]) + '</section>' +
          '<section class="kartu"><div class="kartu-head"><h2>Komposisi Tindakan</h2></div>' + Grafik.donat(d.komposisi) + '</section>' +
          '<section class="kartu"><div class="kartu-head"><h2>Tindakan Teratas</h2><span class="muted kecil">' + (d.peringkat.length && d.peringkat[0].nilai == null ? 'jumlah tindakan' : 'est. nilai tarif') + '</span></div>' + Grafik.batang(d.peringkat) + '</section>' +
          '</div><div class="titik-k" id="titikK"><span class="aktif"></span><span></span><span></span></div></div>' +
          '<section class="kartu dash-ant"><div class="kartu-head"><h2>Antrean Hari Ini</h2><a class="btn teks kecil" href="#/jadwal">Lihat semua</a></div>' +
          (d.antrean.length ? '<div class="antrean-mini">' + d.antrean.map(function (j) {
            return '<div><span class="no-ant">' + j.no_antrean + '</span><a class="grow" href="#/pasien/' + esc(j.pasien_id) + '" style="min-width:0"><div class="tebal trunc">' + esc(j.pasien) + '</div><div class="muted kecil trunc">' + esc(j.jam) + ' · ' + esc(j.dokter) + '</div></a>' + (telat(j) ? '<span class="badge merah">Terlambat</span>' : badgeStatus(j.status)) + '</div>';
          }).join('') + '</div>' : kosong('calendar', 'Belum ada antrean hari ini.')) +
          '</section></div>' +
          (d.keu ? '<div class="dash-keu">' +
            '<section class="kartu"><div class="kartu-head"><h2>Keuangan Hari Ini</h2><a class="btn teks kecil" href="#/kasir">Kasir</a></div><div class="stats">' +
            stat('wallet', F.rpK(d.keu.pemasukan_hari_ini), 'Pemasukan Hari Ini', false, delta(Math.round((d.keu.pemasukan_hari_ini - d.keu.pemasukan_kemarin) / 1000), 'rb vs kemarin')) +
            stat('receipt', d.keu.menunggu_kasir, 'Tagihan belum lunas', d.keu.menunggu_kasir > 0) + '</div></section>' +
            '<section class="kartu"><div class="kartu-head"><h2>Menunggu Pelunasan</h2><a class="btn teks kecil" href="#/kasir?tab=pelunasan">Lihat</a></div><div class="stats">' +
            stat('hand-coins', d.keu.pelunasan_jumlah, 'Sudah DP, belum lunas', d.keu.pelunasan_jumlah > 0) +
            stat('banknote', F.rpK(d.keu.pelunasan_nominal), 'Total sisa pelunasan') + '</div></section>' +
            (d.keu.stok_kritis ? '<section class="kartu"><div class="kartu-head"><h2>Stok Kritis</h2><a class="btn teks kecil" href="#/inventaris">Obat & Stok</a></div>' +
              (d.keu.stok_kritis.length ? '<div class="antrean-mini">' + d.keu.stok_kritis.map(function (b) { return '<div><span class="kotak-ik">' + ik('package', 'k') + '</span><div class="grow" style="min-width:0"><div class="tebal trunc">' + esc(b.nama) + '</div><div class="muted kecil">Sisa ' + b.stok + ' ' + esc(b.satuan) + ' · min ' + b.stok_min + '</div></div><span class="badge ' + (/Habis|Kedaluwarsa$/.test(b.ket) ? 'merah' : 'kuning') + '">' + esc(b.ket) + '</span></div>'; }).join('') + '</div>' : kosong('package-check', 'Semua stok aman.')) + '</section>' : '') +
            '</div>' : '') +
          '</div>';
        ctx.on('click', '[data-ucap]', function (e, b) { sheetUcapan(d.ultah, b); });
        ctx.on('click', '[data-ultah-semua]', function () { W.HST.ultah = true; Router.tampilkan(true); });
        ctx.on('click', '[data-ultah-tab]', function (e, b) { W.HST.ultahTab = b.getAttribute('data-ultah-tab'); var k = b.closest('.ul-kartu'); k.outerHTML = kartuUltah(d.ultah); });
        if (d.resv && W.InboxWA) { InboxWA.pasang(ctx, d.resv.items); ctx.on('click', '[data-salin-resv]', InboxWA.salin); }
        ctx.nanti(function () {
          var k = $('#karusel', ctx.el), t = $$('#titikK span', ctx.el);
          if (k) k.addEventListener('scroll', M.debounce(function () { var i = Math.round(k.scrollLeft / k.clientWidth); t.forEach(function (s, j) { s.classList.toggle('aktif', i === j); }); }, 60), { passive: true });
          var b = $('[data-baru-jadwal]', ctx.el); if (b) b.onclick = function (e) { e.preventDefault(); Form.jadwal({ tanggal: d.hari }); };
        });
      });
    }
  });

  /* =====================================================================
   * JADWAL & ANTREAN (F3) — Board / List / Kalender per dokter
   * ===================================================================== */
  function stJadwal() { var h = W.HST.jadwal = W.HST.jadwal || {}; if (!h.tgl) h.tgl = F.hariIni(); if (!h.tampil) h.tampil = 'board'; if (!h.kolom) h.kolom = 0; return h; }
  Router.daftar('jadwal', {
    judul: 'Jadwal',
    muat: function (q) { var h = W.HST.jadwal || {}; return [['jadwal.list', { tgl: (q && q.tgl) || h.tgl || F.hariIni() }]]; },
    fab: function () { return bisa(['owner', 'admin']) ? { ikon: 'plus', label: 'Tambah Jadwal', komputer: true, aksi: function () { Form.jadwal({ tanggal: stJadwal().tgl }); } } : null; },      // v2.10.0: di HP tombolnya di samping judul (data-tambah), tidak menutupi tombol status
    render: function (ctx) {
      var h = stJadwal(); if (ctx.q.tgl) h.tgl = ctx.q.tgl;
      if (ctx.q.status && !ctx.diam) { h.tampil = 'board'; h.kolom = Math.max(0, STATUS.indexOf(ctx.q.status)); }
      var key = { tgl: h.tgl };
      return Q('jadwal.list', key).then(function (r) {
        if (ctx.basi()) return;
        var items = r.items.filter(function (j) { return !h.dokter || j.dokter_id === h.dokter; });
        var aktif = items.filter(function (j) { return j.status !== 'Batal'; });
        var hadir = aktif.filter(function (j) { return j.status !== 'Terjadwal'; }).length;
        var hariIni = h.tgl === F.hariIni(), pindah = ikutiPindah(aktif, h, ctx);
        ctx.el.innerHTML =
          '<div class="hal-head jd-head"><div><div class="h1">Jadwal</div><div class="sub">' + esc(F.hariPanjang(h.tgl)) + (hariIni ? ' • hari ini' : '') + '</div></div>' +
          (bisa(['owner', 'admin']) ? '<button class="ib jd-tambah" data-tambah aria-label="Tambah Jadwal" title="Tambah Jadwal">' + ik('plus') + '</button>' : '') +
          '<div class="seg" role="tablist">' + [['board', 'kanban', 'Board'], ['list', 'list', 'List'], ['kalender', 'calendar', 'Kalender']].map(function (t) { return '<button data-tampil="' + t[0] + '" class="' + (h.tampil === t[0] ? 'aktif' : '') + '" role="tab">' + ik(t[1], 'k') + t[2] + '</button>'; }).join('') + '</div></div>' +
          '<div class="baris wrap" style="margin-bottom:12px">' +
          '<button class="ib" data-geser="-1" aria-label="Hari sebelumnya" style="background:var(--surface)">' + ik('chevron-left') + '</button>' +
          '<input type="date" class="in" id="jTgl" value="' + esc(h.tgl) + '" style="width:auto;min-height:44px">' +
          '<button class="ib" data-geser="1" aria-label="Hari berikutnya" style="background:var(--surface)">' + ik('chevron-right') + '</button>' +
          (hariIni ? '' : '<button class="btn ghost kecil" data-hariini>Hari ini</button>') +
          (peran() !== 'dokter' ? '<select class="in" id="jDok" style="width:auto;min-height:44px;margin-left:auto">' + opsiDokter(h.dokter, 'Semua dokter') + '</select>' : '') + '</div>' +
          (r.libur ? '<div class="banner merah" style="margin-bottom:12px">' + ik('info') + '<span>Klinik libur: ' + esc(r.libur) + '. Jadwal baru di tanggal ini ditolak.</span></div>' : '') +
          stripStatus(aktif, h) +
          '<div class="muted kecil" style="margin:0 2px 12px"><b>' + aktif.length + '</b> kunjungan · <b>' + (aktif.length ? Math.round(hadir / aktif.length * 100) : 0) + '%</b> sudah hadir' + (aktif.filter(telat).length ? ' · <b style="color:var(--b-over-t)">' + aktif.filter(telat).length + ' terlambat</b>' : '') + '</div>' +
          '<div id="jIsi"></div>';
        var isi = $('#jIsi', ctx.el);
        if (h.tampil === 'board') isi.innerHTML = board(aktif, h);
        else if (h.tampil === 'list') isi.innerHTML = daftarJadwal(items);
        else isi.innerHTML = kalender(aktif, h);

        ctx.on('click', '[data-tampil]', function (e, b) { h.tampil = b.getAttribute('data-tampil'); Router.tampilkan(true); });
        ctx.on('click', '[data-geser]', function (e, b) { h.tgl = F.tambahHari(h.tgl, +b.getAttribute('data-geser')); Router.tampilkan(true); });
        ctx.on('click', '[data-hariini]', function () { h.tgl = F.hariIni(); Router.tampilkan(true); });
        ctx.on('change', '#jTgl', function (e, i) { if (i.value) { h.tgl = i.value; Router.tampilkan(true); } });
        ctx.on('change', '#jDok', function (e, s) { h.dokter = s.value; Router.tampilkan(true); });
        ctx.on('click', '[data-tambah]', function () { Form.jadwal({ tanggal: h.tgl }); });
        ctx.on('click', '[data-balik]', function (e, b) { e.stopPropagation(); kembalikan(cari(b.getAttribute('data-balik')), key); });
        ctx.on('click', '[data-lanjut]', function (e, b) { e.stopPropagation(); if (Date.now() - baruPindah < 700) return; var j = cari(b.getAttribute('data-lanjut')), i = STATUS.indexOf(j.status); ubahStatus(j, STATUS[i + 1], key); });
        ctx.on('click', '[data-isi-rm]', function (e, b) { e.stopPropagation(); isiRM(cari(b.getAttribute('data-isi-rm'))); });
        ctx.on('click', '[data-pindah]', function (e, b) { e.stopPropagation(); pindahKe(cari(b.getAttribute('data-pindah')), key); });
        ctx.on('click', '[data-jadwal-baru]', function (e, b) { e.stopPropagation(); jadwalBaruDari(cari(b.getAttribute('data-jadwal-baru'))); });
        ctx.on('click', '[data-kol]', function (e, b) { var i = +b.getAttribute('data-kol'), k = $('.kanban', ctx.el); if (h.tampil !== 'board') { h.tampil = 'board'; h.kolom = i; Router.tampilkan(true); return; } h.kolom = i; if (k) k.scrollTo({ left: i * k.clientWidth, behavior: 'smooth' }); $$('[data-kol]', ctx.el).forEach(function (x, j) { x.classList.toggle('aktif', j === i); }); });
        ctx.on('click', '[data-jadwal]', function (e, el) { if (e.target.closest('a,button')) return; detailJadwal(cari(el.getAttribute('data-jadwal')), key); });
        function cari(id) { return r.items.filter(function (j) { return j.id === id; })[0]; }

        ctx.nanti(function () {
          var k = $('.kanban', ctx.el);
          if (k) {
            if (h.kolom && k.clientWidth) k.scrollLeft = h.kolom * k.clientWidth;
            k.addEventListener('scroll', M.debounce(function () { if (!k.clientWidth) return; var i = Math.round(k.scrollLeft / k.clientWidth); h.kolom = i; $$('[data-kol]', ctx.el).forEach(function (x, j) { x.classList.toggle('aktif', j === i); }); }, 80), { passive: true });
            sorotKartu(ctx.el, h, pindah);
            pasangSeret(ctx.el, cari, key);
          }
          var kal = $('.kal', ctx.el); if (kal) { var jamKini = +F.jamKini().slice(0, 2); kal.scrollTop = Math.max(0, (jamKini - 9) * 60); }
        });
        Data.prefetch([['jadwal.list', { tgl: F.tambahHari(h.tgl, 1) }], ['jadwal.list', { tgl: F.tambahHari(h.tgl, -1) }]]);      // geser hari tanpa menunggu; penyegaran berkala: Shell.pantau
      });
    }
  });
  /* v2.6.0: status pasien berubah (di layar ini atau di perangkat lain) → papan pindah ke tab status barunya dan kartunya disorot.
     Dibandingkan dengan yang terakhir tampil di layar; catatan lebih dari 10 menit diabaikan supaya tidak melompat karena perubahan lama. */
  function ikutiPindah(items, h, ctx) {
    var kini = Date.now(), lama = h.peta && h.peta.tgl === h.tgl && kini - h.peta.t < 600000 ? h.peta.st : {}, st = {}, baru = null;
    items.forEach(function (j) { st[j.id] = j.status; if (lama[j.id] && lama[j.id] !== j.status && (!baru || String(j.diubah) >= String(baru.diubah))) baru = j; });
    h.peta = { tgl: h.tgl, t: kini, st: st };
    if (!baru || h.tampil !== 'board' || (ctx.q.status && !ctx.diam)) return false;
    h.kolom = STATUS.indexOf(baru.status); h.sorot = { id: baru.id, sampai: kini + 6000 };
    if (baru.oleh && baru.oleh !== Sesi.me.nama) UI.toast(baru.oleh + ' memindahkan ' + baru.pasien + ' ke ' + baru.status, 'info');
    return true;
  }
  function disorot(j) { var s = stJadwal().sorot; return !!s && s.id === j.id && s.sampai > Date.now(); }
  function sorotKartu(el, h, pindah) {
    var k = $('.kartu-ant.sorot', el); if (!k) return;
    setTimeout(function () { k.classList.remove('sorot'); }, Math.max(0, h.sorot.sampai - Date.now()));
    if (!pindah) return;
    var r = k.getBoundingClientRect(); if (r.top < 90 || r.bottom > W.innerHeight - 90) W.scrollTo({ top: W.scrollY + r.top - Math.max(90, (W.innerHeight - r.height) / 2) });
  }
  function kartuAntrean(j) {
    var t = telat(j), g = GAYA_STATUS[j.status] || {};
    var kunci = j.status === 'Selesai';                                              // v1.5.0: Selesai terkunci
    var sejak = !kunci && j.status !== 'Terjadwal' && j.tanggal === F.hariIni() && j.diubah ? String(j.diubah).slice(11, 16) : '';
    return '<article class="kartu-ant ' + (g.k || '') + (kunci ? ' terkunci' : '') + (disorot(j) ? ' sorot' : '') + '" draggable="' + (kunci || diHP() ? 'false' : 'true') + '" data-jadwal="' + esc(j.id) + '">' + (disorot(j) ? '<span class="tanda-pindah">Baru dipindah ke sini</span>' : '') +
      '<div class="baris antara"><span class="ant-jam num">' + esc(j.jam) + '</span>' + pilStatus(j.status) + '</div>' +
      '<div class="baris" style="align-items:flex-start"><span class="no-ant" title="No. antrean">' + j.no_antrean + '</span><div class="grow" style="min-width:0"><div class="judul">' + esc(j.pasien) + '</div><div class="ringkas trunc">' + esc(j.jenis || '-') + (namaTindakan(j.tindakan_id) && namaTindakan(j.tindakan_id) !== j.jenis ? ' · ' + esc(namaTindakan(j.tindakan_id)) : '') + '</div>' + (j.catatan ? '<div class="ringkas trunc">' + esc(j.catatan) + '</div>' : '') + '</div></div>' +
      (t || j.alergi || sejak ? '<div class="baris wrap">' + (t ? '<span class="badge merah">' + ik('clock', 'k') + 'Terlambat ' + menitTelat(j) + ' mnt</span>' : '') + (sejak ? '<span class="badge">' + ik('clock', 'k') + 'sejak ' + esc(sejak) + '</span>' : '') + (j.alergi ? '<span class="badge merah" title="Alergi: ' + esc(j.alergi) + '">' + ik('triangle-alert', 'k') + 'Alergi</span>' : '') + '</div>' : '') +
      '<div class="baris kecil muted">' + M.avatar(j.dokter_foto, j.dokter, 'k') + '<span class="grow trunc">' + esc(j.dokter) + '</span>' +
      (j.wa ? '<a class="ib kecil" href="https://wa.me/' + esc(j.wa) + '" target="_blank" rel="noopener" aria-label="WhatsApp">' + ik('message-circle', 'k') + '</a>' : '') +
      (!CC.langkahJadwal(j.status, peran()).length ? '' : '<button class="ib kecil" data-pindah="' + esc(j.id) + '" aria-label="Pilih status lain" title="Pilih status lain">' + ik('more-horizontal', 'k') + '</button>') + '</div>' +
      (kunci ? (bisa(['owner', 'admin']) ? '<button class="btn ghost kecil penuh" data-jadwal-baru="' + esc(j.id) + '" title="Status Selesai terkunci">' + ik('calendar-plus', 'k') + 'Jadwal lagi</button>' : '')
        : j.status === 'Sedang Tindakan' ? (dokterIni(j) ? '<button class="btn lanjut st-tindakan" data-isi-rm="' + esc(j.id) + '">' + ik('file-heart') + 'Isi Rekam Medis</button>' : '<div class="ant-tunggu">Menunggu rekam medis dokter</div>')
        : j.status === 'Menunggu Kasir' && !bisa(['owner', 'admin']) ? '<div class="ant-tunggu">Menunggu Admin di kasir</div>'
        : j.status === 'Menunggu Kasir' && j.belum_bayar !== false ? '<a class="btn lanjut st-kasir" href="#/kasir">' + ik('banknote') + 'Buka Kasir</a>'
        : !bisa(['owner', 'admin', 'dokter', 'perawat']) ? '' : '<button class="btn lanjut ' + GAYA_STATUS[STATUS[STATUS.indexOf(j.status) + 1]].k + '" data-lanjut="' + esc(j.id) + '">' + ik(g.il) + esc(g.lanjut) + '</button>') + tulisanBalik(j) + '</article>';
  }
  function diHP() { return matchMedia('(max-width: 899px), (pointer: coarse)').matches; }
  /* v2.10.0: kembali satu langkah. Tulisan kecil, bukan tombol; hilang dan diganti keterangan setelah rekam medis tersimpan. */
  function tulisanBalik(j) {
    var me = Sesi.me, ke = CC.mundurJadwal(j, peran(), me.ref_id);
    if (ke) return '<button type="button" class="balik" data-balik="' + esc(j.id) + '">Kembalikan ke ' + esc(ke) + '</button>';
    var boleh = bisa(['owner', 'admin']) || dokterIni(j);
    return boleh && (j.terkunci || j.status === 'Menunggu Kasir') ? '<div class="kunci-st">' + ik('lock', 'k') + '<span>Rekam medis sudah tersimpan, status tidak bisa dikembalikan.</span></div>' : '';
  }
  function kembalikan(j, key) {
    var ke = j && CC.mundurJadwal(j, peran(), Sesi.me.ref_id); if (!ke) return;
    UI.konfirmasi({ judul: 'Kembalikan ke ' + ke + '?', pesan: '<b>' + esc(j.pasien) + '</b> akan dikembalikan dari ' + esc(j.status) + ' ke ' + esc(ke) + '. Rekam medisnya belum diisi.', ok: 'Ya, kembalikan' }).then(function (y) {
      if (y) pindahStatus(j, ke, key, 'jadwal.mundur', { id: j.id, dari: j.status }, j.pasien + ': kembali ke ' + ke);
    });
  }
  /* Angka besar per status; ketuk untuk melompat ke kolomnya */
  function stripStatus(items, h) {
    return '<div class="strip-status" role="tablist" aria-label="Jumlah pasien per status">' + STATUS.map(function (s, i) {
      var n = items.filter(function (j) { return j.status === s; }).length, g = GAYA_STATUS[s];
      return '<button class="' + g.k + (n ? '' : ' kosong-st') + (h.tampil === 'board' && i === h.kolom ? ' aktif' : '') + '" data-kol="' + i + '">' + ik(g.i) + '<b class="num">' + n + '</b><span>' + esc(s) + '</span></button>';
    }).join('') + '</div>';
  }
  function namaTindakan(id) { var t = master().tindakan.filter(function (x) { return x.id === id; })[0]; return t ? t.nama : ''; }
  function board(items, h) {
    var per = {}; STATUS.forEach(function (s) { per[s] = []; }); items.forEach(function (j) { if (per[j.status]) per[j.status].push(j); });
    return '<div class="kanban">' + STATUS.map(function (s) {
      var g = GAYA_STATUS[s];
      return '<section class="kolom ' + g.k + '" data-status="' + esc(s) + '"><div class="kolom-head">' + ik(g.i) + '<span class="grow">' + esc(s) + '</span><b class="num">' + per[s].length + '</b></div>' +
        (per[s].length ? per[s].map(kartuAntrean).join('') : '<div class="kolom-kosong">Belum ada pasien</div>') + '</section>';
    }).join('') + '</div><p class="muted kecil" style="text-align:center">Tekan tombol berwarna di kartu untuk memindahkan pasien ke langkah berikutnya.' + (diHP() ? '' : ' Kartu juga bisa diseret.') + '</p>';
  }
  function daftarJadwal(items) {
    if (!items.length) return '<div class="kartu">' + kosong('calendar', 'Tidak ada jadwal pada tanggal ini.') + '</div>';
    items = CC.urutkanAntrean(items);                                                  // v1.5.0: Terjadwal di atas, Selesai di bawah
    return '<div class="kartu rapat"><div class="tabel-wrap"><table class="tabel kartu-m"><thead><tr><th>No</th><th>Jam</th><th>Pasien</th><th>Jenis</th><th>Dokter</th><th>Status</th></tr></thead><tbody>' +
      items.map(function (j) { return  '<tr class="klik baris-st ' + (GAYA_STATUS[j.status] || {}).k + '" data-jadwal="' + esc(j.id) + '"><td data-l="No" class="num">' + j.no_antrean + '</td><td data-l="Jam" class="num">' + esc(j.jam) + '</td><td data-l="Pasien"><b>' + esc(j.pasien) + '</b> <span class="mono muted">' + esc(j.no_rm) + '</span></td><td data-l="Jenis">' + tag(j.jenis) + '</td><td data-l="Dokter">' + esc(j.dokter) + '</td><td data-l="Status">' + badgeStatus(j.status) + (telat(j) ? ' <span class="badge merah">Terlambat</span>' : '') + '</td></tr>'; }).join('') +
      '</tbody></table></div></div>';
  }
  function kalender(items, h) {
    var dok = master().dokter.filter(function (d) { return (!h.dokter || d.id === h.dokter) && (peran() !== 'dokter' || d.id === Sesi.me.ref_id); });
    var jamMulai = 8, jamAkhir = 21;
    var jam = ''; for (var i = jamMulai; i < jamAkhir; i++) jam += '<div>' + (i < 10 ? '0' : '') + i + ':00</div>';
    var sel = ''; for (var k = jamMulai; k < jamAkhir; k++) sel += '<div class="kal-sel"></div>';
    var kol = dok.map(function (d) {
      var ev = items.filter(function (j) { return j.dokter_id === d.id; }).map(function (j) {
        var p = j.jam.split(':'), top = (+p[0] - jamMulai) * 60 + +p[1] + 56, tinggi = Math.max(28, j.durasi);
        return '<div class="kal-ev" data-jadwal="' + esc(j.id) + '" style="top:' + top + 'px;height:' + tinggi + 'px;background:' + esc(d.warna) + '33;border-color:' + esc(d.warna) + '"><b>' + esc(j.jam) + '</b> ' + esc(j.pasien) + '<br><i class="titik-st ' + (GAYA_STATUS[j.status] || {}).k + '"></i><b>' + esc(j.status) + '</b> · ' + esc(j.jenis) + '</div>';
      }).join('');
      return '<div class="kal-kol"><div class="kal-head">' + M.avatar(d.foto, d.nama, 'k') + '<span class="trunc">' + esc((d.gelar ? d.gelar + ' ' : '') + d.nama) + '</span></div>' + sel + ev + '</div>';
    }).join('');
    if (!dok.length) return '<div class="kartu">' + kosong('stethoscope', 'Belum ada dokter aktif. Tambahkan di menu Tim Klinik.') + '</div>';
    return '<div class="kal" style="grid-template-columns:56px repeat(' + dok.length + ',minmax(180px,1fr));max-height:70vh;overflow:auto"><div class="kal-jam"><div class="kal-head" style="border:0"></div>' + jam + '</div>' + kol + '</div>';
  }
  function dokterIni(j) { return peran() === 'dokter' && j.dokter_id === Sesi.me.ref_id; }
  /* v2.5.0: Isi Rekam Medis dari kartu/rincian jadwal. Bila kunjungan ini sudah punya rekam medis (disimpan saat Terjadwal/Hadir),
     catatan itu yang dibuka, supaya tidak ada rekam medis dan tagihan ganda. */
  function isiRM(j) {
    if (!j) return;
    Q('pasien.get', { id: j.pasien_id }).then(function (d) {
      var ada = (d.riwayat || []).filter(function (x) { return x.jenis === 'Baru' && x.jadwal_id === j.id && x.bisa_ubah; })[0], kasir = j.status === 'Sedang Tindakan';
      Form.rm(d.pasien, 'Baru', ada ? Object.assign({}, ada, { ke_kasir: kasir }) : { jadwal_id: j.id, tindakan_kode: j.tindakan_id ? [j.tindakan_id] : [], ke_kasir: kasir });
    }).catch(UI.galat);
  }
  /* Ubah status — optimistic UI: kartu pindah seketika, server menyusul (1 panggilan + _sesudah) */
  function ubahStatus(j, status, key, yakin) {
    if (!j || j.status === status) return;
    if (CC.mundurJadwal(j, peran(), Sesi.me.ref_id) === status) { kembalikan(j, key); return; }      // v2.10.0: kartu diseret mundur di komputer
    var tolak = CC.tolakLangkah(j.status, status, peran());                 // v2.5.0: alur wajib, aturan yang sama dijaga server
    if (tolak) { UI.toast(tolak.pesan, 'info'); return; }
    if (status === 'Selesai' && j.belum_bayar && !yakin) {
      UI.konfirmasi({ judul: 'Tagihan belum dibayar', pesan: 'Kunjungan ' + esc(j.pasien) + ' akan ditandai Selesai. Tagihannya tetap ada di Kasir → Belum lunas.', ok: 'Tandai Selesai' }).then(function (y) { if (y) ubahStatus(j, status, key, true); });
      return;
    }
    if (diHP() && !yakin) {                                                 // v2.10.0: di HP tanya dulu supaya tidak kepencet; di komputer tetap sekali klik
      UI.konfirmasi({ judul: { 'Hadir': 'Tandai Hadir?', 'Sedang Tindakan': 'Mulai tindakan?', 'Selesai': 'Tandai Selesai?' }[status] || 'Pindahkan ke ' + status + '?', pesan: '<b>' + esc(j.pasien) + '</b> akan dipindahkan dari ' + esc(j.status) + ' ke ' + esc(status) + '.', ok: { 'Hadir': 'Ya, Hadir', 'Sedang Tindakan': 'Ya, mulai', 'Selesai': 'Ya, Selesai' }[status] || 'Ya, pindahkan' }).then(function (y) { if (y) ubahStatus(j, status, key, true); });
      return;
    }
    pindahStatus(j, status, key, 'jadwal.status', { id: j.id, status: status }, j.pasien + ': ' + status);
  }
  var baruPindah = 0;                                                       // ketukan kedua yang terlalu cepat bisa mengenai kartu pasien lain
  function pindahStatus(j, status, key, aksi, isi, pesan) {
    baruPindah = Date.now();
    var k = Data.kunci('jadwal.list', key), e = Data.c[k], lama = j.status;
    if (e) { e.d.items.forEach(function (x) { if (x.id === j.id) { x.status = status; x.diubah = F.hariIni() + ' ' + F.jamKini(); x.oleh = Sesi.me.nama; } }); e.tulis = false; Router.tampilkan(true); }
    T(aksi, isi, { diam: true, sesudah: [['jadwal.list', key]] }).then(function () {
      UI.toast(pesan);
    }).catch(function (er) {
      if (e) { e.d.items.forEach(function (x) { if (x.id === j.id) x.status = lama; }); }
      UI.galat(er); Router.tampilkan(true);
    });
  }
  /* v1.5.0: kunjungan Selesai → satu-satunya langkah lanjut adalah penjadwalan baru */
  function jadwalBaruDari(j) {
    if (!j) return;
    if (!bisa(['owner', 'admin'])) { UI.toast('Kunjungan Selesai terkunci. Minta Admin membuat jadwal baru.', 'info'); return; }
    Form.jadwal({ pasien_id: j.pasien_id, pasien: j.pasien, no_rm: j.no_rm, alergi: j.alergi, dokter_id: j.dokter_id, jenis: j.jenis, tanggal: F.hariIni() });
  }
  function pindahKe(j, key) {
    if (!j) return;
    if (j.status === 'Selesai') return jadwalBaruDari(j);
    var pilihan = CC.langkahJadwal(j.status, peran());
    if (!pilihan.length) return;
    var s = UI.sheet({
      judul: 'Pindahkan ' + j.pasien + ' ke…',
      isi: '<div class="list-sederhana">' + pilihan.map(function (p) { return '<div><button class="baris grow btn teks" style="justify-content:flex-start;padding:0" data-st="' + esc(p) + '">' + badgeStatus(p) + '<span class="grow"></span>' + ik('chevron-right', 'k') + '</button></div>'; }).join('') + '</div>'
    });
    s.body.addEventListener('click', function (e) {
      var b = e.target.closest('[data-st]'); if (!b) return;
      var st = b.getAttribute('data-st'); s.tutup();
      if (st === 'Batal') UI.konfirmasi({ judul: 'Batalkan jadwal?', pesan: 'Jadwal ' + esc(j.pasien) + ' pukul ' + esc(j.jam) + ' akan dibatalkan.', ok: 'Batalkan jadwal', bahaya: true }).then(function (y) { if (y) ubahStatus(j, 'Batal', key, true); });
      else ubahStatus(j, st, key);
    });
  }
  function detailJadwal(j, key) {
    if (!j) return;
    var bolehRM = dokterIni(j) && (j.status === 'Hadir' || j.status === 'Sedang Tindakan');
    var s = UI.sheet({
      judul: 'Jadwal #' + j.no_antrean,
      isi: '<div class="tumpuk"><div class="baris">' + M.avatar('', j.pasien, 'b') + '<div class="grow"><div class="h2">' + esc(j.pasien) + '</div><div class="muted kecil mono">' + esc(j.no_rm) + '</div></div>' + badgeStatus(j.status) + '</div>' +
        (j.alergi ? '<div class="banner merah">' + ik('triangle-alert') + '<span><b>Alergi:</b> ' + esc(j.alergi) + '</span></div>' : '') +
        '<div class="list-sederhana"><div>' + ik('calendar') + '<span>' + esc(F.hariPanjang(j.tanggal)) + ', ' + esc(j.jam) + '</span></div><div>' + ik('stethoscope') + '<span>' + esc(j.dokter) + '</span></div><div>' + ik('file-heart') + '<span>' + tag(j.jenis) + ' ' + esc(namaTindakan(j.tindakan_id)) + '</span></div>' + (j.catatan ? '<div>' + ik('file-text') + '<span>' + esc(j.catatan) + '</span></div>' : '') + '</div>' +
        '<div class="aksi-cepat"><a class="btn ghost" href="#/pasien/' + esc(j.pasien_id) + '" data-tutup>' + ik('user-round') + 'Profil</a>' + (j.wa ? '<a class="btn ghost" href="https://wa.me/' + esc(j.wa) + '" target="_blank" rel="noopener">' + ik('message-circle') + 'WA</a>' : '') + (!CC.langkahJadwal(j.status, peran()).length ? '' : '<button class="btn ghost" data-aksi="pindah">' + ik('move-right') + 'Status</button>') + '</div>' +
        (j.status === 'Selesai' ? '<div class="banner biru">' + ik('lock') + '<span>Kunjungan sudah <b>Selesai</b> dan terkunci. Untuk kunjungan berikutnya, buat jadwal baru.</span></div>' : '') +
        (bolehRM ? '<button class="btn penuh" data-aksi="rm">' + ik('file-heart') + 'Isi Rekam Medis Kunjungan Ini</button>' : '') +
        (tulisanBalik(j) ? '<div class="balik-dt">' + tulisanBalik(j) + '</div>' : '') +
        (bisa(['owner', 'admin']) ? (j.status === 'Selesai' ? '<button class="btn penuh" data-aksi="baru">' + ik('calendar-plus') + 'Buat Jadwal Baru</button>' : '<button class="btn ghost penuh" data-aksi="edit">' + ik('pencil') + 'Ubah / Jadwal Ulang</button>') : '') + '</div>'
    });
    s.body.addEventListener('click', function (e) {
      if (e.target.closest('[data-balik]')) { s.tutup(); kembalikan(j, key); return; }
      var b = e.target.closest('[data-aksi]'); if (!b) return; var a = b.getAttribute('data-aksi'); s.tutup();
      if (a === 'pindah') pindahKe(j, key);
      if (a === 'edit') Form.jadwal(j);
      if (a === 'baru') jadwalBaruDari(j);
      if (a === 'rm') isiRM(j);
    });
  }
  /* Seret & lepas (komputer) */
  function pasangSeret(el, cari, key) {
    var id = null;
    el.addEventListener('dragstart', function (e) { var c = e.target.closest('[data-jadwal]'); if (!c) return; id = c.getAttribute('data-jadwal'); c.classList.add('seret'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', id); } catch (x) { } });
    el.addEventListener('dragend', function (e) { var c = e.target.closest('[data-jadwal]'); if (c) c.classList.remove('seret'); $$('.kolom.seret', el).forEach(function (k) { k.classList.remove('seret'); }); });
    el.addEventListener('dragover', function (e) { var k = e.target.closest('.kolom'); if (!k || !id) return; e.preventDefault(); $$('.kolom.seret', el).forEach(function (x) { if (x !== k) x.classList.remove('seret'); }); k.classList.add('seret'); });
    el.addEventListener('drop', function (e) { var k = e.target.closest('.kolom'); if (!k || !id) return; e.preventDefault(); k.classList.remove('seret'); ubahStatus(cari(id), k.getAttribute('data-status'), key); id = null; });
  }
  /* =====================================================================
   * PASIEN (F2)
   * ===================================================================== */
  function stPasien() { var h = W.HST.pasien = W.HST.pasien || {}; if (h.q == null) h.q = ''; if (!h.filter) h.filter = ''; if (!h.hal) h.hal = 1; return h; }
  Router.daftar('pasien', {
    judul: function (ctx) { return ctx.param[0] ? 'Profil Pasien' : 'Pasien'; },
    muat: function (q, param) { if (param && param[0]) return [['pasien.get', { id: param[0] }]]; var h = W.HST.pasien || {}; return [['pasien.list', { q: h.q || '', filter: h.filter || '', hal: 1 }]]; },
    fab: function (ctx) { return !ctx.param[0] && bisa(['owner', 'admin', 'dokter']) ? { ikon: 'user-plus', label: 'Pasien Baru', aksi: function () { Form.pasien(); } } : null; },
    render: function (ctx) { return ctx.param[0] ? profilPasien(ctx) : daftarPasien(ctx); }
  });
  function daftarPasien(ctx) {
    var h = stPasien(), hal = [];
    for (var i = 1; i <= h.hal; i++) hal.push(Q('pasien.list', { q: h.q, filter: h.filter, hal: i }));
    return Promise.all(hal).then(function (hs) {
      if (ctx.basi()) return;
      var items = [].concat.apply([], hs.map(function (x) { return x.items; })), total = hs[0].total;
      ctx.el.innerHTML = '<div class="hal-head"><div><div class="h1">Pasien</div><div class="sub">' + total.toLocaleString('id-ID') + ' pasien' + (h.q ? ' cocok dengan "' + esc(h.q) + '"' : ' terdaftar') + '</div></div>' + (bisa(['owner', 'admin', 'dokter']) ? '<button class="btn" data-baru>' + ik('user-plus') + 'Pasien Baru</button>' : '') + '</div>' +
        '<div class="tumpuk s" style="margin-bottom:12px"><label class="cari-pil">' + ik('search') + '<input id="pCari" type="search" data-cari placeholder="Nama, No. RM, No. RM lama, WA, NIK…" value="' + esc(h.q) + '" autocomplete="off"></label>' +
        '<div class="chips">' + [['', 'Semua'], ['lama', 'Pasien Lama'], ['alergi', 'Ada Alergi']].map(function (f) { return '<button class="chip ' + (h.filter === f[0] ? 'aktif' : '') + '" data-filter="' + f[0] + '">' + f[1] + '</button>'; }).join('') + '</div></div>' +
        (items.length ? '<div class="kartu rapat"><div class="tabel-wrap"><table class="tabel kartu-m"><thead><tr><th>Pasien</th><th>No. RM</th><th>Umur</th><th>WhatsApp</th><th>Kunjungan terakhir</th><th></th></tr></thead><tbody>' +
          items.map(function (p) {
            return '<tr class="klik" data-p="' + esc(p.id) + '"><td><div class="baris">' + M.avatar('', p.nama) + '<div style="min-width:0"><div class="tebal">' + esc(p.nama) + '</div>' + (p.pasien_lama ? '<span class="badge lama">Pasien lama' + (p.no_rm_lama ? ' · ' + esc(p.no_rm_lama) : '') + '</span>' : '') + '</div></div></td>' +
              '<td data-l="No. RM"><span class="mono">' + esc(p.no_rm) + '</span></td><td data-l="Umur">' + (p.umur != null ? p.umur + ' th' : '-') + (p.jk ? ' · ' + esc(p.jk) : '') + '</td><td data-l="WhatsApp" class="num">' + esc(p.wa ? F.wa(p.wa) : '-') + '</td><td data-l="Terakhir">' + esc(p.kunjungan_terakhir ? F.tgl(p.kunjungan_terakhir) : '-') + '</td><td>' + (p.alergi ? '<span class="badge merah">' + ik('triangle-alert', 'k') + 'Alergi</span>' : '') + '</td></tr>';
          }).join('') + '</tbody></table></div></div>' + (items.length < total ? '<div class="muat-lagi"><button class="btn ghost" id="pLagi">Muat lagi (' + (total - items.length) + ')</button></div>' : '')
          : '<div class="kartu">' + kosong('users', h.q ? 'Tidak ada pasien yang cocok.' : 'Belum ada pasien terdaftar.', bisa(['owner', 'admin', 'dokter']) ? '<button class="btn" data-baru>' + ik('user-plus') + 'Daftarkan pasien</button>' : '') + '</div>');
      var cari = M.debounce(function (v) { h.q = v; h.hal = 1; Router.tampilkan(true); }, 300);
      ctx.on('input', '#pCari', function (e, i) { cari(i.value.trim()); });
      ctx.on('click', '[data-filter]', function (e, b) { h.filter = b.getAttribute('data-filter'); h.hal = 1; Router.tampilkan(true); });
      ctx.on('click', '[data-p]', function (e, r) { Router.ke('#/pasien/' + r.getAttribute('data-p')); });
      ctx.on('click', '[data-baru]', function () { Form.pasien(); });
      ctx.on('click', '#pLagi', function (e, b) { b.classList.add('memuat'); h.hal++; Router.tampilkan(true); });
      ctx.nanti(function () {
        var i = $('#pCari', ctx.el); if (ctx.diam && i && h.q) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
        var lagi = $('#pLagi', ctx.el);
        if (lagi && W.IntersectionObserver) { var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); lagi.click(); } }, { rootMargin: '200px' }); io.observe(lagi); }
        // prefetch profil saat jari/kursor mendekati baris
        ctx.on('mouseover', '[data-p]', function (e, r) { Data.prefetch([['pasien.get', { id: r.getAttribute('data-p') }]], true); });
        ctx.on('touchstart', '[data-p]', function (e, r) { Data.prefetch([['pasien.get', { id: r.getAttribute('data-p') }]], true); });
      });
    });
  }

  function profilPasien(ctx) {
    var id = ctx.param[0], hs = ctx.hst(); hs.tab = hs.tab || 'riwayat'; hs.f = hs.f || 'semua';
    /* v2.11.0: Admin hanya bisa mengubah dari PC terdaftar. Gagal membaca statusnya = dianggap belum terdaftar; server tetap yang memutuskan. */
    return Promise.all([Q('pasien.get', { id: id }), peran() === 'admin' ? Q('perangkat.data', {}).catch(function () { return {}; }) : null]).then(function (hasil) {
      if (ctx.basi()) return;
      var d = hasil[0], pc = hasil[1] && hasil[1].ini, kunci = !!hasil[1] && !pc, hp = Perangkat.hp();
      var p = d.pasien, r = peran();
      var tombolRM = (r === 'dokter' ? '<button class="btn" data-rm="Baru">' + ik('plus') + 'Tambah Rekam Medis Baru</button>' : '') +
        (bisa(['owner', 'dokter', 'perawat']) ? '<button class="btn ghost" data-rm="Riwayat Lama">' + ik('history') + 'Tambah Riwayat Lama</button><button class="btn ghost" data-impor>' + ik('file-spreadsheet') + 'Impor Excel</button>' : '') +
        (r === 'admin' ? '<button class="btn ghost" data-scan>' + ik('camera') + 'Unggah Scan Kartu Lama</button>' : '');
      var riwayat = d.riwayat.filter(function (x) {
        if (hs.f === 'baru' && x.jenis !== 'Baru') return false;
        if (hs.f === 'lama' && x.jenis !== 'Riwayat Lama') return false;
        if (hs.dok && x.dokter_id !== hs.dok) return false;
        if (hs.q) { var t = [x.diagnosa, x.tindakan, x.gigi, x.catatan, x.keluhan, x.dokter].join(' ').toLowerCase(); if (t.indexOf(hs.q.toLowerCase()) < 0) return false; }
        return true;
      });
      ctx.el.innerHTML =
        '<a href="#/pasien" class="btn teks kecil" style="margin:-4px 0 8px -10px">' + ik('chevron-left', 'k') + 'Semua pasien</a>' +
        '<div class="tumpuk">' +
        '<section class="kartu tumpuk"><div class="pasien-head">' + M.avatar('', p.nama, 'b') + '<div class="grow" style="min-width:0"><div class="h1" style="font-size:22px;line-height:28px">' + esc(p.nama) + '</div>' +
        '<div class="baris wrap kecil muted" style="margin-top:4px"><span class="mono">' + esc(p.no_rm) + '</span>' + (p.pasien_lama ? '<span class="badge lama">Pasien lama' + (p.no_rm_lama ? ' · RM ' + esc(p.no_rm_lama) : '') + '</span>' : '') + '<span>' + (p.umur != null ? p.umur + ' tahun' : 'Umur -') + (p.jk ? ' · ' + (p.jk === 'L' ? 'Laki-laki' : 'Perempuan') : '') + '</span>' + (p.optout_wa ? '<span class="badge">Opt-out WA</span>' : '') + '</div></div>' +
        (kunci ? '<button class="ib" data-kunci aria-label="Data pasien terkunci di ' + (hp ? 'HP' : 'perangkat ini') + '">' + ik('lock') + '</button>' : bisa(['owner', 'admin']) ? '<button class="ib" data-edit aria-label="Ubah data pasien">' + ik('pencil') + '</button>' : '') + '</div>' +
        (p.alergi ? '<div class="banner merah">' + ik('triangle-alert') + '<span><b>Alergi / kondisi medis:</b> ' + esc(p.alergi) + '</span></div>' : '') +
        '<div class="aksi-cepat">' + (p.wa ? '<a class="btn ghost" href="tel:+' + esc(p.wa) + '">' + ik('phone') + 'Telepon</a><a class="btn ghost" href="https://wa.me/' + esc(p.wa) + '" target="_blank" rel="noopener">' + ik('message-circle') + 'WhatsApp</a>' : '') +
        (bisa(['owner', 'admin']) ? '<button class="btn ghost" data-jadwalkan>' + ik('calendar-plus') + 'Jadwalkan</button>' : '') + '</div></section>' +
        '<div class="tabs" role="tablist">' + [['riwayat', 'Riwayat', d.ringkas_saja ? '' : d.riwayat.length], ['jadwal', 'Jadwal', d.jadwal_mendatang.length], ['data', 'Data Diri', '']].map(function (t) { return '<button data-tab="' + t[0] + '" class="' + (hs.tab === t[0] ? 'aktif' : '') + '">' + t[1] + (t[2] !== '' ? ' <span class="badge">' + t[2] + '</span>' : '') + '</button>'; }).join('') + '</div>' +
        '<div id="tabIsi"></div></div>';
      var isi = $('#tabIsi', ctx.el);
      if (hs.tab === 'riwayat') {
        if (d.ringkas_saja) {
          isi.innerHTML = '<div class="tumpuk"><div class="banner biru">' + ik('lock') + '<span>Sebagai Admin, Anda melihat ringkasan (alergi & jadwal). Rekam medis lengkap hanya untuk tenaga medis.</span></div>' + (tombolRM ? '<div class="baris wrap">' + tombolRM + '</div>' : '') + '</div>';
        } else {
          isi.innerHTML = '<div class="tumpuk">' + (tombolRM ? '<div class="baris wrap">' + tombolRM + '</div>' : '') +
            '<div class="baris wrap"><div class="seg">' + [['semua', 'Semua', d.riwayat.length], ['baru', 'Catatan Baru', d.jumlah.baru], ['lama', 'Riwayat Lama', d.jumlah.lama]].map(function (t) { return '<button data-f="' + t[0] + '" class="' + (hs.f === t[0] ? 'aktif' : '') + '">' + t[1] + ' <span class="muted">' + t[2] + '</span></button>'; }).join('') + '</div>' +
            '<select class="in" id="rDok" style="width:auto;min-height:44px">' + opsiDokter(hs.dok, 'Semua dokter') + '</select>' +
            '<label class="cari-pil grow" style="min-width:200px">' + ik('search') + '<input id="rCari" type="search" placeholder="Diagnosa, tindakan, nomor gigi…" value="' + esc(hs.q || '') + '"></label></div>' +
            (riwayat.length ? '<div class="garis-waktu">' + riwayat.map(itemRiwayat).join('') + '</div>' : '<div class="kartu">' + kosong('file-heart', d.riwayat.length ? 'Tidak ada catatan yang cocok dengan filter.' : 'Belum ada rekam medis. Tambahkan catatan baru atau digitalkan riwayat lama pasien.') + '</div>') + '</div>';
        }
      } else if (hs.tab === 'jadwal') {
        var baris = function (j) { return '<div><span class="no-ant">' + j.no_antrean + '</span><div class="grow"><div class="tebal">' + esc(F.tgl(j.tanggal)) + ', ' + esc(j.jam) + '</div><div class="muted kecil">' + esc(j.dokter) + ' · ' + esc(j.jenis) + '</div></div>' + badgeStatus(j.status) + '</div>'; };
        isi.innerHTML = '<div class="tumpuk"><section class="kartu"><div class="kartu-head"><h2>Jadwal Mendatang</h2>' + (bisa(['owner', 'admin']) ? '<button class="btn kecil" data-jadwalkan>' + ik('plus', 'k') + 'Jadwalkan</button>' : '') + '</div>' + (d.jadwal_mendatang.length ? '<div class="antrean-mini">' + d.jadwal_mendatang.map(baris).join('') + '</div>' : kosong('calendar', 'Tidak ada jadwal mendatang.')) + '</section>' +
          '<section class="kartu"><div class="kartu-head"><h2>Riwayat Kunjungan</h2></div>' + (d.jadwal_lalu.length ? '<div class="antrean-mini">' + d.jadwal_lalu.map(baris).join('') + '</div>' : kosong('history', 'Belum ada kunjungan.')) + '</section></div>';
      } else {
        var rw = function (l, v) { return '<div><span class="muted" style="width:140px;flex:none">' + l + '</span><span class="grow">' + (v || '-') + '</span></div>'; };
        isi.innerHTML = (kunci ? '<div class="banner biru" style="margin-bottom:14px">' + ik('lock') + '<span>' + (hp ? 'Hanya bisa dilihat di HP. Untuk mengubah, buka aplikasi di PC klinik.' : 'Hanya bisa dilihat di perangkat ini. Untuk mengubah, buka aplikasi di PC klinik yang terdaftar.') + '</span></div>' : '') +
          '<section class="kartu">' + (pc ? '<div class="kartu-head"><h2>Data Diri</h2><div class="baris wrap"><span class="badge hijau">' + esc(pc.nama) + ' · terdaftar</span><button class="btn kecil" data-edit>' + ik('pencil', 'k') + 'Ubah data</button></div></div>' : '') + '<div class="list-sederhana">' + rw('No. RM', '<span class="mono">' + esc(p.no_rm) + '</span>') + rw('No. RM lama', esc(p.no_rm_lama)) + (p.nik !== undefined ? rw('NIK', '<span class="mono">' + esc(p.nik) + '</span>') : '') + rw('Tanggal lahir', esc(p.tgl_lahir ? F.tgl(p.tgl_lahir) : '')) + rw('Jenis kelamin', p.jk === 'L' ? 'Laki-laki' : p.jk === 'P' ? 'Perempuan' : '') + rw('WhatsApp', esc(p.wa ? F.wa(p.wa) : '')) + rw('Alamat', esc(p.alamat)) + rw('Alergi', esc(p.alergi)) + rw('Tahu klinik dari', esc(p.tahu_dari)) + rw('Terdaftar', esc(F.tgl(p.tgl_daftar)) + ' oleh ' + esc(p.dibuat_oleh)) + rw('Pengingat WA', p.optout_wa ? 'Tidak mau menerima (opt-out)' : 'Bersedia') + '</div></section>';
      }
      ctx.on('click', '[data-tab]', function (e, b) { hs.tab = b.getAttribute('data-tab'); Router.tampilkan(true); });
      ctx.on('click', '[data-f]', function (e, b) { hs.f = b.getAttribute('data-f'); Router.tampilkan(true); });
      ctx.on('change', '#rDok', function (e, s) { hs.dok = s.value; Router.tampilkan(true); });
      var cari = M.debounce(function (v) { hs.q = v; Router.tampilkan(true); }, 300);
      ctx.on('input', '#rCari', function (e, i) { cari(i.value.trim()); });
      ctx.on('click', '[data-edit]', function () { Form.pasien(p); });
      ctx.on('click', '[data-kunci]', function () {
        UI.sheet({ judul: 'Ubah data di PC klinik', isi: '<p style="margin:0">Identitas pasien hanya bisa diubah Admin dari PC yang sudah didaftarkan Owner. Menjadwalkan pasien dan mendaftarkan pasien baru tetap bisa dari ' + (hp ? 'HP' : 'perangkat') + ' ini.</p>', tombol: [{ label: 'Mengerti', aksi: 'tutup' }] });
      });
      ctx.on('click', '[data-jadwalkan]', function () { Form.jadwal({ pasien_id: p.id, _pasien: p }); });
      ctx.on('click', '[data-rm]', function (e, b) { Form.rm(p, b.getAttribute('data-rm')); });
      ctx.on('click', '[data-scan]', function () { Form.rm(p, 'Riwayat Lama', { hanya_scan: true }); });
      ctx.on('click', '[data-impor]', function () { Form.impor(p); });
      ctx.on('click', '[data-ubah-rm]', function (e, b) { var x = d.riwayat.filter(function (y) { return y.id === b.getAttribute('data-ubah-rm'); })[0]; Form.rm(p, x.jenis, x); });
      ctx.on('click', '[data-cetak-resep]', function (e, b) { W.cetakResep(b.getAttribute('data-cetak-resep')); });
      ctx.on('click', '[data-berkas]', function (e, b) { lihatBerkas(b.getAttribute('data-berkas'), b.getAttribute('data-nama')); });
      ctx.nanti(function () { var i = $('#rCari', ctx.el); if (ctx.diam && i && hs.q) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } });
    });
  }
  function itemRiwayat(x) {
    var lama = x.jenis === 'Riwayat Lama';
    var dl = function (l, v) { return v ? '<dt>' + l + '</dt><dd>' + v + '</dd>' : ''; };
    return '<article class="gw-item ' + (lama ? 'lama' : '') + '"><div class="baris antara wrap"><div class="baris wrap"><b class="num">' + esc(F.tgl(x.tgl_tindakan)) + '</b>' + (lama ? '<span class="badge lama">Riwayat Lama</span>' : '<span class="badge biru">Baru</span>') + '</div>' +
      (x.bisa_ubah ? '<button class="ib kecil" data-ubah-rm="' + esc(x.id) + '" aria-label="Ubah catatan">' + ik('pencil', 'k') + '</button>' : '') + '</div>' +
      '<div class="baris kecil muted" style="margin-top:6px">' + (x.dokter ? M.avatar(x.dokter_foto, x.dokter, 'k') + '<span>' + esc(x.dokter) + '</span>' : '<span>Dokter tidak tercatat</span>') + '</div>' +
      '<dl>' + dl('Keluhan', esc(x.keluhan)) + dl('Objektif', esc(x.objektif)) + dl('Diagnosa', esc(x.diagnosa)) + dl('Tindakan', esc(x.tindakan)) + (x.rincian_tindakan && x.rincian_tindakan.length ? dl('Biaya', x.rincian_tindakan.map(function (r) { return esc(r.nama) + (r.qty > 1 ? ' × ' + r.qty : '') + ' <span class="num">' + esc(F.rp(r.harga * (r.qty || 1))) + '</span>'; }).join('<br>')) : '') + dl('Gigi', x.gigi ? '<span class="mono">' + esc(x.gigi.split(',').join(', ')) + '</span>' : '') + dl('Catatan', esc(x.catatan)) + (lama ? dl('Sumber', esc(x.sumber)) : '') + '</dl>' + (x.resep ? kotakResep(x.resep) : '') +
      (x.lampiran && x.lampiran.length ? '<div class="lampiran">' + x.lampiran.map(function (l) { return '<button data-berkas="' + esc(l.id) + '" data-nama="' + esc(l.nama) + '">' + ik(/pdf/.test(l.mime) ? 'file-text' : 'image', 'k') + esc(l.nama) + '</button>'; }).join('') + '</div>' : '') +
      '<div class="muted kecil" style="margin-top:8px">Diinput ' + esc(x.diinput_oleh) + ' · ' + esc(String(x.tgl_input).slice(0, 16)) + '</div></article>';
  }
  function kotakResep(r) {
    return '<div class="kotak-resep"><div class="baris antara wrap"><b>' + ik('pill', 'k') + ' Resep obat</b><span class="baris"><span class="badge ' + (r.status === 'Diserahkan' ? 'hijau' : 'kuning') + '">' + (r.status === 'Diserahkan' ? 'Sudah diserahkan' : 'Belum diserahkan') + '</span><button class="btn ghost kecil" data-cetak-resep="' + esc(r.id) + '">' + ik('printer', 'k') + 'Cetak</button></span></div><ul class="resep-item">' +
      r.item.map(function (i) { return '<li><b>' + esc(i.nama) + '</b> <span class="num">' + i.jumlah + ' ' + esc(i.satuan || '') + '</span>' + (i.luar ? ' <span class="badge">Beli di apotek</span>' : '') + '<div class="muted kecil">' + esc(i.aturan) + '</div></li>'; }).join('') + '</ul>' + (r.catatan ? '<div class="muted kecil">' + esc(r.catatan) + '</div>' : '') + '</div>';
  }
  function lihatBerkas(id, nama) {
    var s = UI.sheet({ judul: nama || 'Lampiran', lebar: true, isi: '<div class="sk" style="height:320px"></div>' });
    API.panggil('berkas.ambil', { id: id }).then(function (b) {
      var url = 'data:' + b.mime + ';base64,' + b.data;
      s.body.innerHTML = /image/.test(b.mime) ? '<img src="' + url + '" alt="' + esc(b.nama) + '" style="width:100%;border-radius:12px;touch-action:pinch-zoom">' : '<iframe src="' + url + '" style="width:100%;height:70vh;border:0;border-radius:12px" title="' + esc(b.nama) + '"></iframe>';
    }).catch(function (er) { s.body.innerHTML = kosong('circle-alert', esc(er.message)); });
  }

  /* =====================================================================
   * KOMPONEN FORM
   * ===================================================================== */
  var Komp = {
    /* Autocomplete pasien di dalam form */
    pilihPasien: function (wadah, awal) {
      var self = this;
      function gambar(p) {
        if (p) { wadah.innerHTML = '<input type="hidden" name="pasien_id" value="' + esc(p.id) + '"><div class="terpilih">' + M.avatar('', p.nama, 'k') + '<div class="grow"><b>' + esc(p.nama) + '</b><div class="muted kecil mono">' + esc(p.no_rm) + '</div></div>' + (p.alergi ? '<span class="badge merah">Alergi</span>' : '') + '<button type="button" class="ib kecil" data-ganti aria-label="Ganti pasien">' + ik('x', 'k') + '</button></div>'; $('[data-ganti]', wadah).onclick = function () { gambar(null); }; return; }
        wadah.innerHTML = '<input type="hidden" name="pasien_id" value=""><div class="ac"><div class="in-ikon">' + ik('search') + '<input class="in" id="acP" placeholder="Ketik nama / No. RM / WA" autocomplete="off" data-cari></div><div class="ac-list hidden" id="acL"></div></div>';
        var inp = $('#acP', wadah), list = $('#acL', wadah), hasil = [];
        inp.addEventListener('input', M.debounce(function () {
          var q = inp.value.trim(); if (q.length < 2) { list.classList.add('hidden'); return; }
          Q('pasien.cari', { q: q }, { ttl: 10000 }).then(function (r) {
            hasil = r; list.innerHTML = r.map(function (p, i) { return '<button type="button" data-i="' + i + '">' + M.avatar('', p.nama, 'k') + '<div class="grow"><b>' + esc(p.nama) + '</b><div class="muted kecil">' + esc(p.no_rm) + (p.wa ? ' · ' + esc(F.wa(p.wa)) : '') + '</div></div></button>'; }).join('') + '<button type="button" data-baru>' + ik('user-plus') + '<b>Daftarkan "' + esc(q) + '" sebagai pasien baru</b></button>';
            list.classList.remove('hidden');
          }).catch(UI.galat);
        }, 220));
        list.addEventListener('click', function (e) {
          var b = e.target.closest('button'); if (!b) return;
          if (b.hasAttribute('data-baru')) { Form.pasien({ nama: inp.value.trim() }, function (p) { gambar(p); }); return; }
          gambar(hasil[+b.getAttribute('data-i')]);
        });
      }
      gambar(awal);
    },
    /* Odontogram FDI: gigi tetap 11–48 (+ susu 51–85 lewat tombol) */
    odontogram: function (wadah, nilai) {
      var pilih = {}; String(nilai || '').split(/[,\s]+/).filter(Boolean).forEach(function (g) { pilih[g] = 1; });
      var susu = Object.keys(pilih).some(function (g) { return +g[0] >= 5; });
      function g() {
        var A = susu ? [[55, 54, 53, 52, 51], [61, 62, 63, 64, 65], [85, 84, 83, 82, 81], [71, 72, 73, 74, 75]] : [[18, 17, 16, 15, 14, 13, 12, 11], [21, 22, 23, 24, 25, 26, 27, 28], [48, 47, 46, 45, 44, 43, 42, 41], [31, 32, 33, 34, 35, 36, 37, 38]];
        var sisi = function (arr) { return '<div class="sisi">' + arr.map(function (n) { return '<button type="button" data-g="' + n + '" class="' + (pilih[n] ? 'pilih' : '') + '">' + n + '</button>'; }).join('') + '</div>'; };
        wadah.innerHTML = '<div class="baris antara" style="margin-bottom:6px"><span class="lbl">Odontogram (FDI)</span><button type="button" class="btn teks kecil" data-susu>' + (susu ? 'Gigi tetap' : 'Gigi susu') + '</button></div><div class="odo"><div class="rahang">' + sisi(A[0]) + sisi(A[1]) + '</div><div class="garis"></div><div class="rahang bawah">' + sisi(A[2]) + sisi(A[3]) + '</div></div>' +
          '<input type="hidden" name="gigi" value="' + esc(Object.keys(pilih).sort().join(',')) + '"><div class="muted kecil" style="margin-top:6px" data-ket>' + (Object.keys(pilih).length ? 'Dipilih: ' + Object.keys(pilih).sort().join(', ') : 'Ketuk gigi untuk memilih') + '</div>';
      }
      wadah.addEventListener('click', function (e) {
        var b = e.target.closest('[data-g]'); if (b) { var n = b.getAttribute('data-g'); if (pilih[n]) delete pilih[n]; else pilih[n] = 1; b.classList.toggle('pilih'); $('[name=gigi]', wadah).value = Object.keys(pilih).sort().join(','); $('[data-ket]', wadah).textContent = Object.keys(pilih).length ? 'Dipilih: ' + Object.keys(pilih).sort().join(', ') : 'Ketuk gigi untuk memilih'; return; }
        if (e.target.closest('[data-susu]')) { susu = !susu; g(); }
      });
      g();
    },
    /* Multi-pilih tindakan dari master tarif + jumlah + harga yang bisa disesuaikan. v2.7.0: jumlah gigi/kali, dan biaya lab (opsi.lab, hanya di rekam medis) */
    tindakan: function (wadah, kode, rincianAwal, opsi) {
      opsi = wadah._opsi = opsi || wadah._opsi || {};                      // "Isi dengan AI" memanggil ulang tanpa opsi
      var pilih = {}, urut = [], harga = {}, qty = {}, lab = {}, kunci = {}, tMap = {};
      master().tindakan.forEach(function (t) { tMap[t.id] = t; });
      (rincianAwal || []).forEach(function (r) { if (!r || !r.id) return; harga[r.id] = Number(r.harga) || 0; qty[r.id] = Number(r.qty) || 1; if (r.lab !== undefined && r.lab !== '') lab[r.id] = Number(r.lab) || 0; if (r.lab_kunci) kunci[r.id] = 1; });
      (kode || []).forEach(function (k) { if (!pilih[k]) { pilih[k] = 1; urut.push(k); } });
      var kat = master().kategori;
      wadah.innerHTML = '<span class="lbl">Tindakan (dari master)</span><div class="kat-tdk">' + kat.map(function (k) {
        var t = master().tindakan.filter(function (x) { return x.kategori_id === k.id; }); if (!t.length) return '';
        return '<div style="--kt:' + warnaPekat(k.warna) + '"><div class="kat-nama"><i></i>' + esc(k.nama) + '</div><div class="baris wrap">' + t.map(function (x) { return '<button type="button" class="chip ' + (pilih[x.id] ? 'aktif' : '') + '" data-t="' + esc(x.id) + '">' + esc(x.nama) + '</button>'; }).join('') + '</div></div>';
      }).join('') + '</div><div class="rincian-tdk" id="rTdk"></div><input type="hidden" name="tindakan_kode"><input type="hidden" name="rincian_tindakan">';
      var kotak = $('#rTdk', wadah);
      function hargaDari(id) { return harga[id] === undefined ? (tMap[id] ? tMap[id].tarif : 0) : harga[id]; }
      function jumlah(id) { return qty[id] || 1; }
      function satuan(id) { return (tMap[id] && tMap[id].satuan) || 'kali'; }
      function perluLab(id) { return opsi.lab && ((tMap[id] && tMap[id].pakai_lab) || lab[id] !== undefined); }
      function sinkron() {
        $('[name=tindakan_kode]', wadah).value = urut.join(',');
        $('[name=rincian_tindakan]', wadah).value = JSON.stringify(urut.map(function (id) { var o = { id: id, harga: hargaDari(id), qty: jumlah(id) }; if (perluLab(id) && (lab[id] !== undefined || kunci[id])) { o.lab = lab[id] === null ? '' : lab[id]; if (kunci[id]) o.lab_kunci = true; } return o; }));
        var tot = 0; urut.forEach(function (id) {
          var n = hargaDari(id) * jumlah(id), b = $('[data-tdk="' + id + '"]', kotak); tot += n; if (!b) return;
          $('[data-jml]', b).textContent = F.rp(n); $('[data-qty]', b).value = jumlah(id); $('[data-kurang]', b).disabled = jumlah(id) <= 1; $('[data-tambah]', b).disabled = jumlah(id) >= 99;
          var lb = $('[data-lab-ket]', b); if (lb) lb.textContent = 'Total untuk ' + jumlah(id) + ' ' + satuan(id);
        });
        var e = $('[data-total]', kotak); if (e) e.textContent = F.rp(tot);
      }
      function gambar() {
        if (!urut.length) { kotak.innerHTML = ''; sinkron(); return; }
        kotak.innerHTML = '<div class="tdk-kotak"><b class="tdk-judul">Jumlah dan biaya tindakan</b><div class="muted kecil">Muncul otomatis setelah tindakan di atas dipilih</div>' + urut.map(function (id) {
          var t = tMap[id] || { nama: id, tarif: 0 }, h = hargaDari(id), nm = esc(t.nama);
          return '<div class="tdk-baris" data-tdk="' + esc(id) + '"><div class="baris antara"><span class="grow">' + nm + '</span><b class="num" data-jml></b></div>' +
            '<div class="baris tdk-isi"><span class="jml-atur"><button type="button" data-kurang aria-label="Kurangi jumlah ' + nm + '">' + ik('minus', 'k') + '</button><input type="text" inputmode="numeric" maxlength="2" data-qty aria-label="Jumlah ' + nm + '"><button type="button" data-tambah aria-label="Tambah jumlah ' + nm + '">' + ik('plus', 'k') + '</button></span><span class="muted kecil grow">' + satuan(id) + '</span>' +
            '<label class="in-rp"><span>Rp</span><input class="in num" type="text" inputmode="numeric" data-harga value="' + esc(Math.round(h).toLocaleString('id-ID')) + '" aria-label="Harga per ' + satuan(id) + ' ' + nm + '"></label></div>' +
            (h !== t.tarif ? '<div class="muted kecil">Tarif master ' + esc(F.rp(t.tarif)) + '</div>' : '') +
            (perluLab(id) ? '<div class="tdk-lab"><div class="baris"><span class="grow"><b>Biaya lab</b><span class="muted kecil" data-lab-ket></span></span><label class="in-rp"><span>Rp</span><input class="in num" type="text" inputmode="numeric" data-lab placeholder="Belum tahu" value="' + (lab[id] == null ? '' : esc(Math.round(lab[id]).toLocaleString('id-ID'))) + '"' + (kunci[id] ? ' disabled' : '') + ' aria-label="Biaya lab ' + nm + '"></label></div>' +
              '<div class="muted kecil">' + (kunci[id] ? 'Sudah diisi Owner atau Bendahara, jadi tidak bisa diubah di sini.' : 'Belum tahu biayanya? Kosongkan saja, Owner atau Bendahara bisa mengisi nanti. Pasien tidak melihat angka ini.') + '</div></div>' : '') + '</div>';
        }).join('') + '<div class="baris antara tdk-total"><b>Total</b><b class="num" data-total></b></div></div>';
        sinkron();
      }
      $('.kat-tdk', wadah).addEventListener('click', function (e) {
        var b = e.target.closest('[data-t]'); if (!b) return; var id = b.getAttribute('data-t');
        if (pilih[id]) { delete pilih[id]; urut = urut.filter(function (x) { return x !== id; }); } else { pilih[id] = 1; urut.push(id); }
        b.classList.toggle('aktif'); gambar();
      });
      kotak.addEventListener('click', function (e) {
        var k = e.target.closest('[data-kurang]'), t = e.target.closest('[data-tambah]'); if (!k && !t) return;
        var id = e.target.closest('[data-tdk]').getAttribute('data-tdk'); qty[id] = Math.min(99, Math.max(1, jumlah(id) + (t ? 1 : -1))); sinkron();
        $('[data-qty]', e.target.closest('[data-tdk]')).dispatchEvent(new Event('input', { bubbles: true }));       // supaya draf ikut tersimpan
      });
      kotak.addEventListener('input', function (e) {
        var i = e.target, br = i.closest('[data-tdk]'); if (!br) return; var id = br.getAttribute('data-tdk'), angka = i.value.replace(/[^\d]/g, '');
        if (i.hasAttribute('data-qty')) { if (!angka) { i.value = ''; return; } qty[id] = Math.min(99, Math.max(1, Number(angka))); sinkron(); return; }
        if (i.hasAttribute('data-lab')) lab[id] = angka ? Number(angka) : null; else if (i.hasAttribute('data-harga')) harga[id] = Number(angka) || 0; else return;
        var pos = i.value.length - i.selectionStart; i.value = angka ? Number(angka).toLocaleString('id-ID') : ''; try { i.setSelectionRange(i.value.length - pos, i.value.length - pos); } catch (x) { }
        sinkron();
      });
      kotak.addEventListener('change', function (e) { if (e.target.hasAttribute('data-qty')) sinkron(); });
      gambar();
    },
    /* v2.0.0: resep obat pasca tindakan. Obat dari stok klinik, atau ditulis bebas (beli di apotek). */
    resep: function (wadah, awal, alergi) {
      var ATURAN = ['3 x 1 sesudah makan', '2 x 1 sesudah makan', '3 x 1 habiskan', '3 x 1 bila nyeri', '1 x 1 malam', 'Kumur 2 x sehari'];
      var item = ((awal && awal.item) || []).map(function (i) { return Object.assign({}, i, { lama: Number(i.jumlah) || 0 }); }), catatan = (awal && awal.catatan) || '', obat = [], terkunci = !!(awal && awal.status === 'Diserahkan');
      Q('inv.list', {}).then(function (d) { obat = d.items.filter(function (b) { return b.obat; }); var c = $('#rCariObat', wadah); if (c && D.activeElement === c) cari(c.value.trim()); else gambar(); }).catch(function () { });
      function stokDari(i) { var b = obat.filter(function (o) { return o.id === i.barang_id; })[0]; return b ? b.stok + (i.lama || 0) : null; }
      function gambar() {
        if (terkunci) { wadah.innerHTML = '<span class="lbl">' + ik('pill', 'k') + ' Resep obat</span><div class="banner biru">' + ik('lock') + '<span>Obat sudah diserahkan, jadi resep ini terkunci.</span></div>' + kotakResep(awal); return; }
        wadah.innerHTML = '<div class="baris antara wrap"><span class="lbl">' + ik('pill', 'k') + ' Resep obat <span class="muted" style="font-weight:500">(opsional)</span></span></div>' +
          (alergi && item.length ? '<div class="banner merah" style="margin-top:6px">' + ik('triangle-alert') + '<span>Pasien alergi <b>' + esc(alergi) + '</b>. Pastikan obat aman.</span></div>' : '') +
          item.map(function (i, n) {
            var st = stokDari(i), kurang = st != null && Number(i.jumlah) > st;
            return '<div class="baris-resep"><div class="baris"><b class="grow">' + esc(i.nama) + '</b>' + (i.barang_id ? (st == null ? '' : '<span class="badge ' + (kurang ? 'merah' : 'hijau') + '" data-stok="' + n + '">' + (kurang ? 'Stok kurang, ada ' : 'Stok ') + st + '</span>') : '<span class="badge">Beli di apotek</span>') + '<button type="button" class="ib kecil" data-rhapus="' + n + '" aria-label="Hapus obat">' + ik('x', 'k') + '</button></div>' +
              '<div class="baris-resep-isi"><label>Jumlah<span class="baris"><input class="in num" type="number" inputmode="numeric" min="1" data-r="' + n + '" data-k="jumlah" value="' + esc(i.jumlah) + '">' + (i.barang_id ? '<span class="muted kecil">' + esc(i.satuan || '') + '</span>' : '<input class="in" data-r="' + n + '" data-k="satuan" value="' + esc(i.satuan || '') + '" placeholder="satuan">') + '</span></label><label>Aturan pakai<input class="in" list="dlAturan" data-r="' + n + '" data-k="aturan" value="' + esc(i.aturan || '') + '" placeholder="mis. 3 x 1 sesudah makan"></label></div></div>';
          }).join('') +
          '<div class="ac" style="margin-top:8px"><div class="in-ikon">' + ik('search') + '<input class="in" id="rCariObat" data-cari autocomplete="off" placeholder="' + (item.length ? 'Tambah obat lain…' : 'Cari obat, mis. Amoksisilin') + '"></div><div class="ac-list hidden" id="rHasil"></div></div><datalist id="dlAturan">' + ATURAN.map(function (a) { return '<option value="' + esc(a) + '">'; }).join('') + '</datalist>' +
          (item.length ? '<input class="in" id="rCatatan" style="margin-top:8px" maxlength="300" placeholder="Pesan untuk pasien (opsional), mis. Kompres dingin 24 jam" value="' + esc(catatan) + '">' : '<div class="bantu">Stok obat berkurang sendiri saat rekam medis disimpan. Obat berharga otomatis masuk tagihan.</div>');
      }
      function cari(q) {
        var box = $('#rHasil', wadah), k = q.toLowerCase(), h = obat.filter(function (b) { return !k || b.nama.toLowerCase().indexOf(k) >= 0; }).slice(0, 8);
        box.innerHTML = h.map(function (b) { return '<button type="button" data-obat="' + esc(b.id) + '"' + (b.habis ? ' disabled' : '') + '><span class="kotak-ik">' + ik('pill', 'k') + '</span><div class="grow" style="min-width:0"><b>' + esc(b.nama) + '</b><div class="muted kecil trunc">' + esc(b.aturan_pakai || 'Aturan pakai diisi dokter') + '</div></div><span class="badge ' + (b.habis ? 'merah' : b.kritis ? 'kuning' : 'hijau') + '">' + (b.habis ? 'Habis' : 'Stok ' + b.stok) + '</span></button>'; }).join('') +
          (q ? '<button type="button" data-luar>' + ik('plus') + '<b>Tulis "' + esc(q) + '" untuk dibeli di apotek</b></button>' : '') + (!h.length && !q ? '<div class="kosong kecil">Belum ada obat di menu Obat & Stok. Ketik nama obat untuk resep luar.</div>' : '');
        box.classList.remove('hidden');
      }
      wadah.addEventListener('input', function (e) {
        var t = e.target; if (t.id === 'rCariObat') { cari(t.value.trim()); return; } if (t.id === 'rCatatan') { catatan = t.value; return; }
        if (t.hasAttribute('data-r')) {
          var n = +t.getAttribute('data-r'); item[n][t.getAttribute('data-k')] = t.value;
          var bs = $('[data-stok="' + n + '"]', wadah), st = stokDari(item[n]);
          if (bs && st != null) { var kurang = Number(item[n].jumlah) > st; bs.className = 'badge ' + (kurang ? 'merah' : 'hijau'); bs.textContent = (kurang ? 'Stok kurang, ada ' : 'Stok ') + st; }
        }
      });
      wadah.addEventListener('focusin', function (e) { if (e.target.id === 'rCariObat') cari(e.target.value.trim()); });
      wadah.addEventListener('focusout', function (e) { if (e.target.id === 'rCariObat') setTimeout(function () { var b = $('#rHasil', wadah); if (b && (D.activeElement || {}).id !== 'rCariObat') b.classList.add('hidden'); }, 180); });
      wadah.addEventListener('mousedown', function (e) { if (e.target.closest('#rHasil')) e.preventDefault(); });
      wadah.addEventListener('click', function (e) {
        var b = e.target.closest('[data-obat]'), n = -1;
        if (b) { var o = obat.filter(function (x) { return x.id === b.getAttribute('data-obat'); })[0]; if (item.some(function (i) { return i.barang_id === o.id; })) { UI.toast(o.nama + ' sudah ada di resep.', 'info'); return; } item.push({ barang_id: o.id, nama: o.nama, satuan: o.satuan, jumlah: Math.min(10, o.stok), aturan: o.aturan_pakai || '' }); n = item.length - 1; }
        else if (e.target.closest('[data-luar]')) { item.push({ barang_id: '', nama: $('#rCariObat', wadah).value.trim(), satuan: '', jumlah: 1, aturan: '' }); n = item.length - 1; }
        else if ((b = e.target.closest('[data-rhapus]'))) item.splice(+b.getAttribute('data-rhapus'), 1);
        else return;
        gambar(); if (n >= 0) { var f = $('[data-r="' + n + '"][data-k="jumlah"]', wadah); if (f) { f.focus(); f.select(); } }
      });
      gambar();
      return { nilai: function () { return terkunci ? undefined : { item: item.map(function (i) { return { barang_id: i.barang_id || '', nama: i.nama, satuan: i.satuan || '', jumlah: Number(i.jumlah) || 0, aturan: String(i.aturan || '').trim() }; }), catatan: catatan.trim() }; } };
    },
    /* Lampiran: kamera / galeri / PDF → kompres → unggah ke Drive */
    lampiran: function (wadah, jenis, refId, awal) {
      var daftar = (awal || []).slice();
      function g() {
        wadah.innerHTML = '<span class="lbl">Foto / rontgen / scan</span><div class="lampiran">' + daftar.map(function (l, i) { return '<button type="button" data-hapus="' + i + '" title="Hapus dari catatan">' + ik(/pdf/.test(l.mime) ? 'file-text' : 'image', 'k') + esc(l.nama) + ' ' + ik('x', 'k') + '</button>'; }).join('') + '</div>' +
          '<div class="baris wrap" style="margin-top:8px"><button type="button" class="btn ghost kecil" data-ambil="kamera">' + ik('camera', 'k') + 'Ambil Foto</button><button type="button" class="btn ghost kecil" data-ambil="berkas">' + ik('upload', 'k') + 'Pilih Berkas</button></div>' +
          '<input type="hidden" name="lampiran" value="' + esc(JSON.stringify(daftar)) + '">';
      }
      wadah.addEventListener('click', function (e) {
        var h = e.target.closest('[data-hapus]'); if (h) { daftar.splice(+h.getAttribute('data-hapus'), 1); g(); return; }
        var a = e.target.closest('[data-ambil]'); if (!a) return;
        M.pilihBerkas({ kamera: a.getAttribute('data-ambil') === 'kamera', accept: 'image/*,application/pdf', banyak: true }).then(function (fs) {
          fs.reduce(function (p, f) {
            return p.then(function () {
              a.classList.add('memuat');
              return M.kompres(f, { maks: 1800, batasKB: 900 }).then(function (k) { return API.panggil('berkas.unggah', { jenis: jenis, ref_id: refId, nama: k.nama, mime: k.mime, data: k.data }); })
                .then(function (r) { daftar.push({ id: r.id, nama: r.nama, mime: r.mime }); g(); UI.toast('Berkas terunggah: ' + r.nama); })
                .catch(UI.galat).then(function () { a.classList.remove('memuat'); });
            });
          }, Promise.resolve());
        });
      });
      g();
    }
  };
  W.Komp = Komp;

  /* =====================================================================
   * FORMULIR
   * ===================================================================== */
  var Form = {
    pasien: function (p, setelah) {
      p = p || {}; var baru = !p.id;
      var lain = '<div class="field"><label>Nama lengkap *</label><input class="in" name="nama" autocomplete="off" autofocus></div>' +
        '<div class="form-grid dua"><div class="field"><label>No. WhatsApp</label><input class="in" name="wa" inputmode="tel" placeholder="62812xxxxxxx"><div class="bantu">Otomatis diubah ke format 62xxx.</div></div>' +
        '<div class="field"><label>Jenis kelamin</label><select class="in" name="jk">' + opsi([{ v: 'L', l: 'Laki-laki' }, { v: 'P', l: 'Perempuan' }], p.jk, 'Pilih') + '</select></div>' +
        '<div class="field"><label>Tanggal lahir</label><input class="in" type="date" name="tgl_lahir" max="' + F.hariIni() + '"></div>' +
        (peran() === 'admin' && !baru ? '' : '<div class="field"><label>NIK</label><input class="in" name="nik" inputmode="numeric" maxlength="16" placeholder="16 digit"></div>') + '</div>' +
        '<div class="field"><label>Alamat</label><textarea class="in" name="alamat" rows="2"></textarea></div>' +
        '<div class="field"><label>Alergi / kondisi medis</label><input class="in" name="alergi" placeholder="mis. Penisilin, hipertensi"><div class="bantu">Ditampilkan sebagai banner merah di profil & kartu antrean.</div></div>' +
        '<label class="cek"><input type="checkbox" name="pasien_lama" id="cbLama"> Pasien lama (pernah berobat sebelum sistem)</label>' +
        '<div class="field" id="fRmLama"><label>No. RM lama (kartu kertas)</label><input class="in" name="no_rm_lama" placeholder="mis. K-0457"></div>' +
        '<div class="field"><label>Tahu klinik dari mana?</label><select class="in" name="tahu_dari">' + opsi(['Teman atau keluarga', 'Instagram', 'TikTok', 'Google Maps', 'Lewat depan klinik', 'Lainnya'], '', 'Belum ditanyakan') + '</select></div>' +
        '<label class="cek"><input type="checkbox" name="optout_wa"> Tidak ingin menerima pengingat WhatsApp (opt-out)</label>';
      UI.sheet({
        judul: baru ? 'Pasien Baru' : 'Ubah Data Pasien', draf: baru ? 'pasien' : null,
        isi: '<form class="tumpuk" onsubmit="return false">' + lain + '</form>',
        tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: baru ? 'Daftarkan' : 'Simpan', ikon: 'check', aksi: simpan }],
        saatBuka: function (b) {
          M.isiForm(b, { nama: p.nama, wa: p.wa, jk: p.jk, tgl_lahir: p.tgl_lahir, nik: p.nik, alamat: p.alamat, alergi: p.alergi, pasien_lama: p.pasien_lama, no_rm_lama: p.no_rm_lama, optout_wa: p.optout_wa, tahu_dari: p.tahu_dari });
          var cb = $('#cbLama', b), f = $('#fRmLama', b); var sinkron = function () { f.style.display = cb.checked ? '' : 'none'; }; cb.onchange = sinkron; sinkron();
          if (W.AIIsi) AIIsi.pasien(b);                                          // v1.3.0: Isi dengan AI
        }
      });
      function simpan(api, btn, abaikan) {
        var f = M.ambilForm(api.body); f.id = p.id || '';
        UI.kirim(btn, api.body, function () { return T('pasien.simpan', { data: f, abaikanDuplikat: !!abaikan }); }).then(function (r) {
          api.tutup(); UI.toast(baru ? 'Pasien terdaftar: ' + (r.no_rm || '') : 'Data pasien disimpan.');
          if (setelah) setelah({ id: r.id, nama: f.nama, no_rm: r.no_rm || p.no_rm, alergi: f.alergi });
          else if (baru) Router.ke('#/pasien/' + r.id); else Router.muatUlang();
        }).catch(function (er) {
          if (er.code === 'DUPLIKAT') UI.konfirmasi({ judul: 'Kemungkinan pasien ganda', pesan: esc(er.message) + '<br><br>Tetap simpan sebagai pasien terpisah?', ok: 'Tetap simpan' }).then(function (y) { if (y) simpan(api, btn, true); else if (er.fields && er.fields.duplikat) { api.tutup(); Router.ke('#/pasien/' + er.fields.duplikat); } });
        });
      }
    },
    jadwal: function (j, setelah) {                                    // v1.6.0: setelah(r, f) opsional (dipakai Inbox WA)
      j = j || {}; var baru = !j.id, m = master();
      var jenisL = (m.lain.jenis_kunjungan || ['Konsultasi', 'Kontrol', 'Tindakan']);
      UI.sheet({
        judul: baru ? 'Jadwal Baru' : 'Ubah Jadwal', draf: baru ? 'jadwal' : null,
        isi: '<form class="tumpuk" onsubmit="return false"><div class="field" data-f="pasien_id"><label>Pasien *</label><div id="fjP"></div></div>' +
          '<div class="form-grid dua"><div class="field"><label>Dokter *</label><select class="in" name="dokter_id">' + opsiDokter(j.dokter_id, 'Pilih dokter') + '</select></div>' +
          '' +
          '<div class="field"><label>Tanggal *</label><input class="in" type="date" name="tanggal" min="' + (baru ? F.hariIni() : '') + '"></div>' +
          '<div class="field"><label>Jam *</label><input class="in" type="time" name="jam" step="300"></div>' +
          '</div>' +
          '<div class="field"><label for="fjJenis">Jenis kunjungan *</label><input class="in" name="jenis" id="fjJenis" maxlength="60" autocomplete="off" placeholder="Ketik sendiri, mis. Lepas benang jahitan"><div class="chips turun" id="fjChip">' + jenisL.map(function (x) { return '<button type="button" class="chip" data-jenis="' + esc(x) + '">' + esc(x) + '</button>'; }).join('') + '</div><div class="bantu">Pilih salah satu, atau ketik jenis kunjungan apa saja.</div></div>' +
          '<div class="field"><label>Catatan</label><input class="in" name="catatan" placeholder="mis. Kontrol #4, ganti karet"></div></form>',
        tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: baru ? 'Simpan Jadwal' : 'Simpan', ikon: 'check', aksi: function (api, btn) {
          var f = M.ambilForm(api.body); f.id = j.id || '';
          UI.kirim(btn, api.body, function () { return T('jadwal.simpan', { data: f }, { sesudah: [['jadwal.list', { tgl: f.tanggal }]] }); }).then(function (r) {
            api.tutup(); UI.toast(baru ? 'Jadwal dibuat. No. antrean ' + r.no_antrean : 'Jadwal diperbarui.');
            if (setelah) { setelah(r, f); return; }
            var h = stJadwal(); h.tgl = f.tanggal; if (Router.saatIni.id === 'jadwal') Router.muatUlang(); else Router.ke('#/jadwal');
          }).catch(function () { });
        } }],
        saatBuka: function (b) {
          if (!baru || j.tanggal || !$('[name=tanggal]', b).value) M.isiForm(b, { tanggal: j.tanggal || F.hariIni() });
          M.isiForm(b, baru ? { jam: j.jam, jenis: j.jenis, catatan: j.catatan } : { jam: j.jam || '', jenis: j.jenis || '', catatan: j.catatan || '' });
          var ij = $('#fjJenis', b), tandai = function () { $$('[data-jenis]', b).forEach(function (c) { c.classList.toggle('aktif', c.getAttribute('data-jenis').toLowerCase() === ij.value.trim().toLowerCase()); }); };
          ij.oninput = tandai; tandai();
          $('#fjChip', b).onclick = function (e) { var c = e.target.closest('[data-jenis]'); if (!c) return; ij.value = c.getAttribute('data-jenis'); ij.dispatchEvent(new Event('input', { bubbles: true })); };
          Komp.pilihPasien($('#fjP', b), j.pasien_id ? (j._pasien || { id: j.pasien_id, nama: j.pasien, no_rm: j.no_rm, alergi: j.alergi }) : null);
        }
      });
    },
    rm: function (p, jenis, x) {
      x = x || {}; var lama = jenis === 'Riwayat Lama', baru = !x.id, m = master(), scan = !!x.hanya_scan;
      var judul = scan ? 'Unggah Scan Kartu Lama' : (baru ? (lama ? 'Tambah Riwayat Lama' : 'Rekam Medis Baru') : 'Ubah ' + (lama ? 'Riwayat Lama' : 'Rekam Medis'));
      var presisi = /^\d{4}-\d{2}$/.test(x.tgl_tindakan || '') ? 'bulan' : 'tanggal';
      var dokterTertulis = lama && !x.dokter_id && x.dokter_nama_tertulis, resep = null;
      var isi = '<form class="tumpuk" onsubmit="return false"><div class="terpilih">' + M.avatar('', p.nama, 'k') + '<div class="grow"><b>' + esc(p.nama) + '</b><div class="muted kecil mono">' + esc(p.no_rm) + '</div></div>' + (lama ? '<span class="badge lama">Riwayat Lama</span>' : '<span class="badge biru">Baru</span>') + '</div>' +
        (p.alergi ? '<div class="banner merah">' + ik('triangle-alert') + '<span><b>Alergi:</b> ' + esc(p.alergi) + '</span></div>' : '') +
        (lama ? '<div class="banner kuning">' + ik('history') + '<span>Riwayat lama tidak memotong stok dan tidak membuat tagihan.</span></div>' : '') +
        (lama ? '<div class="field" data-f="tgl_tindakan"><label>Tanggal tindakan asli *</label><div class="seg" style="margin-bottom:6px"><button type="button" data-presisi="tanggal" class="' + (presisi === 'tanggal' ? 'aktif' : '') + '">Tanggal pasti</button><button type="button" data-presisi="bulan" class="' + (presisi === 'bulan' ? 'aktif' : '') + '">Bulan & tahun saja</button></div>' +
          '<input class="in" type="' + (presisi === 'bulan' ? 'month' : 'date') + '" id="tglL" max="' + (presisi === 'bulan' ? F.hariIni().slice(0, 7) : F.hariIni()) + '"><input type="hidden" name="tgl_tindakan"></div>' : '') +
        (lama && !scan ? '<div class="form-grid dua"><div class="field"><label>Dokter</label><select class="in" name="dokter_id" id="selDok">' + opsiDokter(x.dokter_id, '—') + '<option value="__lain"' + (dokterTertulis ? ' selected' : '') + '>Lainnya (ketik nama)…</option></select></div><div class="field" id="fDokL"><label>Nama dokter (tertulis)</label><input class="in" name="dokter_nama_tertulis" placeholder="mis. drg. Hartono"></div></div>' : '') +
        (lama ? '<div class="field"><label>Sumber data *</label><select class="in" name="sumber">' + opsi(m.lain.sumber_data || ['Kartu kertas', 'Buku register', 'Sistem lama', 'Excel'], x.sumber || (scan ? 'Kartu kertas' : ''), 'Pilih') + '</select></div>' : '') +
        (scan ? '' :
          (!lama ? '<div class="field"><label>Keluhan</label><textarea class="in" name="keluhan" rows="2"></textarea></div>' : '') +
          '<div class="field" data-f="gigi"><div id="odo"></div></div>' +
          (!lama ? '<div class="field"><label>Objektif</label><textarea class="in" name="objektif" rows="2" placeholder="Hasil pemeriksaan klinis, mis. karies profunda 36, perkusi (+), tekanan (-)"></textarea></div>' : '') +
          '<div class="field"><label>Diagnosa</label><textarea class="in" name="diagnosa" rows="2"></textarea></div>' +
          (!lama ? '<div class="field" data-f="tindakan_kode"><div id="tdk"></div></div>' : '') +
          '<div class="field"><label>' + (lama ? 'Tindakan' : 'Uraian tindakan (opsional)') + '</label><textarea class="in" name="tindakan" rows="2" placeholder="' + (lama ? 'mis. Perawatan saluran akar' : 'Kosongkan untuk memakai nama dari master') + '"></textarea></div>' + (!lama ? '<div class="field" data-f="resep"><div id="rsp"></div></div>' : '')) +
        '<div class="field"><label>Catatan</label><textarea class="in" name="catatan" rows="2" placeholder="' + (lama && !scan ? 'mis. Kontrol behel ke-8, kawat 0.016 NiTi' : '') + '"></textarea></div>' +
        '<div class="field"><div id="lamp"></div></div></form>';
      UI.sheet({
        judul: judul, lebar: true, draf: baru ? 'rm_' + p.id + '_' + jenis : null, isi: isi,
        tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: x.ke_kasir ? 'Simpan & kirim ke Kasir' : 'Simpan', ikon: 'check', aksi: function (api, btn) {
          var f = M.ambilForm(api.body);
          var data = { id: x.id || '', pasien_id: p.id, jenis: lama ? 'Riwayat Lama' : 'Baru', jadwal_id: x.jadwal_id || '', hanya_scan: scan,
            tgl_tindakan: f.tgl_tindakan || '', dokter_id: f.dokter_id === '__lain' ? '' : (f.dokter_id || ''), dokter_nama_tertulis: f.dokter_id === '__lain' ? f.dokter_nama_tertulis : '',
            keluhan: f.keluhan, objektif: f.objektif || '', diagnosa: f.diagnosa, rincian_tindakan: JSON.parse(f.rincian_tindakan || '[]'), tindakan: f.tindakan, tindakan_kode: (f.tindakan_kode || '').split(',').filter(Boolean), gigi: f.gigi, catatan: f.catatan, sumber: f.sumber, lampiran: JSON.parse(f.lampiran || '[]') };
          if (resep) data.resep = resep.nilai();                                // v2.0.0: resep tersimpan bersama rekam medis (1 panggilan)
          UI.kirim(btn, api.body, function () { return T('rm.simpan', { data: data }, { sesudah: [['pasien.get', { id: p.id }], ['inv.list', {}]].concat(Router.saatIni.id === 'jadwal' ? [['jadwal.list', { tgl: stJadwal().tgl }]] : []) }); }).then(function (r) {
            api.tutup(); UI.toast(r && r.ke_kasir ? 'Rekam medis tersimpan. ' + p.nama + ' menunggu kasir.' : lama ? 'Riwayat lama tersimpan.' : data.resep && data.resep.item.length ? 'Rekam medis & resep tersimpan.' : 'Rekam medis tersimpan.');
            if (Router.saatIni.id === 'pasien' && Router.saatIni.param[0] === p.id) Router.muatUlang(); else if (r && r.ke_kasir && Router.saatIni.id === 'jadwal') Router.tampilkan(true);   // v2.6.0: tetap di papan, pindah ke Menunggu Kasir
            else Router.ke('#/pasien/' + p.id);
          }).catch(function () { });
        } }],
        saatBuka: function (b) {
          M.isiForm(b, { keluhan: x.keluhan, objektif: x.objektif, diagnosa: x.diagnosa, tindakan: baru ? '' : x.tindakan, catatan: x.catatan, dokter_nama_tertulis: x.dokter_nama_tertulis });
          if ($('#odo', b)) Komp.odontogram($('#odo', b), x.gigi);
          if ($('#rsp', b)) resep = Komp.resep($('#rsp', b), x.resep, p.alergi);
          if ($('#tdk', b)) Komp.tindakan($('#tdk', b), x.tindakan_kode, x.rincian_tindakan, { lab: Sesi.me.peran === 'dokter' });
          Komp.lampiran($('#lamp', b), lama ? 'riwayat_lama' : 'pasien', p.id, x.lampiran);
          if (W.AIIsi && !scan) AIIsi.rm(b, { lama: lama });                    // v1.3.0: Isi dengan AI
          if (lama) {
            var t = $('#tglL', b), h = $('[name=tgl_tindakan]', b); t.value = x.tgl_tindakan || ''; h.value = x.tgl_tindakan || '';
            t.oninput = function () { h.value = t.value; };
            b.addEventListener('click', function (e) { var s = e.target.closest('[data-presisi]'); if (!s) return; var bln = s.getAttribute('data-presisi') === 'bulan'; $$('[data-presisi]', b).forEach(function (y) { y.classList.toggle('aktif', y === s); }); var v = t.value; t.type = bln ? 'month' : 'date'; t.max = bln ? F.hariIni().slice(0, 7) : F.hariIni(); t.value = bln ? v.slice(0, 7) : (v.length === 7 ? v + '-01' : v); h.value = t.value; });
            var sd = $('#selDok', b), fl = $('#fDokL', b); if (sd) { var sk = function () { fl.style.display = sd.value === '__lain' ? '' : 'none'; }; sd.onchange = sk; sk(); }
          }
        }
      });
    },
    /* Impor massal riwayat lama dari Excel/CSV: pratinjau → laporan baris gagal → simpan */
    impor: function (p) {
      var KOLOM = ['no_rm_lama', 'no_rm', 'wa', 'tgl_tindakan', 'dokter', 'gigi', 'diagnosa', 'tindakan', 'catatan', 'sumber'];
      var rows = [];
      var s = UI.sheet({
        judul: 'Impor Riwayat Lama (Excel)', lebar: true,
        isi: '<div class="tumpuk"><div class="banner biru">' + ik('info') + '<span>Satu baris = satu tindakan lama. Pasien dicocokkan lewat <b>No. RM lama</b>, <b>No. RM</b>, atau <b>nomor WA</b>. Tanggal boleh <span class="mono">YYYY-MM-DD</span>, <span class="mono">DD/MM/YYYY</span>, atau bulan-tahun <span class="mono">YYYY-MM</span>.</span></div>' +
          '<div class="baris wrap"><button class="btn ghost" data-templat>' + ik('download') + 'Unduh Templat</button><button class="btn" data-pilih>' + ik('upload') + 'Pilih Berkas .xlsx / .csv</button></div><div id="impHasil"></div></div>',
        tombol: [{ label: 'Tutup', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan baris valid', ikon: 'check', aksi: function (api, btn) {
          if (!rows.length) { UI.toast('Pilih berkas terlebih dahulu.', 'galat'); return; }
          UI.kirim(btn, null, function () { return T('rm.impor', { rows: rows, simpan: true }); }).then(function (r) { api.tutup(); UI.toast(r.tersimpan + ' riwayat lama tersimpan' + (r.gagal ? ', ' + r.gagal + ' baris dilewati.' : '.')); Router.muatUlang(); }).catch(function () { });
        } }],
        saatBuka: function (b, api) { api.tombol(1).disabled = true; }
      });
      s.body.addEventListener('click', function (e) {
        if (e.target.closest('[data-templat]')) {
          var contoh = [KOLOM, [p ? p.no_rm_lama || '' : 'K-0457', p ? p.no_rm : '', '', '2021-03', 'drg. Hartono', '36', 'Pulpitis', 'Perawatan saluran akar', 'Kunjungan 1 dari 3', 'Kartu kertas']];
          muatXLSX().then(function (X) { var wb = X.utils.book_new(); X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(contoh), 'Riwayat'); X.writeFile(wb, 'templat_riwayat_lama.xlsx'); })
            .catch(function () { unduh('templat_riwayat_lama.csv', contoh.map(function (r) { return r.map(csvSel).join(','); }).join('\n')); });
        }
        if (e.target.closest('[data-pilih]')) {
          M.pilihBerkas({ accept: '.xlsx,.xls,.csv' }).then(function (fs) {
            if (!fs[0]) return; var f = fs[0];
            var baca = /\.csv$/i.test(f.name) ? f.text().then(parseCSV) : muatXLSX().then(function (X) { return f.arrayBuffer().then(function (buf) { var wb = X.read(buf, { cellDates: false }); return X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' }); }); });
            return baca.then(function (aoa) {
              var h = (aoa[0] || []).map(function (x) { return String(x).trim().toLowerCase().replace(/[.\s]+/g, '_'); });
              rows = aoa.slice(1).filter(function (r) { return r.join('').trim(); }).map(function (r) { var o = {}; h.forEach(function (k, i) { if (KOLOM.indexOf(k) >= 0) o[k] = String(r[i] == null ? '' : r[i]).trim(); }); return o; });
              return T('rm.impor', { rows: rows, simpan: false });
            }).then(function (r) {
              $('#impHasil', s.body).innerHTML = '<div class="strip" style="margin:8px 0"><div><b>' + r.total + '</b><span>Baris</span></div><div><b style="color:var(--positive)">' + r.valid + '</b><span>Valid</span></div><div><b style="color:var(--danger)">' + r.gagal + '</b><span>Gagal</span></div></div>' +
                '<div class="kartu rapat"><div class="tabel-wrap" style="max-height:320px"><table class="tabel"><thead><tr><th>Baris</th><th>Status</th><th>Pasien</th><th>Keterangan</th></tr></thead><tbody>' + r.hasil.map(function (x) { return '<tr><td class="num">' + x.baris + '</td><td>' + (x.ok ? '<span class="badge hijau">OK</span>' : '<span class="badge merah">Gagal</span>') + '</td><td>' + esc(x.pasien || '-') + '</td><td>' + esc(x.pesan) + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
              s.tombol(1).disabled = !r.valid;
            });
          }).catch(UI.galat);
        }
      });
    }
  };
  W.Form = Form;
  function csvSel(v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function parseCSV(t) {
    var out = [], row = [], cur = '', q = false, sep = (t.split('\n')[0].match(/;/g) || []).length > (t.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (q) { if (c === '"' && t[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
      else if (c === '"') q = true; else if (c === sep) { row.push(cur); cur = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cur); out.push(row); row = []; cur = ''; } else cur += c;
    }
    if (cur || row.length) { row.push(cur); out.push(row); }
    return out;
  }
  function unduh(nama, isi, mime) { var a = D.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + isi], { type: mime || 'text/csv;charset=utf-8' })); a.download = nama; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000); }
  /* SheetJS dimuat HANYA saat impor/ekspor Excel dipakai (tidak membebani muat awal) */
  var _xlsx = null;
  function muatXLSX() {
    if (W.XLSX) return Promise.resolve(W.XLSX);
    if (!_xlsx) _xlsx = new Promise(function (ok, gagal) { var s = D.createElement('script'); s.src = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js'; s.onload = function () { ok(W.XLSX); }; s.onerror = function () { _xlsx = null; gagal(new Error('Pustaka Excel gagal dimuat')); }; D.head.appendChild(s); });
    return _xlsx;
  }
  W.MDX = { unduh: unduh, csvSel: csvSel, muatXLSX: muatXLSX, opsi: opsi, opsiDokter: opsiDokter, kosong: kosong, badgeStatus: badgeStatus, tag: tag, itemRiwayat: itemRiwayat, lihatBerkas: lihatBerkas, bisa: bisa };
})(window);
