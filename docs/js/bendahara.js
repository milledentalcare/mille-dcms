/* =====================================================================
 * MILLE DCMS v1.8.0 (+v1.9.0 pemasukan lain) — MODUL BENDAHARA (hanya Owner & Bendahara; dijaga juga di server)
 *  - Ringkasan bulanan: pendapatan (pembayaran pasien), pengeluaran, gaji staf, jasa dokter, laba
 *  - Pemasukan lain (selain pasien) & pengeluaran dengan kategori bebas (satu-satunya tempat mencatat, v1.9.0)
 *  - Pengeluaran dengan kategori bebas (saran dari Master Data → Kategori Pengeluaran)
 *  - v2.7.0 (F24): gaji Belum/Sudah dibayar; jasa dokter per dokter, per shift (GF, dokter pengganti), biaya lab; rincian dikirim ke dokter
 *    sebelum dibayar; aturan jasa (persen, BHP, pakai lab, GF); halaman dokter "Jasa Saya". Semua angka dihitung server.
 * ===================================================================== */
(function (W) {
  'use strict';
  var M = W.MD, X = W.MDX, $ = M.$, $$ = M.$$, esc = M.esc, ik = M.ik, F = M.F;
  aksiBaca('bdh.ringkas bdh.fee bdh.gaji bdh.pengeluaran bdh.pemasukan bdh.aturan bdh.shift bdh.lab jasa.saya');

  var TABS = [['ringkas', 'Ringkasan'], ['pemasukan', 'Pemasukan lain'], ['pengeluaran', 'Pengeluaran'], ['gaji', 'Gaji staf'], ['fee', 'Jasa dokter'], ['aturan', 'Aturan jasa']];
  var AKSI = { ringkas: 'bdh.ringkas', pemasukan: 'bdh.pemasukan', pengeluaran: 'bdh.pengeluaran', gaji: 'bdh.gaji', fee: 'bdh.fee', aturan: 'bdh.aturan' };
  var SUB = { rinci: 'bdh.fee', shift: 'bdh.shift', lab: 'bdh.lab' };
  function aksiTab(h) { return h.tab === 'fee' ? SUB[h.sub] || SUB.rinci : AKSI[h.tab] || AKSI.ringkas; }
  function n0(n) { return Math.round(Number(n) || 0).toLocaleString('id-ID'); }
  function strip(n) { return n ? n0(n) : '-'; }
  function namaDepan(n) { return String(n || '').split(' ').slice(0, 2).join(' '); }
  var CARA = ['Transfer', 'Tunai'];
  function chips(daftar, aktif, attr) { return '<div class="chips">' + daftar.map(function (c) { return '<button class="chip ' + (aktif === c[0] ? 'aktif' : '') + '" ' + attr + '="' + esc(c[0]) + '">' + esc(c[1]) + '</button>'; }).join('') + '</div>'; }
  function bulanIni() { return F.hariIni().slice(0, 7); }
  function geser(per, n) { var y = +per.slice(0, 4), m = +per.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + ('0' + (m + 1)).slice(-2); }
  function angka(v) { return Math.round(Number(String(v == null ? '' : v).replace(/[^\d]/g, '')) || 0); }
  function inUang(nama, nilai, label) { return '<input class="in num" type="text" inputmode="numeric" name="' + nama + '" value="' + (nilai ? Math.round(nilai).toLocaleString('id-ID') : '') + '" placeholder="0"' + (label ? ' aria-label="' + esc(label) + '"' : '') + '>'; }
  function rapikanUang(el) { el.addEventListener('input', function (e) { var i = e.target; if (!i.classList || !i.classList.contains('num')) return; var n = angka(i.value); i.value = n || (i.classList.contains('bdh-lab') && /0/.test(i.value)) ? n.toLocaleString('id-ID') : ''; }); }      // biaya lab 0 = memang tidak ada
  function kotak(label, nilai, kls, ket) { return '<div class="kartu bdh-kotak ' + (kls || '') + '"><span class="muted kecil">' + esc(label) + '</span><b>' + esc(F.rp(nilai)) + '</b>' + (ket ? '<span class="muted kecil">' + ket + '</span>' : '') + '</div>'; }
  function daftarNilai(obj, kosong) {
    var k = Object.keys(obj || {}).sort(function (a, b) { return obj[b] - obj[a]; });
    return k.length ? '<div class="list-sederhana">' + k.map(function (x) { return '<div><span class="grow">' + esc(x) + '</span><b>' + esc(F.rp(obj[x])) + '</b></div>'; }).join('') + '</div>' : '<div class="muted kecil">' + kosong + '</div>';
  }
  function kategoriMaster() { var b = typeof Sesi !== 'undefined' && Sesi.boot && Sesi.boot.master; return (b && b.lain && b.lain.kategori_pengeluaran) || []; }

  /* ---------- isi tiap tab ---------- */
  var ISI = {
    ringkas: function (d) {
      return '<div class="bdh-grid">' +
        kotak('Pendapatan pasien', d.pendapatan, 'hijau', 'Pembayaran pasien diterima') +
        kotak('Pemasukan lain', d.pemasukan_lain, 'hijau', 'Dicatat di tab Pemasukan lain') +
        kotak('Pengeluaran', d.pengeluaran, '', 'Dicatat di tab Pengeluaran') +
        kotak('Gaji staf', d.gaji_pegawai, '', 'Sudah dicatat dibayar') +
        kotak('Jasa dokter', d.sharing_dokter, '', 'Sudah dicatat dibayar') +
        kotak('Laba bersih', d.laba, d.laba < 0 ? 'merah' : 'biru', 'Semua pemasukan − semua biaya') + '</div>' +
        '<div class="bdh-dua"><section class="kartu tumpuk"><h3 class="h3">Pendapatan per metode</h3>' + daftarNilai(d.pendapatan_metode, 'Belum ada pembayaran bulan ini.') + '</section>' +
        '<section class="kartu tumpuk"><h3 class="h3">Pemasukan lain per kategori</h3>' + daftarNilai(d.pemasukan_lain_kategori, 'Belum ada pemasukan lain bulan ini.') + '</section>' +
        '<section class="kartu tumpuk"><h3 class="h3">Pengeluaran per kategori</h3>' + daftarNilai(d.pengeluaran_kategori, 'Belum ada pengeluaran bulan ini.') + '</section></div>';
    },
    pemasukan: function (d) {
      return '<div class="baris antara wrap"><b>Total ' + esc(F.rp(d.total)) + '</b><button class="btn kecil" id="bdhMasukBaru">' + ik('plus', 'k') + 'Catat pemasukan</button></div>' +
        (d.items.length ? '<div class="tabel-wrap"><table class="tabel"><thead><tr><th>Tanggal</th><th>Kategori</th><th>Keterangan</th><th style="text-align:right">Nominal</th><th></th></tr></thead><tbody>' +
          d.items.map(function (x, i) {
            return '<tr><td>' + esc(F.tglPendek(x.tanggal)) + '</td><td>' + esc(x.kategori) + '</td><td>' + esc(x.keterangan || '-') + (x.kas ? '<div class="muted kecil">Uang Kas · ' + esc(x.kas) + '</div>' : '') + '</td><td style="text-align:right">' + esc(F.rp(x.nominal)) + '</td>' +
              '<td style="text-align:right;white-space:nowrap">' + (x.nota ? '<button class="ib kecil" data-nota="' + esc(x.nota) + '" aria-label="Lihat nota">' + ik('paperclip', 'k') + '</button>' : '') + '<button class="ib kecil" data-masuk-ubah="' + i + '" aria-label="Ubah">' + ik('pencil', 'k') + '</button><button class="ib kecil" data-masuk-hapus="' + esc(x.id) + '" aria-label="Hapus">' + ik('trash-2', 'k') + '</button></td></tr>';
          }).join('') + '</tbody></table></div>' : '<div class="kartu kosong"><div class="bulat">' + ik('hand-coins', 'b') + '</div><b>Belum ada pemasukan lain bulan ini</b></div>');
    },
    pengeluaran: function (d) {
      return '<div class="baris antara wrap"><b>Total ' + esc(F.rp(d.total)) + '</b><button class="btn kecil" id="bdhKeluarBaru">' + ik('plus', 'k') + 'Catat pengeluaran</button></div>' +
        (d.items.length ? '<div class="tabel-wrap"><table class="tabel"><thead><tr><th>Tanggal</th><th>Kategori</th><th>Keterangan</th><th style="text-align:right">Nominal</th><th></th></tr></thead><tbody>' +
          d.items.map(function (x, i) {
            return '<tr><td>' + esc(F.tglPendek(x.tanggal)) + '</td><td>' + esc(x.kategori) + '</td><td>' + esc(x.keterangan || '-') + (x.kas ? '<div class="muted kecil">Uang Kas · ' + esc(x.kas) + '</div>' : '') + '</td><td style="text-align:right">' + esc(F.rp(x.nominal)) + '</td>' +
              '<td style="text-align:right;white-space:nowrap">' + (x.nota ? '<button class="ib kecil" data-nota="' + esc(x.nota) + '" aria-label="Lihat nota">' + ik('paperclip', 'k') + '</button>' : '') + '<button class="ib kecil" data-keluar-ubah="' + i + '" aria-label="Ubah">' + ik('pencil', 'k') + '</button><button class="ib kecil" data-keluar-hapus="' + esc(x.id) + '" aria-label="Hapus">' + ik('trash-2', 'k') + '</button></td></tr>';
          }).join('') + '</tbody></table></div>' : '<div class="kartu kosong"><div class="bulat">' + ik('wallet', 'b') + '</div><b>Belum ada pengeluaran bulan ini</b></div>');
    },
    gaji: function (d) {
      return '<div class="bdh-dua"><div class="kartu bdh-kotak kuning"><span class="muted kecil">Belum dibayar (' + d.belum.orang + ' orang)</span><b>' + esc(F.rp(d.belum.n)) + '</b></div><div class="kartu bdh-kotak hijau"><span class="muted kecil">Sudah dibayar (' + d.sudah.orang + ' orang)</span><b>' + esc(F.rp(d.sudah.n)) + '</b></div></div>' +
        (d.pegawai.length ? '<section class="kartu"><div class="tabel-wrap"><table class="tabel kartu-m"><thead><tr><th>Pegawai</th><th class="ka">Gaji bulan ini</th><th>Status</th><th></th></tr></thead><tbody>' +
          d.pegawai.map(function (g, i) {
            var nm = esc(g.nama), lunas = g.status === 'Sudah dibayar';
            return '<tr><td data-l="Pegawai"><div><b>' + nm + '</b><div class="muted kecil">' + esc([g.jabatan, g.catatan].filter(Boolean).join(' · ')) + '</div></div></td><td data-l="Gaji" class="ka num">' + strip(g.nominal) + '</td>' +
              '<td data-l="Status"><span class="badge ' + (lunas ? 'hijau">Dibayar ' + esc(F.tglPendek(g.tanggal)) : g.status ? 'kuning">Belum dibayar' : 'lama">Belum diisi') + '</span></td>' +
              '<td class="bdh-aksi">' + (lunas ? '<button class="btn ghost kecil" data-gaji-lihat="' + i + '">Lihat</button><span class="kas-kunci" title="Terkunci">' + ik('lock', 'k') + '</span>'
                : g.status ? '<button class="btn hijau kecil" data-gaji-bayar="' + i + '">' + ik('check', 'k') + 'Tandai dibayar</button><button class="ib kecil" data-gaji="' + i + '" aria-label="Ubah gaji ' + nm + '">' + ik('pencil', 'k') + '</button>'
                  : '<button class="btn ghost kecil" data-gaji="' + i + '">' + ik('plus', 'k') + 'Isi gaji</button>') + '</td></tr>';
          }).join('') + '</tbody></table></div></section>' : '<div class="kartu kosong"><div class="bulat">' + ik('users', 'b') + '</div><b>Belum ada pegawai aktif</b></div>') +
        '<div class="banner abu">' + ik('info') + '<span>Hanya gaji yang sudah dibayar yang mengurangi laba di laporan.</span></div>';
    },
    fee: function (d, h) { return SUBISI[h.sub](d, h); },
    aturan: function (d) {
      return '<form class="tumpuk" id="bdhAturan" onsubmit="return false"><div class="banner biru">' + ik('info') + '<span><b>Jasa dokter = (dibayar pasien − biaya lab − BHP) × persen dokter.</b> BHP adalah biaya tetap yang diisi di sini. Biaya lab diisi per pasien karena jumlahnya berbeda-beda.</span></div>' +
        '<section class="kartu bdh-gf"><div class="grow"><b>Guarantee fee (GF) per shift</b><div class="muted kecil">Pendapatan minimal dokter tiap shift. Kalau jasanya kurang, klinik menambah kekurangannya. Isi 0 bila tidak dipakai.</div></div>' +
        '<div class="field" data-f="gf"><label>Nominal (Rp)</label>' + inUang('gf', d.gf, 'GF per shift') + '</div><div class="field" data-f="gf_mulai"><label for="gfMulai">Berlaku mulai</label><input class="in" type="date" id="gfMulai" name="gf_mulai" value="' + esc(d.gf_mulai) + '"></div></section>' +
        '<section class="kartu tumpuk"><div class="field" style="max-width:240px"><label>Persen dokter bawaan</label><div class="baris" style="gap:6px"><input class="in" type="number" min="0" max="100" name="default" value="' + esc(d.default) + '" style="max-width:110px"><span>%</span></div><div class="bantu">Dipakai untuk tindakan yang kolom persennya kosong.</div></div>' +
        (d.tindakan.length ? '<div class="tabel-wrap"><table class="tabel kartu-m"><thead><tr><th>Tindakan</th><th class="ka">Tarif</th><th>Persen dokter</th><th>BHP per gigi / kali (Rp)</th><th>Pakai lab?</th></tr></thead><tbody>' +
          d.tindakan.map(function (t) {
            return '<tr data-tindakan="' + esc(t.id) + '"><td data-l="Tindakan"><b>' + esc(t.nama) + '</b></td><td data-l="Tarif" class="ka num">' + n0(t.tarif) + '</td>' +
              '<td data-l="Persen"><div class="baris" style="gap:4px;flex-wrap:nowrap"><input class="in bdh-in" type="number" min="0" max="100" name="persen" value="' + (t.persen == null ? '' : esc(t.persen)) + '" placeholder="' + esc(d.default) + '" aria-label="Persen ' + esc(t.nama) + '"><span>%</span></div></td>' +
              '<td data-l="BHP">' + inUang('bhp', t.bhp, 'BHP ' + t.nama) + '</td><td data-l="Pakai lab"><div class="baris" style="gap:8px;flex-wrap:nowrap"><label class="saklar"><input type="checkbox" name="pakai_lab"' + (t.pakai_lab ? ' checked' : '') + ' aria-label="Pakai lab ' + esc(t.nama) + '"><span></span></label><span class="muted kecil" data-lab-teks>' + (t.pakai_lab ? 'Ya' : 'Tidak') + '</span></div></td></tr>';
          }).join('') + '</tbody></table></div>' : '<div class="muted kecil">Belum ada tindakan aktif di Master Data.</div>') + '</section>' +
        '<div class="baris" style="justify-content:flex-end"><button class="btn" id="bdhAturanSimpan">' + ik('check') + 'Simpan aturan</button></div></form>';
    }
  };

  /* ---------- Jasa dokter: tiga sub-tab (F24.3 sampai F24.6) ---------- */
  function langkahHtml(o) {
    var n = { kurang: 1, siap: 2, dikirim: 3, tanya: 3, setuju: 4, dibayar: 5 }[o.langkah] || 1;
    return '<ol class="jd-langkah">' + [n > 1 ? 'Lengkap' : 'Lengkapi', n > 2 ? 'Terkirim' : 'Kirim ke dokter', 'Dokter setuju', 'Dibayar'].map(function (l, i) { return '<li class="' + (i + 1 < n ? 'beres' : i + 1 === n ? 'kini' : '') + '"' + (i + 1 === n ? ' aria-current="step"' : '') + '><span>' + (i + 1 < n ? ik('check', 'k') : i + 1) + '</span>' + l + '</li>'; }).join('') + '</ol>';
  }
  function tabelJasa(o, belum) {
    var b = belum ? o.belum : o.baris;
    return '<div class="list-sederhana hp-saja">' + b.map(function (x) {
        var kur = [n0(x.bayar)]; if (x.lab) kur.push('lab ' + n0(x.lab)); if (x.bhp) kur.push('BHP ' + n0(x.bhp));
        return '<div><div class="grow"><b>' + esc(x.tindakan) + ', ' + x.qty + 'x</b><div class="muted kecil">' + esc([F.tglPendek(x.tanggal), x.pasien].filter(Boolean).join(' · ')) + (x.susulan ? ' · lunas belakangan' : '') + '</div><div class="muted kecil">' + (kur.length > 1 ? '(' + kur.join(' − ') + ')' : kur[0]) + ' × ' + x.persen + '%</div>' + (x.kosong ? '<span class="badge kuning">Biaya lab kosong</span>' : '') + '</div><b class="num">' + n0(x.fee) + '</b></div>';
      }).join('') + (belum ? '' : '<div><b class="grow">Biaya tindakan</b><b class="num">' + n0(o.biaya) + '</b></div>') + '</div><div class="tabel-wrap pc-saja"><table class="tabel kartu-m"><thead><tr><th>Tanggal</th><th>Pasien</th><th>Tindakan</th><th class="ka">Jumlah</th><th class="ka">Dibayar</th><th class="ka">Lab</th><th class="ka">BHP</th><th class="ka">Persen</th><th class="ka">Jasa</th></tr></thead><tbody>' +
      b.map(function (x) {
        return '<tr><td data-l="Tanggal">' + esc(F.tglPendek(x.tanggal) || '-') + '</td><td data-l="Pasien"><b>' + esc(x.pasien || '-') + '</b></td><td data-l="Tindakan"><div>' + esc(x.tindakan) + (x.susulan ? '<div class="muted kecil">Lunas setelah bulannya dibayar</div>' : '') + '</div></td><td data-l="Jumlah" class="ka num">' + x.qty + '</td><td data-l="Dibayar" class="ka num">' + n0(x.bayar) + '</td><td data-l="Lab" class="ka num">' + (x.kosong ? '<span class="badge kuning">Kosong</span>' : strip(x.lab)) + '</td><td data-l="BHP" class="ka num">' + strip(x.bhp) + '</td><td data-l="Persen" class="ka num">' + x.persen + '%</td><td data-l="Jasa" class="ka num"><b>' + n0(x.fee) + '</b></td></tr>';
      }).join('') + (belum ? '' : '<tr class="jd-jumlah"><td colspan="4"><b>Biaya tindakan</b></td><td data-l="Dibayar" class="ka num"><b>' + n0(o.kotor) + '</b></td><td data-l="Lab" class="ka num"><b>' + n0(o.lab) + '</b></td><td data-l="BHP" class="ka num"><b>' + n0(o.bhp) + '</b></td><td class="jd-kosong"></td><td data-l="Jasa" class="ka num"><b>' + n0(o.biaya) + '</b></td></tr>') + '</tbody></table></div>';
  }
  var SUBISI = {
    rinci: function (d) {
      if (!d.dokter.length) return '<div class="kartu kosong"><div class="bulat">' + ik('stethoscope', 'b') + '</div><b>Belum ada tindakan atau shift dokter bulan ini</b></div>';
      return d.dokter.map(function (o) {
        var id = esc(o.dokter_id), k = o.kirim, boleh = o.fee > 0 && !o.dibayar && !o.kosong, tunggu = d.peran !== 'owner' && o.langkah !== 'setuju';
        var info = o.dibayar ? '' : o.langkah === 'tanya' ? '<div class="banner kuning">' + ik('message-circle') + '<span><b>Dokter bertanya:</b> ' + esc(k.pesan) + '<br>Betulkan angkanya bila perlu, lalu kirim ulang.</span></div>'
          : o.langkah === 'dikirim' ? '<div class="banner biru">' + ik('clock') + '<span>Rincian sudah dikirim ' + esc(F.tglPendek(k.waktu)) + '. Menunggu dokter menekan "Sudah sesuai".</span></div>'
            : o.langkah === 'setuju' ? '<div class="banner hijau">' + ik('circle-check') + '<span>Dokter sudah menyatakan sesuai. Tinggal dibayar.</span></div>'
              : k && k.berubah ? '<div class="banner kuning">' + ik('info') + '<span>Angkanya berubah setelah rincian terakhir dikirim (Rp ' + n0(k.nominal) + '). Kirim ulang supaya dokter melihat angka yang baru.</span></div>' : '';
        var kepala = '<div class="baris antara wrap jd-kepala"><div><b class="jd-nama">' + esc(o.nama) + '</b><div class="muted kecil">' + o.baris.length + ' tindakan · ' + o.jml_shift + ' shift' + (o.kosong ? ' · ' + o.kosong + ' biaya lab belum diisi' : '') + '</div></div>';
        if (o.kosong) return '<section class="kartu tumpuk">' + kepala + '<div class="baris wrap"><span class="badge kuning">Belum lengkap</span><button class="btn ghost kecil" data-sub="lab">Isi biaya lab</button></div></div>' + (o.baris.length ? '<details><summary class="muted kecil">Lihat rincian sementara</summary>' + tabelJasa(o) + '</details>' : '') + '</section>';
        return '<section class="kartu tumpuk" data-dokter="' + id + '">' + kepala + '<div class="jd-total"><span class="muted kecil">' + (o.dibayar ? 'Sudah dibayar' : 'Total dibayarkan') + '</span><b>' + esc(F.rp(o.fee)) + '</b></div></div>' + langkahHtml(o) + info +
          (o.baris.length ? tabelJasa(o) : '') +
          '<div class="jd-gf"><span>GF (' + o.gf_shift + ' shift)</span><button class="btn ghost kecil" data-sub="shift">Lihat per shift</button><b class="num">' + n0(o.gf) + '</b></div><div class="jd-gf akhir"><b>Total dibayarkan ke dokter</b><b class="num">' + n0(o.fee) + '</b></div>' +
          (o.belum.length ? '<details><summary class="muted kecil">' + o.belum.length + ' tindakan belum lunas, belum dihitung</summary>' + tabelJasa(o, true) + '</details>' : '') +
          (o.tertinggal ? '<div class="muted kecil">' + o.tertinggal + ' tagihan lunas setelah pembayaran ini dan masuk ke bulan berikutnya yang belum dibayar.</div>' : '') +
          '<div class="baris wrap jd-aksi">' + (o.dibayar ? '<span class="badge hijau">Dibayar ' + esc(F.tglPendek(o.tgl_bayar)) + (o.cara_bayar ? ' · ' + esc(o.cara_bayar) : '') + '</span><button class="btn teks" data-batal="' + esc(o.bayar_id) + '" data-jasa="1">Batalkan</button>' : '') +
          '<button class="btn ghost" data-jasa-pdf="' + id + '">' + ik('download') + 'Unduh PDF</button>' +
          (boleh ? '<button class="btn ' + (o.langkah === 'setuju' ? 'hijau' : 'ghost') + '" data-fee-bayar="' + id + '"' + (tunggu ? ' disabled title="Menunggu dokter menyatakan sesuai"' : '') + '>Tandai dibayar</button><button class="btn ' + (o.langkah === 'setuju' ? 'ghost' : 'hijau') + '" data-jasa-kirim="' + id + '">' + ik('send') + (k ? 'Kirim ulang rincian' : 'Kirim rincian ke dokter') + '</button>' : '') + '</div>' +
          (boleh && tunggu ? '<div class="muted kecil ka">Tombol "Tandai dibayar" terbuka setelah dokter menekan "Sudah sesuai". Owner bisa menandai kapan saja.</div>' : '') + '</section>';
      }).join('');
    },
    shift: function (d) {
      return (d.dokter.length ? d.dokter.map(function (o) {
        var tb = o.shift.reduce(function (n, x) { return n + x.biaya; }, 0) + o.luar, tg = o.shift.reduce(function (n, x) { return n + x.gf; }, 0);
        return '<section class="kartu tumpuk"><div class="baris antara wrap"><b class="jd-nama">' + esc(o.nama) + '</b><button class="btn ghost kecil" data-shift-tambah="' + esc(o.dokter_id) + '">' + ik('plus', 'k') + 'Tambah shift pengganti</button></div>' +
          '<div class="tabel-wrap"><table class="tabel kartu-m jd-shift"><thead><tr><th>Shift</th><th>Pasien</th><th class="ka">Biaya tindakan</th><th class="ka">GF</th><th class="ka">Jasa dokter</th><th></th></tr></thead><tbody>' + o.shift.map(function (x) {
            var diganti = x.status === 'ganti' && !x.pengganti;
            var ps = diganti && !x.pasien ? 'Digantikan ' + esc(x.dokter) : (x.pengganti ? 'Menggantikan ' + esc(x.asal_nama) + '<br>' : '') + (x.pasien ? x.pasien + ' pasien' + (x.tindakan ? ', ' + esc(x.tindakan) : '') : x.status === 'kosong' ? 'Tidak ada yang praktik' : 'Tidak ada pasien');
            var ket = [x.belum_lunas ? x.belum_lunas + ' belum lunas' : '', x.gabung ? 'Bersamaan dengan shift lain, GF dihitung sekali' : '', x.sebelum_gf && !diganti ? 'Sebelum GF berlaku' : '', x.catatan].filter(Boolean).join(' · ');
            var st = diganti ? ['lama', 'Diganti'] : x.status === 'kosong' ? ['lama', 'Kosong'] : !x.lewat ? ['biru', 'Berjalan'] : x.pengganti ? ['biru', 'Pengganti'] : x.tambahan ? ['biru', 'Tambahan'] : ['hijau', 'Praktik'];
            return '<tr><td data-l="Shift"><div><b>' + esc(F.tglPendek(x.tanggal)) + '</b><div class="muted kecil">' + esc(x.label) + '</div></div></td><td data-l="Pasien"><div>' + ps + (ket ? '<div class="muted kecil">' + esc(ket) + '</div>' : '') + '</div></td><td data-l="Biaya" class="ka num">' + n0(x.biaya) + '</td><td data-l="GF" class="ka num">' + (x.gf ? '<b class="jd-plus">+ ' + n0(x.gf) + '</b>' : '-') + '</td><td data-l="Jasa" class="ka num"><b>' + n0(x.biaya + x.gf) + '</b></td>' +
              '<td class="bdh-aksi"><span class="badge ' + st[0] + '">' + st[1] + '</span>' + (x.beku ? '<span class="kas-kunci" title="Sudah dibayar">' + ik('lock', 'k') + '</span>' : '<button class="btn ghost kecil" data-shift="' + esc(x.id) + '">Ubah</button>') + '</td></tr>';
          }).join('') + (o.luar_n ? '<tr><td data-l="Shift">Lainnya</td><td data-l="Pasien"><div>' + o.luar_n + ' pasien<div class="muted kecil">Di hari tanpa jadwal praktik, tidak ada GF</div></div></td><td data-l="Biaya" class="ka num">' + n0(o.luar) + '</td><td data-l="GF" class="ka num">-</td><td data-l="Jasa" class="ka num"><b>' + n0(o.luar) + '</b></td><td></td></tr>' : '') +
          '<tr class="jd-jumlah hijau"><td colspan="2"><b>Total</b></td><td data-l="Biaya" class="ka num"><b>' + n0(tb) + '</b></td><td data-l="GF" class="ka num"><b>' + n0(tg) + '</b></td><td data-l="Jasa" class="ka num"><b>' + n0(tb + tg) + '</b></td><td class="jd-kosong"></td></tr></tbody></table></div></section>';
      }).join('') : '<div class="kartu kosong"><div class="bulat">' + ik('calendar', 'b') + '</div><b>Belum ada shift bulan ini</b><div class="muted">Isi jadwal praktik dokter di menu Tim Klinik.</div><button class="btn ghost kecil" data-shift-tambah="">' + ik('plus', 'k') + 'Tambah shift</button></div>') +
        '<div class="banner abu">' + ik('info') + '<span>Daftar shift terisi otomatis dari jadwal praktik dokter. Kalau dokter berhalangan, tekan Ubah lalu pilih dokter penggantinya. Biaya tindakan dan GF shift itu masuk ke dokter pengganti. Saat klinik libur, pilih "Tidak ada yang praktik". Tabel ini juga memuat tindakan yang belum lunas, jadi totalnya bisa berbeda dari Rincian per dokter.</span></div>';
    },
    lab: function (d) {
      if (!d.items.length) return '<div class="kartu kosong"><div class="bulat">' + ik('package', 'b') + '</div><b>Tidak ada tindakan yang memakai lab bulan ini</b><div class="muted">Tandai tindakan "Pakai lab" di tab Aturan jasa.</div></div>';
      return '<section class="kartu"><div class="tabel-wrap"><table class="tabel kartu-m" id="bdhLab"><thead><tr><th>Tanggal</th><th>Pasien</th><th>Tindakan</th><th class="ka">Dibayar pasien</th><th class="ka">Biaya lab (Rp)</th><th>Status</th></tr></thead><tbody>' + d.items.map(function (x, i) {
        return '<tr data-lab-i="' + i + '"><td data-l="Tanggal">' + esc(F.tglPendek(x.tanggal)) + '</td><td data-l="Pasien"><div><b>' + esc(x.pasien) + '</b><div class="muted kecil">' + esc(x.dokter) + '</div></div></td><td data-l="Tindakan"><div>' + esc(x.tindakan) + ', ' + x.qty + ' ' + esc(x.satuan) + (x.dulu && x.kosong ? '<div class="muted kecil">Aturan lama: ' + n0(x.dulu) + '</div>' : '') + '</div></td><td data-l="Dibayar" class="ka num"><div>' + n0(x.bayar) + (x.lunas ? '' : '<div class="muted kecil">Belum lunas</div>') + '</div></td>' +
          '<td data-l="Biaya lab" class="ka"><input class="in num bdh-lab' + (x.kosong ? ' isi-dulu' : '') + '" type="text" inputmode="numeric" value="' + (x.lab == null ? '' : n0(x.lab)) + '" placeholder="Isi biaya"' + (x.beku ? ' disabled' : '') + ' aria-label="Biaya lab ' + esc(x.tindakan + ' ' + x.pasien) + '"></td><td data-l="Status">' + statusLab(x) + '</td></tr>';
      }).join('') + '</tbody></table></div></section><div id="labIngat">' + ingatLab(d) + '</div>';
    }
  };
  function statusLab(x) { return x.beku ? '<span class="badge lama">Sudah dibayar</span>' : x.lab == null ? (x.kosong ? '<span class="badge kuning">Belum diisi</span>' : '<span class="badge lama">Tidak wajib</span>') : '<span class="badge hijau">Terisi</span>'; }
  function ingatLab(d) {
    var k = d.items.filter(function (x) { return x.kosong && !x.beku; }), dk = {}; k.forEach(function (x) { dk[x.dokter] = 1; });
    return k.length ? '<div class="banner kuning">' + ik('triangle-alert') + '<span>Rincian jasa ' + esc(Object.keys(dk).join(', ')) + ' belum bisa dikirim karena ' + (k.length === 1 ? 'biaya lab ' + esc(k[0].pasien) : k.length + ' biaya lab') + ' masih kosong. Kalau memang tidak ada biaya lab, isi 0.</span></div>' : '<div class="banner hijau">' + ik('circle-check') + '<span>Semua biaya lab bulan ini sudah terisi.</span></div>';
  }

  /* ---------- PDF rincian jasa (A4) ---------- */
  function pdfJasa(o, per, kl, status) {
    var P = W.PdfMille; return P.logo(W.logoKlinik(kl)).then(function (logo) {
      var w = 595.28, L = 36, R = w - 36, abu = '#5a6670', warna = P.warna((kl || {}).warna), y = 36, p = new P.Kanvas(w, 841.89), x = L, ka = { rata: 'kanan', uk: 9 };
      if (logo) { var s = Math.min(44 / logo.w, 44 / logo.h); p.jpeg(L, y, logo.w * s, logo.h * s, logo); x = L + 54; }
      p.teks(x, y + 16, (kl || {}).nama || 'Klinik Gigi', { tebal: 1, uk: 15, warna: warna }); p.teks(x, y + 31, P.bungkus([(kl || {}).alamat, (kl || {}).telepon].filter(Boolean).join(' · '), 8.5, 'F1', R - x)[0], { uk: 8.5, warna: abu });
      y += 54; p.garis(L, y, R, y, warna, 1.6); y += 24; p.teks(L, y, 'RINCIAN JASA DOKTER', { tebal: 1, uk: 13 }); p.teks(R, y, F.tgl(per), { uk: 11, rata: 'kanan' }); y += 18;
      p.teks(L, y, o.nama, { tebal: 1, uk: 11 }); p.teks(R, y, status, { uk: 9, rata: 'kanan', warna: abu }); y += 20;
      var K = [L, L + 44, L + 146, 300, 362, 418, 466, 502, R];
      function kepala() { p.kotak(L, y - 11, R - L, 17, '#eef2f1', 1); ['Tanggal', 'Pasien', 'Tindakan', 'Jml', 'Dibayar', 'Lab', 'BHP', '%', 'Jasa'].forEach(function (t, i) { p.teks(i === 0 ? K[0] + 4 : i === 8 ? K[8] - 4 : K[i], y, t, { uk: 8.5, tebal: 1, warna: abu, rata: i > 2 ? 'kanan' : '' }); }); y += 18; }
      kepala();
      o.baris.forEach(function (b) {
        p.teks(K[0] + 4, y, F.tglPendek(b.tanggal) || '-', { uk: 9 }); var a = P.bungkus(b.pasien || '-', 9, 'F1', 96), t = P.bungkus(b.tindakan, 9, 'F1', 128), n = Math.max(a.length, t.length);
        [[3, b.qty], [4, n0(b.bayar)], [5, strip(b.lab)], [6, strip(b.bhp)], [7, b.persen]].forEach(function (z) { p.teks(K[z[0]], y, z[1], ka); }); p.teks(R - 4, y, n0(b.fee), { uk: 9, rata: 'kanan', tebal: 1 });
        for (var i = 0; i < n; i++) { if (a[i]) p.teks(K[1], y, a[i], { uk: 9 }); if (t[i]) p.teks(K[2], y, t[i], { uk: 9 }); y += 11; }
        p.garis(L, y - 5, R, y - 5, '#e3e7ea', .5); y += 8;
      });
      if (!o.baris.length) { p.teks(L + 4, y, 'Belum ada tindakan yang lunas.', { uk: 9, warna: abu }); y += 18; }
      p.teks(L + 4, y, 'Biaya tindakan', { uk: 9.5, tebal: 1 }); [[4, o.kotor], [5, o.lab], [6, o.bhp]].forEach(function (z) { p.teks(K[z[0]], y, n0(z[1]), { uk: 9, rata: 'kanan', tebal: 1 }); }); p.teks(R - 4, y, n0(o.biaya), { uk: 9.5, rata: 'kanan', tebal: 1 }); y += 18;
      p.teks(L + 4, y, 'GF (' + o.gf_shift + ' shift)', { uk: 9.5 }); p.teks(R - 4, y, n0(o.gf), { uk: 9.5, rata: 'kanan' }); y += 10;
      p.kotak(L, y, R - L, 24, '#d9eadf', 1); p.teks(L + 8, y + 16, 'Jasa dokter', { uk: 11.5, tebal: 1 }); p.teks(R - 8, y + 16, 'Rp ' + n0(o.fee), { uk: 11.5, tebal: 1, rata: 'kanan' }); y += 44;
      p.teks(L, y, 'Jasa = (dibayar pasien - biaya lab - BHP) x persen dokter. GF = tambahan klinik bila jasa satu shift di bawah batas minimal.', { uk: 8, warna: abu }); y += 12;
      p.teks(L, y, 'Dibuat ' + F.tgl(F.hariIni()) + '. Rahasia, hanya untuk klinik dan dokter yang bersangkutan.', { uk: 8, warna: abu });
      p.h = Math.max(841.89, y + 36); return p.simpan('Rincian jasa ' + o.nama + ' ' + F.tgl(per));
    });
  }
  function unduhPdf(btn, o, per, kl, status) {
    UI.kirim(btn, null, function () { return pdfJasa(o, per, kl, status); }).then(function (b) { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'Jasa_' + o.nama.replace(/[^\w]+/g, '-') + '_' + per + '.pdf'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); }).catch(function () { });
  }

  /* ---------- formulir ---------- */
  function formMasuk(x, d) {
    x = x || {};
    var kat = {}; (d.kategori || []).forEach(function (k) { if (k) kat[k] = 1; });
    UI.sheet({
      judul: x.id ? 'Ubah pemasukan lain' : 'Catat pemasukan lain',
      isi: '<form class="tumpuk" onsubmit="return false"><div class="form-grid dua"><div class="field" data-f="tanggal"><label>Tanggal</label><input class="in" type="date" name="tanggal" value="' + esc(x.tanggal || F.hariIni()) + '"></div>' +
        '<div class="field" data-f="nominal"><label>Nominal (Rp)</label>' + inUang('nominal', x.nominal) + '</div></div>' +
        '<div class="field" data-f="kategori"><label>Kategori</label><input class="in" name="kategori" list="bdhKatM" value="' + esc(x.kategori || '') + '" placeholder="Pilih atau ketik kategori baru"><datalist id="bdhKatM">' + Object.keys(kat).sort().map(function (k) { return '<option value="' + esc(k) + '">'; }).join('') + '</datalist>' +
        '<div class="bantu">Ketik kategori baru bila belum ada (mis. Penjualan produk, Sewa ruang, Seminar).</div></div>' +
        '<div class="field"><label>Keterangan</label><input class="in" name="keterangan" maxlength="200" value="' + esc(x.keterangan || '') + '"></div></form>',
      saatBuka: function (b) { rapikanUang(b); },
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan', ikon: 'check', aksi: function (api, btn) {
        var f = M.ambilForm(api.body); f.nominal = angka(f.nominal); if (x.id) f.id = x.id;
        UI.kirim(btn, api.body, function () { return T('bdh.pemasukanSimpan', { data: f }); }).then(function () { api.tutup(); UI.toast('Pemasukan disimpan.'); Router.muatUlang(); }).catch(function () { });
      } }]
    });
  }
  function formKeluar(x, d) {
    x = x || {}; var notaBaru = '';
    var kat = {}; (d.kategori || []).concat(kategoriMaster()).forEach(function (k) { if (k) kat[k] = 1; });
    UI.sheet({
      judul: x.id ? 'Ubah pengeluaran' : 'Catat pengeluaran',
      isi: '<form class="tumpuk" onsubmit="return false"><div class="form-grid dua"><div class="field" data-f="tanggal"><label>Tanggal</label><input class="in" type="date" name="tanggal" value="' + esc(x.tanggal || F.hariIni()) + '"></div>' +
        '<div class="field" data-f="nominal"><label>Nominal (Rp)</label>' + inUang('nominal', x.nominal) + '</div></div>' +
        '<div class="field" data-f="kategori"><label>Kategori</label><input class="in" name="kategori" list="bdhKat" value="' + esc(x.kategori || '') + '" placeholder="Pilih atau ketik kategori baru"><datalist id="bdhKat">' + Object.keys(kat).sort().map(function (k) { return '<option value="' + esc(k) + '">'; }).join('') + '</datalist>' +
        '<div class="bantu">Ketik kategori baru bila belum ada (mis. Sewa, Listrik, Marketing).</div></div>' +
        '<div class="field"><label>Keterangan</label><input class="in" name="keterangan" maxlength="200" value="' + esc(x.keterangan || '') + '"></div>' +
        '<div class="field"><label>Nota (opsional)</label><div class="baris wrap"><button type="button" class="btn ghost kecil" id="bdhNota">' + ik('upload', 'k') + 'Unggah nota</button><span class="muted kecil" id="bdhNotaN">' + (x.nota ? 'Sudah ada nota' : 'Belum ada berkas') + '</span></div></div></form>',
      saatBuka: function (b) {
        rapikanUang(b);
        $('#bdhNota', b).onclick = function () {
          M.pilihBerkas({ accept: 'image/*,application/pdf' }).then(function (fs) {
            if (!fs[0]) return; $('#bdhNotaN', b).textContent = 'Mengunggah…';
            return M.kompres(fs[0], { maks: 1600, batasKB: 700 }).then(function (k) { return API.panggil('berkas.unggah', { jenis: 'nota', ref_id: '', nama: 'nota_' + F.hariIni() + '_' + k.nama, mime: k.mime, data: k.data }); })
              .then(function (r) { notaBaru = r.id; $('#bdhNotaN', b).textContent = 'Nota terunggah ✓'; });
          }).catch(function (e) { $('#bdhNotaN', b).textContent = 'Gagal mengunggah'; UI.galat(e); });
        };
      },
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan', ikon: 'check', aksi: function (api, btn) {
        var f = M.ambilForm(api.body); f.nominal = angka(f.nominal); if (x.id) f.id = x.id; if (notaBaru) f.nota = notaBaru;
        UI.kirim(btn, api.body, function () { return T('bdh.pengeluaranSimpan', { data: f }); }).then(function () { api.tutup(); UI.toast('Pengeluaran disimpan.'); Router.muatUlang(); }).catch(function () { });
      } }]
    });
  }
  /* Isian tanggal + cara bayar, dipakai gaji dan jasa dokter */
  function isianBayar(tgl) {
    return '<div class="field" data-f="tanggal"><label for="byTgl">Tanggal bayar</label><input class="in" id="byTgl" type="date" name="tanggal" max="' + esc(F.hariIni()) + '" value="' + esc(tgl || F.hariIni()) + '"></div>' +
      '<div class="field"><span class="lbl">Cara bayar</span><div class="chips turun" data-cara>' + CARA.map(function (c, i) { return '<button type="button" class="chip ' + (i ? '' : 'aktif') + '" data-c="' + c + '">' + c + '</button>'; }).join('') + '</div><input type="hidden" name="cara_bayar" value="' + CARA[0] + '"></div>';
  }
  function pasangCara(b) { var w = $('[data-cara]', b); if (w) w.onclick = function (e) { var c = e.target.closest('[data-c]'); if (!c) return; $$('[data-c]', w).forEach(function (x) { x.classList.toggle('aktif', x === c); }); $('[name=cara_bayar]', b).value = c.getAttribute('data-c'); }; }
  function radio(nama, nilai, judul, ket, aktif) { return '<label class="pilih-satu"><input type="radio" name="' + nama + '" value="' + nilai + '"' + (aktif ? ' checked' : '') + '><span><b>' + judul + '</b><span>' + ket + '</span></span></label>'; }
  function formGaji(g, per) {
    UI.sheet({
      judul: 'Gaji ' + g.nama + ' · ' + F.tgl(per),
      isi: '<form class="tumpuk" onsubmit="return false"><div class="field" data-f="nominal"><label>Nominal gaji (Rp)</label>' + inUang('nominal', g.nominal, 'Nominal gaji') + '<div class="bantu">Gaji pokok + tunjangan − potongan</div></div>' +
        '<div class="field"><label>Catatan (boleh dikosongkan)</label><input class="in" name="catatan" maxlength="200" value="' + esc(g.catatan || '') + '" placeholder="mis. Pokok 2.800.000 + lembur 200.000"></div>' +
        '<div class="field"><span class="lbl">Status pembayaran</span><div class="tumpuk s">' + radio('status', 'Belum dibayar', 'Belum dibayar', 'Disimpan dulu, belum masuk hitungan laba', true) + radio('status', 'Sudah dibayar', 'Sudah dibayar', 'Isi tanggal dan cara bayarnya') + '</div></div><div class="tumpuk hidden" id="gjBayar">' + isianBayar() + '</div></form>',
      saatBuka: function (b) { rapikanUang(b); pasangCara(b); b.addEventListener('change', function (e) { if (e.target.name === 'status') $('#gjBayar', b).classList.toggle('hidden', e.target.value !== 'Sudah dibayar'); }); },
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan', ikon: 'check', kelas: 'grow', aksi: function (api, btn) {
        var f = M.ambilForm(api.body);
        UI.kirim(btn, api.body, function () { return T('bdh.gajiSimpan', { periode: per, pegawai_id: g.pegawai_id, nominal: angka(f.nominal), catatan: f.catatan, status: f.status, tanggal: f.tanggal, cara_bayar: f.cara_bayar }); }).then(function () { api.tutup(); UI.toast('Gaji ' + g.nama + ' disimpan.'); Router.muatUlang(); }).catch(function () { });
      } }]
    });
  }
  function formBayar(judul, pesan, nominal, kirim) {
    UI.sheet({
      judul: judul, isi: '<form class="tumpuk" onsubmit="return false"><div class="bdh-bayar"><span class="muted">' + esc(pesan) + '</span><b>' + esc(F.rp(nominal)) + '</b></div>' + isianBayar() + '<div class="bantu">Setelah ditandai dibayar, angkanya terkunci dan mengurangi laba bulan ini.</div></form>',
      saatBuka: pasangCara,
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Tandai dibayar', ikon: 'check', kelas: 'hijau grow', aksi: function (api, btn) {
        var f = M.ambilForm(api.body); UI.kirim(btn, api.body, function () { return kirim(f); }).then(function () { api.tutup(); UI.toast('Dicatat sudah dibayar.'); Router.muatUlang(); }).catch(function () { });
      } }]
    });
  }
  function lihatGaji(g, per) {
    var br = function (l, v) { return v ? '<div><span class="grow muted">' + l + '</span><b>' + esc(v) + '</b></div>' : ''; };
    UI.sheet({
      judul: 'Gaji ' + g.nama + ' · ' + F.tgl(per), isi: '<div class="tumpuk"><div class="list-sederhana">' + br('Nominal', F.rp(g.nominal)) + br('Dibayar', F.tgl(g.tanggal)) + br('Cara bayar', g.cara_bayar) + br('Catatan', g.catatan) + '</div><div class="banner abu">' + ik('lock') + '<span>Gaji ini sudah dibayar, jadi angkanya terkunci.</span></div></div>',
      tombol: [{ label: 'Batalkan pembayaran', kelas: 'ghost', aksi: function (api) {
        UI.konfirmasi({ judul: 'Batalkan pembayaran gaji?', pesan: 'Statusnya kembali menjadi Belum dibayar. Angkanya tidak hilang.', ok: 'Batalkan pembayaran', bahaya: true }).then(function (y) { if (y) T('bdh.gajiBatal', { id: g.id }).then(function () { api.tutup(); Router.muatUlang(); }).catch(UI.galat); });
      } }, { label: 'Tutup', aksi: 'tutup' }]
    });
  }
  function formKirim(o, per) {
    var w = o.wa, oto = w.mode === 'otomatis', isi = esc(w.pesan).replace(/\*([^*\n]+)\*/g, '<b>$1</b>');
    UI.sheet({
      judul: 'Kirim rincian ke ' + namaDepan(o.nama),
      isi: '<div class="tumpuk"><div class="jd-pesan">' + isi + '</div>' + (w.nomor ? '<div class="muted kecil">Dikirim ke WhatsApp ' + esc(w.nomor) + ' dan tampil di menu Jasa Saya milik dokter. Kalimatnya bisa diubah di Template Pesan. Nama pasien tidak ikut di WhatsApp.</div>' : '<div class="banner kuning">' + ik('info') + '<span>Nomor WhatsApp dokter belum diisi di Tim Klinik. Rincian tetap tampil di menu Jasa Saya milik dokter.</span></div>') + '</div>',
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: !w.nomor ? 'Tampilkan ke dokter' : oto ? 'Kirim' : 'Kirim WhatsApp', ikon: 'send', kelas: 'hijau grow', aksi: function (api, btn) {
        // mode semi: jendela WhatsApp dibuka di dalam klik supaya tidak diblokir peramban
        if (w.nomor && !oto) W.open('https://wa.me/' + w.nomor + '?text=' + encodeURIComponent(w.pesan), '_blank', 'noopener');
        UI.kirim(btn, null, function () { return T('bdh.jasaKirim', { periode: per, dokter_id: o.dokter_id, nominal: o.fee, app_url: location.origin + location.pathname }); }).then(function (r) { api.tutup(); UI.toast(r.mode === 'otomatis' ? 'Rincian masuk antrean WhatsApp dan tampil di Jasa Saya.' : 'Rincian tampil di Jasa Saya milik dokter.'); Router.muatUlang(); }).catch(function () { });
      } }]
    });
  }
  function formShift(x, d) {
    var lain = d.pilihan.filter(function (p) { return p.id !== x.asal; }), gt = x.status === 'ganti' ? x.dokter_id : '';
    UI.sheet({
      judul: 'Shift ' + F.tglPendek(x.tanggal) + ', ' + x.label,
      isi: '<form class="tumpuk" onsubmit="return false"><div class="muted">Jadwal ' + esc(x.asal_nama) + ' · ' + esc(x.jam) + '</div><div class="field"><span class="lbl">Siapa yang praktik?</span><div class="tumpuk s">' +
        radio('status', 'praktik', esc(x.asal_nama), x.tambahan ? 'Shift tambahan' : 'Sesuai jadwal', x.status !== 'ganti' && x.status !== 'kosong') + radio('status', 'ganti', 'Digantikan dokter lain', 'Biaya tindakan dan GF untuk dokter pengganti', x.status === 'ganti') +
        '<div class="field hidden" id="shG" data-f="pengganti_id"><span class="lbl">Dokter pengganti</span>' + (lain.length ? '<div class="chips turun">' + lain.map(function (p) { return '<button type="button" class="chip" data-gt="' + esc(p.id) + '">' + esc(p.nama) + '</button>'; }).join('') + '</div>' : '<div class="bantu">Belum ada dokter lain. Tambahkan dulu di menu Tim Klinik.</div>') + '</div>' +
        radio('status', 'kosong', 'Tidak ada yang praktik', 'GF tidak dihitung', x.status === 'kosong') + '</div></div><div class="field"><label>Catatan (boleh dikosongkan)</label><input class="in" name="catatan" maxlength="200" value="' + esc(x.catatan || '') + '" placeholder="mis. Izin sakit"></div>' +
        (x.tambahan ? '<button type="button" class="btn teks merah" id="shHapus">' + ik('trash-2', 'k') + 'Hapus shift tambahan ini</button>' : '') + '</form>',
      saatBuka: function (b, api) {
        var seg = function () { var s = ($('[name=status]:checked', b) || {}).value; $('#shG', b).classList.toggle('hidden', s !== 'ganti'); $$('[data-gt]', b).forEach(function (c) { c.classList.toggle('aktif', c.getAttribute('data-gt') === gt); }); };
        b.addEventListener('change', seg); b.addEventListener('click', function (e) { var c = e.target.closest('[data-gt]'); if (c) { gt = c.getAttribute('data-gt'); seg(); } }); seg();
        if (x.tambahan) $('#shHapus', b).onclick = function () { T('bdh.shiftSimpan', { id: x.id, status: 'hapus' }).then(function () { api.tutup(); UI.toast('Shift tambahan dihapus.'); Router.muatUlang(); }).catch(UI.galat); };
      },
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan', ikon: 'check', kelas: 'grow', aksi: function (api, btn) {
        var f = M.ambilForm(api.body); UI.kirim(btn, api.body, function () { return T('bdh.shiftSimpan', { id: x.id, status: f.status, pengganti_id: f.status === 'ganti' ? gt : '', catatan: f.catatan }); }).then(function () { api.tutup(); UI.toast('Shift disimpan.'); Router.muatUlang(); }).catch(function () { });
      } }]
    });
  }
  function formShiftBaru(did, d) {
    var bln = d.periode + '-01', kini = F.hariIni();
    UI.sheet({
      judul: 'Tambah shift pengganti', isi: '<form class="tumpuk" onsubmit="return false"><div class="muted">Untuk dokter yang praktik di luar jadwalnya. Kalau ia menggantikan shift dokter lain, tekan Ubah di shift dokter itu saja.</div>' +
        '<div class="field" data-f="dokter_id"><label for="shD">Dokter</label><select class="in" id="shD" name="dokter_id"><option value="">Pilih dokter</option>' + d.pilihan.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === did ? ' selected' : '') + '>' + esc(p.nama) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field" data-f="tanggal"><label for="shT">Tanggal</label><input class="in" id="shT" type="date" name="tanggal" max="' + esc(kini) + '" value="' + esc(kini.slice(0, 7) === d.periode ? kini : bln) + '"></div>' +
        '<div class="field" data-f="shift"><span class="lbl">Shift</span><div class="tumpuk s">' + radio('shift', 'S1', 'Shift 1', esc(d.jam.S1.replace('-', ' - ')), true) + radio('shift', 'S2', 'Shift 2', esc(d.jam.S2.replace('-', ' - '))) + '</div></div><div class="field"><label>Catatan (boleh dikosongkan)</label><input class="in" name="catatan" maxlength="200"></div></form>',
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Simpan', ikon: 'check', kelas: 'grow', aksi: function (api, btn) {
        var f = M.ambilForm(api.body); f.status = 'tambah'; UI.kirim(btn, api.body, function () { return T('bdh.shiftSimpan', f); }).then(function () { api.tutup(); UI.toast('Shift ditambahkan.'); Router.muatUlang(); }).catch(function () { });
      } }]
    });
  }

  Router.daftar('bendahara', {
    judul: 'Bendahara',
    muat: function () { var h = W.HST.bendahara || {}; return [[aksiTab(h), { periode: /^\d{4}-\d{2}$/.test(h.per || '') ? h.per : bulanIni() }]]; },
    render: function (ctx) {
      var h = ctx.hst(); h.tab = AKSI[h.tab] ? h.tab : 'ringkas'; h.sub = SUB[h.sub] ? h.sub : 'rinci'; h.per = /^\d{4}-\d{2}$/.test(h.per || '') ? h.per : bulanIni();
      return Q(aksiTab(h), { periode: h.per }).then(function (d) {
        if (ctx.basi()) return;
        var per = h.tab === 'aturan' ? '' : '<div class="baris bdh-per"><button class="btn ghost kecil" data-per="-1" aria-label="Bulan sebelumnya">' + ik('chevron-left', 'k') + '</button><b>' + esc(F.tgl(h.per)) + '</b><button class="btn ghost kecil" data-per="1" aria-label="Bulan berikutnya">' + ik('chevron-right', 'k') + '</button></div>';
        if (h.tab === 'fee') { if (d.kosong != null) h.kosong = h.kosongPer === h.per && h.sub === 'shift' ? h.kosong : d.kosong; h.kosongPer = d.kosong != null ? h.per : h.kosongPer; var nk = h.kosongPer === h.per ? h.kosong : 0;
          per = '<div class="baris antara wrap">' + per + chips([['rinci', 'Rincian per dokter'], ['shift', 'Per shift'], ['lab', 'Biaya lab']], h.sub, 'data-sub').replace('Biaya lab</button>', 'Biaya lab' + (nk ? ' <span class="badge kuning" id="labN">' + nk + ' kosong</span>' : '') + '</button>') + '</div>'; }
        ctx.el.innerHTML = '<div class="hal-head"><div><div class="h1">Bendahara</div><div class="sub">Pendapatan, pemasukan lain, pengeluaran, gaji staf, dan jasa dokter. Hanya Bendahara dan Owner yang bisa membuka halaman ini.</div></div></div>' +
          '<div class="tumpuk">' + chips(TABS, h.tab, 'data-tab') + per + ISI[h.tab](d, h) + '</div>';
        rapikanUang(ctx.el);
        ctx.on('click', '[data-tab]', function (e, b) { e.preventDefault(); h.tab = b.getAttribute('data-tab'); Router.tampilkan(true); });
        ctx.on('click', '[data-per]', function (e, b) { h.per = geser(h.per, +b.getAttribute('data-per')); Router.tampilkan(true); });
        ctx.on('click', '#bdhKeluarBaru', function () { formKeluar(null, d); });
        ctx.on('click', '[data-nota]', function (e, b) { X.lihatBerkas(b.getAttribute('data-nota'), 'Nota'); });
        ctx.on('click', '#bdhMasukBaru', function () { formMasuk(null, d); });
        ctx.on('click', '[data-masuk-ubah]', function (e, b) { formMasuk(d.items[+b.getAttribute('data-masuk-ubah')], d); });
        ctx.on('click', '[data-masuk-hapus]', function (e, b) {
          UI.konfirmasi({ judul: 'Hapus pemasukan ini?', pesan: 'Nominalnya dijadikan 0 dan tercatat di audit.', ok: 'Hapus', bahaya: true }).then(function (y) { if (y) T('bdh.pemasukanHapus', { id: b.getAttribute('data-masuk-hapus') }).then(function () { Router.muatUlang(); }).catch(UI.galat); });
        });
        ctx.on('click', '[data-keluar-ubah]', function (e, b) { formKeluar(d.items[+b.getAttribute('data-keluar-ubah')], d); });
        ctx.on('click', '[data-keluar-hapus]', function (e, b) {
          UI.konfirmasi({ judul: 'Hapus pengeluaran ini?', pesan: 'Nominalnya dijadikan 0 dan tercatat di audit.', ok: 'Hapus', bahaya: true }).then(function (y) { if (y) T('bdh.pengeluaranHapus', { id: b.getAttribute('data-keluar-hapus') }).then(function () { Router.muatUlang(); }).catch(UI.galat); });
        });
        ctx.on('click', '[data-sub]', function (e, b) { h.sub = b.getAttribute('data-sub'); Router.tampilkan(true); });
        ctx.on('click', '[data-gaji]', function (e, b) { formGaji(d.pegawai[+b.getAttribute('data-gaji')], h.per); });
        ctx.on('click', '[data-gaji-lihat]', function (e, b) { lihatGaji(d.pegawai[+b.getAttribute('data-gaji-lihat')], h.per); });
        ctx.on('click', '[data-gaji-bayar]', function (e, b) { var g = d.pegawai[+b.getAttribute('data-gaji-bayar')]; formBayar('Bayar gaji ' + g.nama, 'Gaji ' + F.tgl(h.per), g.nominal, function (f) { return T('bdh.gajiBayar', { id: g.id, tanggal: f.tanggal, cara_bayar: f.cara_bayar }); }); });
        ctx.on('click', '[data-batal]', function (e, b) {
          UI.konfirmasi({ judul: 'Batalkan catatan pembayaran?', pesan: 'Jasa dokter bulan ini dihitung ulang dan bisa ditandai dibayar lagi.', ok: 'Batalkan pembayaran', bahaya: true }).then(function (y) { if (y) T('bdh.gajiBatal', { id: b.getAttribute('data-batal') }).then(function () { Router.muatUlang(); }).catch(UI.galat); });
        });
        var dok = function (b, k) { return d.dokter.filter(function (x) { return x.dokter_id === b.getAttribute(k); })[0]; };
        ctx.on('click', '[data-fee-bayar]', function (e, b) { var o = dok(b, 'data-fee-bayar'); formBayar('Bayar jasa ' + namaDepan(o.nama), 'Jasa dokter ' + F.tgl(h.per) + (o.langkah === 'setuju' ? '' : ' (dokter belum menyatakan sesuai)'), o.fee, function (f) { return T('bdh.bayarFee', { periode: h.per, dokter_id: o.dokter_id, nominal: o.fee, tanggal: f.tanggal, cara_bayar: f.cara_bayar }); }); });
        ctx.on('click', '[data-jasa-kirim]', function (e, b) { formKirim(dok(b, 'data-jasa-kirim'), h.per); });
        ctx.on('click', '[data-jasa-pdf]', function (e, b) { var o = dok(b, 'data-jasa-pdf'); unduhPdf(b, o, h.per, d.klinik, o.dibayar ? 'Dibayar ' + F.tgl(o.tgl_bayar) : 'Belum dibayar'); });
        ctx.on('click', '[data-shift]', function (e, b) { var id = b.getAttribute('data-shift'), x = null; d.dokter.forEach(function (o) { o.shift.forEach(function (y) { if (y.id === id) x = y; }); }); if (x) formShift(x, d); });
        ctx.on('click', '[data-shift-tambah]', function (e, b) { formShiftBaru(b.getAttribute('data-shift-tambah'), d); });
        ctx.on('change', '.bdh-lab', function (e, i) {
          var tr = i.closest('[data-lab-i]'), x = d.items[+tr.getAttribute('data-lab-i')], v = i.value.replace(/[^\d]/g, ''), st = tr.lastElementChild; i.value = v === '' ? '' : n0(v); st.innerHTML = '<span class="muted kecil">Menyimpan…</span>';
          T('bdh.labSimpan', { tagihan_id: x.tagihan_id, kode: x.kode, nominal: v }, { diam: true }).then(function () { if (v !== '') x.kosong = false; else x.kosong = x.bayar > 0; x.lab = v === '' ? null : Number(v); }, function (er) { i.value = x.lab == null ? '' : n0(x.lab); UI.galat(er); }).then(function () {
            if (!tr.isConnected) return; st.innerHTML = statusLab(x); i.classList.toggle('isi-dulu', !!x.kosong); $('#labIngat', ctx.el).innerHTML = ingatLab(d);
            h.kosong = d.kosong = d.items.filter(function (y) { return y.kosong && !y.beku; }).length; var n = $('#labN', ctx.el); if (n) { if (h.kosong) n.textContent = h.kosong + ' kosong'; else n.remove(); }
          });
        });
        ctx.on('change', '[name=pakai_lab]', function (e, i) { $('[data-lab-teks]', i.closest('td')).textContent = i.checked ? 'Ya' : 'Tidak'; });
        ctx.on('click', '#bdhAturanSimpan', function (e, b) {
          var f = $('#bdhAturan', ctx.el), tindakan = $$('[data-tindakan]', f).map(function (tr) {
            var p = tr.querySelector('[name=persen]').value.trim();
            return { id: tr.getAttribute('data-tindakan'), persen: p === '' ? null : Number(p), bhp: angka(tr.querySelector('[name=bhp]').value), pakai_lab: tr.querySelector('[name=pakai_lab]').checked };
          });
          UI.kirim(b, f, function () { return T('bdh.aturanSimpan', { default: Number(f.querySelector('[name=default]').value), gf: angka(f.querySelector('[name=gf]').value), gf_mulai: f.querySelector('[name=gf_mulai]').value, tindakan: tindakan }); }).then(function (r) { UI.toast('Aturan jasa disimpan (' + r.khusus + ' tindakan khusus).'); Router.muatUlang(); }).catch(function () { });
        });
      });
    }
  });

  /* ---------- JASA SAYA (v2.7.0, F24.6): dokter hanya menerima rincian miliknya yang sudah dikirim klinik ---------- */
  Router.daftar('jasa', {
    judul: 'Jasa Saya',
    muat: function () { return [['jasa.saya', (W.HST.jasa || {}).per ? { periode: W.HST.jasa.per } : {}]]; },
    render: function (ctx) {
      var h = ctx.hst();
      return Q('jasa.saya', h.per ? { periode: h.per } : {}).then(function (d) {
        if (ctx.basi()) return;
        var j = d.jasa, i = d.daftar.indexOf(d.periode), br = function (l, v, k) { return '<div class="' + (k || '') + '"><span class="grow">' + l + '</span><b class="num">' + v + '</b></div>'; };
        var kepala = '<div class="hal-head"><div><div class="h1">Jasa Saya</div><div class="sub">Hanya kamu yang melihat rincian ini, selain Owner dan Bendahara.</div></div></div>';
        if (!j) { ctx.el.innerHTML = kepala + '<div class="kartu kosong"><div class="bulat">' + ik('hand-coins', 'b') + '</div><b>Belum ada rincian jasa</b><div class="muted">Rincian muncul di sini setelah klinik mengirimnya.</div></div>'; return; }
        var ST = { dikirim: ['kuning', 'Belum dibayar'], tanya: ['kuning', 'Menunggu jawaban klinik'], setuju: ['biru', 'Sudah sesuai, belum dibayar'], dibayar: ['hijau', 'Dibayar ' + F.tglPendek(j.tgl_bayar)] }[j.status];
        ctx.el.innerHTML = kepala + '<div class="tumpuk js-hal">' + (d.daftar.length > 1 ? '<div class="baris bdh-per"><button class="btn ghost kecil" data-geser="1"' + (i >= d.daftar.length - 1 ? ' disabled' : '') + ' aria-label="Bulan sebelumnya">' + ik('chevron-left', 'k') + '</button><b>' + esc(F.tgl(d.periode)) + '</b><button class="btn ghost kecil" data-geser="-1"' + (i <= 0 ? ' disabled' : '') + ' aria-label="Bulan berikutnya">' + ik('chevron-right', 'k') + '</button></div>' : '') +
          '<section class="kartu"><div class="baris antara wrap"><b>' + esc(F.tgl(d.periode)) + '</b><span class="badge ' + ST[0] + '">' + esc(ST[1]) + '</span></div><div class="js-total">' + esc(F.rp(j.total)) + '</div><div class="list-sederhana">' +
          br('Dibayar pasien', n0(j.kotor)) + br('Biaya lab', j.lab ? '− ' + n0(j.lab) : '0') + br('BHP', j.bhp ? '− ' + n0(j.bhp) : '0') + br('Biaya tindakan', n0(j.biaya)) + br('GF, ' + j.gf_shift + ' shift', j.gf ? '+ ' + n0(j.gf) : '0') + '</div></section>' +
          (j.baris.length ? '<section class="kartu"><b>Rincian tindakan</b><div class="list-sederhana">' + j.baris.map(function (x) {
            var kur = [n0(x.bayar)]; if (x.lab) kur.push('lab ' + n0(x.lab)); if (x.bhp) kur.push('BHP ' + n0(x.bhp));
            return '<div><div class="grow"><b>' + esc(x.tindakan) + ', ' + x.qty + 'x</b><div class="muted kecil">' + esc([F.tglPendek(x.tanggal), x.pasien].filter(Boolean).join(' · ')) + '</div><div class="muted kecil">' + (kur.length > 1 ? '(' + kur.join(' − ') + ')' : kur[0]) + ' × ' + x.persen + '%</div></div><b class="num">' + n0(x.fee) + '</b></div>';
          }).join('') + '</div></section>' : '') +
          (j.shift.length ? '<section class="kartu"><b>GF per shift</b><div class="list-sederhana">' + j.shift.map(function (x) { return '<div><div class="grow"><b>' + esc(F.tglPendek(x.tanggal)) + ', ' + esc(x.label) + '</b><div class="muted kecil">Biaya tindakan ' + n0(x.biaya) + '</div></div><b class="num">+ ' + n0(x.gf) + '</b></div>'; }).join('') + '</div></section>' : '') +
          (j.status === 'tanya' ? '<div class="banner kuning">' + ik('message-circle') + '<span><b>Pertanyaanmu:</b> ' + esc(j.pesan) + '</span></div>' : '') +
          (j.status === 'dikirim' || j.status === 'tanya' ? '<button class="btn hijau penuh" id="jsSetuju">' + ik('check') + 'Sudah sesuai</button><button class="btn ghost penuh" id="jsTanya">Ada yang mau ditanyakan</button>' : '') +
          '<button class="btn ghost penuh" id="jsPdf">' + ik('download') + 'Unduh PDF</button></div>';
        ctx.on('click', '[data-geser]', function (e, b) { h.per = d.daftar[i + Number(b.getAttribute('data-geser'))] || ''; Router.tampilkan(true); });
        ctx.on('click', '#jsPdf', function (e, b) { unduhPdf(b, Object.assign({ nama: d.dokter, fee: j.total }, j), d.periode, d.klinik, ST[1]); });
        ctx.on('click', '#jsSetuju', function (e, b) { UI.kirim(b, null, function () { return T('jasa.jawab', { periode: d.periode, sidik: j.sidik, jawaban: 'setuju' }); }).then(function () { UI.toast('Terima kasih. Klinik sudah diberi tahu.'); Router.muatUlang(); }).catch(function () { }); });
        ctx.on('click', '#jsTanya', function () {
          UI.sheet({
            judul: 'Ada yang mau ditanyakan', isi: '<form class="tumpuk" onsubmit="return false"><div class="field" data-f="pesan"><label for="jsP">Tulis pertanyaannya</label><textarea class="in" id="jsP" name="pesan" rows="4" maxlength="500" placeholder="mis. Biaya lab crown tanggal 12 sepertinya keliru">' + esc(j.pesan) + '</textarea></div></form>',
            tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Kirim ke klinik', ikon: 'send', kelas: 'grow', aksi: function (api, btn) {
              UI.kirim(btn, api.body, function () { return T('jasa.jawab', { periode: d.periode, sidik: j.sidik, jawaban: 'tanya', pesan: M.ambilForm(api.body).pesan }); }).then(function () { api.tutup(); UI.toast('Pertanyaan terkirim. Owner dan Bendahara bisa melihatnya.'); Router.muatUlang(); }).catch(function () { });
            } }]
          });
        });
      });
    }
  });
})(window);
