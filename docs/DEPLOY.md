# Memasang KompasMagang di internet (Render + Neon)

Panduan ini untuk pemula. Hasil akhirnya: satu alamat web (misalnya `https://spk-magang.onrender.com`) yang
menyajikan situs **dan** API-nya, dengan database PostgreSQL di Neon. Aplikasi di laptop tidak berubah:
tetap `npm run dev` untuk server dan klien seperti biasa.

Yang Anda perlukan: akun GitHub dengan repositori ini, akun Render, dan akun Neon (ketiganya bisa gratis).

> **Aturan emas.** Jangan pernah menulis password, `DATABASE_URL`, atau isi `.env` ke repositori, chat, atau
> tangkapan layar. Semua nilai rahasia hanya diketik di halaman pengaturan Render dan di file
> `server/.env.production` di laptop Anda (file itu sudah diabaikan git).

## 1. Database di Neon

1. Buat akun di <https://neon.tech>, lalu **Create project**.
2. Pilih **region Singapura** (AWS Asia Pacific / Singapore) kalau tersedia, supaya cepat dari Indonesia.
   Pilih region yang sama dengan Render di langkah 2.
3. Di halaman project, tekan **Connect**. Matikan pilihan **Connection pooling**, supaya alamatnya
   **langsung** (host tidak memuat `-pooler`). Salin *connection string*-nya. Bentuknya:

   ```
   postgresql://NAMA:PASSWORD@ep-xxxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require
   ```

4. **Hapus** `&channel_binding=require` dari akhir alamat itu. Sisakan `?sslmode=require`:

   ```
   postgresql://NAMA:PASSWORD@ep-xxxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
   ```

   Itulah `DATABASE_URL` Anda. Neon mewajibkan SSL, dan `sslmode=require` cukup untuk aplikasi ini; tidak ada
   pengaturan tambahan di kode. (Di log mungkin muncul satu peringatan tentang `sslmode`; itu tidak berbahaya.)

Catatan: database gratis Neon "tidur" setelah beberapa menit tanpa pemakaian. Permintaan pertama sesudahnya bisa
lambat beberapa detik. Pengecekan kesehatan Render (`/api/health`) sengaja **tidak** menyentuh database, jadi tidak
membuat Neon terus menyala dan tidak menghabiskan jatah komputasi gratisnya.

## 2. Situs di Render

1. Buat akun di <https://render.com>, lalu **New → Web Service**, dan hubungkan repositori GitHub ini.
2. Isi persis seperti berikut.

| Kolom | Isi |
|---|---|
| **Region** | Singapore (sama dengan Neon) |
| **Branch** | `main` |
| **Root Directory** | *(kosongkan)* |
| **Runtime** | Node |
| **Build Command** | `cd client && npm ci --include=dev && npm run build && cd ../server && npm ci --include=dev && npm run build && npm run migrate:deploy` |
| **Start Command** | `cd server && npm start` |
| **Health Check Path** | `/api/health` |
| **Instance Type** | Free (lihat bagian 6 untuk hari SUS) |

   Build Command melakukan empat hal berurutan: membangun klien, memasang paket server, membuat klien Prisma
   (`prisma generate`), lalu menjalankan migrasi database (`prisma migrate deploy`). Migrasi hanya menambah
   dan aman diulang, jadi setiap deploy otomatis membawa database ke versi terbaru. `--include=dev` wajib
   karena `vite` dan `prisma` adalah paket pengembangan, sedangkan `NODE_ENV=production` membuat `npm` melewatinya.

3. Di **Environment Variables**, tambahkan:

| Nama | Nilai |
|---|---|
| `NODE_VERSION` | `24.12.0` |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | alamat Neon dari langkah 1 (tanpa `channel_binding`) |
| `CLIENT_ORIGIN` | alamat situs Render Anda, `https://NAMA-ANDA.onrender.com`, **tanpa garis miring di akhir** |
| `TRUST_PROXY` | `1` |
| `SESSION_HOURS` | `8` (atau kosongkan) |
| `DAFTAR_MAKS_PER_JAM` | `5` dulu; naikkan sebelum sesi SUS (bagian 6) |

   Jangan isi `PORT`: Render menentukannya sendiri. Alamat situs (`NAMA-ANDA`) mengikuti nama yang Anda beri
   pada layanan di halaman yang sama. **Kalau nama itu sudah dipakai orang lain, Render menambah akhiran acak**
   (misalnya `spk-magang-x7k2.onrender.com`). Jadi setelah layanan dibuat, salin alamat yang tertulis di bagian atas
   halaman layanan, lalu samakan `CLIENT_ORIGIN` dengan alamat itu. Kalau terlanjur salah, ubah nilainya di
   Environment Variables lalu simpan; Render memulai ulang otomatis.

   `NODE_VERSION` wajib diisi. Server membutuhkan Node 22.18 atau lebih baru (tetapi di bawah 25), karena klien Prisma
   yang dibuat `prisma generate` berupa file `.ts` yang dijalankan langsung oleh Node. Render tidak membaca versi dari
   `server/package.json`, karena di akar repositori tidak ada `package.json`.
4. Tekan **Create Web Service**. Tunggu build selesai. Log akhir yang benar memuat baris seperti:

   ```
   API listening on port 10000
   Mode produksi: situs dan API satu alamat (https://NAMA-ANDA.onrender.com); trust proxy: 1; ...
   ```

   Server menolak berjalan dengan pesan jelas kalau `CLIENT_ORIGIN` bukan alamat `https://`, atau kalau hasil build klien
   tidak ada.

## 3. Mengisi database dari laptop (migrasi, seed, impor dataset)

Database Neon masih kosong. Langkah-langkah di bawah membuat tabelnya, mengisi akun administrator dan data referensi
(21 kompetensi, tempat magang beserta kebutuhannya, bobot kriteria C1 sampai C7), lalu memeriksa bahwa isi tempat
magang sama dengan `dataset.json`. Ketiganya dijalankan **dari laptop Anda**, dari folder `server`.

### 3.1 Siapkan `server/.env.production`

Buat file `server/.env.production` (file ini diabaikan git; jangan di-commit) dengan isi:

```
DATABASE_URL=alamat Neon (tanpa channel_binding)
NODE_ENV=production
SEED_ADMIN_EMAIL=email-administrator-anda@contoh.id
SEED_PASSWORD_ADMIN=kata-sandi-panjang-minimal-12-karakter
```

- **Keempat baris wajib ada, termasuk `NODE_ENV=production`.** Skrip-skrip ini juga memuat `server/.env` (database
  laptop). Variabel yang **ada** di `.env.production` selalu menang, tetapi variabel yang **tidak ada** diisi dari
  `server/.env`. Tanpa `NODE_ENV=production`, seed menganggap dirinya di laptop dan membuat akun mahasiswa CONTOH di
  Neon dengan kata sandi laptop Anda.
- **Pakai email administrator selain `contoh-admin@example.invalid`.** Alamat itu tertulis di repositori, jadi siapa
  pun bisa menebaknya. Seed memberi peringatan kalau Anda membiarkannya.
- Di produksi, seed menolak `SEED_PASSWORD_ADMIN` yang kurang dari 12 karakter.
- Jangan isi `SEED_AKUN_CONTOH`, `SEED_PASSWORD_MAHASISWA`, atau `SEED_AKUN_DEMO` di file ini.

### 3.2 Jalankan perintah-perintah ini

**Jangan** memakai `npm run seed` atau `npm run impor-dataset` di sini. Perintah npm itu membaca `server/.env`, jadi
menulis ke database **laptop**, bukan ke Neon. Pakai `node --env-file=.env.production ...` seperti di bawah:

```
node --env-file=.env.production node_modules/prisma/build/index.js migrate deploy
node --env-file=.env.production prisma/seed.js
node --env-file=.env.production scripts/impor-dataset.js
node --env-file=.env.production scripts/impor-dataset.js --ya
```

1. **Migrasi** membuat tabel. Build Command Render juga menjalankan migrasi setiap deploy, jadi langkah ini hanya
   perlu kalau Anda mengisi database **sebelum** deploy pertama selesai. Kalau dijalankan lagi, hasilnya
   "No pending migrations to apply". Itu normal.
2. **Seed** membuat akun administrator, kompetensi, tempat magang dan kebutuhannya, serta bobot kriteria. Seed hanya
   mengisi yang belum ada dan tidak menimpa data yang sudah diubah administrator.
3. **Impor dataset** tanpa `--ya` hanya menampilkan perbedaan antara `dataset.json` dan database. Setelah seed,
   hasilnya seharusnya "Database sudah sama dengan dataset". Jalankan dengan `--ya` hanya kalau ada perbedaan yang
   memang Anda inginkan, misalnya setelah `dataset.json` diperbarui.

**Periksa baris pertama keluaran setiap perintah**: `Database tujuan: ep-xxxx....neon.tech:5432 / neondb (BUKAN database
di laptop ini)`. Kalau yang tertulis `localhost`, berarti Anda salah sasaran. Hentikan dan periksa `.env.production`.
(Perintah migrasi tidak mencetak baris itu, tetapi menyebut nama host database di awal keluarannya.)

Seed boleh dijalankan lagi kapan saja. Satu hal yang diterapkan ulang setiap kali adalah **password administrator**
(dari `SEED_PASSWORD_ADMIN`). Itu satu-satunya cara mengganti password administrator, karena belum ada fitur ganti
password.

Setelah itu, buka alamat situs Anda dan masuk dengan email dan password administrator tadi.

### 3.3 Akun demo tidak dipasang di produksi

`npm run seed-demo` (empat akun "Contoh – Demo ...") hanya untuk laptop. Kata sandi akun-akun itu tertulis di README,
jadi **jangan** jalankan skrip itu terhadap Neon. Skrip ini tidak ada di Build Command atau Start Command, dan ia
menolak berjalan kalau:

- `NODE_ENV=production`, **atau**
- database tujuannya bukan di laptop ini (host di `DATABASE_URL` bukan `localhost`), walaupun `NODE_ENV` lupa diisi.

Satu-satunya cara melewati penjaga itu adalah mengisi `SEED_AKUN_DEMO=ya` secara sengaja. Untuk sesi SUS, peserta
mendaftar sendiri lewat halaman Daftar.

## 4. Pemeriksaan setelah deploy: `TRUST_PROXY` dan kompresi

`TRUST_PROXY` memberi tahu server berapa lapis proxy yang ada di depannya, supaya IP pengunjung terbaca benar.
Pembatas login dan pendaftaran menghitung per IP.

- **Terlalu rendah** (kosong): semua pengunjung terbaca sebagai satu IP, yaitu proxy Render. Satu orang yang salah
  password berkali-kali bisa mengunci orang lain, dan 5 pendaftaran per jam berlaku untuk **semua orang bersama**.
- **Terlalu tinggi** (`true`, atau angka terlalu besar): pengunjung bisa memalsukan header `X-Forwarded-For` dan
  melewati pembatas.

Saya menyarankan `1` untuk Render. Setelah deploy, buktikan dengan dua uji. Pakai email karangan (bukan akun asli);
pembatas menghitung email yang tidak terdaftar juga. Ganti `ALAMAT` dengan alamat situs Anda.

**Uji A, apakah IP dibedakan per pengunjung.** Dari laptop, coba masuk dengan email karangan dan password salah 5 kali
(lewat halaman Masuk). Sesudah itu muncul pesan bahwa percobaan dibatasi. Lalu, dari HP yang memakai **data seluler**
(IP berbeda), coba email karangan yang sama satu kali. Hasilnya harus pesan biasa "Email atau kata sandi salah",
bukan pesan dibatasi. Kalau HP ikut dibatasi, server melihat satu IP untuk semua orang: naikkan `TRUST_PROXY` ke `2`
dan ulangi.

**Uji B, apakah header palsu diabaikan.** Dari laptop (di PowerShell):

```
1..7 | ForEach-Object { curl.exe -s -o NUL -w "%{http_code}`n" -X POST ALAMAT/api/auth/login -H "Content-Type: application/json" -H "Origin: ALAMAT" -H "X-Forwarded-For: 10.0.0.$_" -d '{\"email\":\"uji-header@example.invalid\",\"password\":\"salah\"}' }
```

Setiap panggilan memakai `X-Forwarded-For` yang berbeda. Hasil yang benar: lima kode `401`, lalu `429`. Kalau ketujuhnya
`401`, header palsu dipercaya dan `TRUST_PROXY` terlalu tinggi.

(`ALAMAT` di sini adalah `https://NAMA-ANDA.onrender.com`, sama persis dengan `CLIENT_ORIGIN`.)

**Uji C, apakah berkas dikirim terkompresi.** Server Express ini tidak mengompresi jawabannya sendiri. Berkas
JavaScript utama berukuran sekitar 430 KB, atau sekitar 125 KB kalau dikompresi gzip. Selisih itu terasa di HP dengan
data seluler. Belum pasti apakah Render mengompresinya di jalan. Cek dari laptop (di PowerShell):

```
$js = (curl.exe -s ALAMAT/ | Select-String -Pattern '/assets/index-[^"]+\.js').Matches[0].Value
curl.exe -s -o NUL -D - -H "Accept-Encoding: gzip, br" "ALAMAT$js" | Select-String -Pattern 'content-encoding|content-length'
```

- Muncul `content-encoding: br` atau `gzip`: berkas sudah dikompresi. Tidak perlu apa-apa.
- Tidak muncul `content-encoding`: berkas dikirim utuh. Situs tetap berjalan, hanya lebih lambat dimuat pertama kali
  (sesudahnya browser menyimpan berkas itu). Kompresi di server membutuhkan paket tambahan (`compression`); itu
  perubahan kode yang perlu diputuskan terpisah.

## 5. Menjalankan `reset-password` dan `hapus-akun` terhadap database produksi

Kedua skrip membaca `DATABASE_URL` dari lingkungan. Untuk mengarahkannya ke Neon dari laptop, pakai file
`server/.env.production` yang sama seperti di bagian 3 (cukup `DATABASE_URL` dan `NODE_ENV` yang diperlukan).
Dari folder `server`:

```
node --env-file=.env.production scripts/reset-password.js email-mahasiswa@contoh.id
node --env-file=.env.production scripts/hapus-akun.js email-mahasiswa@contoh.id
node --env-file=.env.production scripts/hapus-akun.js email-mahasiswa@contoh.id --ya
```

- **Selalu baca baris pertama:** `Database tujuan: ... (BUKAN database di laptop ini)` berarti itu Neon;
  `localhost` berarti database laptop.
- `reset-password` mencetak password sementara **sekali** di terminal. Sampaikan ke pemiliknya lewat jalur yang aman.
- `hapus-akun` tanpa `--ya` hanya menampilkan apa yang akan dihapus. Dengan `--ya`, penghapusan **permanen**.
- Kedua skrip hanya untuk akun mahasiswa; akun administrator dan akun CONTOH ditolak.
- Untuk kembali ke database laptop, jalankan skrip tanpa `--env-file` (seperti biasa: `npm run reset-password -- email`).

## 6. Sebelum sesi SUS

1. **Naikkan `DAFTAR_MAKS_PER_JAM`.** Mahasiswa yang duduk di jaringan kampus yang sama berbagi satu IP, sedangkan
   bawaannya hanya 5 pendaftaran per IP per jam. Untuk sesi dengan beberapa puluh peserta, isi misalnya `100`
   di Environment Variables Render, lalu simpan (Render memulai ulang otomatis). Setelah sesi, kembalikan ke `5`.
2. **Bangunkan layanannya.** Instance gratis Render tidur setelah 15 menit tanpa pengunjung, dan membangunkannya
   butuh sekitar satu menit. **Buka situs 2–3 menit sebelum sesi** (dan buka satu halaman yang memakai
   database, misalnya Masuk lalu keluar) supaya Render dan Neon sudah bangun saat peserta tiba.
3. **Memori.** Instance gratis hanya punya 512 MB. Hash password memakai 16 MiB per hash (bukan 64 MiB seperti
   sebelumnya), sehingga saat 10 pendaftaran dan 10 login berjalan bersamaan, puncak memori server sekitar 180 MB.
   Kecepatan hash di instance gratis (CPU kecil) bisa membuat banyak orang yang mendaftar dalam detik yang sama
   menunggu beberapa detik; minta peserta tidak menekan "Daftar" tepat bersamaan.
4. Pembatas login dan pendaftaran disimpan di memori server: mulai ulang (termasuk karena tidur) mengosongkannya.
5. **Coba dari HP sendiri sehari sebelumnya**, sekali lewat Wi-Fi kampus dan sekali lewat data seluler: daftar akun
   uji, isi profil, hitung rekomendasi, lalu keluar. Hapus akun uji itu sesudahnya dengan `hapus-akun` (bagian 5).
6. Peserta mendaftar sendiri. Akun demo dari `seed-demo` tidak ada di produksi (bagian 3.3).

## 7. Memperbarui situs

Setiap `git push` ke `main` memicu deploy baru di Render (build, migrasi, mulai ulang). Perubahan database yang baru
ikut terpasang lewat migrasi di Build Command. Kalau build gagal, situs lama tetap jalan.

## 8. Kalau ada masalah

| Gejala | Kemungkinan sebab |
|---|---|
| Semua tombol (Masuk, Daftar) menjawab "Asal permintaan tidak diizinkan" | `CLIENT_ORIGIN` tidak sama persis dengan alamat di bilah browser (garis miring, `http` vs `https`, salah nama) |
| Build gagal: `vite: not found` atau `prisma: not found` | `--include=dev` hilang dari Build Command |
| Server berhenti dengan "Hasil build klien tidak ditemukan" | Build klien belum jalan; periksa Build Command |
| Server berhenti dengan "CLIENT_ORIGIN di produksi harus memakai https://" | `CLIENT_ORIGIN` ditulis `http://` |
| Masuk selalu gagal setelah deploy | Seed belum dijalankan (bagian 3), atau password administrator kurang dari 12 karakter sehingga seed berhenti |
| Seed atau impor menulis `Database tujuan: localhost...` | Perintah dijalankan tanpa `--env-file=.env.production`, atau `DATABASE_URL` tidak ada di file itu (bagian 3.2) |
| Akun mahasiswa CONTOH muncul di situs | `.env.production` tidak memuat `NODE_ENV=production` saat seed (bagian 3.1). Akun itu memakai kata sandi laptop Anda. Belum ada alat untuk menghapusnya (halaman admin tidak mengelola akun, dan `hapus-akun` menolak akun CONTOH), jadi cegah lewat bagian 3.1 |
| `seed-demo` menolak dengan "bukan database di laptop ini" | Memang begitu seharusnya: akun demo tidak dipasang di Neon (bagian 3.3) |
| Pendaftaran ditolak "terlalu banyak pendaftaran" | `DAFTAR_MAKS_PER_JAM` terlalu kecil (bagian 6), atau `TRUST_PROXY` terlalu rendah (bagian 4) |
| Halaman pertama lambat sekali | Render atau Neon baru bangun dari tidur (bagian 6) |
| Font tampak berbeda | Font IBM Plex dimuat dari Google Fonts; tanpa internet, browser memakai font cadangan |

## 9. Yang perlu Anda ketahui

- Situs memuat font dari Google Fonts, jadi alamat IP pengunjung terlihat oleh Google. Kebijakan keamanan situs
  hanya mengizinkan dua alamat Google itu untuk font dan gaya.
- Server mengirim header keamanan (CSP, HSTS 6 bulan tanpa `includeSubDomains` dan `preload`, `X-Frame-Options`,
  dan lainnya) dan tidak membiarkan jawaban `/api` disimpan oleh browser atau proxy.
- Pesan galat untuk pengunjung selalu umum. Rincian galat hanya ada di log Render, tanpa password, token, cookie,
  atau isi permintaan.
- Server ini dirancang untuk **satu instance**. Jangan menaikkan jumlah instance tanpa memindahkan pembatas login
  ke penyimpanan bersama.

## 10. Mencoba mode produksi di laptop (opsional)

Sebelum deploy, Anda bisa mencoba situs persis seperti di Render, dengan database laptop:

```
cd client
npm run build
cd ../server
$env:NODE_ENV="production"; $env:PORT="5010"; $env:CLIENT_ORIGIN="http://localhost:5010"; $env:TRUST_PROXY="1"; node --env-file=.env src/server.js
```

Buka <http://localhost:5010>. Situs dan API sekarang satu alamat, dengan header keamanan dan cookie `Secure` (browser
menerimanya di `localhost`). Tutup PowerShell itu setelah selesai, supaya variabel `NODE_ENV=production` tidak
terbawa ke perintah lain.
