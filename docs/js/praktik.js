/* =====================================================================
 * MILLE DCMS v2.8.0 (PRD F25) — DOKTER PRAKTIK (tab di menu Jadwal)
 *  - Ganti dokter: dokter mencari pengganti sendiri (berlaku setelah "Saya bisa"), Admin/Owner langsung berlaku.
 *    Pasien di shift itu ikut pindah; Admin/Owner menekan "Kabari WA" untuk tiap pasien.
 *  - Hari Minggu: satu shift, satu dokter, dipilih sendiri oleh dokternya.
 *  - Hari libur (v2.9.0): Owner/Admin meliburkan klinik di satu atau beberapa tanggal, pasien yang sudah terdaftar dikabari lewat tombol.
 *  Semua aturan dan hak akses dijaga server (praktik.* di Logika.gs). Halaman ini tidak pernah memuat angka uang.
 * ===================================================================== */
(function (W) {
  'use strict';
  var M = W.MD, X = W.MDX, $ = M.$, esc = M.esc, ik = M.ik, F = M.F;
  aksiBaca('praktik.data praktik.minggu praktik.hari praktik.notif praktik.libur praktik.liburCek');
  var HR = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'], BL = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function tgl(t, pendek) { var h = HR[new Date(t + 'T00:00:00Z').getUTCDay()], b = BL[+t.slice(5, 7) - 1]; return h + ', ' + (+t.slice(8)) + ' ' + (pendek ? b.slice(0, 3) : b) + (pendek ? '' : ' ' + t.slice(0, 4)); }
  function geser(b, n) { var y = +b.slice(0, 4), m = +b.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + ('0' + (m + 1)).slice(-2); }
  function urlApp() { return location.origin + location.pathname; }
  function nPasien(n) { return n ? n + ' pasien terdaftar' : 'Belum ada pasien'; }
  function st() { return (W.HST.praktik = W.HST.praktik || { tab: 'ganti', bulan: '', tampil: 8 }); }
  function opsi(a, v, kosong) { return (kosong ? '<option value="">' + esc(kosong) + '</option>' : '') + a.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === v ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); }
  function bukaWA(u) { W.open(u, '_blank', 'noopener'); }

  /* ---------------- Bagian Ganti dokter ---------------- */
  function kartuMinta(m) {                                                    // untuk dokter yang diminta
    return '<section class="kartu tumpuk pr-minta"><div class="baris antara wrap"><h2 class="h2">Permintaan untukmu</h2><span class="badge kuning">Menunggu jawabanmu</span></div><div>' + esc(m.dari) + ' minta kamu menggantikan.</div>' +
      '<div><b>' + esc(tgl(m.tanggal)) + '</b><div class="muted kecil">' + esc(m.label) + ' · ' + esc(m.jam) + ' · ' + nPasien(m.pasien) + (m.alasan ? '<br>Alasan: ' + esc(m.alasan) : '') + '</div></div>' +
      '<div class="muted kecil">Kalau kamu bisa, pasien di shift itu pindah ke namamu. GF dan jasa dokter shift itu juga menjadi milikmu.</div>' +
      '<div class="baris pr-dua"><button class="btn ghost" data-jawab="tidak" data-id="' + esc(m.id) + '">Tidak bisa</button><button class="btn" data-jawab="bisa" data-id="' + esc(m.id) + '">' + ik('check') + 'Saya bisa</button></div></section>';
  }
  function kartuShift(s) {
    var m = s.minta, isi = '', lencana = '<span class="badge">' + esc(s.label) + '</span>';
    if (!s.milik) isi = '<div class="banner hijau">' + ik('circle-check') + '<span>Digantikan ' + esc(s.dokter) + '.</span></div>';
    else if (m && m.status === 'minta') isi = '<div class="banner kuning">' + ik('clock') + '<span class="grow">Menunggu jawaban ' + esc(m.ke) + '. Shift ini masih milikmu sampai ' + esc(m.ke) + ' menekan Saya bisa.</span></div><div class="baris wrap">' + (m.url ? '<a class="btn ghost kecil" href="' + esc(m.url) + '" target="_blank" rel="noopener">' + ik('message-circle', 'k') + 'Kabari lewat WA</a>' : '') + '<button class="btn teks kecil" data-batal-minta="' + esc(m.id) + '">Batalkan permintaan</button></div>';
    else isi = (m && m.status === 'tolak' ? '<div class="banner merah">' + ik('info') + '<span>' + esc(m.ke) + ' tidak bisa. Cari dokter lain ya.</span></div>' : '') +
      (s.mulai ? '<div class="muted kecil">Shift sudah dimulai. Kalau perlu diganti, minta Admin.</div>' : '<button class="btn ' + (m ? '' : 'ghost ') + 'penuh" data-cari-ganti="' + esc(s.id) + '">Cari pengganti</button>');
    return '<section class="kartu tumpuk s"><div class="baris antara wrap"><b class="pr-tgl">' + esc(tgl(s.tanggal)) + '</b>' + lencana + '</div><div class="muted kecil">' + esc(s.jam) + (s.milik ? ' · ' + nPasien(s.pasien) : '') + (s.milik && s.status === 'ganti' ? '<br>Kamu menggantikan ' + esc(s.asal_nama) : '') + '</div>' + isi + '</section>';
  }
  function bagianDokter(d, h) {
    var a = d.shift.slice(0, h.tampil);
    return d.minta.map(kartuMinta).join('') + (d.shift.length ? '<div class="pr-grid">' + a.map(kartuShift).join('') + '</div>' + (d.shift.length > a.length ? '<button class="btn ghost" data-lagi>Tampilkan tanggal berikutnya</button>' : '')
      : '<div class="kartu">' + X.kosong('calendar', 'Belum ada shift praktikmu 60 hari ke depan. Isi jadwal praktik di Tim Klinik, atau ambil hari Minggu.') + '</div>');
  }
  function barisKabar(k, oto) {
    return '<div class="baris antara pr-kabar"><span class="grow" style="min-width:0"><span class="num">' + esc(k.jam) + '</span> · ' + esc(k.pasien) + '</span>' + (k.dikabari ? '<span class="badge hijau">Sudah dikabari</span>' : !k.wa ? '<span class="muted kecil">' + (k.optout ? 'Tidak mau dikirimi WA' : 'Belum ada nomor WA') + '</span>' : '<button class="btn ghost kecil" data-kabari="' + esc(k.id) + '" data-wa="' + (oto ? '' : esc(k.wa)) + '" data-pesan="' + (oto ? '' : esc(k.pesan)) + '">' + ik('message-circle', 'k') + 'Kabari WA</button>') + '</div>';
  }
  function bagianAdmin(d) {
    return '<div class="pr-grid"><section class="kartu"><form id="fGanti" class="tumpuk" onsubmit="return false"><h2 class="h2">Ganti dokter</h2>' +
      '<div class="field" data-f="tanggal"><label for="gTgl">Tanggal</label><input class="in" type="date" id="gTgl" name="tanggal" min="' + esc(d.hari_ini) + '" value="' + esc(st().tgl || d.hari_ini) + '"></div><div id="gIsi" class="tumpuk"><div class="muted kecil">Memuat shift…</div></div></form></section>' +
      '<div class="tumpuk">' + d.minta.map(function (m) { return '<section class="kartu tumpuk s"><div class="baris antara wrap"><b class="pr-tgl">' + esc(tgl(m.tanggal)) + '</b><span class="badge kuning">Menunggu jawaban</span></div><div>' + esc(m.dari) + ' minta digantikan ' + esc(m.ke) + '.</div><div class="muted kecil">' + esc(m.label) + ' · ' + esc(m.jam) + ' · ' + nPasien(m.pasien) + (m.alasan ? '<br>Alasan: ' + esc(m.alasan) : '') + '</div><button class="btn teks kecil" data-batal-minta="' + esc(m.id) + '" style="align-self:flex-start">Batalkan permintaan</button></section>'; }).join('') +
      (d.ganti.length ? d.ganti.map(function (g) {
        return '<section class="kartu tumpuk s" data-ganti-id="' + esc(g.id) + '"><div class="baris antara wrap"><b class="pr-tgl">' + esc(tgl(g.tanggal)) + '</b><span class="badge">' + esc(g.label) + '</span></div><div>' + esc(g.asal_nama) + ' digantikan <b>' + esc(g.dokter) + '</b></div><div class="muted kecil">' + esc(g.jam) + (g.catatan ? ' · ' + esc(g.catatan) : '') + '</div>' +
          (g.kabar.length ? '<div class="tumpuk s"><b class="kecil">' + g.kabar.length + ' pasien ditangani ' + esc(g.dokter) + '</b>' + g.kabar.map(function (k) { return barisKabar(k, d.otomatis); }).join('') + '</div>' : '<div class="muted kecil">Belum ada pasien di shift ini.</div>') +
          '<button class="btn teks kecil" data-kembali="' + esc(g.id) + '" style="align-self:flex-start">' + ik('rotate-ccw', 'k') + 'Kembalikan ke ' + esc(g.asal_nama) + '</button></section>';
      }).join('') : d.minta.length ? '' : '<section class="kartu">' + X.kosong('calendar-check', 'Semua dokter praktik sesuai jadwal.') + '</section>') + '</div></div>';
  }
  /* Formulir Admin/Owner: tanggal → shift → dokter sesuai jadwal → pengganti */
  function pasangForm(ctx, d) {
    var f = $('#fGanti', ctx.el), wadah = f && $('#gIsi', f), hari = null, urut = 0; if (!f) return;
    var muat = function () {
      var t = f.tanggal.value, no = ++urut; st().tgl = t; if (!t) { wadah.innerHTML = '<div class="muted kecil">Pilih tanggalnya dulu.</div>'; return; }
      Q('praktik.hari', { tanggal: t }, { ttl: 5000 }).then(function (r) { if (no !== urut || !D().body.contains(f)) return; hari = r; gambar(); }).catch(function (e) { if (no === urut) wadah.innerHTML = '<div class="banner merah">' + ik('info') + '<span>' + esc(e.message) + '</span></div>'; });
    };
    function D() { return W.document; }
    function gambar(shift, asal, ganti) {
      if (!hari.shift.length) { wadah.innerHTML = '<div class="banner abu">' + ik('info') + '<span>' + (hari.libur ? 'Klinik libur di tanggal ini: ' + esc(hari.libur) + '.' : hari.lewat ? 'Tanggal ini sudah lewat. Shift yang sudah lewat diubah di Bendahara, Jasa dokter, Per shift.' : 'Tidak ada dokter yang dijadwalkan di tanggal ini.') + '</span></div>'; return; }
      var jenis = {}, js = []; hari.shift.forEach(function (s) { var k = s.label + '|' + s.jam; if (!jenis[k]) { jenis[k] = 1; js.push([k, s.label + (s.label.indexOf(s.jam.slice(0, 2)) === 0 ? '' : ' (' + s.jam + ')')]); } });
      shift = jenis[shift] ? shift : js[0][0]; var di = hari.shift.filter(function (s) { return s.label + '|' + s.jam === shift; }), s = di.filter(function (x) { return x.id === asal; })[0] || di[0];
      var bisa = d.dokter.filter(function (x) { return x.id !== s.dokter_id && s.sibuk.indexOf(x.id) < 0; });
      wadah.innerHTML = '<div class="field"><label for="gShift">Shift</label><select class="in" id="gShift">' + opsi(js, shift) + '</select></div><div class="field"><label for="gAsal">Dokter sesuai jadwal</label><select class="in" id="gAsal">' + opsi(di.map(function (x) { return [x.id, x.asal_nama + (x.status === 'ganti' ? ' (sekarang ' + x.dokter + ')' : '')]; }), s.id) + '</select><div class="bantu">' + nPasien(s.pasien) + ' di shift ini.</div></div>' +
        '<div class="field" data-f="pengganti_id"><label for="gGanti">Digantikan oleh</label><select class="in" id="gGanti" name="pengganti_id">' + opsi(bisa.map(function (x) { return [x.id, x.nama]; }), ganti, 'Pilih dokter') + '</select><div class="bantu">Dokter yang sudah praktik di jam yang sama tidak ditampilkan.</div></div><div class="field"><label for="gCat">Alasan (boleh dikosongkan)</label><input class="in" id="gCat" name="catatan" maxlength="200"></div><button type="button" class="btn penuh" id="gSimpan">Simpan</button><div class="muted kecil">Langsung berlaku. Halaman pendaftaran dan jadwal pasien ikut dokter pengganti.</div>';
      $('#gShift', f).onchange = function () { gambar(this.value); }; $('#gAsal', f).onchange = function () { gambar(shift, this.value); };
      $('#gSimpan', f).onclick = function () {
        UI.kirim(this, f, function () { return T('praktik.ganti', { id: s.id, pengganti_id: $('#gGanti', f).value, catatan: $('#gCat', f).value }); }).then(function (r) { UI.toast(r.pindah ? r.pindah + ' pasien pindah ke ' + r.dokter + '.' : 'Shift ini sekarang milik ' + r.dokter + '.'); Router.muatUlang(); }).catch(function () { });
      };
    }
    f.tanggal.onchange = muat; muat();
  }
  function formMinta(s, d) {
    var lain = d.dokter.filter(function (x) { return x.id !== s.dokter_id && x.id !== s.asal; });
    UI.sheet({
      judul: 'Minta digantikan', isi: '<form class="tumpuk" onsubmit="return false"><div><b>' + esc(tgl(s.tanggal)) + '</b><div class="muted kecil">' + esc(s.label) + ' · ' + esc(s.jam) + ' · ' + nPasien(s.pasien) + '</div></div><div class="field" data-f="pengganti_id"><label for="mGanti">Digantikan oleh</label><select class="in" id="mGanti" name="pengganti_id">' + opsi(lain.map(function (x) { return [x.id, x.nama]; }), '', 'Pilih dokter') + '</select></div>' +
        '<div class="field"><label for="mAlasan">Alasan (boleh dikosongkan)</label><input class="in" id="mAlasan" name="alasan" maxlength="200"></div><div class="banner abu">' + ik('info') + '<span>Baru berlaku setelah dokter pengganti menekan Saya bisa. Admin dan Owner juga melihat permintaan ini.</span></div></form>',
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Kirim permintaan', ikon: 'send', aksi: function (api, btn) {
        var f = M.ambilForm(api.body); UI.kirim(btn, api.body, function () { return T('praktik.minta', { id: s.id, pengganti_id: f.pengganti_id, alasan: f.alasan, app_url: urlApp() }); }).then(function (r) {
          api.tutup(); UI.toast(r.mode === 'otomatis' ? 'Permintaan terkirim. ' + r.dokter + ' juga dikabari lewat WhatsApp.' : 'Permintaan terkirim ke ' + r.dokter + '.', 'ok', r.url ? { label: 'Kabari WA', fn: function () { bukaWA(r.url); } } : null); Router.muatUlang();
        }).catch(function () { });
      } }]
    });
  }
  function sheetKabar(r) {                                                    // setelah dikembalikan: pasien yang terlanjur dikabari nama pengganti
    UI.sheet({ judul: 'Kabari pasien', isi: '<div class="tumpuk"><div>Pasien ini sudah terlanjur dikabari dokter pengganti. Kabari lagi bahwa dokternya ' + esc(r.dokter) + ' ya.</div>' + r.kabar.map(function (k) { return barisKabar(k, r.otomatis); }).join('') + '</div>', tombol: [{ label: 'Selesai', aksi: 'tutup' }],
      saatBuka: function (b) { b.addEventListener('click', function (e) { var t = e.target.closest('[data-kabari]'); if (t) kabari(t); }); } });
  }
  function kabari(b, aksi) {
    var wa = b.getAttribute('data-wa'); if (b.disabled) return;
    if (wa) bukaWA('https://wa.me/' + wa + '?text=' + encodeURIComponent(b.getAttribute('data-pesan')));      // mode semi: dibuka di dalam klik supaya tidak diblokir peramban
    UI.kirim(b, null, function () { return T(aksi || 'praktik.kabari', { id: b.getAttribute('data-kabari') }); }).then(function (r) { b.outerHTML = '<span class="badge hijau">Sudah dikabari</span>'; if (r.mode === 'otomatis') UI.toast('Kabar masuk antrean WhatsApp.'); }).catch(function () { });
  }

  /* ---------------- Bagian Hari Minggu ---------------- */
  function bagianMinggu(m) {
    var dr = m.peran === 'dokter';
    return '<div class="baris antara pr-bulan"><button class="ib" data-bulan="-1" aria-label="Bulan sebelumnya">' + ik('chevron-left') + '</button><b class="h2">' + BL[+m.bulan.slice(5) - 1] + ' ' + m.bulan.slice(0, 4) + '</b><button class="ib" data-bulan="1" aria-label="Bulan berikutnya">' + ik('chevron-right') + '</button></div>' +
      '<div class="kartu pr-info"><b>1 shift · ' + esc(m.jam) + '</b><div class="kecil">Dokter siapa saja boleh mengisi Minggu yang mana saja, tanpa batas jumlah. Satu Minggu diisi satu dokter, siapa cepat dia dapat.</div></div>' +
      (m.items.length ? '<div class="pr-grid">' + m.items.map(function (x) {
        var boleh = dr ? !x.mulai : m.peran === 'owner' || !x.lewat, ket = x.libur ? 'Klinik libur: ' + x.libur : !x.id ? 'Belum ada dokter' : (x.saya ? 'Kamu' : x.dokter) + (x.asal ? ', menggantikan ' + x.asal : '') + (x.pasien ? ' · ' + x.pasien + ' pasien' : '');
        var kanan = x.libur ? '<span class="badge merah">Libur</span>' : !x.id ? (boleh ? '<button class="btn kecil" data-ambil="' + x.tanggal + '">' + (dr ? 'Ambil' : 'Isi') + '</button>' : '<span class="muted kecil">Lewat</span>')
          : '<span class="badge ' + (x.saya ? 'hijau' : '') + '">' + (x.saya ? 'Pilihanmu' : 'Terisi') + '</span>' + (boleh && !x.asal && (x.milik_saya || !dr) ? '<button class="btn teks kecil" data-lepas="' + x.tanggal + '">' + (dr ? 'Batal' : 'Kosongkan') + '</button>' : '');
        return '<section class="kartu pr-minggu"><div class="baris antara"><div style="min-width:0"><b class="pr-tgl">' + esc(tgl(x.tanggal, true)) + '</b><div class="muted kecil">' + esc(ket) + '</div></div><div class="baris">' + kanan + '</div></div>' + (x.lain && !x.lewat && !x.libur ? '<a class="kecil pr-lain" href="#/jadwal?tgl=' + x.tanggal + '">' + ik('triangle-alert', 'k') + x.lain + ' pasien hari itu masih atas nama dokter lain. Cek di Jadwal.</a>' : '') + '</section>';
      }).join('') + '</div>' : '<div class="kartu">' + X.kosong('calendar', 'Jadwal Minggu belum berlaku di bulan ini.') + '</div>') +
      '<div class="muted kecil">Minggu yang belum ada dokternya tidak bisa dipilih pasien di halaman pendaftaran.' + (dr ? ' Kalau berhalangan dan sudah ada pasien, cari pengganti di bagian Ganti dokter.' : '') + '</div>';
  }
  function formMinggu(t, m) {
    UI.sheet({
      judul: 'Dokter hari Minggu', isi: '<form class="tumpuk" onsubmit="return false"><div><b>' + esc(tgl(t)) + '</b><div class="muted kecil">' + esc(m.jam) + '</div></div><div class="field" data-f="dokter_id"><label for="mgD">Dokter</label><select class="in" id="mgD" name="dokter_id">' + opsi(m.dokter.map(function (x) { return [x.id, x.nama]; }), '', 'Pilih dokter') + '</select></div></form>',
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan', ikon: 'check', aksi: function (api, btn) { var f = M.ambilForm(api.body); UI.kirim(btn, api.body, function () { return T('praktik.mingguAmbil', { tanggal: t, dokter_id: f.dokter_id }); }).then(function (r) { api.tutup(); UI.toast(r.dokter + ' mengisi ' + tgl(t, true) + '.'); Router.muatUlang(); }).catch(function () { }); } }]
    });
  }

  /* ---------------- Bagian Hari libur (v2.9.0) ---------------- */
  function rentangTgl(a, b) { return a === b ? tgl(a) : tgl(a, true) + ' sampai ' + tgl(b); }
  function bagianLibur(d) {
    var dr = d.peran === 'dokter';
    var form = dr ? '' : '<section class="kartu"><form id="fLibur" class="tumpuk" onsubmit="return false"><h2 class="h2">Liburkan klinik</h2><div class="field" data-f="dari"><label for="lDari">Dari tanggal</label><input class="in" type="date" id="lDari" name="dari" min="' + esc(d.min) + '"></div><div class="field" data-f="sampai"><label for="lSampai">Sampai tanggal</label><input class="in" type="date" id="lSampai" name="sampai" min="' + esc(d.min) + '"></div>' +
      '<div class="field" data-f="keterangan"><label for="lKet">Keterangan (dilihat pasien)</label><input class="in" id="lKet" name="keterangan" maxlength="80" placeholder="Contoh: Libur Tahun Baru"></div><div id="lCek"></div><button type="button" class="btn penuh" id="lSimpan">Liburkan</button><div class="muted kecil">Pasien tidak bisa memilih tanggal ini, jadwal baru ditolak, dan GF tidak dihitung. Pasien yang sudah terdaftar tidak dibatalkan otomatis.</div></form></section>';
    var kartu = d.items.map(function (g, i) {
      return '<section class="kartu tumpuk s" data-libur="' + i + '"><div class="baris antara wrap"><b class="pr-tgl">' + esc(rentangTgl(g.dari, g.sampai)) + '</b><span class="badge merah">Libur</span></div><div class="muted kecil">' + esc(g.ket) + ' · GF tidak dihitung</div>' +
        (g.kabar.length ? '<div class="tumpuk s"><b class="kecil">' + g.kabar.length + ' pasien sudah terdaftar</b>' + g.kabar.map(function (k) { return barisKabar(Object.assign({}, k, { pasien: k.pasien + (g.dari !== g.sampai ? ' · ' + tgl(k.tanggal, true) : '') + (k.menunggu ? ' · belum dikonfirmasi' : '') }), d.otomatis); }).join('') + '<div class="muted kecil">Setelah dikabari, pindahkan jadwalnya di <a href="#/jadwal?tgl=' + esc(g.kabar[0].tanggal) + '">Jadwal</a>. Reservasi yang belum dikonfirmasi ditolak di <a href="#/reservasi">Reservasi</a>.</div></div>' : dr ? '' : '<div class="muted kecil">Tidak ada pasien di tanggal ini.</div>') +
        (dr || (d.peran === 'admin' && g.dari < d.hari_ini) ? '' : '<button class="btn teks kecil" data-libur-batal="' + i + '" style="align-self:flex-start">Batalkan libur</button>') + '</section>';
    }).join('') || '<section class="kartu">' + X.kosong('calendar-check', 'Belum ada tanggal libur.') + '</section>';
    return dr ? '<div class="pr-grid">' + kartu + '</div>' : '<div class="pr-grid">' + form + '<div class="tumpuk">' + kartu + '</div></div>';
  }
  function pasangLibur(ctx) {
    var f = $('#fLibur', ctx.el), urut = 0; if (!f) return;
    var cek = function () {
      var a = f.dari.value, no = ++urut, w = $('#lCek', f); f.sampai.min = a || f.dari.min; if (a && (!f.sampai.value || f.sampai.value < a)) f.sampai.value = a; if (!a) { w.innerHTML = ''; return; }
      Q('praktik.liburCek', { dari: a, sampai: f.sampai.value }, { ttl: 3000 }).then(function (r) {
        if (no !== urut) return; var t = [r.pasien ? r.pasien + ' pasien sudah terdaftar di tanggal ini. Setelah diliburkan, kabari mereka lewat tombol.' : '', r.dilayani ? r.dilayani + ' pasien sudah dilayani di tanggal ini. Jasa dokternya tetap dihitung, tetapi GF-nya tidak.' : ''].filter(Boolean);
        w.innerHTML = t.map(function (x) { return '<div class="banner kuning">' + ik('info') + '<span>' + esc(x) + '</span></div>'; }).join('');
      }).catch(function (e) { if (no === urut) w.innerHTML = '<div class="banner merah">' + ik('info') + '<span>' + esc(e.message) + '</span></div>'; });
    };
    f.dari.onchange = f.sampai.onchange = cek;
    $('#lSimpan', f).onclick = function () {
      var v = { dari: f.dari.value, sampai: f.sampai.value, keterangan: f.keterangan.value };
      UI.kirim(this, f, function () { return T('praktik.liburSimpan', v); }).then(function (r) { UI.toast('Klinik libur ' + rentangTgl(v.dari, v.sampai) + '.' + (r.pasien ? ' ' + r.pasien + ' pasien perlu dikabari.' : '')); f.reset(); Router.muatUlang(); }).catch(function () { });
    };
  }

  /* ---------------- Halaman ---------------- */
  Router.daftar('praktik', {
    judul: 'Dokter Praktik',
    muat: function (q) { var h = st(), b = (q && q.b) || h.tab; return b === 'libur' ? [['praktik.libur', {}]] : b === 'minggu' ? [['praktik.minggu', { bulan: h.bulan }]] : [['praktik.data', {}]]; },
    render: function (ctx) {
      var h = st(); if (ctx.q.b && !ctx.diam) { h.tab = ctx.q.b === 'minggu' || ctx.q.b === 'libur' ? ctx.q.b : 'ganti'; }
      var mg = h.tab === 'minggu', lb = h.tab === 'libur';
      return (lb ? Q('praktik.libur', {}) : mg ? Q('praktik.minggu', { bulan: h.bulan }) : Q('praktik.data', {})).then(function (d) {
        if (ctx.basi()) return;
        if (ctx.diam && !mg && d.peran !== 'dokter' && $('#fGanti', ctx.el) && ($('#gGanti', ctx.el) || {}).value) return;      // formulir sedang diisi: jangan digambar ulang oleh penyegaran latar
        if (ctx.diam && lb && $('#fLibur', ctx.el) && ($('#lDari', ctx.el).value || $('#lKet', ctx.el).value)) return;
        var dr = d.peran === 'dokter';
        ctx.el.innerHTML = '<div class="hal-head"><div><div class="h1">' + (dr ? 'Jadwal Praktik Saya' : 'Dokter Praktik') + '</div><div class="sub">' + (lb ? 'Tanggal klinik tutup' : mg ? 'Dokter yang mengisi hari Minggu' : dr ? 'Cari pengganti kalau berhalangan di satu tanggal' : 'Ganti dokter untuk satu tanggal dan shift') + '</div></div>' +
          '<div class="seg" role="tablist"><button data-bagian="ganti" role="tab" class="' + (mg || lb ? '' : 'aktif') + '">Ganti dokter</button><button data-bagian="minggu" role="tab" class="' + (mg ? 'aktif' : '') + '">Hari Minggu</button><button data-bagian="libur" role="tab" class="' + (lb ? 'aktif' : '') + '">Hari libur</button></div></div><div class="tumpuk pr-isi">' + (lb ? bagianLibur(d) : mg ? bagianMinggu(d) : dr ? bagianDokter(d, h) : bagianAdmin(d)) + '</div>';
        if (lb) pasangLibur(ctx);
        else if (!mg) { if (Sesi.boot && Sesi.boot.badge) Sesi.boot.badge.praktik = d.minta.length; Praktik.tanda(); if (!dr) pasangForm(ctx, d); }
        ctx.on('click', '[data-bagian]', function (e, b) { h.tab = b.getAttribute('data-bagian'); Router.tampilkan(true); });
        ctx.on('click', '[data-lagi]', function () { h.tampil += 12; Router.tampilkan(true); });
        ctx.on('click', '[data-cari-ganti]', function (e, b) { var s = d.shift.filter(function (x) { return x.id === b.getAttribute('data-cari-ganti'); })[0]; if (s) formMinta(s, d); });
        ctx.on('click', '[data-jawab]', function (e, b) {
          var bisa = b.getAttribute('data-jawab') === 'bisa';
          UI.kirim(b, null, function () { return T('praktik.jawab', { id: b.getAttribute('data-id'), bisa: bisa }); }).then(function (r) { UI.toast(!bisa ? 'Baik, jawabanmu sudah dicatat.' : 'Terima kasih! Shift itu sekarang milikmu' + (r.pindah ? ', ' + r.pindah + ' pasien ikut pindah.' : '.')); Router.muatUlang(); }).catch(function () { });
        });
        ctx.on('click', '[data-batal-minta]', function (e, b) { UI.kirim(b, null, function () { return T('praktik.batalMinta', { id: b.getAttribute('data-batal-minta') }); }).then(function () { UI.toast('Permintaan dibatalkan.'); Router.muatUlang(); }).catch(function () { }); });
        ctx.on('click', '[data-kabari]', function (e, b) { kabari(b, lb ? 'praktik.liburKabari' : ''); });
        ctx.on('click', '[data-kembali]', function (e, b) {
          var g = d.ganti.filter(function (x) { return x.id === b.getAttribute('data-kembali'); })[0]; if (!g) return;
          UI.konfirmasi({ judul: 'Kembalikan ke ' + g.asal_nama + '?', pesan: 'Shift dan pasien ' + esc(tgl(g.tanggal)) + ' kembali ke ' + esc(g.asal_nama) + '. GF dan jasa shift itu juga kembali.', ok: 'Kembalikan' }).then(function (y) {
            if (!y) return; T('praktik.ganti', { id: g.id, kembali: true }).then(function (r) { UI.toast('Shift kembali ke ' + r.dokter + '.'); Router.muatUlang(); if (r.kabar.length) sheetKabar(r); }).catch(UI.galat);
          });
        });
        ctx.on('click', '[data-libur-batal]', function (e, b) {
          var g = d.items[+b.getAttribute('data-libur-batal')]; if (!g) return;
          UI.konfirmasi({ judul: 'Batalkan libur?', pesan: esc(rentangTgl(g.dari, g.sampai)) + ' buka lagi untuk pendaftaran sesuai jadwal dokter, dan GF dihitung lagi.', ok: 'Batalkan libur' }).then(function (y) {
            if (!y) return; T('praktik.liburBatal', { dari: g.dari, sampai: g.sampai }).then(function (r) {
              UI.toast('Libur dibatalkan.'); Router.muatUlang();
              if (r.terlanjur.length) UI.sheet({ judul: 'Hubungi lagi pasien ini', isi: '<div class="tumpuk"><div>Pasien ini sudah terlanjur dikabari bahwa klinik libur. Kabari lagi lewat WhatsApp ya.</div><div class="list-sederhana">' + r.terlanjur.map(function (k) { return '<div><span class="grow">' + esc(k.pasien) + '</span><b>' + esc(tgl(k.tanggal, true)) + ', ' + esc(k.jam) + '</b></div>'; }).join('') + '</div></div>', tombol: [{ label: 'Selesai', aksi: 'tutup' }] });
            }).catch(UI.galat);
          });
        });
        ctx.on('click', '[data-bulan]', function (e, b) { h.bulan = geser(d.bulan, +b.getAttribute('data-bulan')); Router.tampilkan(true); });
        ctx.on('click', '[data-ambil]', function (e, b) {
          var t = b.getAttribute('data-ambil'); if (!dr) return formMinggu(t, d);
          UI.kirim(b, null, function () { return T('praktik.mingguAmbil', { tanggal: t }); }).then(function () { UI.toast(tgl(t, true) + ' jadi milikmu.'); Router.muatUlang(); }).catch(function (e2) { if (e2 && e2.code === 'SUDAH_DIISI') Router.muatUlang(); });
        });
        ctx.on('click', '[data-lepas]', function (e, b) {
          var t = b.getAttribute('data-lepas'); UI.konfirmasi({ judul: dr ? 'Batalkan pilihan ini?' : 'Kosongkan hari Minggu ini?', pesan: esc(tgl(t)) + ' akan terbuka lagi untuk dokter lain.', ok: dr ? 'Batalkan' : 'Kosongkan' }).then(function (y) { if (y) T('praktik.mingguLepas', { tanggal: t }).then(function () { UI.toast('Hari Minggu itu terbuka lagi.'); Router.muatUlang(); }).catch(UI.galat); });
        });
      });
    }
  });
  /* Penanda jumlah permintaan di tab Dokter Praktik */
  W.Praktik = { tanda: function () {
    var n = (Sesi.boot && Sesi.boot.badge && Sesi.boot.badge.praktik) || 0;
    M.$$('.tab-induk a[data-id="praktik"]').forEach(function (a) { var x = $('.jml-ib', a); if (x) x.remove(); if (n) a.insertAdjacentHTML('beforeend', '<span class="jml-ib">' + n + '</span>'); });
  } };
})(window);
