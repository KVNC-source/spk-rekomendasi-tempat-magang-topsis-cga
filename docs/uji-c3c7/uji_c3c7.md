# Uji pengaruh C3 (IPK) dan C7 (Pengalaman & Sertifikasi) terhadap TOPSIS

Data: `Dataset_Tempat_Magang_revisi_3.xlsx` (dibuat 2026-12-01), 42 baris tempat magang; 40 lolos filter engine dan dihitung sebagai alternatif.

- **Dasar (7 kriteria):** C1 0,3; C2 0,2; C3 0,15; C4 0,1; C5 0,1; C6 0,1; C7 0,05
- **Tanpa C3 dan C7 (5 kriteria):** C1 0,375; C2 0,25; C4 0,125; C5 0,125; C6 0,125 (bobot sisa dibagi 0,80)

Engine, konfigurasi, bobot, dan database tidak diubah. Kedua kondisi dihitung dengan `recommend()` yang sama; yang berbeda hanya daftar kriteria yang diberikan.

## Ringkasan

| Profil | Alternatif | C3 (IPK) | C7 | C3/C7 sama di semua alternatif? | Urutan identik? | Peringkat berubah | Selisih Ci terbesar |
|---|---:|---:|---:|---|---|---:|---:|
| CONTOH-WEB-MANADO | 40 | 3,45 | 4 | Ya (40 dari 40) | Ya | 0 dari 40 | 1,11e-16 |
| CONTOH-DATA-JAKARTA | 40 | 3,7 | 6 | Ya (40 dari 40) | Ya | 0 dari 40 | 1,11e-16 |
| VARIAN-C7-NOL | 40 | 3,45 | 0 | Ya (40 dari 40) | Ya | 0 dari 40 | 1,11e-16 |
| VARIAN-IPK-C7-NOL | 40 | 0 | 0 | Ya (40 dari 40) | Ya | 0 dari 40 | 1,11e-16 |

Selisih Ci terbesar berada pada orde 10⁻¹⁶ atau nol, yaitu batas ketelitian aritmetika komputer (double precision), bukan perbedaan nyata. Pada 4 desimal Ci kedua kondisi sama persis.

## Mengapa hasilnya sama

Untuk satu mahasiswa, C3 dan C7 bernilai sama di setiap alternatif. Setelah normalisasi dan pembobotan, solusi ideal positif dan negatif pada kolom itu sama dengan nilai setiap alternatif, sehingga sumbangannya ke D⁺ dan D⁻ adalah nol. Menghapus kedua kolom lalu membagi bobot sisa dengan 0,80 membuat setiap D⁺ dan D⁻ dikalikan 1/0,80 = 1,25. Karena Ci = D⁻ / (D⁺ + D⁻), faktor 1,25 itu saling menghapus dan Ci tidak berubah.

| Profil | Rasio D (5 kriteria ÷ 7 kriteria), min | maks |
|---|---:|---:|
| CONTOH-WEB-MANADO | 1,250000000000 | 1,250000000000 |
| CONTOH-DATA-JAKARTA | 1,250000000000 | 1,250000000000 |
| VARIAN-C7-NOL | 1,250000000000 | 1,250000000000 |
| VARIAN-IPK-C7-NOL | 1,250000000000 | 1,250000000000 |

Catatan: kesimpulan ini berlaku untuk normalisasi ulang yang proporsional (semua bobot sisa dibagi angka yang sama). Kalau bobot C3 dan C7 dipindahkan ke kriteria lain secara tidak proporsional, itu sama dengan mengubah bobot, dan peringkat bisa berubah karena alasan itu, bukan karena C3/C7 dihapus.

## Lima peringkat teratas per profil

### CONTOH-WEB-MANADO

Profil contoh (profil_contoh.json). IPK 3,45, skor C7 4, minat Web Development, domisili Manado.

| Peringkat | Kode (7 kriteria) | Ci (7 kriteria) | Kode (5 kriteria) | Ci (5 kriteria) | Perusahaan, posisi |
|---:|---|---:|---|---:|---|
| 1 | T37 | 0,8274 | T37 | 0,8274 | Dealls (YC W22), Frontend Engineer Intern |
| 2 | T05 | 0,8245 | T05 | 0,8245 | PT Qtera Mandiri, Internship Front End Developer |
| 3 | T01 | 0,8229 | T01 | 0,8229 | PT Wesclic Indonesia Neotech, Web Developer Intern |
| 4 | T04 | 0,8164 | T04 | 0,8164 | PT Qtera Mandiri, Internship Back End Golang Programmer |
| 5 | T08 | 0,8031 | T08 | 0,8031 | BLP Beauty, Backend Developer Intern |

Urutan seluruh 40 tempat identik: **ya**. Selisih Ci terbesar: 1,11e-16 (T03).

### CONTOH-DATA-JAKARTA

Profil contoh (profil_contoh.json). IPK 3,7, skor C7 6, minat Data Science, domisili Jakarta Selatan.

| Peringkat | Kode (7 kriteria) | Ci (7 kriteria) | Kode (5 kriteria) | Ci (5 kriteria) | Perusahaan, posisi |
|---:|---|---:|---|---:|---|
| 1 | T25 | 0,9551 | T25 | 0,9551 | AISensum, Data Analyst Intern (AI Science Team) |
| 2 | T09 | 0,8695 | T09 | 0,8695 | Infinid Indonesia, Data Analyst Intern |
| 3 | T36 | 0,8648 | T36 | 0,8648 | AlloFresh, Data Analyst Intern |
| 4 | T03 | 0,8644 | T03 | 0,8644 | PT Dibimbing Digital Indonesia, Data Analyst Intern |
| 5 | T26 | 0,8640 | T26 | 0,8640 | Sinar Mas Agribusiness and Food (PT SMART Tbk), Data Analyst Intern (Traceability & NDPE Verification) |

Urutan seluruh 40 tempat identik: **ya**. Selisih Ci terbesar: 1,11e-16 (T19).

### VARIAN-C7-NOL

Varian sintetis: CONTOH-WEB-MANADO dengan skor C7 = 0 (0 proyek, 0 sertifikasi). IPK 3,45, skor C7 0, minat Web Development, domisili Manado.

| Peringkat | Kode (7 kriteria) | Ci (7 kriteria) | Kode (5 kriteria) | Ci (5 kriteria) | Perusahaan, posisi |
|---:|---|---:|---|---:|---|
| 1 | T37 | 0,8274 | T37 | 0,8274 | Dealls (YC W22), Frontend Engineer Intern |
| 2 | T05 | 0,8245 | T05 | 0,8245 | PT Qtera Mandiri, Internship Front End Developer |
| 3 | T01 | 0,8229 | T01 | 0,8229 | PT Wesclic Indonesia Neotech, Web Developer Intern |
| 4 | T04 | 0,8164 | T04 | 0,8164 | PT Qtera Mandiri, Internship Back End Golang Programmer |
| 5 | T08 | 0,8031 | T08 | 0,8031 | BLP Beauty, Backend Developer Intern |

Urutan seluruh 40 tempat identik: **ya**. Selisih Ci terbesar: 1,11e-16 (T03).

### VARIAN-IPK-C7-NOL

Varian sintetis: CONTOH-WEB-MANADO dengan IPK = 0 dan skor C7 = 0. IPK 0, skor C7 0, minat Web Development, domisili Manado.

| Peringkat | Kode (7 kriteria) | Ci (7 kriteria) | Kode (5 kriteria) | Ci (5 kriteria) | Perusahaan, posisi |
|---:|---|---:|---|---:|---|
| 1 | T37 | 0,8274 | T37 | 0,8274 | Dealls (YC W22), Frontend Engineer Intern |
| 2 | T05 | 0,8245 | T05 | 0,8245 | PT Qtera Mandiri, Internship Front End Developer |
| 3 | T01 | 0,8229 | T01 | 0,8229 | PT Wesclic Indonesia Neotech, Web Developer Intern |
| 4 | T04 | 0,8164 | T04 | 0,8164 | PT Qtera Mandiri, Internship Back End Golang Programmer |
| 5 | T08 | 0,8031 | T08 | 0,8031 | BLP Beauty, Backend Developer Intern |

Urutan seluruh 40 tempat identik: **ya**. Selisih Ci terbesar: 1,11e-16 (T03).

## Kasus khusus

- **CONTOH-WEB-MANADO:** peringatan engine (7 kriteria): kolom konstan C3, C7. Tidak ada Ci yang seri.
- **CONTOH-DATA-JAKARTA:** peringatan engine (7 kriteria): kolom konstan C3, C7. Ci seri (selisih < 10⁻¹²): 7 kriteria T16–T20 (peringkat 17–18, nilai C1–C7 identik), T12–T23 (peringkat 27–28, nilai C1–C7 identik); 5 kriteria T16–T20 (peringkat 17–18, nilai C1–C7 identik), T12–T23 (peringkat 27–28, nilai C1–C7 identik). Pasangan dengan nilai C1–C7 identik pasti memiliki Ci yang persis sama; urutan keduanya mengikuti urutan baris di dataset, dan urutan itu sama di kedua kondisi.
- **VARIAN-C7-NOL:** peringatan engine (7 kriteria): kolom konstan C3, C7; kolom bernilai nol semua C7 (engine memakai 0/0 = 0, Ci tetap terdefinisi). Tidak ada Ci yang seri.
- **VARIAN-IPK-C7-NOL:** peringatan engine (7 kriteria): kolom konstan C3, C7; kolom bernilai nol semua C3, C7 (engine memakai 0/0 = 0, Ci tetap terdefinisi). Tidak ada Ci yang seri.
- IPK kosong (bukan angka) tidak pernah sampai ke TOPSIS: `buildDecisionMatrix` menolak profil tanpa IPK atau skor C7 dengan RangeError sebelum perhitungan.

Seluruh peringkat kedua kondisi per profil ada di `uji_c3c7.csv`. Dibuat oleh `server/src/engine/tools/uji_c3c7.js`.
