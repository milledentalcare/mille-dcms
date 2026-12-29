/* =====================================================================
 * MILLE DCMS — TANYA AI (v1.5.0)
 * Asisten untuk operator: cara pakai aplikasi, database (Spreadsheet/Supabase), teknis/pemasangan,
 * dan operasional klinik. Memakai penyedia AI yang aktif di menu Integrasi → AI
 * (aksi ai.tanya di AI.gs). Server menambahkan pengetahuan aplikasi + ringkasan
 * data hari ini sesuai peran.
 * v2.4.0: AI bisa membaca data sesuai peran dan MENGUSULKAN tambah/ubah/hapus. Kartu usulan
 * menampilkan isi lama → baru; data baru tersimpan setelah pengguna menekan Setujui (ai.setuju).
 * Riwayat obrolan disimpan di sessionStorage peramban ini saja (hilang saat tab ditutup).
 * ===================================================================== */
(function (W) {
  'use strict';
  var M = W.MD, $ = M.$, esc = M.esc, ik = M.ik, D = document, CFG = W.CONFIG || {};   // CFG.DEMO diisi shell.js saat mulai
  var SARAN = [
    'Bagaimana alur pasien dari jadwal sampai kasir?',
    'Kenapa kartu pasien Selesai tidak bisa dipindahkan?',
    'Cara mengatur jam Shift 1 dan Shift 2?',
    'Ringkas kondisi klinik hari ini',
    'Cara upgrade aplikasi ke versi baru?'
  ];
  /* v2.4.0: contoh perintah data, disesuaikan peran */
  function saranData() {
    var p = Sesi.me && Sesi.me.peran, a = [];
    if (p === 'owner' || p === 'admin') a.push('Periksa dan rapikan data', 'Tambah pasien baru', 'Buatkan jadwal pasien', 'Reservasi mana yang belum dikonfirmasi?');
    else if (p === 'bendahara') a.push('Catat pengeluaran baru', 'Ringkas pengeluaran bulan ini');
    else a.push('Jadwal saya hari ini siapa saja?', 'Cari riwayat pasien');
    if (p === 'owner') a.push('Obat apa yang stoknya menipis?');
    return a;
  }
  var st = { menunggu: false, aktif: null };

  function kunci() { return 'mdcms_tanya_' + (Sesi.uid || (Sesi.me && Sesi.me.id) || ''); }
  function muat() { try { return JSON.parse(sessionStorage.getItem(kunci()) || '[]'); } catch (e) { return []; } }
  function simpan(log) { try { sessionStorage.setItem(kunci(), JSON.stringify(log.slice(-40))); } catch (e) { } }

  /* Markdown ringan → HTML aman (teks di-escape dulu) */
  function md(teks) {
    var baris = esc(teks).split('\n'), out = [], daftar = null;
    var inline = function (s) { return s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>'); };
    var tutup = function () { if (daftar) { out.push('</' + daftar + '>'); daftar = null; } };
    baris.forEach(function (b) {
      var m = b.match(/^\s*(?:[-*•]\s+)(.*)$/), n = b.match(/^\s*\d+[.)]\s+(.*)$/), h = b.match(/^\s*#{1,4}\s+(.*)$/);
      if (m || n) { var jenis = m ? 'ul' : 'ol'; if (daftar !== jenis) { tutup(); out.push('<' + jenis + '>'); daftar = jenis; } out.push('<li>' + inline((m || n)[1]) + '</li>'); return; }
      tutup();
      if (h) { out.push('<p><b>' + inline(h[1]) + '</b></p>'); return; }
      if (b.trim()) out.push('<p>' + inline(b) + '</p>');
    });
    tutup();
    return out.join('');
  }

  /* v2.4.0: kartu usulan perubahan data */
  function kartuUsul(m, i) {
    var u = m.usul; if (!u) return '';
    var item = u.item.map(function (x) {
      return '<div class="usul-item"><b><span class="badge ' + (x.jenis === 'Hapus' || x.jenis === 'Batal' ? 'merah' : x.jenis === 'Tambah' ? 'hijau' : 'biru') + '">' + esc(x.jenis) + '</span>' + esc(x.judul) + '</b><dl>' +
        x.rinci.slice(0, 12).map(function (r) { return '<div><dt>' + esc(r.k) + '</dt><dd>' + (r.dari ? '<del>' + esc(r.dari) + '</del> ' + ik('arrow-right', 'k') + ' ' : '') + '<b>' + esc(r.jadi || '(dikosongkan)') + '</b></dd></div>'; }).join('') + '</dl>' +
        (x.rinci.length > 12 ? '<div class="muted kecil" style="margin-top:6px">dan ' + (x.rinci.length - 12) + ' lainnya</div>' : '') + (x.ingat ? '<div class="muted kecil" style="margin-top:6px">' + esc(x.ingat) + '</div>' : '') + '</div>';
    }).join('');
    var kaki = u.hasil ? u.hasil.map(function (h) { return '<div class="banner ' + (h.ok ? 'hijau' : 'merah') + '">' + ik(h.ok ? 'check' : 'triangle-alert') + '<span>' + esc(h.judul) + (h.ok ? ': tersimpan' : ': ' + esc(h.pesan || 'gagal')) + '</span>' + (h.url && /^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(h.url) ? '<a class="btn kecil" target="_blank" rel="noopener" href="' + esc(h.url) + '">Kabari lewat WA</a>' : '') + '</div>'; }).join('')
      : u.batal ? '<div class="muted kecil">' + esc(u.batal) + '</div>'
      : '<div class="usul-aksi"><button type="button" class="btn ghost" data-usul-batal="' + i + '">Batal</button><button type="button" class="btn" data-usul-ok="' + i + '">' + ik('check') + (u.item.length > 1 ? 'Setujui ' + u.item.length + ' perubahan' : 'Setujui') + '</button></div>';
    return '<div class="usul">' + item + kaki + '</div>';
  }

  function gelembung(m, i) {
    if (m.r === 'u') return '<div class="ty-msg u">' + esc(m.t) + '</div>';
    return '<div class="ty-msg a">' + md(m.t) + kartuUsul(m, i) + '<div class="ty-meta">' + ik('bot', 'k') + '<span>' + esc(m.m || 'Asisten Mille') + '</span>' +
      '<button type="button" class="btn teks kecil" data-salin="' + i + '">' + ik('copy', 'k') + 'Salin</button></div></div>';
  }

  Router.daftar('tanya', {
    judul: 'Tanya AI', kerangka: false,
    render: function (ctx) {
      var cekAktif = CFG.DEMO ? Promise.resolve(true) : (st.aktif !== null ? Promise.resolve(st.aktif) : API.panggil('ai.status', {}, { diam: true }).then(function (d) { st.aktif = !!(d && d.aktif); return st.aktif; }, function () { return false; }));
      return cekAktif.then(function (aktif) {
        if (ctx.basi()) return;
        var log = muat(), owner = Sesi.me && Sesi.me.peran === 'owner';
        var info = !aktif ? '<div class="banner kuning">' + ik('info') + '<span>Belum ada penyedia AI aktif. ' + (owner ? '<a href="#/integrasi" style="font-weight:700;color:inherit;text-decoration:underline">Aktifkan di Integrasi → AI</a> (Gemini, Groq, OpenRouter, atau Mistral).' : 'Minta Owner mengaktifkannya di menu Integrasi → AI.') + '</span></div>'
          : (CFG.DEMO ? '<div class="banner biru">' + ik('info') + '<span>Mode Demo: jawaban diambil dari panduan bawaan aplikasi, tanpa AI sungguhan.</span></div>' : '');
        ctx.el.innerHTML =
          '<div class="hal-head"><div><div class="h1">Tanya AI</div><div class="sub">Tanya soal aplikasi dan data klinik, atau minta tambah dan ubah data. Perubahan baru tersimpan setelah Anda setujui.</div></div>' +
          (log.length ? '<button class="btn ghost kecil" id="tyBaru">' + ik('rotate-ccw', 'k') + 'Obrolan baru</button>' : '') + '</div>' +
          '<div class="ty-wrap"><div class="tumpuk">' + info +
          (log.length ? '<div class="ty-log" id="tyLog">' + log.map(gelembung).join('') + (st.menunggu ? '<div class="ty-msg a muted">' + ik('loader-circle', 'k') + ' Sedang menyusun jawaban…</div>' : '') + '</div>'
            : '<div class="kartu tumpuk"><div class="baris">' + '<span class="kotak-ik">' + ik('bot') + '</span><div><b>Halo, ' + esc((Sesi.me && Sesi.me.nama) || '') + '!</b><div class="muted kecil">Contoh: “Tambah pasien baru Budi Santoso, WA 0812…” atau “Stok masuk masker 10 box”. Jawaban AI bisa keliru, jadi periksa sebelum menyetujui. Jangan menulis sandi atau token di sini.</div></div></div>' +
              '<div class="ty-saran">' + saranData().concat(SARAN).map(function (s) { return '<button type="button" class="chip" data-saran="' + esc(s) + '">' + esc(s) + '</button>'; }).join('') + '</div></div>') +
          '</div>' +
          '<form class="ty-form" id="tyForm" onsubmit="return false"><textarea id="tyIn" rows="1" maxlength="2000" placeholder="Tanya atau minta sesuatu…" title="Enter kirim, Shift+Enter baris baru" aria-label="Pertanyaan"' + (aktif ? '' : ' disabled') + '></textarea>' +
          '<button class="btn" id="tyKirim" aria-label="Kirim"' + (aktif && !st.menunggu ? '' : ' disabled') + '>' + ik('send') + '</button></form></div>';

        function kirim(teks) {
          teks = String(teks || '').trim(); if (!teks || st.menunggu) return;
          var lg = muat(), riwayat = lg.slice(-8).map(function (m) { return { r: m.r, t: m.t + (m.usul ? '\n[Usulan: ' + m.usul.item.map(function (x) { return x.judul; }).join('; ') + ' → ' + (m.usul.hasil ? 'disetujui' : m.usul.batal ? 'dibatalkan' : 'belum disetujui') + ']' : '') }; });
          lg.push({ r: 'u', t: teks }); simpan(lg); st.menunggu = true; Router.tampilkan(true);
          API.panggil('ai.tanya', { pesan: teks, riwayat: riwayat }, { batasMs: 170000, diam: true }).then(function (r) {
            var l2 = muat(); l2.push({ r: 'a', t: r.jawab, m: r.penyedia ? r.penyedia + (r.model ? ' · ' + r.model : '') : '', usul: r.usulan }); simpan(l2);
          }).catch(function (er) {
            var l2 = muat(); l2.push({ r: 'a', t: '⚠️ ' + (er.message || 'Gagal menghubungi AI.'), m: 'Galat' }); simpan(l2);
          }).then(function () { st.menunggu = false; if (Router.saatIni.id === 'tanya') Router.tampilkan(true); });
        }
        ctx.on('click', '[data-saran]', function (e, b) { kirim(b.getAttribute('data-saran')); });
        ctx.on('click', '#tyKirim', function () { var i = $('#tyIn', ctx.el); kirim(i.value); });
        ctx.on('keydown', '#tyIn', function (e, i) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); kirim(i.value); } });
        ctx.on('input', '#tyIn', function (e, i) { i.style.height = 'auto'; i.style.height = Math.min(i.scrollHeight, 160) + 'px'; });
        ctx.on('click', '[data-salin]', function (e, b) { var m = muat()[+b.getAttribute('data-salin')]; if (!m) return; try { navigator.clipboard.writeText(m.t); UI.toast('Jawaban disalin.'); } catch (x) { UI.toast('Gagal menyalin.', 'info'); } });
        ctx.on('click', '[data-usul-batal]', function (e, b) { var lg = muat(), m = lg[+b.getAttribute('data-usul-batal')]; if (!m || !m.usul) return; m.usul.batal = 'Dibatalkan, tidak ada data yang berubah.'; simpan(lg); Router.tampilkan(true); });
        ctx.on('click', '[data-usul-ok]', function (e, b) {
          var i = +b.getAttribute('data-usul-ok'), m = muat()[i]; if (!m || !m.usul || b.classList.contains('memuat')) return;
          var catat = function (fn) { var lg = muat(); lg.forEach(function (x) { if (x.usul && x.usul.kode === m.usul.kode) fn(x.usul); }); simpan(lg); if (Router.saatIni.id === 'tanya') Router.tampilkan(true); };
          UI.kirim(b, null, function () { return T('ai.setuju', { kode: m.usul.kode }, { batasMs: 120000 }); }).then(function (r) { UI.toast(r.hasil.every(function (h) { return h.ok; }) ? 'Perubahan tersimpan.' : 'Sebagian belum tersimpan.', r.hasil.every(function (h) { return h.ok; }) ? undefined : 'info'); catat(function (u) { u.hasil = r.hasil; }); })
            .catch(function (er) { if (er.code && !/JARINGAN|OFFLINE|TIMEOUT|SIBUK/.test(er.code)) catat(function (u) { u.batal = 'Tidak disimpan. ' + er.message; }); });
        });
        ctx.on('click', '#tyBaru', function () { if (st.menunggu) return; simpan([]); Router.tampilkan(true); });
        ctx.nanti(function () {
          var l = $('#tyLog', ctx.el); if (l) W.scrollTo(0, D.body.scrollHeight);
          var i = $('#tyIn', ctx.el); if (i && !i.disabled && W.matchMedia && W.matchMedia('(hover: hover)').matches) i.focus();
        });
      });
    }
  });

  /* Mode Demo: jawaban dari panduan bawaan (tanpa AI sungguhan) */
  function pasangDemo() {
    if (!W.CC || !CC.A || CC.A['ai.tanya']) return;
    CC.A['ai.tanya'] = { roles: ['owner', 'dokter', 'perawat', 'admin', 'bendahara'], fn: function (c, d) {
      var p = String(d.pesan || '').trim(); if (p.length < 2) { var e = new Error('Tulis pertanyaannya dulu.'); e.code = 'VALIDATION'; throw e; }
      if (CC.POLA_PERIKSA.test(p) && ['owner', 'admin'].indexOf(c.u.r) >= 0) return CC.aiPeriksaData(c);
      var m = p.match(/^tambah(?:kan)? pasien(?: baru)?[:\s]+([^,\d]+?)[,\s]+(?:wa|no\.?|nomor|hp)?\s*(\+?\d[\d\s-]{8,})/i);   // simulasi usulan
      if (m) return CC.aiProses(c, p, [], function () { return { teks: JSON.stringify({ jawab: '', usul: [{ aksi: 'pasien.simpan', isi: { data: { nama: m[1].trim(), wa: m[2] } } }] }), penyedia: 'Demo (tanpa AI)', model: '' }; });
      if (/^tambah pasien baru$/i.test(p)) return { jawab: 'Sebutkan nama dan nomor WhatsApp-nya. Contoh: Tambah pasien baru Budi Santoso, WA 081234567890', penyedia: 'Demo (tanpa AI)', model: '' };
      return { jawab: CC.tanyaCadangan(p), penyedia: 'Demo (panduan bawaan)', model: '' };
    } };
  }
  pasangDemo();                                  // hanya dipakai saat Mode Demo (backend asli memakai AI.gs)
})(window);
