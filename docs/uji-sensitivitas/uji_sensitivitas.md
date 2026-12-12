# Uji analisis sensitivitas TOPSIS

> **Catatan.** Kriteria C1–C7 dan bobotnya sudah final (bobot hasil validasi). Pemetaan C2 (nilai 50 untuk bidang serumpun dan daftar pasangan bidang serumpun di config.js) masih menunggu konfirmasi dosen pembimbing, sehingga angka di bawah ini perlu dihitung ulang bila pemetaan itu berubah.

Data: `Dataset_Tempat_Magang_revisi_3.xlsx` (dibuat 2026-12-01), 40 alternatif setelah filter engine. Profil: CONTOH-WEB-MANADO dan CONTOH-DATA-JAKARTA (data/profil_contoh.json).

## Metode

- **Dasar:** 7 kriteria, C1 0,30; C2 0,20; C3 0,15; C4 0,10; C5 0,10; C6 0,10; C7 0,05 (bobot hasil validasi, dibaca dari criteriaC1C7()). C5/C6 kosong diisi median oleh engine (C5 1,75, C6 4,30).
- **Skenario bobot (28):** bobot satu kriteria dikali 0,8; 0,9; 1,1; 1,2; bobot 6 kriteria lain disesuaikan proporsional agar total tetap 1: w′ⱼ = wⱼ × (1 − w′ₖ) / (1 − wₖ). Nilai pengganti tetap median.
- **Skenario nilai pengganti (4):** C5 atau C6 yang kosong diisi nilai minimum atau maksimum dari lowongan berstatus Dipakai yang nilainya terisi (dihitung dari data). Bobot tetap bobot dasar.
- **Cara menjalankan skenario nilai pengganti:** engine tidak punya opsi untuk mengganti nilai pengganti, jadi nilai kosong diisi pada **salinan dataset di memori** sebelum `recommend()` dipanggil. Engine lalu memakai nilai itu seperti nilai terisi; Ci dan peringkatnya sama dengan bila engine mengimputasi nilai tersebut. **`data/dataset.json` tidak diubah** (skrip juga memeriksa bahwa dataset asli di memori tidak berubah).
- **Lima teratas sama:** jumlah tempat di lima teratas skenario yang juga ada di lima teratas dasar.
- **ρ Spearman:** atas 40 peringkat. Peringkat diberikan menurut Ci menurun; Ci yang seri (selisih < 10⁻¹²) mendapat peringkat rata-rata. ρ dihitung sebagai korelasi Pearson atas peringkat: ρ = Σ(Rᵢ − R̄)(Sᵢ − S̄) / √[Σ(Rᵢ − R̄)² · Σ(Sᵢ − S̄)²], dengan Rᵢ peringkat tempat i di dasar dan Sᵢ di skenario. Tanpa seri, rumus ini sama dengan ρ = 1 − 6Σdᵢ² / (n(n² − 1)).
- **Pergeseran terbesar:** selisih posisi terbesar antara peringkat dasar dan skenario (naik = posisi lebih baik).

**Skenario bobot C3 dan C7.** C3 dan C7 bernilai konstan untuk satu mahasiswa (sama di semua alternatif), sehingga mengubah bobotnya diharapkan menghasilkan ρ = 1 tanpa pergeseran peringkat. Hasil: sesuai harapan; di 16 skenario (4 faktor × 2 kriteria × 2 profil) semuanya ρ = 1 dan tidak ada tempat yang bergeser; selisih Ci terbesar terhadap dasar 2,22e-16 (batas ketelitian aritmetika komputer).

### Nilai pengganti dari data

| Kriteria | Kolom | Terisi | Kosong | Minimum | Median (dasar) | Maksimum |
|---|---|---:|---:|---:|---:|---:|
| C5 | benefitFinansial | 9 | 31 | 0,00 | 1,75 | 3,25 |
| C6 | reputasi | 17 | 23 | 3,60 | 4,30 | 5,00 |

Terisi dan kosong dihitung atas lowongan berstatus Dipakai.

### Bobot per skenario

| Skenario | C1 | C2 | C3 | C4 | C5 | C6 | C7 | Total |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Dasar | 0,3000 | 0,2000 | 0,1500 | 0,1000 | 0,1000 | 0,1000 | 0,0500 | 1,0000 |
| C1 × 0,8 | 0,2400 | 0,2171 | 0,1629 | 0,1086 | 0,1086 | 0,1086 | 0,0543 | 1,0000 |
| C1 × 0,9 | 0,2700 | 0,2086 | 0,1564 | 0,1043 | 0,1043 | 0,1043 | 0,0521 | 1,0000 |
| C1 × 1,1 | 0,3300 | 0,1914 | 0,1436 | 0,0957 | 0,0957 | 0,0957 | 0,0479 | 1,0000 |
| C1 × 1,2 | 0,3600 | 0,1829 | 0,1371 | 0,0914 | 0,0914 | 0,0914 | 0,0457 | 1,0000 |
| C2 × 0,8 | 0,3150 | 0,1600 | 0,1575 | 0,1050 | 0,1050 | 0,1050 | 0,0525 | 1,0000 |
| C2 × 0,9 | 0,3075 | 0,1800 | 0,1537 | 0,1025 | 0,1025 | 0,1025 | 0,0512 | 1,0000 |
| C2 × 1,1 | 0,2925 | 0,2200 | 0,1462 | 0,0975 | 0,0975 | 0,0975 | 0,0488 | 1,0000 |
| C2 × 1,2 | 0,2850 | 0,2400 | 0,1425 | 0,0950 | 0,0950 | 0,0950 | 0,0475 | 1,0000 |
| C3 × 0,8 | 0,3106 | 0,2071 | 0,1200 | 0,1035 | 0,1035 | 0,1035 | 0,0518 | 1,0000 |
| C3 × 0,9 | 0,3053 | 0,2035 | 0,1350 | 0,1018 | 0,1018 | 0,1018 | 0,0509 | 1,0000 |
| C3 × 1,1 | 0,2947 | 0,1965 | 0,1650 | 0,0982 | 0,0982 | 0,0982 | 0,0491 | 1,0000 |
| C3 × 1,2 | 0,2894 | 0,1929 | 0,1800 | 0,0965 | 0,0965 | 0,0965 | 0,0482 | 1,0000 |
| C4 × 0,8 | 0,3067 | 0,2044 | 0,1533 | 0,0800 | 0,1022 | 0,1022 | 0,0511 | 1,0000 |
| C4 × 0,9 | 0,3033 | 0,2022 | 0,1517 | 0,0900 | 0,1011 | 0,1011 | 0,0506 | 1,0000 |
| C4 × 1,1 | 0,2967 | 0,1978 | 0,1483 | 0,1100 | 0,0989 | 0,0989 | 0,0494 | 1,0000 |
| C4 × 1,2 | 0,2933 | 0,1956 | 0,1467 | 0,1200 | 0,0978 | 0,0978 | 0,0489 | 1,0000 |
| C5 × 0,8 | 0,3067 | 0,2044 | 0,1533 | 0,1022 | 0,0800 | 0,1022 | 0,0511 | 1,0000 |
| C5 × 0,9 | 0,3033 | 0,2022 | 0,1517 | 0,1011 | 0,0900 | 0,1011 | 0,0506 | 1,0000 |
| C5 × 1,1 | 0,2967 | 0,1978 | 0,1483 | 0,0989 | 0,1100 | 0,0989 | 0,0494 | 1,0000 |
| C5 × 1,2 | 0,2933 | 0,1956 | 0,1467 | 0,0978 | 0,1200 | 0,0978 | 0,0489 | 1,0000 |
| C6 × 0,8 | 0,3067 | 0,2044 | 0,1533 | 0,1022 | 0,1022 | 0,0800 | 0,0511 | 1,0000 |
| C6 × 0,9 | 0,3033 | 0,2022 | 0,1517 | 0,1011 | 0,1011 | 0,0900 | 0,0506 | 1,0000 |
| C6 × 1,1 | 0,2967 | 0,1978 | 0,1483 | 0,0989 | 0,0989 | 0,1100 | 0,0494 | 1,0000 |
| C6 × 1,2 | 0,2933 | 0,1956 | 0,1467 | 0,0978 | 0,0978 | 0,1200 | 0,0489 | 1,0000 |
| C7 × 0,8 | 0,3032 | 0,2021 | 0,1516 | 0,1011 | 0,1011 | 0,1011 | 0,0400 | 1,0000 |
| C7 × 0,9 | 0,3016 | 0,2011 | 0,1508 | 0,1005 | 0,1005 | 0,1005 | 0,0450 | 1,0000 |
| C7 × 1,1 | 0,2984 | 0,1989 | 0,1492 | 0,0995 | 0,0995 | 0,0995 | 0,0550 | 1,0000 |
| C7 × 1,2 | 0,2968 | 0,1979 | 0,1484 | 0,0989 | 0,0989 | 0,0989 | 0,0600 | 1,0000 |
| C5 kosong = minimum (0) | 0,3000 | 0,2000 | 0,1500 | 0,1000 | 0,1000 | 0,1000 | 0,0500 | 1,0000 |
| C5 kosong = maksimum (3,25) | 0,3000 | 0,2000 | 0,1500 | 0,1000 | 0,1000 | 0,1000 | 0,0500 | 1,0000 |
| C6 kosong = minimum (3,6) | 0,3000 | 0,2000 | 0,1500 | 0,1000 | 0,1000 | 0,1000 | 0,0500 | 1,0000 |
| C6 kosong = maksimum (5) | 0,3000 | 0,2000 | 0,1500 | 0,1000 | 0,1000 | 0,1000 | 0,0500 | 1,0000 |

## CONTOH-WEB-MANADO

Lima teratas dasar: T37 (0,8274), T05 (0,8245), T01 (0,8229), T04 (0,8164), T08 (0,8031).
Di lima teratas dasar, 5 dari 5 tempat memakai nilai pengganti C5 dan 3 dari 5 memakai nilai pengganti C6 (median).

| Skenario | Lima teratas sama | ρ Spearman | Pergeseran terbesar |
|---|---|---:|---|
| C1 × 0,8 | 5 dari 5 | 0,9972 | T06 turun 3 (29→32); T42 naik 3 (32→29) |
| C1 × 0,9 | 5 dari 5 | 0,9976 | T42 naik 3 (32→29) |
| C1 × 1,1 | 5 dari 5 | 0,9989 | T25 turun 2 (8→10); T40 naik 2 (27→25) |
| C1 × 1,2 | 5 dari 5 | 0,9923 | T40 naik 7 (27→20) |
| C2 × 0,8 | 5 dari 5 | 0,9994 | T42 naik 2 (32→30) |
| C2 × 0,9 | 5 dari 5 | 1,0000 | 0 |
| C2 × 1,1 | 5 dari 5 | 1,0000 | 0 |
| C2 × 1,2 | 5 dari 5 | 1,0000 | 0 |
| C3 × 0,8 | 5 dari 5 | 1,0000 | 0 |
| C3 × 0,9 | 5 dari 5 | 1,0000 | 0 |
| C3 × 1,1 | 5 dari 5 | 1,0000 | 0 |
| C3 × 1,2 | 5 dari 5 | 1,0000 | 0 |
| C4 × 0,8 | 5 dari 5 | 0,9998 | T39 turun 1 (30→31); T35 naik 1 (31→30) |
| C4 × 0,9 | 5 dari 5 | 0,9998 | T39 turun 1 (30→31); T35 naik 1 (31→30) |
| C4 × 1,1 | 5 dari 5 | 0,9994 | T13 naik 2 (13→11) |
| C4 × 1,2 | 5 dari 5 | 0,9992 | T13 naik 2 (13→11) |
| C5 × 0,8 | 5 dari 5 | 0,9942 | T40 naik 7 (27→20) |
| C5 × 0,9 | 5 dari 5 | 0,9992 | T40 naik 2 (27→25) |
| C5 × 1,1 | 5 dari 5 | 0,9985 | T42 naik 3 (32→29) |
| C5 × 1,2 | 5 dari 5 | 0,9981 | T42 naik 3 (32→29) |
| C6 × 0,8 | 5 dari 5 | 1,0000 | 0 |
| C6 × 0,9 | 5 dari 5 | 1,0000 | 0 |
| C6 × 1,1 | 5 dari 5 | 1,0000 | 0 |
| C6 × 1,2 | 5 dari 5 | 1,0000 | 0 |
| C7 × 0,8 | 5 dari 5 | 1,0000 | 0 |
| C7 × 0,9 | 5 dari 5 | 1,0000 | 0 |
| C7 × 1,1 | 5 dari 5 | 1,0000 | 0 |
| C7 × 1,2 | 5 dari 5 | 1,0000 | 0 |
| C5 kosong = minimum (0) | 0 dari 5 (masuk T22, T25, T20, T28, T12; keluar T37, T05, T01, T04, T08) | 0,8199 | T35 naik 19 (31→12) |
| C5 kosong = maksimum (3,25) | 5 dari 5 | 0,9704 | T25 turun 10 (8→18) |
| C6 kosong = minimum (3,6) | 5 dari 5 | 0,9996 | T37 turun 1 (1→2); T05 naik 1 (2→1); +2 lainnya |
| C6 kosong = maksimum (5) | 5 dari 5 | 0,9996 | T05 turun 1 (2→3); T01 naik 1 (3→2); +2 lainnya |

Ringkas: lima teratas tetap sama di 31 dari 32 skenario; ρ terkecil 0,8199.

## CONTOH-DATA-JAKARTA

Lima teratas dasar: T25 (0,9551), T09 (0,8695), T36 (0,8648), T03 (0,8644), T26 (0,8640).
Di lima teratas dasar, 4 dari 5 tempat memakai nilai pengganti C5 dan 4 dari 5 memakai nilai pengganti C6 (median).

| Skenario | Lima teratas sama | ρ Spearman | Pergeseran terbesar |
|---|---|---:|---|
| C1 × 0,8 | 5 dari 5 | 0,9957 | T33 turun 3 (16→19); T34 turun 3 (26→29) |
| C1 × 0,9 | 5 dari 5 | 0,9996 | T14 turun 1 (20→21); T21 naik 1 (21→20); +2 lainnya |
| C1 × 1,1 | 5 dari 5 | 0,9985 | T22 turun 2 (14→16); T18 turun 2 (31→33) |
| C1 × 1,2 | 5 dari 5 | 0,9951 | T22 turun 5 (14→19) |
| C2 × 0,8 | 5 dari 5 | 0,9437 | T37 turun 16 (12→28); T01 turun 16 (13→29) |
| C2 × 0,9 | 5 dari 5 | 0,9987 | T35 turun 3 (7→10) |
| C2 × 1,1 | 5 dari 5 | 1,0000 | 0 |
| C2 × 1,2 | 5 dari 5 | 1,0000 | 0 |
| C3 × 0,8 | 5 dari 5 | 1,0000 | 0 |
| C3 × 0,9 | 5 dari 5 | 1,0000 | 0 |
| C3 × 1,1 | 5 dari 5 | 1,0000 | 0 |
| C3 × 1,2 | 5 dari 5 | 1,0000 | 0 |
| C4 × 0,8 | 5 dari 5 | 0,9989 | T18 turun 2 (31→33); T41 naik 2 (32→30) |
| C4 × 0,9 | 5 dari 5 | 0,9992 | T18 turun 2 (31→33) |
| C4 × 1,1 | 5 dari 5 | 0,9989 | T35 turun 3 (7→10) |
| C4 × 1,2 | 5 dari 5 | 0,9576 | T01 turun 16 (13→29) |
| C5 × 0,8 | 5 dari 5 | 0,9970 | T22 turun 5 (14→19) |
| C5 × 0,9 | 5 dari 5 | 0,9996 | T22 turun 1 (14→15); T29 naik 1 (15→14); +2 lainnya |
| C5 × 1,1 | 5 dari 5 | 1,0000 | 0 |
| C5 × 1,2 | 5 dari 5 | 1,0000 | 0 |
| C6 × 0,8 | 5 dari 5 | 1,0000 | 0 |
| C6 × 0,9 | 5 dari 5 | 1,0000 | 0 |
| C6 × 1,1 | 5 dari 5 | 1,0000 | 0 |
| C6 × 1,2 | 5 dari 5 | 1,0000 | 0 |
| C7 × 0,8 | 5 dari 5 | 1,0000 | 0 |
| C7 × 0,9 | 5 dari 5 | 1,0000 | 0 |
| C7 × 1,1 | 5 dari 5 | 1,0000 | 0 |
| C7 × 1,2 | 5 dari 5 | 1,0000 | 0 |
| C5 kosong = minimum (0) | 4 dari 5 (masuk T35; keluar T26) | 0,9490 | T12 naik 12 (27→15) |
| C5 kosong = maksimum (3,25) | 5 dari 5 | 0,9732 | T22 turun 14 (14→28) |
| C6 kosong = minimum (3,6) | 5 dari 5 | 0,9985 | T26 naik 3 (5→2) |
| C6 kosong = maksimum (5) | 5 dari 5 | 0,9998 | T16 turun 1 (17→18); T20 naik 1 (18→17); +2 lainnya |

Ringkas: lima teratas tetap sama di 31 dari 32 skenario; ρ terkecil 0,9437.
Ada Ci yang seri di 31 dari 33 urutan (dasar dan 32 skenario); untuk ρ dipakai peringkat rata-rata.

Peringkat lengkap setiap skenario ada di `uji_sensitivitas.csv`. Dibuat oleh `server/src/engine/tools/uji_sensitivitas.js`.
