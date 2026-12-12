/**
 * The four demo mahasiswa accounts that `npm run seed-demo` creates or updates (scripts/seed-demo.js).
 * They are for trying the system (and for the SUS session), NOT respondent data:
 *  - every name starts with "Contoh – ", so they are easy to leave out of the SUS analysis;
 *  - every NIM starts with "DEMO-" (a real NIM is digits only). They are NOT protected like the
 *    CONTOH accounts, so `npm run hapus-akun` can remove them after the study.
 * All four share one password, written in scripts/seed-demo.js and in the README.
 *
 * Kompetensi levels: 0 = Belum punya ... 4 = Ahli, all 21 codes.
 * C7 = jumlah_proyek + jumlah_sertifikasi (src/lib/skorPengalaman.js).
 * kota_domisili is a name from src/data/kota_domisili.json; the coordinates are taken from there.
 */
export const AWALAN_NIM_DEMO = 'DEMO-';
export const AWALAN_NAMA_DEMO = 'Contoh – ';

const kompetensi = (levels) => Object.freeze(Object.fromEntries(levels.map((level, i) => [`K${String(i + 1).padStart(2, '0')}`, level])));

export const AKUN_DEMO = Object.freeze([
  {
    email: 'demo-web@demo.local',
    username: 'demo-web',
    nim: 'DEMO-0001',
    nama: 'Contoh – Demo Web',
    angkatan: 2023,
    ipk: 3.5,
    minat_bidang: 'Web Development',
    kota_domisili: 'Manado',
    jumlah_proyek: 3,
    jumlah_sertifikasi: 1,
    //                   K01 K02 K03 K04 K05 K06 K07 K08 K09 K10 K11 K12 K13 K14 K15 K16 K17 K18 K19 K20 K21
    kompetensi: kompetensi([3, 4, 3, 3, 3, 1, 3, 1, 1, 1, 2, 2, 1, 1, 2, 3, 0, 3, 3, 3, 2]),
  },
  {
    email: 'demo-data@demo.local',
    username: 'demo-data',
    nim: 'DEMO-0002',
    nama: 'Contoh – Demo Data',
    angkatan: 2023,
    ipk: 3.75,
    minat_bidang: 'Data Science',
    kota_domisili: 'Jakarta Selatan',
    jumlah_proyek: 2,
    jumlah_sertifikasi: 3,
    kompetensi: kompetensi([3, 1, 0, 1, 4, 4, 2, 1, 0, 4, 1, 1, 1, 1, 3, 2, 3, 3, 3, 4, 2]),
  },
  {
    email: 'demo-jaringan@demo.local',
    username: 'demo-jaringan',
    nim: 'DEMO-0003',
    nama: 'Contoh – Demo Jaringan',
    angkatan: 2023,
    ipk: 3.2,
    minat_bidang: 'Jaringan Komputer',
    kota_domisili: 'Manado',
    jumlah_proyek: 2,
    jumlah_sertifikasi: 2,
    kompetensi: kompetensi([2, 1, 0, 1, 2, 1, 1, 2, 0, 1, 1, 0, 4, 4, 1, 1, 0, 3, 3, 3, 1]),
  },
  {
    email: 'demo-pemula@demo.local',
    username: 'demo-pemula',
    nim: 'DEMO-0004',
    nama: 'Contoh – Demo Pemula',
    angkatan: 2024,
    ipk: 2.9,
    minat_bidang: 'Mobile Development',
    kota_domisili: 'Manado',
    jumlah_proyek: 1,
    jumlah_sertifikasi: 0,
    kompetensi: kompetensi([2, 1, 0, 0, 1, 1, 1, 0, 2, 0, 0, 1, 0, 1, 1, 1, 0, 2, 2, 1, 0]),
  },
].map((a) => Object.freeze(a)));
