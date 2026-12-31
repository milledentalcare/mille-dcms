/* =====================================================================
 * MILLE DCMS v2.9.0 (PRD F26) — ANALISIS (hanya Owner; dijaga juga di server)
 *  - Ringkasan: mingguan atau bulanan, naik turun, target, tren, perawatan, hari dan jam ramai.
 *  - Pasien: profil, sumber pasien, dan daftar yang lama tidak datang.
 *  - Saran: uang yang tertunda, saran berbasis aturan, dan hasil saran bulan lalu.
 *  - Jelaskan dengan AI: server hanya mengirim angka gabungan, tanpa data pasien.
 *  Semua angka dihitung server (analisis.* di Logika.gs).
 * ===================================================================== */
(function (W) {
  'use strict';
  var M = W.MD, X = W.MDX, $ = M.$, esc = M.esc, ik = M.ik, F = M.F;
  aksiBaca('analisis.ringkas analisis.pasien analisis.saran analisis.ai');
  function st() { return (W.HST.analisis = W.HST.analisis || { tab: 'ringkas', tampil: 'bulan', minggu: '', bulan: '', ai: {}, aktif: null }); }
  function satu(n) { return (Math.round(n * 10) / 10).toString().replace('.', ','); }
  function rp(n) { var m = n < 0 ? '-' : ''; n = Math.abs(Math.round(n)); return m + 'Rp' + (n >= 1e9 ? satu(n / 1e9) + ' M' : n >= 1e6 ? satu(n / 1e6) + ' jt' : n >= 1e3 ? Math.round(n / 1e3) + ' rb' : n); }
  function rpPas(n) { return (n < 0 ? '-' : '') + 'Rp' + Math.abs(Math.round(n)).toLocaleString('id-ID'); }
  function tgl(t) { return F.tgl(t); }
  function seg(attr, a, kini) { return '<div class="seg" role="tablist">' + a.map(function (x) { return '<button role="tab" data-' + attr + '="' + x[0] + '" class="' + (x[0] === kini ? 'aktif' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>'; }
  function kartu(judul, ket, isi, kls) { return '<section class="kartu an-kartu ' + (kls || '') + '"><h2 class="h2">' + judul + '</h2>' + (ket ? '<div class="muted kecil">' + ket + '</div>' : '') + isi + '</section>'; }
  function nav(o, banding) { return '<div class="an-nav"><button class="ib" data-per="' + esc(o.sebelum) + '" aria-label="Periode sebelumnya">' + ik('chevron-left') + '</button><div><b class="h2">' + esc(o.label) + '</b>' + (banding ? '<div class="muted kecil">dibanding ' + esc(o.lalu.label) + '</div>' : '') + '</div><button class="ib" data-per="' + esc(o.sesudah) + '" aria-label="Periode berikutnya"' + (o.sesudah ? '' : ' disabled') + '>' + ik('chevron-right') + '</button></div>'; }
  function panah(x, terbalik, uang) {
    if (x.persen === null || x.persen === undefined) return '<span class="muted">' + (x.sedikit ? 'data masih sedikit' : 'sebelumnya ' + (uang ? rp(x.lalu) : x.lalu)) + '</span>';
    if (!x.persen) return '<span class="muted">tetap</span>';
    var naik = x.persen > 0; return '<span class="' + (naik !== !!terbalik ? 'an-baik' : 'an-buruk') + '"><span aria-hidden="true">' + (naik ? '▲' : '▼') + '</span> <span class="sr">' + (naik ? 'naik ' : 'turun ') + '</span>' + Math.abs(x.persen) + '%</span>';
  }
  function angka(label, x, uang, terbalik) { return '<section class="kartu"><div class="muted kecil">' + label + '</div><b' + (uang ? ' title="' + rpPas(x.kini) + '"' : '') + '>' + (uang ? rp(x.kini) : x.kini) + '</b><div class="kecil">' + panah(x, terbalik, uang) + '</div></section>'; }
  function batang(a, kosong) {
    var m = Math.max.apply(null, a.map(function (x) { return x.n; }).concat(0)); if (!m) return '<div class="muted kecil">' + kosong + '</div>';
    return '<div>' + a.map(function (x) { return '<div class="an-bar"><span>' + esc(x.nama) + '</span><span title="' + esc(x.nama) + ': ' + x.n + '">' + (x.n ? '<i style="width:' + Math.max(2, x.n / m * 100) + '%"></i>' : '') + '</span><span class="num">' + (x.teks || x.n) + '</span></div>'; }).join('') + '</div>';
  }
  function baris(a, b) { return '<div class="an-brs"><span>' + a + '</span><span>' + b + '</span></div>'; }
  function pct(n, t) { return t ? Math.round(n / t * 100) + '%' : '0%'; }
  function tombolSaran(s) { return !s.tuju ? '' : /^#/.test(s.tuju) ? '<a class="btn ghost kecil" href="' + esc(s.tuju) + '">' + esc(s.tombol) + '</a>' : '<button class="btn ghost kecil" data-buka="' + esc(s.tuju) + '">' + esc(s.tombol) + '</button>'; }
  function kartuSaran(s, awal, kls) { return '<section class="kartu an-kartu ' + (kls || '') + '"><b>' + esc((awal || '') + s.judul) + '</b><div class="muted kecil">' + esc(s.alasan) + '</div>' + tombolSaran(s) + '</section>'; }

  /* ---------------- Ringkasan ---------------- */
  function tren(a, bulanan) {
    var m = Math.max.apply(null, a.map(function (x) { return x.nilai; }).concat(1));
    return kartu('Tren pemasukan', bulanan ? '12 bulan terakhir' : '8 minggu terakhir, tanggal awal minggu', '<div class="an-tren">' + a.map(function (x, i) {
      var akhir = i === a.length - 1; return '<button type="button" class="' + (akhir ? 'kini' : '') + '" aria-label="' + esc(x.ket) + ', ' + rpPas(x.nilai) + '"><span class="an-tip">' + esc(x.ket) + '<br>' + rpPas(x.nilai) + '</span>' + (akhir && x.nilai ? '<span style="white-space:nowrap">' + satu(x.nilai / 1e6) + ' jt</span>' : '') + '<i style="height:' + (x.nilai ? Math.max(2, x.nilai / m * 104) : 0) + 'px"></i></button>';
    }).join('') + '</div><div class="an-lbl">' + a.map(function (x) { return '<span>' + esc(x.label) + '</span>'; }).join('') + '</div><details><summary>Lihat angkanya</summary>' + a.map(function (x) { return baris(esc(x.ket), '<b class="num">' + rpPas(x.nilai) + '</b>'); }).join('') + '</details>');
  }
  function maju(label, n, t, f) { var p = t ? Math.round(n / t * 100) : 0; return '<div><div class="baris antara kecil"><span>' + label + '</span><b>' + f(n) + ' dari ' + f(t) + ' (' + p + '%)</b></div><div class="an-maju" role="progressbar" aria-label="' + label + '" aria-valuenow="' + Math.min(100, p) + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + Math.min(100, p) + '%"></i></div></div>'; }
  function bagianAI(d, h) {
    var k = kunciAI(h, d), j = h.ai[k], mati = h.aktif === false;
    return kartu('Jelaskan dengan AI', 'Yang dikirim ke AI hanya angka gabungan. Nama, nomor WA, NIK, dan rekam medis tidak ikut.', (mati ? '<div class="banner kuning">' + ik('info') + '<span>Belum ada AI yang aktif. <a href="#/integrasi">Aktifkan di Integrasi, AI</a>.</span></div>' : '<button class="btn" data-ai' + (h.tunggu ? ' disabled' : '') + '>' + ik('sparkles') + 'Jelaskan dengan AI</button><form class="an-ai" id="anTanya" onsubmit="return false"><input class="in" id="anIn" maxlength="400" placeholder="Contoh: kenapa pemasukan turun?" aria-label="Pertanyaan untuk AI" value="' + esc(h.tanya || '') + '"' + (h.tunggu ? ' disabled' : '') + '><button class="btn ghost" data-ai-tanya' + (h.tunggu ? ' disabled' : '') + '>Tanya</button></form>') +
      (h.tunggu ? '<div class="an-jawab muted" role="status">' + ik('loader-circle', 'k') + ' AI sedang membaca angkanya…</div>' : j ? '<div class="an-jawab" role="status">' + (j.tanya ? '<p class="muted kecil">' + esc(j.tanya) + '</p>' : '') + teksAI(j.t) + '<div class="muted kecil">' + esc(j.m) + '. Jawaban AI bisa keliru. Angka di halaman ini yang menjadi patokan.</div></div>' : ''));
  }
  function teksAI(t) { return esc(t).split(/\n{2,}/).map(function (p) { return '<p>' + p.replace(/^#+\s*/gm, '').replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/^\s*[*-]\s+/gm, '• ').replace(/\n/g, '<br>') + '</p>'; }).join(''); }
  function kunciAI(h, d) { return h.tampil + ':' + d.periode.per; }
  function ringkasan(d, h) {
    var a = d.angka, bl = d.periode.tampil === 'bulan', t = d.target;
    return seg('tampil', [['minggu', 'Mingguan'], ['bulan', 'Bulanan']], h.tampil) + nav(d.periode, true) +
      (d.saran ? kartuSaran(d.saran, 'Lakukan dulu: ', 'an-utama') : '') +
      '<div class="an-angka">' + angka('Pemasukan', a.masuk, 1) + angka(bl ? 'Pengeluaran' : 'Pengeluaran harian', a.keluar, 1, 1) + (bl ? angka('Laba klinik' + (d.sementara ? ' (sementara)' : ''), a.laba, 1) : '') + angka('Kunjungan', a.kunjungan) + angka('Rata-rata per kunjungan', a.rata, 1) + '</div>' +
      '<div class="muted kecil">' + (bl ? 'Pengeluaran sudah termasuk gaji staf dan jasa dokter yang ditandai dibayar.' + (d.sementara ? ' Laba masih sementara' + (d.gaji ? '.' : ', karena belum ada gaji atau jasa dokter yang ditandai dibayar untuk bulan ini.') : '') : 'Laba hanya tampil di Bulanan, karena gaji dan jasa dokter dibayar per bulan.') + (d.periode.jalan ? ' Periode ini belum selesai, jadi dibandingkan dengan jumlah hari yang sama.' : '') + '</div>' +
      '<div class="an-dua">' + (t ? kartu(d.periode.kini ? 'Target bulan ini' : 'Target', '', (t.masuk ? maju('Pemasukan', t.kini_masuk, t.masuk, rp) : '') + (t.baru ? maju('Pasien baru', t.kini_baru, t.baru, function (n) { return n; }) : '') + (t.masuk || t.baru ? '' : '<div class="muted kecil">Belum ada target.</div>') + (d.periode.kini ? '<button class="btn teks kecil" data-buka="target">' + (t.masuk || t.baru ? 'Ubah target' : 'Isi target') + '</button>' : '')) : '') +
      tren(d.tren, bl) +
      kartu('Perawatan', 'Pemasukan dan naik turunnya', d.perawatan.length ? '<div>' + d.perawatan.map(function (x) { return baris(esc(x.nama), '<b title="' + rpPas(x.nilai) + '">' + rp(x.nilai) + '</b>' + (x.persen === null || x.persen === undefined ? '' : ' ' + panah(x))); }).join('') + '</div>' : '<div class="muted kecil">Belum ada pembayaran di periode ini.</div>') +
      kartu('Hari ramai dan sepi', 'Jumlah kunjungan', batang(d.ramai.hari, 'Belum ada kunjungan di periode ini.')) +
      kartu('Jam ramai dan sepi', 'Jumlah kunjungan menurut jam jadwalnya', batang(d.ramai.jam, 'Belum ada kunjungan yang punya jam jadwal.')) + bagianAI(d, h) + '</div>';
  }

  /* ---------------- Pasien ---------------- */
  function pasien(d) {
    var jk = d.jk.P + d.jk.L, top = d.usia.slice().sort(function (a, b) { return b.n - a.n; })[0], per = d.usia.filter(function (x) { return x.utama; });
    return nav(d.periode) + '<div class="an-dua">' +
      kartu('Siapa pasiennya', d.pasien ? d.pasien + ' pasien datang' + (top && top.n ? ', paling banyak ' + esc(top.nama.replace(' th +', ' tahun ke atas').replace(' th', ' tahun')) : '') : '', batang(d.usia.map(function (x) { return { nama: x.nama, n: x.n, teks: pct(x.n, d.usia_tahu) }; }), 'Belum ada pasien dengan tanggal lahir di bulan ini.') + (jk ? '<div class="baris antara kecil an-brs"><span>Perempuan <b>' + pct(d.jk.P, jk) + '</b></span><span>Laki-laki <b>' + pct(d.jk.L, jk) + '</b></span></div>' : '')) +
      kartu('Perawatan tersering per usia', 'Selain konsultasi', per.length ? '<div>' + per.map(function (x) { return baris(esc(x.nama), '<b>' + esc(x.utama) + '</b>'); }).join('') + '</div>' : '<div class="muted kecil">Belum ada data.</div>') +
      kartu('Tahu klinik dari mana', d.daftar_baru ? d.sumber_isi + ' dari ' + d.daftar_baru + ' pasien baru mengisi' : 'Dari satu pertanyaan di pendaftaran', batang(d.sumber.map(function (x) { return { nama: x.nama, n: x.n, teks: pct(x.n, d.sumber_isi) }; }), 'Belum ada yang mengisi di bulan ini.')) +
      kartu('Kunjungan', '', '<div>' + baris('Pasien baru yang datang', '<b>' + d.baru + '</b>') + baris('Pasien lama kembali', '<b>' + d.kembali + '</b>') + baris('Batal atau tidak datang', '<b>' + (d.jadwal ? pct(d.batal, d.jadwal) : '-') + '</b>' + (d.jadwal ? ' <span class="muted">' + d.batal + ' dari ' + d.jadwal + ' jadwal</span>' : '')) + '</div>') +
      kartu('Sudah 6 bulan tidak datang', d.lama_n + ' pasien, dihitung per hari ini' + (d.tanpa_riwayat ? '. ' + d.tanpa_riwayat + ' pasien belum punya catatan kunjungan di aplikasi, jadi tidak ikut dihitung' : ''), contoh(d.lama, 'lama') + (d.lama_n ? '<button class="btn ghost penuh" data-buka="lama">Lihat semua</button>' : '')) + '</div>';
  }
  function ketBaris(jenis, x) { return jenis === 'behel' ? x.minggu + ' minggu' : jenis === 'tagihan' ? rp(x.sisa) : 'sejak ' + tgl(x.sejak); }
  function contoh(a, jenis) { return a.length ? '<div>' + a.slice(0, 3).map(function (x) { return baris(esc(x.nama), '<b>' + esc(ketBaris(jenis, x)) + '</b>'); }).join('') + '</div>' : '<div class="muted kecil">Tidak ada. Bagus!</div>'; }

  /* ---------------- Saran ---------------- */
  function saran(d) {
    var h = d.hasil;
    return nav(d.periode) + '<h2 class="h2">Uang yang tertunda</h2><div class="muted kecil">Dihitung per hari ini.</div><div class="an-dua">' +
      kartu('Behel lewat jadwal kontrol', d.behel_n + ' pasien', contoh(d.behel, 'behel') + (d.behel_n ? '<button class="btn ghost penuh" data-buka="behel">Lihat semua dan kirim WA</button>' : '')) +
      kartu('Tagihan belum lunas', d.tagihan_n + ' pasien · ' + rp(d.tagihan_rp), contoh(d.tagihan, 'tagihan') + (d.tagihan_n ? '<button class="btn ghost penuh" data-buka="tagihan">Lihat semua dan kirim WA</button>' : '')) + '</div>' +
      '<h2 class="h2">Lakukan bulan ini</h2><div class="an-dua">' + d.saran.map(function (s, i) { return kartuSaran(s, (i + 1) + '. '); }).join('') + '</div>' +
      '<h2 class="h2">Saran marketing</h2><div class="an-dua">' + d.marketing.map(function (s) { return kartuSaran(s); }).join('') + '</div>' +
      kartu('Hasil saran bulan lalu', 'Pasien yang diingatkan dari menu ini, ' + esc(h.label), h.diingatkan ? '<div>' + baris('Pasien diingatkan', '<b>' + h.diingatkan + '</b>') + baris('Datang dalam 30 hari', '<b>' + h.datang + '</b>') + baris('Pemasukan dari mereka', '<b>' + rp(h.uang) + '</b>') + '</div>' + (h.jalan ? '<div class="muted kecil">Masih bisa bertambah, karena 30 harinya belum lewat semua.</div>' : '') : '<div class="muted kecil">Belum ada pasien yang diingatkan lewat menu ini di ' + esc(h.label) + '.</div>') +
      '<div class="muted kecil">Saran dibuat dari angka gabungan oleh aplikasi, tanpa mengirim data pasien ke AI. Tanpa iklan diskon atau testimoni.</div>';
  }

  /* ---------------- Daftar pasien + Kirim WA ---------------- */
  var JUDUL = { behel: 'Behel lewat jadwal kontrol', tagihan: 'Tagihan belum lunas', lama: 'Sudah 6 bulan tidak datang' };
  function sheetDaftar(jenis, d) {
    var a = d[jenis], n = d[jenis + '_n'], tampil = 30;
    var isi = function () {
      return '<div class="tumpuk s">' + a.slice(0, tampil).map(function (x, i) {
        return '<div class="ul-baris"><div class="grow"><a href="#/pasien/' + esc(x.id) + '" data-tutup><b>' + esc(x.nama) + '</b></a><div class="muted kecil">' + (jenis === 'behel' ? x.minggu + ' minggu sejak ' + esc(tgl(x.sejak)) : jenis === 'tagihan' ? rpPas(x.sisa) + ' · sejak ' + esc(tgl(x.sejak)) : 'Terakhir datang ' + esc(tgl(x.sejak))) + '</div></div>' +
          (x.optout ? '<span class="muted kecil">Menolak WA</span>' : x.diingatkan ? '<span class="badge hijau">Diingatkan ' + esc(F.tglPendek ? F.tglPendek(x.diingatkan) : tgl(x.diingatkan)) + '</span>' : !x.wa ? '<span class="muted kecil">Belum ada nomor WA</span>' : '<button class="btn ghost kecil" data-ajak="' + i + '">' + ik('message-circle', 'k') + 'Kirim WA</button>') + '</div>';
      }).join('') + (a.length > tampil ? '<button class="btn ghost" data-lagi>Tampilkan berikutnya</button>' : n > a.length ? '<div class="muted kecil">Menampilkan ' + a.length + ' dari ' + n + ' pasien.</div>' : '') + '<div class="muted kecil">Satu pasien paling sering diingatkan sekali dalam 30 hari. Isi pesan bisa diubah di WhatsApp, Template.</div></div>';
    };
    UI.sheet({ judul: JUDUL[jenis], lebar: true, isi: '<div id="anDaftar">' + isi() + '</div>', tombol: [{ label: 'Selesai', aksi: function (api) { api.tutup(); Router.muatUlang(); } }],
      saatBuka: function (b, api) {
        b.addEventListener('click', function (e) {
          if (e.target.closest('[data-tutup]')) { if (api && api.tutup) api.tutup(); return; }
          if (e.target.closest('[data-lagi]')) { tampil += 30; $('#anDaftar', b).innerHTML = isi(); return; }
          var t = e.target.closest('[data-ajak]'); if (!t || t.disabled) return; var x = a[+t.getAttribute('data-ajak')];
          if (!d.otomatis) W.open('https://wa.me/' + x.wa + '?text=' + encodeURIComponent(x.pesan), '_blank', 'noopener');
          UI.kirim(t, null, function () { return T('analisis.ajak', { jenis: jenis, id: x.id }); }).then(function (r) { x.diingatkan = F.hariIni(); $('#anDaftar', b).innerHTML = isi(); if (r.mode === 'otomatis') UI.toast('Pesan masuk antrean WhatsApp.'); }).catch(function () { });
        });
      } });
  }
  function sheetTarget(t) {
    UI.sheet({ judul: 'Target bulanan', isi: '<form class="tumpuk" onsubmit="return false"><div class="field" data-f="masuk"><label for="tgM">Pemasukan per bulan (Rp)</label><input class="in" id="tgM" name="masuk" inputmode="numeric" value="' + (t.masuk ? t.masuk.toLocaleString('id-ID') : '') + '" placeholder="Contoh: 55.000.000"></div><div class="field" data-f="baru"><label for="tgB">Pasien baru per bulan</label><input class="in" id="tgB" name="baru" inputmode="numeric" value="' + (t.baru || '') + '" placeholder="Contoh: 50"></div><div class="muted kecil">Berlaku mulai bulan ini sampai diubah lagi. Kosongkan bila tidak ingin memakai target.</div></form>',
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan', ikon: 'check', aksi: function (api, btn) { var f = M.ambilForm(api.body), n = function (v) { return +String(v || '').replace(/\D/g, '') || 0; }; UI.kirim(btn, api.body, function () { return T('analisis.target', { masuk: n(f.masuk), baru: n(f.baru) }); }).then(function () { api.tutup(); UI.toast('Target tersimpan.'); Router.muatUlang(); }).catch(function () { }); } }],
      saatBuka: function (b) { $('#tgM', b).oninput = function () { var n = this.value.replace(/\D/g, ''); this.value = n ? (+n).toLocaleString('id-ID') : ''; }; } });
  }

  /* ---------------- Halaman ---------------- */
  function minta(h) { return h.tab === 'pasien' ? ['analisis.pasien', { per: h.bulan }] : h.tab === 'saran' ? ['analisis.saran', { per: h.bulan }] : ['analisis.ringkas', { tampil: h.tampil, per: h[h.tampil] }]; }
  Router.daftar('analisis', {
    judul: 'Analisis', muat: function () { return [minta(st())]; },
    render: function (ctx) {
      var h = st(), m = minta(h);
      if (h.aktif === null) API.panggil('ai.status', {}, { diam: true }).then(function (r) { h.aktif = W.CONFIG && CC && CC.env && CC.env.demo ? true : !!(r && r.aktif); if (!h.aktif && Router.saatIni.id === 'analisis') Router.tampilkan(true); }, function () { });
      return Q(m[0], m[1]).then(function (d) {
        if (ctx.basi()) return; var ii = $('#anIn', ctx.el); if (ctx.diam && ii && document.activeElement === ii) return;
        ctx.el.innerHTML = '<div class="hal-head"><div><div class="h1">Analisis</div><div class="sub">Hanya bisa dibuka Owner</div></div></div><div class="an">' + seg('tab-an', [['ringkas', 'Ringkasan'], ['pasien', 'Pasien'], ['saran', 'Saran']], h.tab) + (h.tab === 'pasien' ? pasien(d) : h.tab === 'saran' ? saran(d) : ringkasan(d, h)) + '</div>';
        ctx.on('click', '[data-tab-an]', function (e, b) { h.tab = b.getAttribute('data-tab-an'); Router.tampilkan(true); });
        ctx.on('click', '[data-tampil]', function (e, b) { h.tampil = b.getAttribute('data-tampil'); Router.tampilkan(true); });
        ctx.on('click', '[data-per]', function (e, b) { var v = b.getAttribute('data-per'); if (!v) return; h[h.tab === 'ringkas' ? h.tampil : 'bulan'] = v; Router.tampilkan(true); });
        ctx.on('click', '[data-buka]', function (e, b) {
          var k = b.getAttribute('data-buka'); if (k === 'target') return sheetTarget((d.target) || { masuk: 0, baru: 0 });
          if (d[k]) return sheetDaftar(k, d);
          UI.kirim(b, null, function () { return Q('analisis.saran', { per: h.bulan }); }).then(function (s) { sheetDaftar(k, s); }).catch(UI.galat);
        });
        var tanyaAI = function (teks) {
          if (h.tunggu) return; var k = kunciAI(h, d); h.tunggu = true; h.tanya = teks || ''; Router.tampilkan(true);
          API.panggil('analisis.ai', { tampil: h.tampil, per: d.periode.per, tanya: teks || '' }, { batasMs: 170000, diam: true }).then(function (r) { h.ai[k] = { t: r.jawab, m: r.penyedia + (r.model ? ' · ' + r.model : ''), tanya: teks }; h.tanya = ''; }, function (er) { h.ai[k] = { t: er.message || 'AI belum bisa dihubungi.', m: 'Belum berhasil', tanya: teks }; })
            .then(function () { h.tunggu = false; if (Router.saatIni.id === 'analisis') { if (document.activeElement) document.activeElement.blur(); Router.tampilkan(true); } });
        };
        ctx.on('click', '[data-ai]', function () { tanyaAI(''); });
        ctx.on('click', '[data-ai-tanya]', function () { var v = $('#anIn', ctx.el).value.trim(); if (v) tanyaAI(v); else $('#anIn', ctx.el).focus(); });
        ctx.on('keydown', '#anIn', function (e, i) { if (e.key === 'Enter') { e.preventDefault(); if (i.value.trim()) tanyaAI(i.value.trim()); } });
      });
    }
  });

  /* Mode Demo: penjelasan sederhana dari angka yang sama, tanpa AI sungguhan (backend asli memakai AI.gs) */
  if (W.CC && CC.A && !CC.A['analisis.ai']) CC.A['analisis.ai'] = { roles: ['owner'], fn: function (c, p) {
    CC.analisisPrompt(c, p); var b = CC.analisisBahan(c, p);
    return { jawab: CC.analisisRapikan((p.tanya ? 'Pertanyaan: ' + CC.bersihTanya(p.tanya) + '\n\n' : '') + '**' + b.periode + '**\nPemasukan ' + rp(b.pemasukan_rupiah.sekarang) + ' (' + b.pemasukan_rupiah.perubahan + '), kunjungan ' + b.kunjungan.sekarang + ' (' + b.kunjungan.perubahan + ').\n\nDi aplikasi asli, bagian ini berisi penjelasan dari AI.'), penyedia: 'Demo (tanpa AI)', model: '' };
  } };
})(window);
