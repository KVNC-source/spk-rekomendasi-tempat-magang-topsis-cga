# Uji pendahuluan analisis sensitivitas TOPSIS

> **Uji pendahuluan.** Urutan dasar memakai 5 kriteria tanpa C3 dan C7 serta pemetaan C2 yang berlaku sekarang. Penghapusan C3/C7 dan pemetaan C2 (nilai serumpun dan pasangan bidang) belum disetujui dosen pembimbing, sehingga angka di bawah ini perlu dihitung ulang setelah keputusan itu.

Data: `Dataset_Tempat_Magang_revisi_3.xlsx` (dibuat 2026-12-01), 40 alternatif setelah filter engine. Profil: CONTOH-WEB-MANADO dan CONTOH-DATA-JAKARTA (data/profil_contoh.json).

## Metode

- **Dasar:** C1 0,375; C2 0,250; C4 0,125; C5 0,125; C6 0,125 (bobot criteriaC1C7() tanpa C3 dan C7, dibagi 0,80). C5/C6 kosong diisi median oleh engine (C5 1,75, C6 4,30).
- **Skenario bobot (20):** bobot satu kriteria dikali 0,8; 0,9; 1,1; 1,2; bobot empat kriteria lain disesuaikan proporsional agar total tetap 1: w′ⱼ = wⱼ × (1 − w′ₖ) / (1 − wₖ). Nilai pengganti tetap median.
- **Skenario nilai pengganti (4):** C5 atau C6 yang kosong diisi nilai minimum atau maksimum dari lowongan berstatus Dipakai yang nilainya terisi (dihitung dari data). Bobot tetap bobot dasar.
- **Cara menjalankan skenario nilai pengganti:** engine tidak punya opsi untuk mengganti nilai pengganti, jadi nilai kosong diisi pada **salinan dataset di memori** sebelum `recommend()` dipanggil. Engine lalu memakai nilai itu seperti nilai terisi; Ci dan peringkatnya sama dengan bila engine mengimputasi nilai tersebut. **`data/dataset.json` tidak diubah** (skrip juga memeriksa bahwa dataset asli di memori tidak berubah).
- **Lima teratas sama:** jumlah tempat di lima teratas skenario yang juga ada di lima teratas dasar.
- **ρ Spearman:** atas 40 peringkat. Peringkat diberikan menurut Ci menurun; Ci yang seri (selisih < 10⁻¹²) mendapat peringkat rata-rata. ρ dihitung sebagai korelasi Pearson atas peringkat: ρ = Σ(Rᵢ − R̄)(Sᵢ − S̄) / √[Σ(Rᵢ − R̄)² · Σ(Sᵢ − S̄)²], dengan Rᵢ peringkat tempat i di dasar dan Sᵢ di skenario. Tanpa seri, rumus ini sama dengan ρ = 1 − 6Σdᵢ² / (n(n² − 1)).
- **Pergeseran terbesar:** selisih posisi terbesar antara peringkat dasar dan skenario (naik = posisi lebih baik).

### Nilai pengganti dari data

| Kriteria | Kolom | Terisi | Kosong | Minimum | Median (dasar) | Maksimum |
|---|---|---:|---:|---:|---:|---:|
| C5 | benefitFinansial | 9 | 31 | 0,00 | 1,75 | 3,25 |
| C6 | reputasi | 17 | 23 | 3,60 | 4,30 | 5,00 |

Terisi dan kosong dihitung atas lowongan berstatus Dipakai.

### Bobot per skenario

| Skenario | C1 | C2 | C4 | C5 | C6 | Total |
|---|---:|---:|---:|---:|---:|---:|
| Dasar | 0,3750 | 0,2500 | 0,1250 | 0,1250 | 0,1250 | 1,0000 |
| C1 × 0,8 | 0,3000 | 0,2800 | 0,1400 | 0,1400 | 0,1400 | 1,0000 |
| C1 × 0,9 | 0,3375 | 0,2650 | 0,1325 | 0,1325 | 0,1325 | 1,0000 |
| C1 × 1,1 | 0,4125 | 0,2350 | 0,1175 | 0,1175 | 0,1175 | 1,0000 |
| C1 × 1,2 | 0,4500 | 0,2200 | 0,1100 | 0,1100 | 0,1100 | 1,0000 |
| C2 × 0,8 | 0,4000 | 0,2000 | 0,1333 | 0,1333 | 0,1333 | 1,0000 |
| C2 × 0,9 | 0,3875 | 0,2250 | 0,1292 | 0,1292 | 0,1292 | 1,0000 |
| C2 × 1,1 | 0,3625 | 0,2750 | 0,1208 | 0,1208 | 0,1208 | 1,0000 |
| C2 × 1,2 | 0,3500 | 0,3000 | 0,1167 | 0,1167 | 0,1167 | 1,0000 |
| C4 × 0,8 | 0,3857 | 0,2571 | 0,1000 | 0,1286 | 0,1286 | 1,0000 |
| C4 × 0,9 | 0,3804 | 0,2536 | 0,1125 | 0,1268 | 0,1268 | 1,0000 |
| C4 × 1,1 | 0,3696 | 0,2464 | 0,1375 | 0,1232 | 0,1232 | 1,0000 |
| C4 × 1,2 | 0,3643 | 0,2429 | 0,1500 | 0,1214 | 0,1214 | 1,0000 |
| C5 × 0,8 | 0,3857 | 0,2571 | 0,1286 | 0,1000 | 0,1286 | 1,0000 |
| C5 × 0,9 | 0,3804 | 0,2536 | 0,1268 | 0,1125 | 0,1268 | 1,0000 |
| C5 × 1,1 | 0,3696 | 0,2464 | 0,1232 | 0,1375 | 0,1232 | 1,0000 |
| C5 × 1,2 | 0,3643 | 0,2429 | 0,1214 | 0,1500 | 0,1214 | 1,0000 |
| C6 × 0,8 | 0,3857 | 0,2571 | 0,1286 | 0,1286 | 0,1000 | 1,0000 |
| C6 × 0,9 | 0,3804 | 0,2536 | 0,1268 | 0,1268 | 0,1125 | 1,0000 |
| C6 × 1,1 | 0,3696 | 0,2464 | 0,1232 | 0,1232 | 0,1375 | 1,0000 |
| C6 × 1,2 | 0,3643 | 0,2429 | 0,1214 | 0,1214 | 0,1500 | 1,0000 |
| C5 kosong = minimum (0) | 0,3750 | 0,2500 | 0,1250 | 0,1250 | 0,1250 | 1,0000 |
| C5 kosong = maksimum (3,25) | 0,3750 | 0,2500 | 0,1250 | 0,1250 | 0,1250 | 1,0000 |
| C6 kosong = minimum (3,6) | 0,3750 | 0,2500 | 0,1250 | 0,1250 | 0,1250 | 1,0000 |
| C6 kosong = maksimum (5) | 0,3750 | 0,2500 | 0,1250 | 0,1250 | 0,1250 | 1,0000 |

## CONTOH-WEB-MANADO

Lima teratas dasar: T37 (0,8274), T05 (0,8245), T01 (0,8229), T04 (0,8164), T08 (0,8031).
Di lima teratas dasar, 5 dari 5 tempat memakai nilai pengganti C5 dan 3 dari 5 memakai nilai pengganti C6 (median).

| Skenario | Lima teratas sama | ρ Spearman | Pergeseran terbesar |
|---|---|---:|---|
| C1 × 0,8 | 5 dari 5 | 0,9972 | T06 turun 3 (29→32); T42 naik 3 (32→29) |
| C1 × 0,9 | 5 dari 5 | 0,9974 | T06 turun 3 (29→32); T42 naik 3 (32→29) |
| C1 × 1,1 | 5 dari 5 | 0,9983 | T40 naik 3 (27→24) |
| C1 × 1,2 | 5 dari 5 | 0,9897 | T40 naik 7 (27→20) |
| C2 × 0,8 | 5 dari 5 | 0,9966 | T39 turun 3 (30→33); T35 turun 3 (31→34); T33 naik 3 (33→30); +1 lainnya |
| C2 × 0,9 | 5 dari 5 | 1,0000 | 0 |
| C2 × 1,1 | 5 dari 5 | 1,0000 | 0 |
| C2 × 1,2 | 5 dari 5 | 1,0000 | 0 |
| C4 × 0,8 | 5 dari 5 | 0,9998 | T39 turun 1 (30→31); T35 naik 1 (31→30) |
| C4 × 0,9 | 5 dari 5 | 0,9998 | T39 turun 1 (30→31); T35 naik 1 (31→30) |
| C4 × 1,1 | 5 dari 5 | 0,9994 | T13 naik 2 (13→11) |
| C4 × 1,2 | 5 dari 5 | 0,9992 | T13 naik 2 (13→11) |
| C5 × 0,8 | 5 dari 5 | 0,9942 | T40 naik 7 (27→20) |
| C5 × 0,9 | 5 dari 5 | 0,9992 | T40 naik 2 (27→25) |
| C5 × 1,1 | 5 dari 5 | 0,9985 | T42 naik 3 (32→29) |
| C5 × 1,2 | 5 dari 5 | 0,9979 | T06 turun 3 (29→32); T42 naik 3 (32→29) |
| C6 × 0,8 | 5 dari 5 | 1,0000 | 0 |
| C6 × 0,9 | 5 dari 5 | 1,0000 | 0 |
| C6 × 1,1 | 5 dari 5 | 1,0000 | 0 |
| C6 × 1,2 | 5 dari 5 | 1,0000 | 0 |
| C5 kosong = minimum (0) | 0 dari 5 (masuk T22, T25, T20, T28, T12; keluar T37, T05, T01, T04, T08) | 0,8199 | T35 naik 19 (31→12) |
| C5 kosong = maksimum (3,25) | 5 dari 5 | 0,9704 | T25 turun 10 (8→18) |
| C6 kosong = minimum (3,6) | 5 dari 5 | 0,9996 | T37 turun 1 (1→2); T05 naik 1 (2→1); T01 turun 1 (3→4); +1 lainnya |
| C6 kosong = maksimum (5) | 5 dari 5 | 0,9996 | T05 turun 1 (2→3); T01 naik 1 (3→2); T24 turun 1 (18→19); +1 lainnya |

Ringkas: lima teratas tetap sama di 23 dari 24 skenario; ρ terkecil 0,8199.

## CONTOH-DATA-JAKARTA

Lima teratas dasar: T25 (0,9551), T09 (0,8695), T36 (0,8648), T03 (0,8644), T26 (0,8640).
Di lima teratas dasar, 4 dari 5 tempat memakai nilai pengganti C5 dan 4 dari 5 memakai nilai pengganti C6 (median).

| Skenario | Lima teratas sama | ρ Spearman | Pergeseran terbesar |
|---|---|---:|---|
| C1 × 0,8 | 5 dari 5 | 0,9953 | T33 turun 3 (16→19); T34 turun 3 (26→29) |
| C1 × 0,9 | 5 dari 5 | 0,9985 | T33 turun 2 (16→18); T34 turun 2 (26→28) |
| C1 × 1,1 | 5 dari 5 | 0,9985 | T22 turun 2 (14→16); T18 turun 2 (31→33) |
| C1 × 1,2 | 5 dari 5 | 0,9938 | T22 turun 6 (14→20) |
| C2 × 0,8 | 5 dari 5 | 0,9405 | T01 turun 17 (13→30) |
| C2 × 0,9 | 5 dari 5 | 0,9985 | T35 turun 3 (7→10) |
| C2 × 1,1 | 5 dari 5 | 1,0000 | 0 |
| C2 × 1,2 | 5 dari 5 | 1,0000 | 0 |
| C4 × 0,8 | 5 dari 5 | 0,9989 | T18 turun 2 (31→33); T41 naik 2 (32→30) |
| C4 × 0,9 | 5 dari 5 | 0,9992 | T18 turun 2 (31→33) |
| C4 × 1,1 | 5 dari 5 | 0,9989 | T35 turun 3 (7→10) |
| C4 × 1,2 | 5 dari 5 | 0,9525 | T01 turun 16 (13→29) |
| C5 × 0,8 | 5 dari 5 | 0,9970 | T22 turun 5 (14→19) |
| C5 × 0,9 | 5 dari 5 | 0,9992 | T22 turun 2 (14→16) |
| C5 × 1,1 | 5 dari 5 | 1,0000 | 0 |
| C5 × 1,2 | 5 dari 5 | 1,0000 | 0 |
| C6 × 0,8 | 5 dari 5 | 1,0000 | 0 |
| C6 × 0,9 | 5 dari 5 | 1,0000 | 0 |
| C6 × 1,1 | 5 dari 5 | 1,0000 | 0 |
| C6 × 1,2 | 5 dari 5 | 1,0000 | 0 |
| C5 kosong = minimum (0) | 4 dari 5 (masuk T35; keluar T26) | 0,9490 | T12 naik 12 (27→15) |
| C5 kosong = maksimum (3,25) | 5 dari 5 | 0,9732 | T22 turun 14 (14→28) |
| C6 kosong = minimum (3,6) | 5 dari 5 | 0,9985 | T26 naik 3 (5→2) |
| C6 kosong = maksimum (5) | 5 dari 5 | 0,9998 | T16 turun 1 (17→18); T20 naik 1 (18→17); T18 turun 1 (31→32); +1 lainnya |

Ringkas: lima teratas tetap sama di 23 dari 24 skenario; ρ terkecil 0,9405.
Ada Ci yang seri di 23 dari 25 urutan (dasar dan 24 skenario); untuk ρ dipakai peringkat rata-rata.

Peringkat lengkap setiap skenario ada di `uji_sensitivitas.csv`. Dibuat oleh `server/src/engine/tools/uji_sensitivitas.js`.
