/* =====================================================================
 * MILLE DCMS — INBOX WA (v1.6.0)
 * Pesan WhatsApp masuk dari Fonnte (webhook) tercatat di sini.
 *  - Di luar jam shift asisten AI membalas pertanyaan umum dan mengumpulkan
 *    data reservasi → "Menunggu konfirmasi staf".
 *  - Di dalam jam shift pesan hanya diteruskan ke staf (angka merah di menu).
 *  - Staf bisa membalas, mengambil alih (AI berhenti untuk nomor itu), dan
 *    mengonfirmasi reservasi dengan sekali tekan (v2.3.0, juga dari Overview).
 * ===================================================================== */
(function (W) {
  'use strict';
  var M = W.MD, $ = M.$, $$ = M.$$, esc = M.esc, ik = M.ik, F = M.F, D = document;
  var MENUNGGU = 'Menunggu konfirmasi staf';
  aksiBaca('inbox.list inbox.notif inbox.chat resv.slot resv.list');                // tidak mengubah data klinik → cache halaman lain tidak perlu dibuang

  function jam(w) { w = String(w || ''); var t = w.slice(0, 10), j = w.slice(11, 16); return t === F.hariIni() ? j : F.tglPendek(t) + ' ' + j; }
  function badgeStatus(s) {
    s = String(s || '');
    var kls = /^Gagal/.test(s) ? 'merah' : /Terkirim|Dibalas|Dijawab/.test(s) ? 'hijau' : /Antri|Diproses|Menunggu/.test(s) ? 'kuning' : /Diteruskan/.test(s) ? 'biru' : 'lama';
    return s ? '<span class="badge ' + kls + '">' + esc(s) + '</span>' : '';
  }
  function badgeResv(s) { return '<span class="badge ' + (s === MENUNGGU ? 'kuning' : s === 'Dikonfirmasi' ? 'hijau' : 'lama') + '">' + esc(s) + '</span>'; }
  function isTg(n) { return /^tg:/.test(String(n || '')); }                                 // v1.7.0: kontak Telegram
  function labelNomor(n) { return !n ? 'Tanpa nomor WhatsApp' : isTg(n) ? 'Telegram' : F.wa(n); }
  function namaKontak(k) { return k.nama || (k.pasien && k.pasien.nama) || labelNomor(k.nomor); }

  function bannerStatus(st) {
    var sh = st.shift || {}, b = [];
    if (st.demo) b.push('<div class="banner biru">' + ik('info') + '<span>Mode Demo: pesan masuk bisa dicoba dengan tombol <b>Simulasi pesan</b>. Balasan "AI" memakai jawaban contoh, tanpa Fonnte/AI sungguhan.</span></div>');
    else if (!st.webhook) b.push('<div class="banner kuning">' + ik('triangle-alert') + '<span>Alamat webhook belum dibuat, jadi pesan WA belum masuk ke sini. ' + (Sesi.me.peran === 'owner' ? '<a href="#/integrasi" style="color:inherit;font-weight:700;text-decoration:underline">Buka Integrasi → WhatsApp</a>.' : 'Minta Owner mengaturnya di Integrasi → WhatsApp.') + '</span></div>');
    var mode = !st.ai_aktif ? 'Asisten AI <b>nonaktif</b>: semua pesan diteruskan ke staf.'
      : sh.dalam ? 'Sekarang <b>' + esc(sh.shift) + '</b> (' + esc(sh.hari) + ' ' + esc(sh.jam) + '): pesan diteruskan ke staf, AI tidak membalas.'
      : 'Sekarang <b>di luar jam shift</b> (' + esc(sh.hari) + ' ' + esc(sh.jam) + '): asisten AI membalas pertanyaan umum & mencatat reservasi.';
    b.push('<div class="banner ' + (st.ai_aktif && !sh.dalam ? 'hijau' : 'biru') + '">' + ik(st.ai_aktif && !sh.dalam ? 'bot' : 'users') + '<span>' + mode + (st.ai_aktif && !st.ai_siap ? ' <b>AI atau token Fonnte belum siap</b>, pasien hanya menerima balasan "akan dibalas staf".' : '') + '</span></div>');
    return b.join('');
  }

  Router.daftar('inbox', {
    judul: 'Pesan Masuk',
    muat: function (q, param) { return param && param[0] ? [] : [['inbox.list', {}]]; },
    render: function (ctx) { return ctx.param[0] ? renderChat(ctx, decodeURIComponent(ctx.param[0])) : renderDaftar(ctx); }
  });

  /* ---------------- v2.4.0: menu Reservasi (semua reservasi online di satu layar) ---------------- */
  var BAGIAN = [['tunggu', 'Menunggu'], ['jadi', 'Dikonfirmasi'], ['tolak', 'Ditolak']];
  Router.daftar('reservasi', {
    judul: 'Reservasi',
    muat: function () { return [['resv.list', {}]]; },
    render: function (ctx) {
      var h = ctx.hst();
      return Q('resv.list', {}, { ttl: 10000 }).then(function (d) { TPL = d.tpl || TPL;
        if (ctx.basi()) return;
        var isi = { tunggu: [], jadi: [], tolak: [] }, hari = F.hariIni();
        d.items.forEach(function (r) { isi[r.status === MENUNGGU ? 'tunggu' : r.status === 'Dikonfirmasi' ? 'jadi' : 'tolak'].push(r); });
        h.tab = h.tab || 'tunggu';
        var a = isi[h.tab], q = String(h.q || '').toLowerCase();
        if (q) a = a.filter(function (r) { return (r.nama + ' ' + r.nomor + ' ' + (r.dokter || '')).toLowerCase().indexOf(q) >= 0; });
        var kosong = { tunggu: ['Tidak ada reservasi yang menunggu', d.bisa_proses ? 'Bagikan tautan di atas ke pasien. Reservasi baru muncul di sini dan di Overview.' : 'Reservasi baru dari pasien muncul di sini.'], jadi: ['Belum ada yang dikonfirmasi', ''], tolak: ['Belum ada yang ditolak', ''] }[h.tab];
        ctx.el.innerHTML = '<div class="hal-head"><div><div class="h1">Reservasi</div><div class="sub">' + (d.menunggu ? '<b>' + d.menunggu + ' reservasi</b> menunggu ' + (d.bisa_proses ? 'konfirmasi Anda.' : 'konfirmasi Admin.') : 'Semua reservasi sudah diproses.') + '</div></div></div>' +
          '<div class="tumpuk">' + (d.bisa_proses ? kartuTautan() : '') +
          '<div class="seg resv-seg" role="tablist">' + BAGIAN.map(function (b) { return '<button type="button" role="tab" aria-selected="' + (h.tab === b[0]) + '" class="' + (h.tab === b[0] ? 'aktif' : '') + '" data-tab="' + b[0] + '">' + b[1] + (b[0] === 'tunggu' && isi.tunggu.length ? ' <span class="jml-ib">' + isi.tunggu.length + '</span>' : '') + '</button>'; }).join('') + '</div>' +
          (isi[h.tab].length > 6 ? '<div class="in-ikon">' + ik('search') + '<input class="in" id="rvCari" placeholder="Cari nama, nomor, atau dokter" value="' + esc(h.q || '') + '" aria-label="Cari reservasi"></div>' : '') +
          (a.length ? '<div class="resv-grid">' + a.slice(0, h.semua ? 999 : 30).map(function (r) { return kartuResv(r, false, h.tab === 'tunggu', !d.bisa_proses); }).join('') + '</div>' + (a.length > 30 && !h.semua ? '<button class="btn ghost" data-semua>Tampilkan ' + (a.length - 30) + ' lainnya</button>' : '')
            : '<div class="kartu kosong"><div class="bulat">' + ik('calendar-check', 'b') + '</div><b>' + (q ? 'Tidak ada yang cocok' : kosong[0]) + '</b><div class="muted kecil">' + (q ? '' : kosong[1]) + '</div></div>') + '</div>';
        ctx.on('click', '[data-tab]', function (e, b) { h.tab = b.getAttribute('data-tab'); h.q = ''; h.semua = false; Router.tampilkan(true); });
        ctx.on('click', '[data-semua]', function () { h.semua = true; Router.tampilkan(true); });
        ctx.on('input', '#rvCari', M.debounce(function (e) { h.q = e.target.value; Router.tampilkan(true); setTimeout(function () { var i = $('#rvCari'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 30); }, 300));
        ctx.on('click', '[data-salin-resv]', function () { salinTautan(); });
        if (d.bisa_proses) pasangAksiResv(ctx, d.items);
        InboxWA.badgeResv(d.menunggu);
      });
    }
  });

  /* ---------------- Daftar percakapan ---------------- */
  function renderDaftar(ctx) {
    var h = ctx.hst(); if (ctx.q.tab === 'resv') { location.replace('#/reservasi'); return Promise.resolve(); }   // v2.4.0: pindah ke menu Reservasi
    return Q('inbox.list', {}, { ttl: 0 }).then(function (d) { TPL = d.tpl || TPL;
      if (ctx.basi()) return;
      var menunggu = d.reservasi.filter(function (r) { return r.status === MENUNGGU; }).length;
      var belum = d.kontak.filter(function (k) { return k.belum > 0; }).length;
      var q = String(h.q || '').toLowerCase();
      var kontak = d.kontak.filter(function (k) { return !q || (namaKontak(k) + ' ' + k.nomor + ' ' + k.pesan_terakhir).toLowerCase().indexOf(q) >= 0; });
      var isi = (kontak.length ? '<div class="ib-list">' + kontak.map(function (k) {
            return '<a class="ib-item' + (k.belum ? ' baru' : '') + '" href="#/inbox/' + encodeURIComponent(k.nomor) + '">' + M.avatar('', namaKontak(k)) +
              '<div class="grow" style="min-width:0"><div class="baris antara"><b class="trunc">' + esc(namaKontak(k)) + '</b><span class="muted kecil" style="flex:none">' + esc(jam(k.terakhir)) + '</span></div>' +
              '<div class="baris antara" style="gap:8px"><span class="muted kecil trunc">' + esc(k.pesan_terakhir || '') + '</span>' + (k.belum ? '<span class="jml-ib">' + k.belum + '</span>' : '') + '</div>' +
              '<div class="baris wrap" style="gap:6px;margin-top:4px">' + (isTg(k.nomor) ? '<span class="badge biru">' + ik('send', 'k') + 'Telegram</span>' : '') + (k.mode === 'Staf' ? '<span class="badge biru">' + ik('users', 'k') + 'Staf' + (k.diambil_oleh ? ': ' + esc(k.diambil_oleh) : '') + '</span>' : '<span class="badge lama">' + ik('bot', 'k') + 'AI</span>') +
              (k.perlu_staf ? '<span class="badge merah">Perlu staf</span>' : '') + (k.pasien ? '<span class="badge hijau">' + esc(k.pasien.no_rm) + '</span>' : '') + (k.draf ? '<span class="badge kuning">Reservasi diisi</span>' : '') + '</div></div></a>';
          }).join('') + '</div>'
          : '<div class="kartu kosong"><div class="bulat">' + ik('smartphone', 'b') + '</div><b>Belum ada percakapan</b><div class="muted kecil">Pesan WhatsApp pasien ke nomor klinik akan muncul di sini.</div></div>');
      ctx.el.innerHTML =
        '<div class="hal-head"><div><div class="h1">Pesan Masuk</div><div class="sub">Pesan WhatsApp & Telegram masuk, dan balasan asisten AI.</div></div>' +
        '<div class="baris wrap">' + (d.status.demo ? '<button class="btn ghost kecil" id="ibSim">' + ik('send', 'k') + 'Simulasi pesan</button>' : '') + '<button class="btn ghost kecil" id="ibSegar">' + ik('refresh-cw', 'k') + 'Muat ulang</button></div></div>' +
        '<div class="tumpuk">' + bannerStatus(d.status) +
        (menunggu ? '<a class="banner kuning resv-lompat" href="#/reservasi">' + ik('calendar-check') + '<span><b>' + menunggu + ' reservasi</b> menunggu konfirmasi</span>' + ik('chevron-right', 'k') + '</a>' : '') +
        (d.kontak.length > 6 ? '<div class="in-ikon">' + ik('search') + '<input class="in" id="ibCari" placeholder="Cari nama / nomor / isi pesan" value="' + esc(h.q || '') + '"></div>' : '') +
        isi + '</div>';
      ctx.on('click', '#ibSegar', function () { Router.muatUlang(); });
      ctx.on('input', '#ibCari', M.debounce(function (e) { h.q = e.target.value; Router.tampilkan(true); setTimeout(function () { var i = $('#ibCari'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 30); }, 300));
      ctx.on('click', '#ibSim', simulasi);
      InboxWA.badge(belum); InboxWA.badgeResv(menunggu);
    });
  }

  /* v2.2.0: halaman reservasi online untuk pasien (docs/reservasi/) */
  function alamatApp() { return location.origin + location.pathname; }
  function tautanResv() { return alamatApp().replace(/[^\/]*$/, '') + 'reservasi/'; }
  var TPL = {};                                                                     // v2.6.0: isi tombol Chat & Kirim tautan dari template WhatsApp
  function kartuTautan() {
    return '<section class="kartu tumpuk s" style="margin-bottom:12px"><div class="baris antara wrap"><div class="grow" style="min-width:200px"><b>Tautan reservasi untuk pasien</b><div class="muted kecil" style="overflow-wrap:anywhere">' + esc(tautanResv()) + '</div></div><div class="baris wrap"><a class="btn ghost kecil" href="' + esc(tautanResv()) + '" target="_blank" rel="noopener">' + ik('external-link', 'k') + 'Lihat</a><a class="btn ghost kecil" href="https://wa.me/?text=' + encodeURIComponent(CC.isiPesan((TPL.bagi || CC.tplBawaan('resv_bagi')), { nama_klinik: Sesi.boot.klinik.nama, link_reservasi: tautanResv(), link_maps: Sesi.boot.klinik.maps || '' })) + '" target="_blank" rel="noopener">' + ik('message-circle', 'k') + 'Kirim lewat WA</a><button class="btn kecil" data-salin-resv>' + ik('copy', 'k') + 'Salin tautan</button></div></div></section>';
  }
  function salinTautan() {
    (navigator.clipboard ? navigator.clipboard.writeText(tautanResv()) : Promise.reject()).then(function () { UI.toast('Tautan reservasi disalin.'); }, function () { UI.toast('Belum bisa menyalin otomatis. Tekan lama tautannya untuk menyalin.', 'info'); });
  }
  /* v2.3.0: konfirmasi & tolak sekali tekan. PROSES = kartu yang sedang dikerjakan server; Admin boleh langsung lanjut ke kartu lain. */
  var PROSES = {}, SEGAR = [['resv.list', {}], ['dash.beranda', {}], ['inbox.list', {}]];
  function depan(n) { return String(n || 'pasien').split(' ')[0]; }
  function tombolChat(r) {
    if (isTg(r.nomor)) return '<a class="btn ghost" href="#/inbox/' + encodeURIComponent(r.nomor) + '" aria-label="Buka chat Telegram">' + ik('send') + 'Chat</a>';
    if (!r.nomor) return '';                                                        // v2.6.0: pasien lama tanpa nomor; statusnya dilihat di halaman reservasi
    return '<a class="btn ghost" href="https://wa.me/' + esc(r.nomor) + '?text=' + encodeURIComponent(CC.isiPesan(TPL.chat || CC.tplBawaan('resv_chat'), { nama: depan(r.nama), nama_klinik: Sesi.boot.klinik.nama, link_maps: Sesi.boot.klinik.maps || '', link_reservasi: tautanResv() })) + '" target="_blank" rel="noopener" aria-label="Chat WhatsApp ' + esc(depan(r.nama)) + '">' + ik('message-circle') + 'Chat</a>';
  }
  function kakiKartu(r, isi, baca) { return baca ? '<div class="muted kecil">Menunggu konfirmasi Admin.</div>' : PROSES[r.id] ? '<div class="resv-proses" role="status"><i class="putar-k"></i>' + esc(PROSES[r.id]) + '</div>' : '<div class="resv-tombol">' + isi + '</div>'; }
  function sesudahProses(r) {
    var s = r.status === 'Ditolak' && !r.online && /^Tautan/.test(r.catatan || '');
    return '<div class="muted kecil">' + (r.diproses_oleh ? 'Diproses oleh ' + esc(r.diproses_oleh) : '') + (r.status === 'Ditolak' && r.catatan && !s ? ' · alasan: ' + esc(r.catatan) : '') + '</div>' +
      (r.status === 'Dikonfirmasi' && r.pasien_id ? '<div class="baris wrap"><a class="btn ghost kecil" href="#/jadwal?tgl=' + esc(r.tanggal) + '">' + ik('calendar', 'k') + 'Buka jadwal</a><a class="btn ghost kecil" href="#/pasien/' + esc(r.pasien_id) + '">' + ik('user-round', 'k') + 'Data pasien</a></div>' : '');
  }
  function badgeKartu(r) { return r.status === 'Ditolak' && !r.online && /^Tautan/.test(r.catatan || '') ? '<span class="badge biru">Tautan dikirim</span>' : badgeResv(r.status); }
  function kartuOnline(r, diChat, ringkas, baca) {
    var lewat = r.tanggal < F.hariIni(), baris = function (l, v) { return v ? '<div><dt>' + l + '</dt><dd>' + esc(v) + '</dd></div>' : ''; };
    var data = baris('Keluhan', r.keluhan) + baris('Alergi / kondisi medis', r.alergi) + baris('Tanggal lahir', r.tgl_lahir ? F.tgl(r.tgl_lahir) : '') + baris('Jenis kelamin', r.jk === 'P' ? 'Perempuan' : r.jk === 'L' ? 'Laki-laki' : '') + baris('Alamat', r.alamat) + (r.ada_nik ? baris('NIK', 'Sudah diisi') : '');
    return '<article class="kartu tumpuk s resv-kartu" data-resv-kartu="' + esc(r.id) + '"><div class="baris antara wrap"><div style="min-width:0"><b>' + esc(r.nama) + '</b><div class="muted kecil">' + esc(labelNomor(r.nomor)) + (r.wa_dari_data && r.nomor ? ' (dari data klinik)' : '') + ' · dikirim ' + esc(jam(r.waktu)) + '</div></div><div class="baris wrap" style="gap:6px"><span class="badge biru">' + (r.tipe_pasien === 'Chat' ? 'Dari chat' : 'Pasien ' + esc(r.tipe_pasien)) + '</span>' + (ringkas ? '' : badgeKartu(r)) + '</div></div>' +
      '<div class="ib-jam">' + ik('calendar-clock') + '<span><b>' + esc(F.hariPanjang(r.tanggal)) + ', ' + esc(r.jam) + '</b><br>' + esc(r.dokter) + ' · ' + esc(r.keperluan) + (r.durasi ? ' · ' + r.durasi + ' menit' : '') + '</span></div>' +
      (r.wa_beda ? '<div class="banner kuning">' + ik('info') + '<span>Nomor WA beda dari data klinik (' + esc(F.wa(r.wa_beda)) + '). Data lama tidak diubah.</span></div>' : '') +
      (r.mirip && r.mirip.length ? '<div class="banner kuning">' + ik('triangle-alert') + '<span>Tanggal lahir sama, nama mirip dengan ' + r.mirip.map(function (p) { return '<b>' + esc(p.nama) + '</b> (' + esc(p.no_rm) + ')'; }).join(', ') + '. Cek dulu agar data tidak dobel.</span></div>' : '') +
      (data ? (ringkas ? '<details class="resv-data"><summary>Lihat data pasien</summary><dl class="ib-data">' + data + '</dl></details>' : '<dl class="ib-data">' + data + '</dl>') : '') +
      (r.status === MENUNGGU ? (lewat && !baca ? '<div class="banner kuning">' + ik('info') + '<span>Tanggalnya sudah lewat. Tekan Tolak, pasien otomatis diminta memilih jam baru.</span></div>' : '') +
        kakiKartu(r, tombolChat(r) + '<button class="btn ghost" data-ol-tolak="' + esc(r.id) + '">' + ik('x') + 'Tolak</button>' + (lewat ? '' : '<button class="btn utama" data-ol-ok="' + esc(r.id) + '">' + ik('check') + 'Konfirmasi</button>'), baca)
        : sesudahProses(r)) + '</article>';
  }
  function segarkanLayar() { var id = Router.saatIni && Router.saatIni.id; if (id === 'inbox' || id === 'reservasi' || id === 'dashboard') Router.tampilkan(true); InboxWA.cek(); }
  /* Hasil: pasien sudah dikabari otomatis = cukup pemberitahuan kecil. Belum bisa otomatis = satu tombol WhatsApp yang pesannya sudah terisi. */
  function selesaiOnline(r, h, judul) {
    var w = h.wa || {}, n = depan(r.nama);
    if (w.terkirim) return UI.toast(judul + '. ' + n + ' sudah dikabari lewat ' + (isTg(r.nomor) ? 'Telegram' : 'WhatsApp') + (w.contoh ? ' (contoh)' : '') + '.');
    if (w.alasan === 'tanpa_nomor') return UI.toast(judul + '. ' + n + ' tidak punya nomor WhatsApp, jadi statusnya terlihat di halaman reservasi.', 'info');
    var sebab = w.galat ? 'Pesan otomatis belum terkirim (' + esc(w.galat) + ').' : w.alasan === 'optout' ? esc(n) + ' memilih tidak menerima pesan otomatis.' : 'WhatsApp otomatis belum aktif.' + (Sesi.me.peran === 'owner' ? ' Aktifkan di menu Integrasi, bagian WhatsApp.' : '');
    UI.sheet({ judul: judul, isi: '<div class="tumpuk"><div>' + sebab + ' Tekan tombol di bawah, pesannya sudah terisi, tinggal kirim.</div>' +
      (w.url ? '<a class="btn hijau" style="width:100%" href="' + esc(w.url) + '" target="_blank" rel="noopener" data-tutup>' + ik('message-circle') + 'Kabari ' + esc(n) + ' lewat WhatsApp</a>' : '<a class="btn" style="width:100%" href="#/inbox/' + encodeURIComponent(r.nomor) + '" data-tutup>' + ik('send') + 'Buka chat ' + esc(n) + '</a>') + '</div>', tombol: [{ label: 'Tutup', kelas: 'ghost', aksi: 'tutup' }] });
  }
  function proses(r, aksi, isi, teks, judul) {
    if (PROSES[r.id]) return Promise.resolve();
    PROSES[r.id] = teks;
    $$('[data-resv-kartu="' + r.id + '"] .resv-tombol').forEach(function (e) { e.outerHTML = kakiKartu(r); });        // tanggapan seketika, sebelum server menjawab
    return T(aksi, Object.assign({ id: r.id, app_url: alamatApp() }, isi || {}), { sesudah: SEGAR, diam: true }).then(function (h) {
      delete PROSES[r.id]; segarkanLayar(); selesaiOnline(r, h, judul);
      if (h.belum_masuk && h.belum_masuk.length) UI.toast('Data baru dari pasien belum disimpan: ' + h.belum_masuk.join(', ') + '. Lengkapi dari PC klinik.', 'info', { label: 'Buka data', fn: function () { Router.ke('#/pasien/' + h.pasien_id); } });       // v2.11.0
    }, function (er) {
      delete PROSES[r.id]; segarkanLayar();
      if (er.code === 'PILIH_PASIEN') return pilihOnline(r, (er.fields && er.fields.kandidat) || [], isi);
      if (er.code === 'BENTROK' && !r.online) { UI.toast('Jam itu baru saja terisi. Pilih jam lain.', 'galat'); return pilihJam(r); }
      UI.galat(er);
    });
  }
  function konfirmasiOnline(r, tambahan) { return proses(r, 'resv.konfirmasi', tambahan, 'Mengonfirmasi dan mengabari ' + depan(r.nama) + '…', 'Reservasi dikonfirmasi'); }
  function pilihOnline(r, kandidat, isi) {
    UI.sheet({
      judul: 'Pasien ini sudah terdaftar?',
      isi: '<div class="tumpuk"><div>Data <b>' + esc(r.nama) + '</b> mirip dengan pasien di bawah. Tekan orangnya agar rekam medisnya tidak terpisah.</div>' + kandidat.map(function (p) { return '<button type="button" class="ib-pasien" data-p="' + esc(p.id) + '">' + M.avatar('', p.nama, 'k') + '<span class="grow" style="min-width:0;text-align:left"><b>' + esc(p.nama) + '</b><span class="muted kecil" style="display:block">' + esc(p.no_rm) + (p.tgl_lahir ? ' · lahir ' + esc(F.tgl(p.tgl_lahir)) : '') + '</span></span>' + ik('chevron-right', 'k') + '</button>'; }).join('') +
        (r.tipe_pasien === 'Lama' ? '' : '<button type="button" class="btn ghost" id="olBaru">' + ik('user-plus', 'k') + 'Bukan, daftarkan sebagai pasien baru</button>') + '</div>',
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }],
      saatBuka: function (b, a) {
        $$('[data-p]', b).forEach(function (x) { x.onclick = function () { a.tutup(); konfirmasiOnline(r, Object.assign({}, isi, { pasien_id: x.getAttribute('data-p') })); }; });
        var n = $('#olBaru', b); if (n) n.onclick = function () { a.tutup(); konfirmasiOnline(r, Object.assign({}, isi, { pasien_baru: true })); };
      }
    });
  }
  function tolakOnline(r) {
    var alasan = '';
    UI.sheet({
      judul: 'Tolak reservasi ' + depan(r.nama) + '?',
      isi: '<div class="tumpuk"><div>Jam <b>' + esc(F.hariPanjang(r.tanggal)) + ', ' + esc(r.jam) + '</b> terbuka lagi untuk pasien lain, dan ' + esc(depan(r.nama)) + ' dikabari agar memilih jam lain.</div><div><div class="lbl">Catatan untuk klinik (boleh dilewati)</div><div class="chips turun" style="margin-top:8px">' + ['Dokter berhalangan', 'Jam sudah terisi', 'Klinik tutup', 'Pasien membatalkan'].map(function (x) { return '<button type="button" class="chip" aria-pressed="false" data-alasan="' + x + '">' + x + '</button>'; }).join('') + '</div></div></div>',
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Tolak dan kabari', kelas: 'bahaya', aksi: function (api) { api.tutup(); proses(r, 'resv.tolak', { alasan: alasan }, 'Menolak dan mengabari ' + depan(r.nama) + '…', 'Reservasi ditolak'); } }],
      saatBuka: function (b) {
        b.addEventListener('click', function (e) { var c = e.target.closest('[data-alasan]'); if (!c) return; var v = c.getAttribute('data-alasan'); alasan = alasan === v ? '' : v; $$('[data-alasan]', b).forEach(function (x) { var y = x.getAttribute('data-alasan') === alasan; x.classList.toggle('aktif', y); x.setAttribute('aria-pressed', String(y)); }); });
      }
    });
  }

  /* Permintaan lewat chat (belum ada jam): Admin menekan dokter dan jam yang kosong, atau mengirim tautan agar pasien memilih sendiri. */
  function kartuResv(r, diChat, ringkas, baca) {
    if (r.online) return kartuOnline(r, diChat, ringkas, baca);
    return '<article class="kartu tumpuk s resv-kartu" data-resv-kartu="' + esc(r.id) + '"><div class="baris antara wrap"><div style="min-width:0"><b>' + esc(r.nama) + '</b><div class="muted kecil">' + esc(labelNomor(r.nomor)) + ' · masuk ' + esc(jam(r.waktu)) + '</div></div><div class="baris wrap" style="gap:6px"><span class="badge biru">Dari chat</span>' + (ringkas ? '' : badgeKartu(r)) + '</div></div>' +
      '<div class="ib-resv"><span>' + ik('calendar', 'k') + esc(F.hariPanjang(r.tanggal)) + ', belum ada jam</span><span>' + ik('stethoscope', 'k') + esc(r.keluhan) + '</span><span>' + ik('phone', 'k') + 'Kontak/RM: ' + esc(r.kontak) + '</span></div>' +
      (r.status === MENUNGGU ? kakiKartu(r, (diChat ? '' : isTg(r.nomor) || r.nomor ? '<a class="btn ghost" href="#/inbox/' + encodeURIComponent(r.nomor) + '">' + ik('message-circle') + 'Chat</a>' : '') + '<button class="btn ghost" data-ol-tautan="' + esc(r.id) + '">' + ik('send') + 'Kirim tautan</button><button class="btn utama" data-ol-jam="' + esc(r.id) + '">' + ik('calendar-check') + 'Pilih jam</button>', baca) +
        (baca ? '' : '<button class="btn teks kecil" style="align-self:center" data-tolak="' + esc(r.id) + '">Tutup tanpa mengabari</button>') : sesudahProses(r)) + '</article>';
  }
  function pasangAksiResv(ctx, daftar) {
    var cari = function (id) { return daftar.filter(function (r) { return r.id === id; })[0]; }, saat = function (a, fn) { ctx.on('click', '[' + a + ']', function (e, b) { var r = cari(b.getAttribute(a)); if (r) fn(r); }); };
    saat('data-ol-ok', function (r) { konfirmasiOnline(r); });
    saat('data-ol-tolak', tolakOnline);
    saat('data-ol-jam', pilihJam);
    saat('data-ol-tautan', function (r) { proses(r, 'resv.tolak', { alasan: 'Tautan pilih jam dikirim' }, 'Mengirim tautan ke ' + depan(r.nama) + '…', 'Tautan pilih jam siap'); });
    saat('data-tolak', function (r) {
      UI.konfirmasi({ judul: 'Tutup permintaan ini?', pesan: 'Permintaan <b>' + esc(r.nama) + '</b> ditutup tanpa mengirim pesan ke pasien.', ok: 'Tutup' }).then(function (y) {
        if (y) T('inbox.reservasi', { id: r.id, status: 'Ditolak' }, { sesudah: SEGAR }).then(function () { UI.toast('Permintaan ditutup.'); segarkanLayar(); }).catch(UI.galat);
      });
    });
  }
  function pilihJam(r) {
    var dok = ((Sesi.boot.master || {}).dokter || []), h = { d: '', t: r.tanggal, j: '' }, data = null, api;
    if (!dok.length) return UI.toast('Belum ada dokter aktif. Minta Owner menambahkannya di Tim Klinik.', 'galat');
    var chip = function (k, v, l, on, mati) { return '<button type="button" class="chip' + (on ? ' aktif' : '') + '" aria-pressed="' + !!on + '" data-' + k + '="' + esc(v) + '"' + (mati ? ' disabled' : '') + '>' + esc(l) + '</button>'; };
    var gambar = function () {
      var isi = '<div class="muted kecil" role="status">Memuat jam yang kosong…</div>';
      if (data) {
        var hari = data.hari.map(function (x) { return { tgl: x.tgl, jam: x.slot.filter(function (s) { return s.buka; }).map(function (s) { return s.jam; }) }; }).filter(function (x) { return x.jam.length; });
        var kini = hari.filter(function (x) { return x.tgl === h.t; })[0] || hari.filter(function (x) { return x.tgl > h.t; })[0] || hari[0];
        if (!kini) isi = '<div class="banner kuning">' + ik('info') + '<span>Dokter ini belum punya jam kosong dalam 30 hari. Pilih dokter lain.</span></div>';
        else {
          h.t = kini.tgl; if (kini.jam.indexOf(h.j) < 0) h.j = '';
          isi = '<div class="lbl">Tanggal' + (kini.tgl === r.tanggal ? '' : ' (tanggal permintaan pasien penuh atau tidak praktik)') + '</div><div class="chips" data-gulir>' + hari.map(function (x) { return chip('t', x.tgl, F.hariPanjang(x.tgl).split(',')[0] + ' ' + F.tglPendek(x.tgl), x.tgl === h.t); }).join('') + '</div><div class="lbl">Jam kosong</div><div class="chips turun">' + kini.jam.map(function (x) { return chip('j', x, x, x === h.j); }).join('') + '</div>';
        }
      }
      var g = $('[data-gulir]', api.body), kiri = g ? g.scrollLeft : 0;
      $('#pjIsi', api.body).innerHTML = isi; g = $('[data-gulir]', api.body); if (g) { var a = $('.aktif', g); g.scrollLeft = kiri || (a ? a.offsetLeft - g.offsetLeft - 40 : 0); }
      $$('[data-d]', api.body).forEach(function (x) { var on = x.getAttribute('data-d') === h.d; x.classList.toggle('aktif', on); x.setAttribute('aria-pressed', String(on)); });
    };
    var muat = function (id) { h.d = id; data = null; gambar(); Q('resv.slot', { dokter_id: id }, { ttl: 0 }).then(function (x) { if (h.d === id) { data = x; gambar(); } }).catch(UI.galat); };
    api = UI.sheet({
      judul: 'Pilih jam untuk ' + depan(r.nama),
      isi: '<div class="tumpuk"><div>Permintaan: <b>' + esc(F.hariPanjang(r.tanggal)) + '</b> · ' + esc(r.keluhan) + '</div><div class="lbl">Dokter</div><div class="chips turun">' + dok.map(function (d) { return chip('d', d.id, (d.gelar ? d.gelar + ' ' : '') + d.nama); }).join('') + '</div><div class="tumpuk s" id="pjIsi"></div></div>',
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Konfirmasi', ikon: 'check', aksi: function (a) { if (!h.j) return UI.toast('Pilih jamnya dulu.', 'galat'); a.tutup(); konfirmasiOnline(r, { dokter_id: h.d, tanggal: h.t, jam: h.j }); } }]
    });
    api.body.addEventListener('click', function (e) { var c = e.target.closest('[data-d],[data-t],[data-j]'); if (!c) return; if (c.hasAttribute('data-d')) return muat(c.getAttribute('data-d')); if (c.hasAttribute('data-t')) { h.t = c.getAttribute('data-t'); h.j = ''; } else h.j = c.getAttribute('data-j'); gambar(); });
    muat(dok[0].id);
  }
  function simulasi() {
    UI.sheet({
      judul: 'Simulasi pesan masuk (demo)',
      isi: '<form class="tumpuk" onsubmit="return false"><div class="field"><label>Saluran</label><select class="in" name="kanal"><option value="wa">WhatsApp</option><option value="telegram">Telegram (bot)</option></select></div><div class="form-grid dua"><div class="field"><label>Nomor / Chat ID pengirim</label><input class="in" name="nomor" inputmode="tel" value="6281299990001"></div><div class="field"><label>Nama WhatsApp</label><input class="in" name="nama" value="Pasien Demo"></div></div>' +
        '<div class="field"><label>Pesan</label><textarea class="in" name="pesan" rows="3" placeholder="mis. Halo, saya mau reservasi besok, nama saya Rani, keluhan gigi berlubang, pakai nomor ini"></textarea></div>' +
        '<div class="muted kecil">Coba juga: "jam buka?", "alamatnya di mana?", "berapa biaya scaling?". Hasilnya mengikuti jam shift & mode di Integrasi → WhatsApp / Telegram. Untuk Telegram, nomor diisi Chat ID (angka).</div></form>',
      tombol: [{ label: 'Tutup', kelas: 'ghost', aksi: 'tutup' }, { label: 'Kirim', ikon: 'send', aksi: function (api, btn) {
        var f = M.ambilForm(api.body); if (!f.pesan) { UI.toast('Tulis pesannya dulu.', 'galat'); return; }
        UI.kirim(btn, api.body, function () { return T('inbox.simulasi', f); }).then(function (r) {
          api.body.querySelector('[name=pesan]').value = '';
          UI.toast(r.aksi === 'ai' ? 'Pesan masuk & dibalas AI (contoh).' : r.aksi === 'fallback' ? 'Pesan masuk, dibalas "akan dibalas staf".' : 'Pesan masuk & diteruskan ke staf (' + r.alasan + ').', 'info');
          Router.muatUlang(); InboxWA.cek();
        }).catch(function () { });
      } }]
    });
  }

  /* ---------------- Satu percakapan ---------------- */
  function renderChat(ctx, nomor) {
    return T('inbox.chat', { nomor: nomor }, { diam: true }).then(function (d) {
      if (ctx.basi()) return;
      var k = d.kontak, staf = k.mode === 'Staf', menunggu = d.reservasi.filter(function (r) { return r.status === MENUNGGU; });
      var oleh = function (m) { return m.arah === 'Masuk' ? '' : m.oleh === 'AI' ? ik('bot', 'k') + 'Asisten AI' : m.oleh === 'Sistem' ? ik('bot', 'k') + 'Balasan otomatis' : ik('users', 'k') + esc(m.oleh); };
      var draf = ''; try { draf = sessionStorage.getItem('ib_draf_' + nomor) || ''; } catch (e) { }
      ctx.el.innerHTML =
        '<div class="ib-chat">' +
        '<div class="ib-head"><a class="ib" href="#/inbox" aria-label="Kembali">' + ik('chevron-left') + '</a>' + M.avatar('', namaKontak(k)) +
        '<div class="grow" style="min-width:0"><b class="trunc" style="display:block">' + esc(namaKontak(k)) + '</b><span class="muted kecil">' + (isTg(k.nomor) ? ik('send', 'k') + ' ' : '') + esc(labelNomor(k.nomor)) + (k.pasien ? ' · <a href="#/pasien/' + esc(k.pasien.id) + '">' + esc(k.pasien.no_rm) + '</a>' : '') + '</span></div>' +
        '<button class="btn ' + (staf ? 'ghost kecil' : 'ib-ambil') + '" id="ibMode">' + ik(staf ? 'bot' : 'users', 'k') + (staf ? 'Kembalikan ke AI' : 'Ambil alih') + '</button></div>' +   // v1.9.0: Ambil alih lebih menonjol
        '<div class="banner ' + (staf ? 'biru' : 'hijau') + '">' + ik(staf ? 'users' : 'bot') + '<span>' + (staf ? 'Diambil alih ' + esc(k.diambil_oleh || 'staf') + ': AI tidak membalas ' + (isTg(k.nomor) ? 'chat' : 'nomor') + ' ini sampai dikembalikan.' : 'AI boleh membalas ' + (isTg(k.nomor) ? 'chat Telegram' : 'nomor') + ' ini sesuai mode di Integrasi. Membalas dari sini otomatis mengambil alih.') + '</span>' + (staf ? '' : '<button class="btn ib-ambil kecil" data-ambil>' + ik('users', 'k') + 'Ambil alih percakapan</button>') + '</div>' +
        (k.perlu_staf ? '<div class="banner merah">' + ik('triangle-alert') + '<span>Pasien ini perlu dibalas staf (minta staf, pertanyaan di luar kemampuan AI, atau AI gagal).</span></div>' : '') +
        (menunggu.length ? '<div class="tumpuk s">' + menunggu.map(function (r) { return kartuResv(r, true); }).join('') + '</div>' : '') +
        (k.draf ? '<div class="banner kuning">' + ik('calendar-clock') + '<span>AI sedang mengumpulkan data reservasi: ' + esc(['nama', 'kontak', 'tanggal', 'keluhan'].map(function (f) { return f + ': ' + (k.draf[f] || '–'); }).join(' · ')) + '</span></div>' : '') +
        '<div class="ib-log" id="ibLog">' + (d.pesan.length ? d.pesan.map(function (m) {
          return '<div class="ib-msg ' + (m.arah === 'Masuk' ? 'masuk' : 'keluar') + (m.oleh === 'AI' || m.oleh === 'Sistem' ? ' ai' : '') + '"><div class="ib-teks">' + esc(m.pesan) + '</div>' +
            '<div class="ib-meta">' + oleh(m) + '<span>' + esc(jam(m.waktu)) + '</span>' + (m.arah === 'Keluar' || /Diteruskan/.test(m.status) ? badgeStatus(m.status) : '') + '</div></div>';
        }).join('') : '<div class="muted kecil" style="text-align:center">Belum ada pesan.</div>') + '</div>' +
        '<div class="baris" style="justify-content:flex-end"><button type="button" class="btn ghost kecil" id="ibTautan">' + ik('calendar-plus', 'k') + 'Sisipkan tautan reservasi</button></div>' +
        '<form class="ty-form ib-form" id="ibForm" onsubmit="return false"><textarea id="ibIn" rows="1" maxlength="2000" placeholder="Balas sebagai staf…" aria-label="Balasan">' + esc(draf) + '</textarea>' +
        '<button class="btn" id="ibKirim" aria-label="Kirim">' + ik('send') + '</button></form></div>';
      ctx.on('click', '#ibMode, [data-ambil]', function (e, b) {
        UI.kirim(b, null, function () { return T('inbox.mode', { nomor: nomor, mode: staf ? 'AI' : 'Staf' }); }).then(function (r) { UI.toast(r.mode === 'Staf' ? 'Percakapan diambil alih. AI berhenti membalas nomor ini.' : 'Dikembalikan ke asisten AI.'); Router.muatUlang(); }).catch(function () { });
      });
      var kirim = function () {
        var i = $('#ibIn', ctx.el), teks = i.value.trim(), b = $('#ibKirim', ctx.el); if (!teks || b.classList.contains('memuat')) return;
        UI.kirim(b, null, function () { return T('inbox.balas', { nomor: nomor, pesan: teks }); }).then(function (r) {
          try { sessionStorage.removeItem('ib_draf_' + nomor); } catch (e) { }
          if (r.galat) UI.toast(r.galat, 'galat'); else UI.toast(r.terkirim === false ? 'Pesan tercatat.' : 'Pesan terkirim.');
          Router.muatUlang();
        }).catch(function () { });
      };
      ctx.on('click', '#ibKirim', kirim);
      ctx.on('click', '#ibTautan', function () {
        var i = $('#ibIn', ctx.el), t = i.value.trim(); if (t.indexOf(tautanResv()) < 0) i.value = (t ? t + '\n' : 'Halo, silakan pilih dokter, tanggal, dan jam kunjungan lewat halaman ini:\n') + tautanResv();
        i.dispatchEvent(new Event('input', { bubbles: true })); i.focus();
      });
      ctx.on('keydown', '#ibIn', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && W.matchMedia('(hover: hover)').matches) { e.preventDefault(); kirim(); } });
      ctx.on('input', '#ibIn', function (e, i) { i.style.height = 'auto'; i.style.height = Math.min(i.scrollHeight, 160) + 'px'; try { sessionStorage.setItem('ib_draf_' + nomor, i.value); } catch (x) { } });
      pasangAksiResv(ctx, d.reservasi);
      ctx.nanti(function () { W.scrollTo(0, D.body.scrollHeight); InboxWA.cek(); });
      clearInterval(W._ibChat);
      W._ibChat = setInterval(function () {                           // segarkan tiap 20 detik selama chat terbuka & tidak sedang mengetik
        var i = $('#ibIn');
        if (!Router.saatIni || Router.saatIni.id !== 'inbox' || Router.saatIni.param[0] !== ctx.param[0]) { clearInterval(W._ibChat); return; }
        if (D.hidden || UI.adaSheet() || (i && (i.value.trim() || D.activeElement === i))) return;
        Router.tampilkan(true);
      }, 20000);
    });
  }

  /* ---------------- Angka merah di menu (pesan belum dibaca + reservasi menunggu) ---------------- */
  var InboxWA = W.InboxWA = {
    _n: null, tpl: function (t) { TPL = t || TPL; }, kartu: kartuResv, pasang: pasangAksiResv, salin: function () { salinTautan(); },                 // v2.3.0: dipakai kartu reservasi di Overview
    pantau: function () {
      this._n = this._r = null;                                         // v2.0.0: denyutnya digabung di Shell.pantau
      var ada = function (id) { return !!(Sesi.boot && Sesi.boot.menu.some(function (m) { return m.id === id; })); };
      this.penuh = ada('inbox'); this.aktif = this.penuh || ada('reservasi');
    },
    cek: function () {
      var self = this;
      if (D.hidden || !Sesi.me || !$('#sb')) return;
      if (!self.penuh) {                                                // v2.4.0: Dokter & Perawat hanya memantau angka reservasi
        Data._antre('resv.list', {}, true).then(function (x) { var r = x.d;
          if (self._r != null && r.menunggu > self._r) UI.toast('Ada reservasi baru.', 'info', { label: 'Lihat', fn: function () { Router.ke('#/reservasi'); } });
          self._r = r.menunggu; self.badgeResv(r.menunggu);
        }).catch(function () { });
        return;
      }
      Data._antre('inbox.notif', {}, true).then(function (x) { var r = x.d;
        var n = r.belum, lama = self._n, resvBaru = self._r != null && r.reservasi > self._r; self._n = n; self._r = r.reservasi;
        self.badge(n); self.badgeResv(r.reservasi);
        if (lama !== null && (n > lama || resvBaru)) {
          var diInbox = Router.saatIni && Router.saatIni.id === 'inbox';
          if (resvBaru && Router.saatIni && Router.saatIni.id === 'reservasi') { Data._jaringan('resv.list', {}, Data.kunci('resv.list', {}), true).catch(function () { }); UI.toast('Reservasi baru masuk.', 'info'); }
          else if (resvBaru && Router.saatIni && Router.saatIni.id === 'dashboard') { Data._jaringan('dash.beranda', {}, Data.kunci('dash.beranda', {}), true).catch(function () { }); UI.toast('Reservasi baru masuk. Tekan Konfirmasi atau Tolak di bagian atas.', 'info'); }
          else if (diInbox && !UI.adaSheet() && !Router.saatIni.param[0]) Router.muatUlang();
          else if (resvBaru) UI.toast('Ada reservasi baru yang menunggu konfirmasi.', 'info', { label: 'Lihat', fn: function () { Router.ke('#/reservasi'); } });
          else if (!diInbox) UI.toast('Ada pesan WhatsApp baru.', 'info', { label: 'Buka Inbox', fn: function () { Router.ke('#/inbox'); } });
        }
      }).catch(function () { });
    },
    badge: function (n) {
      $$('#sb .nav-a[data-id="wa"], #bawahnav a[data-id="wa"], .tab-induk a[data-id="inbox"]').forEach(function (a) {
        var lama = $('.jml-inbox, .jml-ib', a); if (lama) a.removeChild(lama);
        if (n > 0) a.insertAdjacentHTML('beforeend', '<span class="jml jml-inbox" title="' + n + ' pesan belum dibaca">' + n + '</span>');
      });
    },
    badgeResv: function (n) {
      if (Sesi.boot) (Sesi.boot.badge = Sesi.boot.badge || {}).reservasi = n;
      $$('#sb .nav-a[data-id="reservasi"], #bawahnav a[data-id="reservasi"]').forEach(function (a) {
        var lama = $('.jml', a); if (lama) a.removeChild(lama);
        if (n > 0) a.insertAdjacentHTML('beforeend', '<span class="jml jml-resv" title="' + n + ' reservasi menunggu konfirmasi">' + n + '</span>');
      });
    }
  };
})(window);
