# Mille Dental Care Management System (MDCMS) v2.11.0

Aplikasi manajemen klinik gigi: jadwal & antrean, pasien, rekam medis (odontogram FDI, riwayat lama),
master data, tim klinik, profil klinik, kasir & kwitansi ber-QR, DP & pelunasan, pengingat WhatsApp,
obat, resep & stok, serta keuangan & laporan. Semua modul PRD v1.3 (Fase 1–4) aktif.
v1.3.0 menambah menu **Integrasi**: Login Google, WhatsApp Fonnte + pengaturan notifikasi, AI multi-penyedia, dan bot Telegram.
v1.4.0 (revisi 11 poin) merapikan alur jadwal → kasir → kwitansi WhatsApp, template WA kustom/AI, dan logo bank.
v1.5.0 (revisi 5 poin): status Selesai terkunci, urutan antrean, menu **Tanya AI**, antrean di atas grafik (HP), dan Shift 1/2.
v2.11.0: reservasi lewat dokter atau lewat tanggal dan jam, perangkat tepercaya untuk mengubah identitas pasien, kalimat beranda untuk Dokter, Perawat, dan Admin, grafik di beranda dokter, dan perbaikan NIK yang terhapus saat Admin mengubah pasien. **`Kode.gs`, `Logika.gs`, dan `docs/` berubah.**
v2.10.0: beranda dokter, kartu ulang tahun dengan dua pilihan, konfirmasi status di HP, kembali satu langkah, lebih cepat, dan ikon tanpa kotak. **`Kode.gs`, `Logika.gs`, `Integrasi.gs`, `Supabase.gs`, dan `docs/` berubah.**
v2.9.0: hari libur klinik, menu Analisis untuk Owner, AI di Analisis, ulang tahun, dan sumber pasien. **`Kode.gs`, `Logika.gs`, `AI.gs`, dan `docs/` berubah.**
v2.8.0: ganti dokter per tanggal, jadwal hari Minggu, logo baru, tombol cari di HP, dan Master Data tidak berubah saat update. **`Kode.gs`, `Logika.gs`, `Setup.gs`, `Supabase.gs`, dan `docs/` berubah.**
v2.7.0: uang kas untuk Admin, jumlah tindakan, biaya lab per pasien, BHP, jasa dokter setelah diskon dan lunas, GF per shift, dokter pengganti, menu Jasa Saya, dan status gaji. **`Kode.gs`, `Logika.gs`, dan `docs/` berubah.**
v2.6.0: semua pesan WhatsApp punya template yang bisa diubah (termasuk rekening dan QRIS), papan jadwal pindah sendiri di semua HP, pasien lama dicocokkan dengan nama dan tanggal lahir, status reservasi sama di WhatsApp dan halaman, warna kategori tindakan, dan bahasa santai dan hangat. **`Kode.gs`, `Logika.gs`, `Integrasi.gs`, `AI.gs`, dan `docs/` berubah.**
v2.5.0: alur status pasien wajib berurutan dan dijaga server, tombol **Isi Rekam Medis**, dan **Kirim rekening via WA** di lembar pembayaran. **`Kode.gs`, `Logika.gs`, dan `docs/` berubah.**
v2.4.0: Tanya AI bisa membaca data dan mengusulkan perubahan yang disetujui pengguna, menu **Reservasi**, halaman pasien lebih cepat, database **Supabase** yang bisa dikembalikan ke Spreadsheet, dan pengingat email/WhatsApp. **Backend (sekarang 7 berkas) dan `docs/` berubah.**
v2.3.0: konfirmasi reservasi sekali klik dari Overview, kabar otomatis ke pasien, batas jam per shift, dan titik Google Maps. **Backend dan `docs/` berubah.**
v2.2.0: halaman reservasi pasien (`docs/reservasi/`), durasi slot per dokter dan per tindakan, dan keuangan disembunyikan dari Admin. **Backend dan `docs/` berubah.**
v2.1.0: tampilan baru sage, krem, dan tembaga (PRD 7A). **Hanya folder `docs/` yang berubah**; backend tetap v2.0.0.
v2.0.0: menu disederhanakan, stok obat & resep, DP & pelunasan pengganti cicilan, kwitansi langsung tampil (cetak/PDF/WhatsApp),
papan jadwal berwarna, jenis kunjungan bebas, dan semua menu terbuka tanpa jeda.
v1.9.0: AI WA/Telegram menjawab sesuai konteks pesan terbaru (template reservasi tidak diulang), pemasukan lain di Bendahara,
Laporan hanya tampilan dengan laba sama seperti Bendahara, tombol Ambil alih lebih menonjol.
v1.8.0: gaya bahasa & instruksi tambahan AI, Tanya AI lewat Telegram untuk tim, AI menjawab WA bila staf diam 5 menit (Campuran),
peran & menu **Bendahara** (pendapatan, pengeluaran, gaji staf, jasa dokter).
v1.7.0: pilihan mode balasan WhatsApp (notifikasi saja / AI selalu / campuran) dan mode bot Telegram (perintah saja / chat AI / campuran);
chat pasien di Telegram masuk **Inbox WA** dengan tombol Ambil alih.
v1.6.0: WhatsApp masuk lewat webhook Fonnte, asisten AI di luar jam shift, menu **Inbox WA**, dan perbaikan Tanya AI di HP.

```
Peramban (PWA, GitHub Pages /docs)  ──POST text/plain──▶  Google Apps Script (REST JSON)  ──▶  Google Sheets atau Supabase, + Drive
```

## Struktur

| Folder | Isi |
|---|---|
| `backend/` | Ditempel ke Apps Script (7 berkas): `appsscript.json`, `Kode.gs` (API, cache, DB), `Logika.gs` (aturan bisnis), `Setup.gs` (setup, backup, migrasi), `AI.gs` (penyedia AI + Isi dengan AI), `Integrasi.gs` (Login Google, Fonnte, bot Telegram), `Supabase.gs` (database Supabase, salinan ke Spreadsheet, pengingat) |
| `docs/reservasi/` | Halaman reservasi untuk pasien, tanpa login . `index.html` dirakit `tools/build.js` dari `tools/reservasi.html`, `docs/js/reservasi.js`, dan `docs/css/reservasi.css`; jangan diedit langsung |
| `docs/` | Frontend statis + PWA (`index.html`, `css/`, `js/`, `manifest.json`, `sw.js`). Diterbitkan GitHub Pages dari folder `/docs` |
| `shared/logika.js` | **Sumber tunggal** logika bisnis. Disalin ke `backend/Logika.gs` dan `docs/js/logika.js` |
| `tools/build.js` | Salin logika, buat sprite ikon, sinkronkan versi cache PWA, cek sintaks |
| `tests/` | Simulator GAS + uji backend (182), integrasi (93, layanan luar ditiru), dan uji per versi: v1.4.0 (69), v1.5.0 (49), v1.6.0 (75), v1.7.0 (70), v1.8.0 (119), v1.9.0 (50), v2.0.0 (61), v2.2.0 (75), v2.3.0 (56), v2.4.0 AI & reservasi (45), v2.4.0 database (58, butuh PostgreSQL lokal), v2.5.0 alur status (81, di mode Spreadsheet, Supabase, dan setelah pindah bolak-balik), v2.6.0 (140, sama), v2.7.0 (210, Spreadsheet dan Supabase), v2.8.0 (180, sama), v2.9.0 (199, sama), v2.10.0 (105, sama), v2.11.0 (141, sama). `tests/ukur.js <jumlah catatan>` mengukur data yang dibaca tiap simpan |

## Pemasangan

Ikuti artifact **Panduan Pasang Mille DCMS** (salin nama & isi tiap berkas backend). Ringkasnya:

1. Buat proyek Apps Script, tempel 7 berkas `backend/`, jalankan `setupAppEnvironment` sekali (hanya saat pemasangan pertama, tidak saat update).
   Log menampilkan sandi akun `owner` dan `darurat` **sekali saja**.
2. Deploy → Web app (Execute as: Me, Who has access: Anyone). Salin URL `/exec`.
3. Isi `docs/js/config.js` → `GAS_API_URL: '<URL /exec>'`. Kosong = Mode Demo (data contoh di peramban).
4. Push ke GitHub (repo Public), Settings → Pages → branch `main`, folder `/docs`.
5. Jalankan `pasangPemicu` (backup harian 01.00 WIB + cache hangat tiap 5 menit).

## Mode Demo

Bila `GAS_API_URL` kosong, aplikasi berjalan sepenuhnya di peramban dengan logika yang sama.
Akun demo: `owner/Owner123`, `drg.andi/Dokter123`, `rina/Perawat123`, `dewi/Admin1234`.
(Hanya untuk demo; tidak ada di backend asli.)

## Keamanan

- Rahasia hanya di **Script Properties**: `SESSION_SECRET`, `EMERGENCY_*`, `FONNTE_TOKEN`, `GOOGLE_CLIENT_ID`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `AI_KEY_<id>`, `SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_KUNCI`. Tidak ada di kode, Sheets, atau frontend.
  Owner mengisinya dari menu **Integrasi** (allowlist di server, balasan hanya tersamar, audit tanpa nilai).
- Sandi: hash HMAC 300 iterasi + salt, perbandingan waktu-konstan, kunci 15 menit setelah 5 gagal.
- Token sesi HMAC 12 jam (diperpanjang otomatis), dicabut saat ganti sandi / akun dinonaktifkan.
- Identitas pasien hanya bisa diubah Admin dari PC yang didaftarkan Owner (Profil Klinik → Perangkat), diperiksa di server (v2.11.0).
- Berkas pasien di Drive privat, hanya bisa diambil lewat API sesuai peran. Sel Sheets dilindungi dari formula injection.

## Performa (gas-scale-turbo2)

Tabel dimuat ke memori + cache berversi (L1), respons per pengguna di-cache (L2), tulis dikumpulkan lalu 1 `setValues` per blok,
login → dashboard 1 panggilan, simpan + muat ulang daftar 1 panggilan (`_sesudah`), batch baca, SWR 30 dtk, prefetch semua menu peran itu
setelah login & saat kursor mendekat, satu detak pengecekan berkala (45 dtk aktif / 2 menit diam).

## Pengembangan

```bash
node tools/build.js        # setelah mengubah shared/logika.js atau aset
for f in tests/uji-*.js; do node "$f" | tail -1; done   # semua uji
```

Setelah mengubah backend: Apps Script → Deploy → Manage deployments → Edit → New version.
Setelah edit langsung di Sheets: jalankan `bersihkanCache` (atau `sinkronSkema` bila menambah kolom).

## Fungsi editor (Setup.gs)

`setupAppEnvironment`, `sinkronSkema`, `pasangPemicu`, `backupHarian`, `resetSandiOwner`, `resetAksesDarurat`,
`izinkanEmail`, `kembaliKeSpreadsheet` (keduanya di `Supabase.gs`), `rotasiSecretSesi`, `simpanTokenFonnte`, `isiDataContoh`, `hapusDataContoh`, `pindaiMigrasiPasien` (dry-run), `jalankanMigrasiPasien`.

## Impor pasien dari spreadsheet lama (sekali jalan)

`backend/ImporPasienLama.gs` ditempel terpisah di Apps Script, tanpa deploy ulang: `lihatPasienLama` (uji coba), `imporPasienLama`, `batalkanImporPasienLama`.
NRM lama disimpan di `no_rm_lama`; `no_rm` tetap berurutan. NIK, tanggal lahir, atau nomor WA yang tidak sah dikosongkan dan ditulis di spreadsheet "Daftar cek impor pasien lama".
Untuk data klinik ini pakai berkas tersebut, bukan `jalankanMigrasiPasien`, yang tidak mengenal judul `NRM` dan tanggal bernama bulan. Uji: `node tests/uji-impor-pasien-lama.js`.

## Data contoh

- Mode Demo otomatis berisi data contoh (64 pasien, jadwal, rekam medis, resep, tagihan, DP, stok, WA).
- Backend asli: jalankan `isiDataContoh` dari editor untuk mencoba semua modul, lalu `hapusDataContoh`
  sebelum klinik mulai dipakai sungguhan (hanya menghapus data berawalan `PSN-D1…` dan turunannya).

## Pembaruan v2.11.0 (cara reservasi, perangkat tepercaya, beranda dokter)

1. **Reservasi** (`docs/js/reservasi.js`): layar baru `cara`. `urut()` menyusun langkah sesuai `S.cara` (`dokter` atau `waktu`). Jadwal gabungan dirakit di browser dari `resv.slot` tiap dokter, jadi server tidak berubah.
2. **Perangkat tepercaya** (`shared/logika.js`): tabel `Perangkat`, aksi `perangkat.data`, `perangkat.daftar`, dan `perangkat.cabut`. Peramban menyimpan kunci bertanda tangan `SESSION_SECRET` di `localStorage` (`mdcms_perangkat`) dan mengirimnya sebagai `perangkat` di tiap permintaan. Database tidak menyimpan kuncinya.
3. **Setiap kode yang mengubah tabel `Pasien` harus memanggil `bolehIdentitas(ctx)` atau `wajibPerangkat(ctx)`.** Yang sudah: `pasien.simpan`, `data.rapikan`, `resv.konfirmasi`, `kasir.kirimWA`, dan usulan Tanya AI. Kode galatnya `PERANGKAT`.
4. `perangkat.data` sengaja tidak ada di `CACHE_AKSI`, karena cache itu per akun sedangkan jawabannya per perangkat.
5. `rotasiSecretSesi` membatalkan semua kunci. Owner perlu mendaftarkan PC lagi.
6. **Beranda dokter:** `dash.beranda` untuk dokter bertambah `grafik` (`m` minggu, `b` bulan), dari `grafikDokter` di `shared/logika.js`. Kalimat ada di `SEMANGAT` dan `KUTIPAN` (`docs/js/halaman.js`).
7. **Beranda Perawat dan Admin:** kartu kalimat dari `SEMANGAT_STAF` (`docs/js/halaman.js`), hanya di tampilan.
8. **Perbaikan NIK:** `pasien.simpan` membiarkan NIK lama bila `nik` tidak dikirim. String kosong tetap mengosongkan (Owner).

**Upgrade dari v2.10.0:** tempel ulang `Kode.gs` dan `Logika.gs`. **Dari v2.9.0:** tambah `Integrasi.gs` dan `Supabase.gs`. Lalu Deploy → Manage deployments → Edit → **New version** → ganti `docs/` (pertahankan `docs/js/config.js`) → Owner membuka aplikasi di PC klinik → Profil Klinik → Perangkat → **Daftarkan PC ini**. Jangan jalankan `setupAppEnvironment`. Tidak ada izin baru dan SQL Supabase tidak diulang.

## Pembaruan v2.10.0 (beranda dokter, status, kecepatan)

1. **Beranda:** aksi `dash.beranda`. Dokter hanya menerima `{hari, pasien, ultah}`; peran lain tetap isi `dash.data`. Kata penyemangat ada di `SEMANGAT` (`docs/js/halaman.js`).
2. **Kembali satu langkah:** aksi `jadwal.mundur` dan `CC.mundurJadwal`. Sengaja terpisah dari `ALUR_JADWAL` supaya tidak menjadi pilihan langkah maju atau dipakai Tanya AI. Terkunci bila kunjungan punya rekam medis, resep, atau tagihan.
3. **Cache terarah:** tiap jawaban baca membawa `dep` (tabel yang dibaca) dan tiap tulisan membawa `tab` (tabel yang berubah). Perubahan di luar tabel menaikkan versi `umum` dan menyegarkan semuanya. Kode yang menulis Script Property harus lewat `setProp` atau `setRahasia`.
4. **`Audit_Log` hanya ditambah** (`TABEL_TAMBAH`). Nomor baris berikutnya diingat di cache. Bila salah, database menolak seluruh simpanan, lalu dihitung ulang dan dikirim sekali lagi.
5. **Cermin Spreadsheet:** `cerminSingkat_` membaca dan membandingkan di luar kunci. Kunci hanya dipegang saat menulis, dan hasil banding dibuang bila versi tabelnya berubah.
6. **Boot di `localStorage`** (`mdcms_boot`), tanpa data pasien, dihapus saat keluar.
7. **Ikon** `docs/icons/logo-*.png`. Nama berkas baru supaya Chrome mengenali ikonnya berubah. Nama lama tetap ada dengan gambar yang sudah bersih.

**Upgrade dari v2.9.0:** tempel ulang `Kode.gs`, `Logika.gs`, `Integrasi.gs`, `Supabase.gs` → Deploy → Manage deployments → Edit → **New version** → ganti `docs/` (pertahankan `docs/js/config.js`). Jangan jalankan `setupAppEnvironment`. Tidak ada izin baru dan SQL Supabase tidak diulang.

## Pembaruan v2.9.0 (hari libur, Analisis, AI, ulang tahun)

1. **Hari libur** disimpan di `Shift_Jasa` sebagai `LBR-<tgl>`, status `libur`. Karena `shiftRentang` membuang shift di hari libur, GF, jam pendaftaran, dan Tim Bertugas ikut sendiri. Aksi `praktik.libur*`.
2. **Analisis** (`docs/js/analisis.js`, aksi `analisis.*`, hanya Owner). Semua angka dihitung di `shared/logika.js`. Target disimpan di Pengaturan `an_target`.
3. **AI di Analisis:** `apiAiAnalisis_` di `backend/AI.gs`. Bahannya hanya dari `CC.analisisBahan` (daftar isian tetap, kelompok di bawah 5 disamarkan) dan `CC.bersihTanya`. Jangan menambahkan baris data pasien ke sana.
4. **Ulang tahun:** `dash.data` bagian `ultah`, aksi `ultah.kirim`. `tim.list` tidak mengirim `tgl_lahir` ke selain Owner dan orangnya sendiri.
5. **Kolom baru** `tgl_lahir` (Dokter, Pegawai) dan `tahu_dari` (Pasien, Reservasi_WA), dibuat sendiri di Sheets dan Supabase.
6. **Template WhatsApp baru** `libur`, `ajak_lama`, `ultah_pasien`, `ultah_tim` (total 28).

**Upgrade dari v2.8.0:** tempel ulang `Kode.gs`, `Logika.gs`, `AI.gs` → Deploy → Manage deployments → Edit → **New version** → ganti `docs/` (pertahankan `docs/js/config.js`). Jangan jalankan `setupAppEnvironment`. Tidak ada izin baru dan SQL Supabase tidak diulang.

## Pembaruan v2.8.0 (dokter praktik, hari Minggu, logo)

1. **Halaman Dokter Praktik** (`docs/js/praktik.js`, aksi `praktik.*`), tab di menu Jadwal untuk Owner, Admin, Dokter. Hak akses dijaga server dan tidak memuat angka uang.
2. **Satu sumber jadwal per tanggal:** `shiftRentang` di `shared/logika.js`. Halaman pendaftaran, jadwal, Tim Bertugas, jasa, dan GF membacanya.
3. **Disimpan di `Shift_Jasa`:** `SHF-<tgl>-<shift>-<dokter>` (pengganti), `MNT-SHF-…` (permintaan), `MGU-<tgl>` (hari Minggu). Pengaturan `minggu_mulai`, `minggu_jam`, dan `minggu_batas` (jam mulai terakhir reservasi hari Minggu, 13:00).
4. **Template WhatsApp baru** `ganti_dokter` dan `minta_ganti` (total 24).
5. **Logo** di `docs/icons/mille-*.png`. Logo unggahan lama tetap tersimpan; unggahan baru ditandai `logo_v`.
6. **`isiDataAwal_` hanya berjalan saat pemasangan pertama** (Script Property `DATA_AWAL`).
7. **Tabel Supabase yang belum ada dibuat sendiri**, termasuk saat `setupAppEnvironment` dijalankan.

**Upgrade dari v2.7.0:** tempel ulang `Kode.gs`, `Logika.gs`, `Setup.gs`, `Supabase.gs` → Deploy → Manage deployments → Edit → **New version** → ganti `docs/` (pertahankan `docs/js/config.js`). Jangan jalankan `setupAppEnvironment`. Tidak ada izin baru.

## Pembaruan v2.7.0 (uang kas, jasa dokter, GF, gaji)

1. **Uang Kas** (`kas.list`, `kas.simpan`, `kas.hapus`) di menu Kasir. Disimpan di `Pengeluaran` dan `Pemasukan_Lain` dengan `oleh_id`. Admin hanya menerima catatannya sendiri dan hanya bisa mengubahnya di hari yang sama; dijaga di server.
2. **Jumlah tindakan.** `rm.simpan` menerima `rincian_tindakan[{id, harga, qty, lab}]`. Jumlah ikut ke tagihan, kwitansi, riwayat, jasa, dan stok bahan.
3. **Biaya lab dan BHP.** Biaya lab per pasien di `Tagihan.lab`, dilengkapi di *Bendahara → Jasa dokter → Biaya lab*. BHP dan tanda *Pakai lab* di *Aturan jasa*. Angka biaya lab lama di aturan disimpan sebagai catatan dan tidak dipakai menghitung.
4. **Hitungan jasa** ada di satu tempat, `hitungJasa` di `shared/logika.js`: (harga setelah diskon − lab − BHP × jumlah) × persen, hanya dari tagihan lunas. `Tagihan.jasa_id` memastikan satu tagihan hanya dibayar sekali.
5. **GF per shift** (`gf_nominal`, `gf_mulai`). Shift dibaca dari jadwal praktik; perubahannya (pengganti, tidak praktik, tambahan) di tab `Shift_Jasa`. Jadwal praktik lama disimpan di `Dokter.jadwal_riwayat` supaya shift yang lewat tidak berubah.
6. **Rincian sebelum dibayar** (`bdh.jasaKirim`, `jasa.saya`, `jasa.jawab`), tab `Jasa_Kirim`, template WhatsApp `jasa_dokter`, dan PDF. Persetujuan dokter terikat pada sidik angka, jadi batal sendiri bila angkanya berubah.
7. **Gaji staf** `Gaji_Bayar.status`. Kosong berarti catatan lama dan dianggap sudah dibayar.
8. **Tabel dan kolom baru** dibuat otomatis di Spreadsheet dan Supabase. Uji v1.8.0, v1.9.0, v2.0.0, v2.6.0, dan backend disesuaikan pada aturan jasa, gaji, dan jumlah template (22).

**Upgrade dari v2.6.0:** tempel ulang `Kode.gs` dan `Logika.gs` → Deploy → Manage deployments → Edit → **New version** → ganti `docs/` (pertahankan `docs/js/config.js`). Tidak ada izin baru dan SQL Supabase tidak perlu dijalankan ulang.

## Pembaruan v2.6.0 (template pesan, jadwal ikut pindah, pasien lama)

1. **Template semua pesan WhatsApp** (21 jenis). Teks bawaan di `CC.TEMPLATE_DASAR` dan `CC.TEMPLATE_WA_BARU`, keterangan dan isian di `INFO_TPL`. Template yang belum ada di database tetap tampil dan baru ditulis saat disimpan. Baris yang masih sama persis dengan bawaan versi lama (`TPL_LAMA`) tampil dan dikirim memakai bawaan baru; yang sudah diubah tidak ditimpa. Balasan bebas dari AI bukan template, diatur lewat gaya bahasa dan instruksi.
2. **Rekening dan QRIS** (`kasir.rekeningWA`, `CC.pesanRekening`). QRIS statis dilampirkan sebagai gambar bila paket Fonnte Super, Advanced, atau Ultra (dicek lewat `device`, diingat 1 jam). Paket lain, lampiran yang ditolak, dan mode wa.me mengirim tautan gambarnya.
3. **Papan jadwal ikut pindah.** `GET /exec?j=1` hanya mengembalikan nomor versi tab `Jadwal` dari CacheService, tanpa membaca database. Peramban menanyakannya tiap 8 detik (20 detik bila layar didiamkan 2 menit) selama halaman Jadwal terlihat, dan mengambil daftar hanya bila berubah.
4. **Pasien lama** (`resv.cekPasien`, `resv.kirim`) dicocokkan dengan nama lengkap dan tanggal lahir. Nomor WhatsApp hanya tujuan kabar. `ringkasResv` memberi `wa_beda`, `wa_dari_data`, dan `mirip` untuk tanda di kartu Admin.
5. **Status reservasi** satu sumber: `CC.STATUS_PUBLIK`. `resv.status` mengembalikan `label` dan `pesan` dari template yang sama dengan pesan WhatsApp. Halaman memeriksa ulang tiap 20 detik saat menunggu.
6. **Warna kategori bawaan** baru di `CC.WARNA_KATEGORI`. Warna pilihan Owner tidak berubah.
7. **Bahasa** AI dan pesan bawaan santai dan hangat. Pilihan *Sopan* perlu dipilih ulang sekali, karena versi lama tidak membedakan bawaan dan pilihan.
8. **Kolom baru** `Jadwal.status_oleh` dan `Log_WA.lampiran`, dibuat otomatis di Spreadsheet dan Supabase. Uji v1.6.0, v1.8.0, v1.9.0, v2.2.0, v2.3.0, dan backend disesuaikan pada teks bawaan, gaya bawaan, dan cara mencocokkan pasien lama.

**Upgrade dari v2.5.0:** tempel ulang `Kode.gs`, `Logika.gs`, `Integrasi.gs`, dan `AI.gs` → Deploy → Manage deployments → Edit → **New version** → ganti `docs/` (pertahankan `docs/js/config.js`). Tidak ada izin baru dan SQL Supabase tidak perlu dijalankan ulang.

## Pembaruan v2.5.0 (alur status pasien)

1. **Alur wajib:** Terjadwal → Hadir → Sedang Tindakan → Menunggu Kasir → Selesai. Aturannya satu, `CC.langkahJadwal` dan `CC.tolakLangkah` di `shared/logika.js`, dipakai server, tampilan, dan Tanya AI. Berlaku sama di mode Spreadsheet dan Supabase.
2. **Hak per langkah:** *Pasien Hadir* dan *Mulai Tindakan* oleh Owner, Admin, Dokter (jadwalnya sendiri), dan Perawat. *Selesai* dan *Batal* hanya Owner dan Admin; *Batal* hanya dari Terjadwal atau Hadir. Jadwal yang salah dibatalkan bisa dipulihkan ke Terjadwal oleh Owner dan Admin.
3. **Ke kasir otomatis:** rekam medis yang disimpan saat *Sedang Tindakan* memindahkan pasien ke *Menunggu Kasir*, juga tanpa biaya. Saat masih Terjadwal atau Hadir, statusnya tetap.
4. **Tombol:** *Ke Kasir* diganti *Isi Rekam Medis* (dokter). Kunjungan di *Menunggu Kasir* tanpa tagihan yang belum dibayar mendapat tombol *Selesai* untuk Owner dan Admin.
5. **Kirim rekening via WA** (`kasir.rekeningWA`) muncul di lembar pembayaran hanya untuk metode berjenis *Transfer Bank*. Nomornya dari *Profil Klinik → Pembayaran*.
6. **Skema tidak berubah.** Uji v1.4.0, v1.5.0, dan v2.0.0 disesuaikan karena dulu melompati status.

**Upgrade dari v2.4.0:** tempel ulang `Kode.gs` dan `Logika.gs` → Deploy → Manage deployments → Edit → **New version** → ganti `docs/` (pertahankan `docs/js/config.js`). Tidak ada izin baru dan SQL Supabase tidak perlu dijalankan ulang.
Dari versi sebelum v2.4.0: tempel ulang ketujuh berkas dan ikuti langkah v2.4.0 di bawah (termasuk `izinkanEmail`).

## Pembaruan v2.4.0 (AI + data, menu Reservasi, Supabase)

1. **Tanya AI + data.** AI membaca data sesuai peran (`CC.AI_BACA`) dan mengusulkan tambah/ubah/hapus (`CC.AI_TULIS`). Kartu usulan menampilkan isi lama dan baru; data ditulis setelah *Setujui* (`ai.setuju`: sekali pakai, terikat akun, 30 menit, batal bila datanya sudah berubah).
   Tidak bisa lewat AI: pembayaran, gaji, akun dan sandi, kunci, isi rekam medis, hapus pasien, pindah database. NIK, foto, dan akun tidak dikirim ke penyedia AI. *Periksa dan rapikan data* berjalan tanpa AI.
2. **Menu Reservasi** (`#/reservasi`, aksi `resv.list`) untuk Owner, Admin, Dokter, dan Perawat, juga di menu bawah HP. Dokter dan Perawat hanya melihat. Tab Reservasi di Pesan Masuk dialihkan ke sini.
3. **Halaman pasien** menjadi satu berkas HTML (CSS, ikon, skrip, dan isi awal di dalamnya). Di jaringan tiruan 3G lambat, tombol siap dipakai dari 1,8 detik menjadi 0,6 detik; data awal dari 72 KB menjadi 15 KB. Font dimuat belakangan.
4. **Database Supabase** (*Integrasi → Database*). Apps Script tetap satu-satunya API; peramban tidak menyentuh Supabase. Akses lewat fungsi `mdcms_*` dengan Publishable key + kunci aplikasi (di database hanya hash-nya); semua tabel ber-RLS tanpa izin.
   Pindah dua arah per tabel, isi dicocokkan sebelum database diganti. Selama Supabase aktif, data disalin ke Spreadsheet tiap 5 menit. Bila Supabase putus, aplikasi tetap bisa dibaca dari salinan itu.
5. **Pengingat** bila tidak ada data yang diubah selama N hari (bawaan 3): satu pesan ke email dan/atau WhatsApp.

**Upgrade:** tempel ulang 7 berkas `backend/` (berkas baru `Supabase.gs`) → jalankan **`izinkanEmail`** di editor dan tekan *Izinkan* → Deploy → Manage deployments → Edit → **New version** → ganti `docs/` (pertahankan `docs/js/config.js`).
Izin harus diberikan sebelum deploy, karena `appsscript.json` menambah izin kirim email. Setelah upgrade aplikasi tetap memakai Spreadsheet sampai Owner menekan *Pindahkan ke Supabase*.

## Pembaruan v2.3.0 (reservasi lebih mudah)

1. **Overview Owner dan Admin** menampilkan reservasi yang menunggu. *Konfirmasi* mendaftarkan pasien, membuat jadwal, dan mengabari pasien dalam satu klik.
2. **Kabar otomatis** saat dikonfirmasi atau ditolak lewat Fonnte atau bot Telegram, dikirim di luar LockService. Tanpa token Fonnte, muncul satu tombol WhatsApp berisi pesan jadi.
3. **Halaman pasien:** pilihan perawatan tertentu dihapus, keperluan bisa ditulis sendiri, dan pasien lama yang tidak terdaftar dialihkan ke Pasien Baru.
4. **Jam mulai terakhir** reservasi online: `resv_batas_1` (11:00) dan `resv_batas_2` (19:00), diubah di *Profil Klinik → Pengaturan*.
5. **Titik Google Maps** (`maps_url`) di *Profil Klinik*, dipakai halaman reservasi, pesan konfirmasi, dan asisten AI.
6. **Skema tidak berubah.** Upgrade: tempel ulang 6 berkas `backend/` → Deploy → New version → ganti `docs/` (pertahankan `docs/js/config.js`).

## Pembaruan v2.2.0 (reservasi online, durasi slot, hak akses Admin)

1. **Halaman reservasi** `<alamat aplikasi>/reservasi/` untuk Pasien Baru dan Pasien Lama. Jam tampil *Tersedia* atau *Penuh* tanpa nama pasien lain.
2. **Konfirmasi:** reservasi masuk ke *WhatsApp → Pesan Masuk → Reservasi* berstatus *Menunggu konfirmasi staf* dan jamnya langsung ditahan. Konfirmasi membuat jadwal, tolak membuka jamnya lagi.
   Pengiriman diproses di dalam LockService, jadi jam yang sama tidak bisa diterima dua kali.
3. **Durasi slot:** durasi khusus tindakan (`Master_Tindakan.durasi_khusus`) → durasi dokter (`Dokter.durasi_slot`) → 30 menit.
4. **Admin tanpa keuangan:** dashboard, total Kasir, Laporan (`lap.data` khusus Owner), dan ringkasan keuangan Tanya AI. Kasir dan kwitansi per pasien tetap berjalan.
5. **Skema:** hanya menambah kolom, otomatis pada permintaan pertama (`pastikanSkema_`).

**Upgrade dari v2.0.0 atau v2.1.0:** tempel ulang 6 berkas `backend/` → Deploy → Manage deployments → Edit → New version → ganti folder `docs/`
(pertahankan `docs/js/config.js`) → commit dan push. Setelah itu Owner mengisi jadwal praktik dan durasi dokter di *Tim Klinik*.

## Pembaruan v2.1.0 (tampilan saja)

1. **Gaya baru di semua halaman:** kartu krem timbul, latar sage bergelombang, aksen tembaga, dan sidebar dengan menu aktif berbentuk pil. Tema terang dan gelap.
2. **Fungsi tidak berubah:** berkas `backend/`, `shared/logika.js`, dan database sama persis dengan v2.0.0. Tidak perlu deploy ulang Apps Script.
3. **Pasang:** ganti isi folder `docs/` (pertahankan `docs/js/config.js`), lalu commit dan push.
4. **Nomor versi:** halaman masuk dan Akun tetap menulis v2.0.0 karena itu nomor logika dan server. Versi aset frontend (`VERSI_ASET` di `tools/build.js`) adalah 2.1.0.
5. **Warna aksen** di Profil Klinik tetap berfungsi. Nilai bawaan `#1F5A73` kini tampil sebagai palet baru; di kwitansi warnanya tetap seperti semula.
6. **Komposisi Tindakan:** warna kategori bawaan ditampilkan dalam palet baru. Kategori yang warnanya dipilih Owner sendiri memakai warna pilihan itu.

## Pembaruan v2.0.0 (penyederhanaan, obat & resep, DP & pelunasan)

1. **Menu lebih sedikit:** *Cicilan* dihapus; *Inbox WA* → tab **Pesan Masuk** di WhatsApp; *Bendahara* → tab di **Keuangan** (Owner);
   *Inventaris* → **Obat & Stok**. Alamat lama (`#/cicilan`) diarahkan ke Kasir. Hak akses tidak berubah.
2. **Obat & resep:** barang berkategori *Obat* punya `harga` dan `aturan_pakai`. Dokter menulis resep di formulir Rekam Medis Baru; stok terpotong,
   obat berharga masuk tagihan, resep tampil di *Obat & Stok → Resep* (Disiapkan → Diserahkan) dan bisa dicetak. Aksi: `resep.list`, `resep.get`, `resep.serahkan`.
3. **DP & pelunasan:** hanya untuk tindakan bertanda `Master_Tindakan.perlu_dp`; `dp` = nominal yang disarankan. Tindakan lain wajib lunas (dicek server).
   Pengingat WhatsApp `pelunasan` (bawaan 14 hari) menggantikan pengingat cicilan.
4. **Kasir satu lembar & kwitansi langsung tampil:** `kasir.bayar` mengembalikan `kwitansi` dan `wa` dalam jawaban yang sama. Cetak A5/80 mm/58 mm,
   unduh PDF (dibuat di peramban, `docs/js/kwitansi.js`; QR di `docs/js/qr.js`, pustaka qrcode-generator, lisensi MIT), kirim WhatsApp (`kasir.kirimWA`).
   `dibayar_sebelum` mencegah pembayaran ganda saat koneksi putus.
5. **Jadwal:** jenis kunjungan teks bebas (maks. 60 huruf), warna tetap per status, tombol langkah berikutnya di setiap kartu.
6. **Data cicilan v1.x tidak dihapus.** Tab `Rencana_Perawatan`, `Cicilan`, `Master_Paket_Ortho` tetap dibaca untuk laporan & kwitansi lama.
   Sisa paket berjalan bisa diubah menjadi tagihan pelunasan dari Kasir (`kasir.alihkanCicilan`, aman diulang).

**Upgrade dari versi mana pun:** tempel ulang 6 berkas backend → Deploy → Manage deployments → Edit → **New version** → unggah ulang folder `docs/`
(pertahankan `docs/js/config.js`). Tab `Resep` dan kolom baru dibuat otomatis pada permintaan pertama (`pastikanSkema_`); `sinkronSkema` tetap bisa
dijalankan manual. Setelah itu Owner menandai perawatan yang boleh DP di *Master Data* dan mengisi harga serta aturan pakai obat di *Obat & Stok*.

## Pembaruan v1.2.0 (Revisi 2)

- **Tim Klinik**: username dan sandi akun bisa diubah (Ubah → bagian *Akun login*). Sandi baru mengakhiri semua sesi akun itu;
  centang "Wajib ganti sandi" mengatur apakah akun diminta ganti sandi saat login berikutnya.
- **Jadwal praktik dokter**: pilih hari praktik lalu isi jam mulai dan selesai per hari.
- **Rekam medis**: Odontogram kini di bawah Keluhan, sebelum Objektif.
- **Pembayaran** (Profil Klinik → tab Pembayaran): tambah, ubah, nonaktifkan, hapus metode (Tunai, Transfer/nomor rekening,
  QRIS statis dengan gambar QR, Virtual Account, dan lainnya). Info rekening/QR tampil di Kasir saat memilih metode.
  Metode yang sudah dipakai transaksi dinonaktifkan, tidak dihapus. Grup "Metode Pembayaran" di Master Data dipindah ke sini.
- **Peran**: Admin, Kasir, dan Resepsionis digabung menjadi satu peran **Admin** (jabatan lama otomatis dipetakan).
- Upgrade dari v1.1.0: tempel ulang 4 berkas backend, jalankan `sinkronSkema` (membuat tab Metode_Bayar dan menggabungkan
  jabatan), lalu Deploy → Manage deployments → Edit → New version.

## Pembaruan v1.1.0 (Revisi 1)

- Rekam medis baru: kolom **Objektif** sebelum Diagnosa; biaya tindakan bawaan master tarif, bisa disesuaikan dokter,
  otomatis jadi tagihan di Kasir dan memotong stok bahan.
- Sidebar selalu tampil penuh (tanpa tombol sembunyi). Durasi dihapus dari form jadwal & master data (internal 30 menit).
- Modul Kasir, Cicilan, WhatsApp, Inventaris, Laporan aktif. Cek keaslian kwitansi publik: `#/cek-kwitansi?no=…&k=…`.
- Upgrade dari v1.0.0: tempel ulang 4 berkas backend, jalankan `sinkronSkema` (menambah kolom baru tanpa menyentuh data),
  izinkan akses baru (UrlFetch untuk Fonnte), lalu Deploy → Manage deployments → Edit → New version.

## Pembaruan v1.3.0 (Integrasi)

Menu baru **Pengaturan → Integrasi** (khusus Owner), lima tab: Ringkasan, Login Google, WhatsApp, AI, Telegram.

- **Login Google**: tempel OAuth Client ID, isi email Google tiap akun. Tombol *Masuk dengan Google* muncul di halaman login.
  Hanya email terdaftar & akun aktif yang bisa masuk; username + sandi tetap berfungsi. Token Google diverifikasi di server.
- **WhatsApp**: pilih semi-otomatis (wa.me) atau otomatis (Fonnte), simpan & uji token Fonnte (status perangkat, kuota, pesan tes),
  pilih notifikasi yang dikirim (H-1/H-2/H-3 jadwal, kontrol, cicilan H-n/H-0, tunggakan, **konfirmasi jadwal baru**, **terima kasih + kwitansi**),
  kirim harian otomatis pada jam tertentu, dan ubah template. Pengiriman tetap lewat pemicu `pemicuHangat` (jalankan `pasangPemicu`).
- **AI**: Gemini, Groq, OpenRouter, Mistral (+ OpenAI-compatible lain), failover, pilih model lewat dropdown, uji otomatis.
  Tombol **✨ Isi dengan AI** di formulir Rekam Medis & Pasien (teks/dikte/foto → kolom terisi, tetap diperiksa sebelum Simpan).
- **Telegram**: token BotFather → *Sambungkan bot* (webhook ber-rahasia) → daftarkan Chat ID tiap anggota tim.
  Catatan/foto ke bot → AI merapikan → tombol ✅ Simpan. Dokter = Rekam Medis Baru (tagihan & stok ikut), Owner/perawat = Riwayat Lama,
  Owner/Admin/dokter = pasien baru. Chat yang tidak terdaftar hanya dibalas Chat ID-nya.
- Skema: kolom `email` di `Pengguna`, tab baru `Pengaturan_AI`. Setelah memperbarui kode jalankan `sinkronSkema` sekali.

## Pembaruan v1.4.0 (revisi 11 poin)

1. **Template WhatsApp kustom**: menu WhatsApp → tab Template → *Tambah template* / *Buat dengan AI* (tombol AI muncul bila penyedia AI aktif).
   Template kustom bisa diubah & dihapus, dipakai lewat *Pesan bebas → Pakai template*. `{nama}` dan `{nama_klinik}` terisi otomatis.
2. **Kolom pencarian pasien** tidak lagi terisi otomatis oleh peramban (mis. tulisan "owner").
3. **Status jadwal otomatis**: dokter menyimpan rekam medis baru → kartu pasien hari itu pindah ke *Menunggu Kasir*
   (tanpa biaya → langsung *Selesai*). Tagihan lunas → *Selesai*.
4. **Notifikasi Kasir**: angka merah di menu Kasir + pemberitahuan "… menunggu di Kasir" (dicek tiap 45 detik).
5. **Kwitansi + ucapan terima kasih via WhatsApp** setelah pembayaran (tagihan & cicilan): mode otomatis → antrean Fonnte;
   mode semi → WhatsApp langsung terbuka berisi kwitansi. Bisa dimatikan di Integrasi → WhatsApp (notifikasi "Terima kasih & kwitansi").
6. Kolom **Rencana tindakan** dihapus dari formulir jadwal (data lama tetap tersimpan).
7. **Dokter hanya melihat** data pasien (tombol ubah disembunyikan, server menolak perubahan). Dokter tetap bisa mendaftarkan pasien baru.
8. Kasir: tombol bulat **Tagihan Manual** di kanan bawah dihapus; tombol di atas tetap.
9. Kasir: klik **Bayar** → tampil **Tagihan** dulu (rincian, diskon, total) → klik **Bayar** lagi → **Terima Pembayaran**.
10. **Logo bank**: pilihan bank Indonesia beserta logonya di Profil Klinik → Pembayaran (Transfer/VA), terdeteksi otomatis dari nama metode
    atau nomor rekening (15 digit → BRI, 13 digit → Mandiri). Logo tampil di daftar metode dan saat Terima Pembayaran.
11. Kasir: daftar *Menunggu Kasir* tidak lagi punya tombol **Buat tagihan**.

Upgrade dari v1.3.0: tempel ulang 6 berkas backend, jalankan `sinkronSkema` (kolom baru `Template_WA.nama`, `Metode_Bayar.bank`),
lalu Deploy → Manage deployments → Edit → **New version**. Unggah ulang folder `docs/` ke GitHub.

## Pembaruan v1.5.0 (revisi 5 poin)

1. **Status Selesai terkunci**: kunjungan *Selesai* tidak bisa dipindah ke status lain atau diubah/dijadwal ulang (server menolak dengan kode `TERKUNCI`).
   Kartunya menampilkan tombol **Jadwal Baru** / **Buat Jadwal Baru** (Owner/Admin) untuk kunjungan berikutnya.
2. **Urutan antrean hari ini**: *Terjadwal* paling atas, lalu Hadir, Sedang Tindakan, Menunggu Kasir, dan *Selesai* paling bawah
   (kartu *Antrean Hari Ini* di Overview dan tampilan *List* di Jadwal; dalam status yang sama urut jam).
3. **Tanya AI** (menu baru, semua peran): asisten untuk pertanyaan aplikasi, database, teknis, dan operasional. Memakai penyedia di
   Integrasi → AI (aksi `ai.tanya` di `AI.gs`). Konteks = panduan bawaan + struktur tab + ringkasan angka hari ini sesuai peran; tanpa nama pasien
   atau rahasia. Batas 30 pertanyaan/10 menit per akun. Frontend: `docs/js/tanya.js`.
4. **Beranda HP**: kartu *Antrean Hari Ini* tampil di atas grafik *Tren Kunjungan* (layar < 900 px; komputer tidak berubah).
5. **Shift 1 & Shift 2**: Owner mengatur jam di Profil Klinik → Pengaturan (`Pengaturan.shift_1/shift_2`, bawaan 09:00–15:00 & 15:00–21:00).
   Jadwal praktik dokter per hari: Shift 1 / Shift 2 / Shift 1 + 2 / Jam lain. Kode shift (`S1`, `S2`, `S12`) ikut jam shift terbaru.

Upgrade dari v1.4.0: tempel ulang 6 berkas backend (berubah: `Logika.gs`, `AI.gs`), Deploy → Manage deployments → Edit → **New version**.
Tidak ada kolom/tab baru (`sinkronSkema` tidak wajib). Unggah ulang folder `docs/` (berkas baru `docs/js/tanya.js`), pertahankan `docs/js/config.js` lama.

## Pembaruan v1.9.0 (AI sesuai konteks, pemasukan lain, Laporan tanpa tumpang tindih)

1. **AI WhatsApp & Telegram sesuai konteks.** Prompt kini memisahkan *PESAN TERBARU PASIEN* dari riwayat, memuat reservasi yang
   sudah tercatat beserta statusnya, dan melarang mengulang kalimat. Template konfirmasi reservasi hanya dikirim bila reservasinya
   **baru atau berubah**; data yang sama persis dengan reservasi terakhir nomor itu dianggap salinan dari riwayat dan diabaikan
   (penyebab bug v1.8.0: setiap pesan dibalas template "Permintaan reservasi sudah kami catat").
2. **Pemasukan lain** (Bendahara → tab *Pemasukan lain*, tab baru `Pemasukan_Lain`): kategori bebas, ubah, hapus. Ikut dihitung
   di ringkasan & laba Bendahara dan di Laporan.
3. **Tanpa tumpang tindih:** pengeluaran dan pemasukan lain **hanya dicatat di Bendahara**. Laporan menjadi tampilan saja
   (tombol *Catat Pengeluaran* & ubah/hapus dihapus; tombol *Catat di Bendahara*), tab baru *Pemasukan lain*, dan **laba bersih**
   = pasien + lain − pengeluaran − gaji staf − jasa dokter (sama dengan Bendahara; gaji & jasa per bulan yang tercakup periode).
   Unggah nota pengeluaran pindah ke formulir Bendahara; mengubah pengeluaran tanpa nota baru tidak lagi menghapus nota lama.
   Aksi server lama `keu.pengeluaran` dibiarkan untuk kompatibilitas, tapi tidak dipakai tampilan.
4. **Inbox WA:** tombol *Ambil alih* berwarna oranye & lebih besar di kepala chat, plus tombol kedua di banner AI.

**Upgrade dari v1.8.0:** tempel ulang 6 berkas backend → jalankan **`sinkronSkema`** sekali (membuat tab `Pemasukan_Lain`) →
Deploy → Manage deployments → Edit → **New version**. Unggah ulang folder `docs/` (pertahankan `docs/js/config.js`).

## Pembaruan v1.8.0 (gaya bahasa AI, Tanya AI di Telegram, tunggu staf 5 menit, modul Bendahara)

1. **Gaya bahasa AI** (Integrasi → WhatsApp → kartu *Gaya bahasa & instruksi AI*, `Pengaturan.ai_gaya`): *Sopan* (bawaan, sama seperti
   sebelumnya) · *Santai & hangat* · *Formal*. Berlaku untuk balasan AI ke pasien di WhatsApp dan bot Telegram. Aturan keamanan tetap
   (tidak mengarang harga/jadwal, tidak membuka data pasien, darurat → IGD).
2. **Instruksi tambahan untuk AI** (`Pengaturan.ai_instruksi`, maks. 1.000 karakter): ditambahkan ke prompt WA/Telegram dan Tanya AI,
   diikuti hanya bila tidak bertentangan dengan aturan keamanan.
3. **Tanya AI lewat Telegram** untuk semua chat tim terdaftar (owner, dokter, perawat, admin, bendahara): `/tanya <pertanyaan>`,
   `?<pertanyaan>`, atau pertanyaan biasa yang bukan data pasien/rekam medis. Batas 20 pertanyaan per 10 menit per chat.
4. **WA Campuran: tunggu staf 5 menit.** Di jam shift pesan berstatus *Menunggu staf*; pemicu 5 menit (`pemicuHangat` → `cekTungguWA_`)
   menyerahkan ke AI bila 5 menit tanpa balasan staf. Batal bila staf membalas atau menekan Ambil alih. Jeda nyata 5–10 menit
   (pemicu berjalan tiap 5 menit). Telegram Campuran tidak berubah.
5. **Peran & modul Bendahara** (menu *Bendahara*, hanya Owner & Bendahara, dicek di server): ringkasan pendapatan (pembayaran diterima,
   tanpa yang Batal), pengeluaran (kategori bebas), gaji staf, jasa dokter = (tarif − biaya lab) × persen per tindakan (bawaan 40%,
   bisa diubah per tindakan di *Aturan jasa*), dan laba bersih per bulan. Tab baru `Gaji_Bayar`. Bendahara hanya bisa melihat modul
   umum (Overview, Jadwal, Pasien, Inventaris) tanpa mengubahnya; Kasir, Laporan, Rekam Medis tidak tampil.

**Upgrade dari v1.7.0:** tempel ulang 6 berkas backend → jalankan **`sinkronSkema`** sekali (membuat tab `Gaji_Bayar`) → Deploy →
Manage deployments → Edit → **New version**. Unggah ulang folder `docs/` (pertahankan `docs/js/config.js`). Lalu pilih gaya bahasa di
Integrasi → WhatsApp, buat akun peran *Bendahara* di Tim Klinik, dan (opsional) Integrasi → Telegram → *Sambungkan ulang* agar menu
bot memuat `/tanya`.

## Pembaruan v1.7.0 (mode WhatsApp & mode bot Telegram)

1. **Mode WhatsApp** (Integrasi → WhatsApp → *Mode balasan WhatsApp*, `Pengaturan.wa_mode`):
   *Notifikasi saja (AI mati)* · *Chat dengan AI (selalu)*, termasuk di jam shift · *Campuran* (perilaku v1.6.0: staf di jam shift, AI di luar jam).
   Data lama tanpa `wa_mode` dibaca dari `wa_ai_aktif` (Ya → Campuran, kosong → Notifikasi saja), jadi perilaku setelah upgrade tidak berubah.
2. **Mode bot Telegram** (Integrasi → Telegram → *Mode bot untuk pasien*, `Pengaturan.tg_mode`, bawaan *Perintah saja*):
   *Perintah saja* (seperti v1.3–v1.6: hanya chat tim terdaftar, chat lain dibalas Chat ID) · *Chat dengan AI* (pasien chat dengan bot, AI dari
   Integrasi membalas setiap saat) · *Campuran* (jam shift → diteruskan ke staf, di luar jam → AI). Bot hanya kurir; AI-nya tetap dari tab AI.
   Chat tim yang terdaftar tetap memakai alur isi data (AI menyiapkan, tersimpan setelah ✅) di semua mode.
3. **Telegram di Inbox**: kontak Telegram memakai id `tg:<chat_id>` di tab yang sama (`Kontak_WA`, `Percakapan_WA`, `Reservasi_WA`), tampil dengan
   label Telegram. Ambil alih / Kembalikan ke AI / balasan staf sama seperti WA; balasan staf dikirim lewat bot (`tgKirimKontak_`, *tebal* → `<b>`).
   Prompt AI untuk Telegram meminta nomor HP/No. RM (nomor tidak terlihat di Telegram). AI tetap tidak bisa mengubah rekam medis/tagihan/jadwal/pasien.
4. Perintah bot baru **/chatid**: selalu membalas Chat ID, untuk mendaftarkan staf baru saat bot sudah melayani pasien.

Tidak ada tab/kolom baru → **tidak perlu `sinkronSkema`**. Upgrade dari v1.6.0: tempel ulang `Kode.gs`, `Logika.gs`, `AI.gs`, `Integrasi.gs`
→ Deploy → Manage deployments → Edit → **New version**. Unggah ulang folder `docs/` (pertahankan `docs/js/config.js`).
Lalu Integrasi → Telegram → pilih mode bot → *Simpan mode*; Integrasi → WhatsApp → cek mode → Simpan.

## Pembaruan v1.6.0 (WA masuk + asisten AI, Tanya AI di HP)

1. **Webhook pesan masuk Fonnte**: `doPost` dengan `?wa=<rahasia>` → `waWebhook_` (`Integrasi.gs`). Rahasia 40 karakter dibuat Owner di
   Integrasi → WhatsApp (*Buat alamat webhook*) dan disimpan di Script Properties `FONNTE_WEBHOOK_SECRET` (bukan di kode/Sheets).
   Tanpa rahasia yang cocok kiriman diabaikan. Pesan grup/status diabaikan; kiriman ulang Fonnte (inboxid sama) tidak dicatat dua kali.
2. **Pemilah jam shift** (`CC.statusShift`): di dalam Shift 1/Shift 2 pada hari kerja staf (`Pengaturan.wa_ai_hari`, bawaan Sen–Sab),
   pesan hanya dicatat + diteruskan ke staf (angka merah menu Inbox WA, Telegram Owner/Admin bila bot tersambung). Di luar itu asisten AI membalas.
3. **Asisten AI WA** (`aiBalasWA_` di `AI.gs`, prompt `CC.waAiPrompt`): hanya data publik klinik (profil, jam, shift, tarif, jadwal praktik dokter)
   + percakapan nomor itu. Reservasi: nama, No. HP/RM, tanggal (≥ hari ini), keluhan → tab `Reservasi_WA` status **Menunggu konfirmasi staf**;
   balasan konfirmasinya disusun server (AI tidak bisa menjanjikan jam/dokter). AI **tidak punya jalur tulis** ke Pasien, Rekam_Medis, Tagihan, Jadwal.
   Batas 15 balasan AI/jam/nomor; AI gagal → satu balasan sopan "akan dibalas staf" per 6 jam + tanda *Perlu staf*.
4. **Menu Inbox WA** (Owner/Admin, `docs/js/inbox.js`): daftar percakapan, chat per nomor, balas (langsung lewat Fonnte), **Ambil alih** /
   **Kembalikan ke AI**, daftar reservasi → *Konfirmasi & buat jadwal* (pilih/daftarkan pasien → form Jadwal biasa → reservasi tertaut ke jadwal).
   Mode Demo punya tombol *Simulasi pesan*.
5. **Tanya AI di HP**: halaman tidak lagi melebar (saran panjang turun baris, kolom grid `minmax(0,1fr)`), kolom ketik 16 px (tidak memicu zoom iPhone).

Tab baru: `Kontak_WA`, `Percakapan_WA`, `Reservasi_WA`. Pengaturan baru: `wa_ai_aktif`, `wa_ai_hari`.

Upgrade dari v1.5.0: tempel ulang 6 berkas backend (berubah: `Kode.gs`, `Logika.gs`, `AI.gs`, `Integrasi.gs`), **jalankan `sinkronSkema`** (membuat 3 tab baru),
Deploy → Manage deployments → Edit → **New version**. Unggah ulang folder `docs/` (berkas baru `docs/js/inbox.js`), pertahankan `docs/js/config.js` lama.
Lalu Integrasi → WhatsApp → *Buat alamat webhook* → tempel di md.fonnte.com → Device → Edit → kolom **Webhook** → Save → centang asisten AI → Simpan.
