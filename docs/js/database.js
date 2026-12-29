/* =====================================================================
 * MILLE DCMS — INTEGRASI → DATABASE (v2.4.0, khusus Owner)
 * Pindah database Spreadsheet ↔ Supabase tanpa kehilangan data, salinan
 * otomatis ke Spreadsheet, dan pengingat sebelum Supabase paket gratis dijeda.
 * Semua kerja berat ada di server (backend/Supabase.gs); layar ini hanya
 * memanggilnya satu tabel per permintaan supaya tidak kena batas waktu.
 * ===================================================================== */
(function (W) {
  'use strict';
  var M = W.MD, $ = M.$, esc = M.esc, ik = M.ik;
  var LAMA = { batasMs: 200000 }, sibuk = false;
  aksiBaca('db.status');

  function waktu(s) { s = String(s || ''); return s ? s.slice(8, 10) + '-' + s.slice(5, 7) + '-' + s.slice(0, 4) + ' ' + s.slice(11, 16).replace(':', '.') : ''; }
  function gagal(e) { return e && e.message || 'Gagal menghubungi server.'; }

  function tab(el, d, ctx) {
    el.innerHTML = '<div class="kartu"><div class="sk" style="height:90px"></div></div>';
    return T('db.status', { cek: true }, { diam: true }).then(function (s) { if (!ctx.basi()) gambar(el, s, ctx); })
      .catch(function (e) { if (!ctx.basi()) el.innerHTML = '<div class="banner merah">' + ik('triangle-alert') + '<span>' + esc(gagal(e)) + '</span></div>'; });
  }

  function gambar(el, s, ctx) {
    var sb = s.mode === 'supabase', ok = s.sambung && s.sambung.ok, i = s.ingat, html = '';
    /* 1. Database yang sedang dipakai */
    html += '<section class="kartu tumpuk"><div class="db-kini"><span class="ig-ikon">' + ik('database') + '</span><div class="grow"><div class="muted kecil">Database yang sedang dipakai</div><b style="font-size:18px">' + (sb ? 'Supabase' : 'Google Spreadsheet') + '</b>' + (s.pindah_pada ? '<div class="muted kecil">Sejak ' + waktu(s.pindah_pada) + '</div>' : '') + '</div>' +
      '<a class="btn ghost kecil" href="' + esc(s.sheet_url) + '" target="_blank" rel="noopener">' + ik('external-link', 'k') + 'Buka Spreadsheet</a>' + (sb && ok ? '<button class="btn" data-pindah="sheets">' + ik('rotate-ccw', 'k') + 'Kembali ke Spreadsheet</button>' : '') + '</div>' +
      '<div id="dbProses" aria-live="polite"></div>';
    if (sb) {
      html += ok ? '<div class="muted kecil">' + s.sambung.baris.toLocaleString('id-ID') + ' baris, ' + String(s.sambung.ukuran_mb).replace('.', ',') + ' MB dari batas 500 MB paket gratis.</div>'
        : '<div class="banner merah">' + ik('triangle-alert') + '<span>' + esc(s.sambung ? s.sambung.pesan : 'Sambungan belum diperiksa.') + ' <a href="https://supabase.com/dashboard" target="_blank" rel="noopener" style="font-weight:700;color:inherit;text-decoration:underline">Buka dashboard Supabase</a></span></div>' +
          '<div class="baris wrap"><button class="btn ghost" data-cek>' + ik('refresh-cw', 'k') + 'Periksa lagi</button><button class="btn bahaya" data-darurat>' + ik('rotate-ccw', 'k') + 'Kembali ke Spreadsheet sekarang</button></div>';
      html += '<div class="banner ' + (s.cermin.galat ? 'kuning' : 'biru') + '">' + ik(s.cermin.galat ? 'triangle-alert' : 'info') + '<span>' + (s.cermin.galat ? 'Salinan ke Spreadsheet tertunda: ' + esc(s.cermin.galat) : 'Setiap 5 menit data disalin ke Spreadsheet' + (s.cermin.waktu ? ', terakhir ' + waktu(s.cermin.waktu) : '') + '.') + ' Jangan mengedit Spreadsheet selama memakai Supabase, karena isinya akan ditimpa.</span>' + (ok ? '<button class="btn ghost kecil" data-cermin>Salin sekarang</button>' : '') + '</div>';
    }
    if (s.pemicu === false) html += '<div class="banner kuning">' + ik('triangle-alert') + '<span>Pemicu otomatis belum terpasang, jadi salinan dan pengingat belum berjalan.</span><button class="btn kecil" data-pemicu>Pasang sekarang</button></div>';
    html += '</section>';

    /* 2. Langkah pindah ke Supabase */
    if (!sb) {
      html += '<section class="kartu tumpuk" id="dbForm"><div class="kartu-head"><h2>Pindah ke Supabase</h2><span class="badge ' + (ok ? 'hijau' : 'kuning') + '">' + (ok ? 'Siap pindah' : s.siap ? 'Tabel belum siap' : 'Belum tersambung') + '</span></div>' +
        '<ol class="ig-langkah"><li><span>Buat proyek baru di <a href="https://supabase.com/dashboard" target="_blank" rel="noopener">dashboard Supabase</a>. Paket Free cukup, region Singapore.</span></li>' +
        '<li><div class="grow tumpuk s" style="min-width:0"><span>Di proyek itu tekan <b>Connect</b>, lalu tempel <b>Project URL</b> dan <b>Publishable key</b> di sini.</span>' +
          '<div class="field"><label for="dbUrl">Project URL</label><input class="in" id="dbUrl" name="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://xxxx.supabase.co" value="' + esc(s.url) + '"></div>' +
          '<div class="field"><label for="dbKey">Publishable key</label><input class="in" id="dbKey" name="key" autocomplete="off" spellcheck="false" placeholder="' + esc(s.key_samar ? s.key_samar + ' (isi untuk mengganti)' : 'sb_publishable_…') + '"></div>' +
          '<div><button class="btn" data-hubung>' + ik('plug', 'k') + 'Simpan sambungan</button></div></div></li>' +
        '<li><div class="grow tumpuk s" style="min-width:0"><span>Salin SQL, buka <b>SQL Editor</b> di Supabase, tempel, lalu tekan <b>Run</b>. Cukup sekali dan aman diulang.</span><div class="baris wrap"><button class="btn ghost" data-sql' + (s.siap ? '' : ' disabled') + '>' + ik('copy', 'k') + 'Salin SQL</button>' + (s.siap ? '<a class="btn ghost" target="_blank" rel="noopener" href="https://supabase.com/dashboard/project/' + esc(s.url.replace(/^https:\/\/|\.supabase\.co$/g, '')) + '/sql/new">' + ik('external-link', 'k') + 'Buka SQL Editor</a>' : '') + '</div><div id="dbSql"></div></div></li>' +
        '<li><div class="grow tumpuk s" style="min-width:0"><span>Periksa sambungan. Tabel dibuat otomatis.</span><div><button class="btn ghost" data-uji' + (s.siap ? '' : ' disabled') + '>' + ik('refresh-cw', 'k') + 'Periksa sambungan</button></div>' +
          (s.sambung ? ok ? '<div class="banner hijau">' + ik('check') + '<span>Tersambung. ' + s.sambung.tabel + ' tabel siap.</span></div>' : '<div class="banner kuning">' + ik('info') + '<span>' + esc(s.sambung.pesan) + '</span></div>' : '') + '</div></li>' +
        '<li><div class="grow tumpuk s" style="min-width:0"><span>Pindahkan semua data. Isi tiap tabel dicocokkan dulu, baru database diganti. Data di Spreadsheet tidak dihapus.</span><div><button class="btn" data-pindah="supabase"' + (ok && s.sambung.tabel >= s.tabel.length ? '' : ' disabled') + '>' + ik('database', 'k') + 'Pindahkan ke Supabase</button></div></div></li></ol></section>';
    }

    /* 3. Pengingat */
    var pilih = function (nama, a, z, v, f) { var o = ''; for (var n = a; n <= z; n++) o += '<option value="' + n + '"' + (n === v ? ' selected' : '') + '>' + f(n) + '</option>'; return '<select class="in" id="dbi_' + nama + '" name="' + nama + '">' + o + '</select>'; };
    html += '<section class="kartu tumpuk" id="dbIngat"><div class="kartu-head"><h2>' + ik('bell') + ' Pengingat Supabase</h2><span class="badge ' + (sb && i.aktif && (i.email || i.wa) ? 'hijau' : 'kuning') + '">' + (!i.aktif ? 'Mati' : !i.email && !i.wa ? 'Belum ada tujuan' : sb ? 'Aktif' : 'Mulai saat memakai Supabase') + '</span></div>' +
      '<div class="muted">Paket gratis Supabase menjeda proyek yang sepi selama 7 hari. Bila tidak ada data yang ditambah atau diubah, Anda mendapat satu pesan sebelum batas itu.</div>' +
      '<div class="form-grid"><div class="field"><label for="dbi_hari">Ingatkan setelah</label>' + pilih('hari', 2, 6, i.hari, function (n) { return n + ' hari tanpa perubahan'; }) + '</div><div class="field"><label for="dbi_jam">Jam kirim</label>' + pilih('jam', 6, 20, i.jam, function (n) { return ('0' + n).slice(-2) + '.00 WIB'; }) + '</div>' +
      '<div class="field"><label for="dbi_email">Email</label><input class="in" id="dbi_email" name="email" type="email" autocomplete="off" placeholder="nama@gmail.com" value="' + esc(i.email) + '"></div><div class="field"><label for="dbi_wa">WhatsApp (butuh token Fonnte)</label><input class="in" id="dbi_wa" name="wa" inputmode="tel" autocomplete="off" placeholder="0812…" value="' + esc(i.wa) + '"></div></div>' +
      '<label class="baris" style="min-height:44px;gap:10px;cursor:pointer"><input type="checkbox" name="aktif" style="width:20px;height:20px;accent-color:var(--primary)"' + (i.aktif ? ' checked' : '') + '> Pengingat aktif</label>' +
      '<div class="baris wrap"><button class="btn" data-ingat>' + ik('check', 'k') + 'Simpan pengingat</button><button class="btn ghost" data-ingat-uji>' + ik('send', 'k') + 'Kirim pesan tes</button></div></section>';
    el.innerHTML = '<div class="tumpuk">' + html + '</div>';

    var ulang = function (r) { gambar(el, r, ctx); };
    var isian = function () { var f = M.ambilForm($('#dbIngat', el)); f.hari = +f.hari; f.jam = +f.jam; return f; };
    el.onclick = function (e) {
      var b = e.target.closest('button'); if (!b || sibuk || b.disabled) return;
      var ada = function (a) { return b.hasAttribute('data-' + a); };
      if (ada('hubung')) UI.kirim(b, $('#dbForm', el), function () { return T('db.hubungkan', { url: $('#dbUrl', el).value.trim(), key: $('#dbKey', el).value.trim() }); }).then(function (r) { UI.toast('Sambungan disimpan. Lanjutkan dengan menyalin SQL.'); ulang(r); }).catch(function () { });
      else if (ada('sql')) UI.kirim(b, null, function () { return T('db.sql', {}); }).then(function (r) {
        var tampil = function (pesan) { $('#dbSql', el).innerHTML = '<div class="muted kecil" style="margin-bottom:6px">' + pesan + '</div><textarea class="in db-sql" readonly aria-label="SQL untuk Supabase">' + esc(r.sql) + '</textarea>'; };
        var janji = navigator.clipboard && navigator.clipboard.writeText(r.sql);
        (janji || Promise.reject()).then(function () { UI.toast('SQL disalin. Tempel di SQL Editor Supabase.'); tampil('SQL sudah disalin.'); }, function () { tampil('Salin semua teks ini.'); $('#dbSql textarea', el).select(); });
      }).catch(function () { });
      else if (ada('uji')) UI.kirim(b, null, function () { return T('db.uji', {}, LAMA); }).then(ulang).catch(function () { });
      else if (ada('cek')) UI.kirim(b, null, function () { return T('db.status', { cek: true }); }).then(ulang).catch(function () { });
      else if (ada('cermin')) UI.kirim(b, null, function () { return T('db.cermin', {}, LAMA); }).then(function () { UI.toast('Spreadsheet sudah sama dengan Supabase.'); return tab(el, null, ctx); }).catch(function () { });
      else if (ada('pemicu')) UI.kirim(b, null, function () { return T('db.pemicu', {}, LAMA); }).then(function () { UI.toast('Pemicu otomatis terpasang.'); return tab(el, null, ctx); }).catch(function () { });
      else if (ada('ingat')) UI.kirim(b, $('#dbIngat', el), function () { return T('db.ingat', isian()); }).then(function (r) { s.ingat = r; UI.toast('Pengingat disimpan.'); ulang(s); }).catch(function () { });
      else if (ada('ingat-uji')) UI.kirim(b, $('#dbIngat', el), function () { return T('db.ingat', isian()).then(function (r) { s.ingat = r; return T('db.ingatUji', {}, LAMA); }); }).then(function (r) { UI.toast(r.pesan); }).catch(function () { });
      else if (ada('pindah')) pindah(b.getAttribute('data-pindah'), el, s, ctx);
      else if (ada('darurat')) UI.konfirmasi({ judul: 'Kembali memakai salinan terakhir?', pesan: 'Supabase tidak bisa dihubungi, jadi aplikasi memakai salinan di Spreadsheet' + (s.cermin.waktu ? ' per <b>' + waktu(s.cermin.waktu) + '</b>' : '') + '. Data yang masuk setelah waktu itu tetap ada di Supabase, tetapi tidak ikut.', ok: 'Kembali ke Spreadsheet', bahaya: true }).then(function (y) {
        if (y) UI.kirim(b, null, function () { return T('db.pindah', { tujuan: 'sheets', paksa: true }, LAMA); }).then(function (r) { UI.toast('Aplikasi kembali memakai Spreadsheet.'); ulang(r); }).catch(function () { });
      });
    };
  }

  /** Salin satu per satu tabel, lalu tukar database. Bila gagal di tengah jalan, database lama tetap dipakai. */
  function pindah(tujuan, el, s, ctx) {
    var ke = tujuan === 'supabase' ? 'Supabase' : 'Spreadsheet';
    UI.konfirmasi({ judul: tujuan === 'supabase' ? 'Pindahkan ke Supabase?' : 'Kembali ke Spreadsheet?', pesan: 'Semua data disalin ke ' + ke + ' dan dicocokkan. Lakukan saat klinik sepi, dan biarkan layar ini terbuka sampai selesai. ' + (tujuan === 'supabase' ? 'Data di Spreadsheet tidak dihapus.' : 'Data yang masuk selama memakai Supabase ikut dibawa.'), ok: 'Mulai' }).then(function (y) {
      if (!y) return;
      var n = 0, kotak = $('#dbProses', el), susut = false; sibuk = true;
      var maju = function (t) { kotak.innerHTML = '<div class="tumpuk s"><div class="db-bar"><i style="width:' + Math.round(n / (s.tabel.length + 1) * 100) + '%"></i></div><div class="muted kecil">' + esc(t) + '</div></div>'; };
      var tanyaSusut = function (e) {
        if (e.code !== 'DB_SUSUT' || susut) throw e;
        return UI.konfirmasi({ judul: 'Jumlah data jauh berkurang', pesan: esc(e.message) + ' Lanjutkan hanya bila data itu memang sengaja dihapus.', ok: 'Tetap lanjutkan', bahaya: true }).then(function (ya) { if (!ya) throw e; susut = true; });
      };
      var satu = function () {
        if (n >= s.tabel.length) { maju('Mencocokkan semua isi, lalu mengganti database…'); return T('db.pindah', { tujuan: tujuan, terimaSusut: susut }, LAMA); }
        maju('Menyalin ' + s.tabel[n].replace(/_/g, ' ') + ' (' + (n + 1) + ' dari ' + s.tabel.length + ')');
        return T('db.salin', { tabel: s.tabel[n], tujuan: tujuan, terimaSusut: susut }, LAMA).then(function () { n++; }, tanyaSusut).then(satu);
      };
      satu().then(function () { sibuk = false; UI.toast('Selesai. Aplikasi sekarang memakai ' + ke + '.'); if (!ctx.basi()) return tab(el, null, ctx); })
        .catch(function (e) { sibuk = false; if ($('#dbProses')) kotak.innerHTML = '<div class="banner merah">' + ik('triangle-alert') + '<span>Belum dipindahkan. ' + esc(gagal(e)) + ' Aplikasi tetap memakai database yang lama.</span></div>'; else UI.galat(e); });
    });
  }

  /* ---------- Mode Demo: simulasi di peramban, tanpa sambungan ---------- */
  function pasangDemo() {
    if (!W.CC || !CC.A || CC.A['db.status']) return;
    var O = ['owner'], P = function (k) { return CC.env.prop('demo_db_' + k); }, S = function (k, v) { CC.env.setProp('demo_db_' + k, v); };
    var stat = function () {
      var t = Object.keys(CC.SKEMA), n = 0; t.forEach(function (x) { n += CC.env.db.all(x).length; });
      return { mode: P('mode') || 'sheets', url: P('url'), key_samar: CC.env.samarkan(P('key')), siap: !!P('url'), sheet_url: 'https://docs.google.com/spreadsheets/', tabel: t, cermin: { waktu: P('mode') === 'supabase' ? CC.env.nowStr() : '', galat: '' }, pindah_pada: P('pada'), pemicu: true, ingat: CC.ingatDb(), terakhir_ubah: '', sambung: P('uji') ? { ok: true, baris: n, tabel: t.length, ukuran_mb: 1.2 } : P('url') ? { ok: false, kode: 'DB_BELUM', pesan: 'SQL persiapan belum dijalankan di Supabase.' } : null };
    };
    var A = function (n, fn) { CC.A[n] = { roles: O, tulis: n !== 'db.status', fn: fn }; };
    A('db.status', stat);
    A('db.sql', function () { return { sql: '-- Mode Demo: SQL asli dibuat oleh backend Apps Script.' }; });
    A('db.hubungkan', function (c, d) { if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(d.url)) { var e = new Error('Periksa kembali isian yang ditandai.'); e.code = 'VALIDATION'; e.fields = { url: 'Bentuknya https://xxxx.supabase.co' }; throw e; } S('url', d.url); if (d.key) S('key', d.key); return stat(); });
    A('db.uji', function () { S('uji', '1'); return stat(); });
    A('db.salin', function (c, d) { return { tabel: d.tabel, baris: CC.env.db.all(d.tabel).length }; });
    A('db.pindah', function (c, d) { S('mode', d.tujuan); S('pada', CC.env.nowStr()); return stat(); });
    A('db.cermin', stat); A('db.pemicu', stat);
    A('db.ingatUji', function () { return { ok: true, pesan: 'Mode Demo: pesan tes tidak benar-benar dikirim.' }; });
  }
  pasangDemo();
  W.Database = { tab: tab };
})(window);
