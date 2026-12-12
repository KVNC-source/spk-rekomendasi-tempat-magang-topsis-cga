/**
 * Creates or updates the demo mahasiswa accounts (src/config/akunDemo.js). Run from the terminal:
 * `npm run seed-demo` (look) and `npm run seed-demo -- --ya` (write).
 *
 *  - An account is matched by its email. A missing one is created with its profile and all 21
 *    kompetensi levels; an existing one gets the demo password, its profile and its levels set
 *    again, so it is never duplicated.
 *  - Only the demo accounts are read or written. Other accounts, tempat magang, kebutuhan,
 *    kompetensi, kriteria and weights are never written. Pilihan and stored recommendations of a
 *    demo account are not touched; a stored result becomes "perlu dihitung ulang" by itself
 *    (its profile fingerprint no longer matches, lib/sidikJari.js).
 *  - Everything is checked first; with one problem nothing is written. Without `ya` nothing is
 *    written at all; with it, everything is written in one transaction.
 *  - It refuses to run in production (NODE_ENV=production) and against any database that is not on
 *    this laptop (DATABASE_URL host other than localhost), unless SEED_AKUN_DEMO=ya, because the demo
 *    password is public (README). The second check also holds when an env file forgot NODE_ENV.
 */
import { BIDANG } from '../engine/src/config.js';
import { targetDatabase } from '../lib/dbTarget.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { tetap } from '../lib/sidikJari.js';
import { PASSWORD_MIN, PASSWORD_MAKS, normalisasiEmail } from './validasi-daftar.js';

/** A problem the administrator can fix: shown as a plain message, no stack trace. */
export class SeedDemoError extends Error {
  constructor(message, masalah = []) {
    super(message);
    this.masalah = masalah;
  }
}

export const PETUNJUK = 'Pemakaian: npm run seed-demo [-- --ya]';

/** Only "--ya" is understood; anything else is refused, so a typo can never be read as consent. */
export function bacaArgumen(argv) {
  const lain = argv.filter((a) => a !== '--ya');
  if (lain.length > 0) throw new SeedDemoError(`Argumen tidak dikenal: ${lain.join(' ')}. ${PETUNJUK}`);
  return { ya: argv.includes('--ya') };
}

/**
 * Throws when this environment may not get demo accounts. Production (NODE_ENV=production) and a
 * database that is not on this laptop (or a DATABASE_URL that cannot be read) both need SEED_AKUN_DEMO=ya.
 */
export function periksaLingkungan(env = process.env) {
  const nilai = (env.SEED_AKUN_DEMO ?? '').trim();
  if (nilai !== '' && nilai !== 'ya') throw new SeedDemoError('SEED_AKUN_DEMO hanya boleh "ya" atau kosong.');
  if (nilai === 'ya') return;
  if (env.NODE_ENV === 'production') {
    throw new SeedDemoError(
      'Ini produksi (NODE_ENV=production). Akun demo memakai kata sandi yang tertulis di README, ' +
        'jadi seed-demo hanya berjalan di produksi bila SEED_AKUN_DEMO=ya.'
    );
  }
  const target = targetDatabase(env.DATABASE_URL);
  if (!target) throw new SeedDemoError('DATABASE_URL kosong atau tidak terbaca, jadi seed-demo tidak tahu database tujuannya.');
  if (!target.lokal) {
    throw new SeedDemoError(
      `Database tujuan (${target.host}) bukan database di laptop ini. Akun demo memakai kata sandi yang tertulis ` +
        'di README, jadi seed-demo hanya berjalan di database lain bila SEED_AKUN_DEMO=ya.'
    );
  }
}

/**
 * The mahasiswa columns written for a demo account: [column, value, how two values are compared].
 * Decimal columns are compared at their stored precision.
 */
const KOLOM_MAHASISWA = [
  ['nim', (a) => a.nim],
  ['nama', (a) => a.nama],
  ['angkatan', (a) => a.angkatan],
  ['ipk', (a) => a.ipk, (v) => tetap(v, 2)],
  ['minat_bidang', (a) => a.minat_bidang],
  ['kota_domisili', (a) => a.kota_domisili],
  ['domisili_latitude', (a, k) => k.lat, (v) => tetap(v, 6)],
  ['domisili_longitude', (a, k) => k.lon, (v) => tetap(v, 6)],
  ['jumlah_proyek', (a) => a.jumlah_proyek],
  ['jumlah_sertifikasi', (a) => a.jumlah_sertifikasi],
];
const apaAdanya = (v) => (v === undefined ? null : v);

/** The mahasiswa columns for a demo account (coordinates from the kota list). */
export function kolomMahasiswa(akun, kota) {
  return Object.fromEntries(KOLOM_MAHASISWA.map(([nama, ambil]) => [nama, ambil(akun, kota)]));
}

/** Problems with the demo data itself, against the kompetensi codes, the kota list and the password. */
export function periksaAkunDemo(akunDemo, { kodeKompetensi, kotaList, password }) {
  const masalah = [];
  const pw = typeof password === 'string' ? password : '';
  const kodeDb = [...kodeKompetensi].sort();
  const lihat = (daftar, ambil, label) => {
    const ganda = daftar.map(ambil).filter((v, i, semua) => semua.indexOf(v) !== i);
    if (ganda.length > 0) masalah.push(`${label} ganda di daftar akun demo: ${[...new Set(ganda)].join(', ')}`);
  };
  lihat(akunDemo, (a) => normalisasiEmail(a.email), 'Email');
  lihat(akunDemo, (a) => a.nim, 'NIM');

  for (const a of akunDemo) {
    const nama = a.email;
    if (normalisasiEmail(a.email) !== a.email) masalah.push(`${nama}: email harus huruf kecil tanpa spasi.`);
    if (!kotaList.some((k) => k.kota === a.kota_domisili)) masalah.push(`${nama}: kota "${a.kota_domisili}" tidak ada di daftar kota.`);
    if (!BIDANG.includes(a.minat_bidang)) masalah.push(`${nama}: minat "${a.minat_bidang}" bukan bidang yang dikenal.`);
    if (!(typeof a.ipk === 'number' && a.ipk >= 0 && a.ipk <= 4)) masalah.push(`${nama}: IPK harus 0–4.`);
    for (const kolom of ['jumlah_proyek', 'jumlah_sertifikasi']) {
      if (!(Number.isInteger(a[kolom]) && a[kolom] >= 0)) masalah.push(`${nama}: ${kolom} harus bilangan bulat ≥ 0.`);
    }
    const kode = Object.keys(a.kompetensi).sort();
    const kurang = kodeDb.filter((k) => !kode.includes(k));
    const asing = kode.filter((k) => !kodeDb.includes(k));
    if (kurang.length > 0) masalah.push(`${nama}: level belum diisi untuk ${kurang.join(', ')}.`);
    if (asing.length > 0) masalah.push(`${nama}: kompetensi ${asing.join(', ')} tidak ada di database.`);
    const salahLevel = kode.filter((k) => !(Number.isInteger(a.kompetensi[k]) && a.kompetensi[k] >= 0 && a.kompetensi[k] <= 4));
    if (salahLevel.length > 0) masalah.push(`${nama}: level harus 0–4 (${salahLevel.join(', ')}).`);
    if (pw.trim().toLowerCase() === a.email || pw.trim() === a.nim) {
      masalah.push(`${nama}: kata sandi demo tidak boleh sama dengan email atau NIM.`);
    }
  }
  if (pw.length < PASSWORD_MIN || pw.length > PASSWORD_MAKS) {
    masalah.push(`Kata sandi demo harus ${PASSWORD_MIN}–${PASSWORD_MAKS} karakter.`);
  }
  return masalah;
}

/**
 * Works out what seeding would do. Pure: reads nothing, writes nothing.
 * @param {object[]} akunDemo  src/config/akunDemo.js
 * @param {object} db  { users: the users whose email is a demo email (with role, mahasiswa and its
 *                       kompetensi_mahasiswa + kompetensi.kode_kompetensi, and passwordCocok: does
 *                       the stored hash match the demo password),
 *                       nimDipakai: [{ nim, email }] mahasiswa rows holding a demo NIM,
 *                       kompetensi: rows, roleMahasiswa: row or null }
 * @param {{ kotaList: object[], password: string }} opsi
 */
export function rencanaDemo(akunDemo, db, { kotaList, password }) {
  const masalah = periksaAkunDemo(akunDemo, { kodeKompetensi: db.kompetensi.map((k) => k.kode_kompetensi), kotaList, password });
  if (!db.roleMahasiswa) masalah.push('Role "mahasiswa" belum ada di database. Jalankan npm run seed dulu.');
  const userByEmail = new Map(db.users.map((u) => [u.email, u]));

  for (const a of akunDemo) {
    const u = userByEmail.get(a.email);
    if (u && u.role?.nama_role?.toLowerCase() !== 'mahasiswa') {
      masalah.push(`${a.email} sudah dipakai akun ${u.role?.nama_role ?? 'tanpa role'}; akun itu tidak akan diubah.`);
    }
    const pemegangNim = db.nimDipakai.find((m) => m.nim === a.nim && m.email !== a.email);
    if (pemegangNim) masalah.push(`NIM ${a.nim} sudah dipakai akun lain (${pemegangNim.email}).`);
  }
  if (masalah.length > 0) return { masalah };

  const akun = akunDemo.map((a) => {
    const kota = kotaList.find((k) => k.kota === a.kota_domisili);
    const kolom = kolomMahasiswa(a, kota);
    const u = userByEmail.get(a.email);
    if (!u) return { email: a.email, aksi: 'buat', akun: a, kolom, kolomBerubah: [], kompetensiBerubah: [], kataSandiDisetel: true };

    const m = u.mahasiswa;
    const kolomUser = [
      ...(u.username !== a.username ? [{ kolom: 'username', lama: u.username, baru: a.username }] : []),
      ...(u.status !== 'aktif' ? [{ kolom: 'status', lama: u.status, baru: 'aktif' }] : []),
    ];
    const kolomBerubah = KOLOM_MAHASISWA.flatMap(([nama, ambil, banding = apaAdanya]) => {
      const lama = m ? banding(m[nama]) : null;
      const baru = banding(ambil(a, kota));
      return lama === baru ? [] : [{ kolom: nama, lama, baru }];
    });
    const levelLama = new Map((m?.kompetensi_mahasiswa ?? []).map((km) => [km.kompetensi.kode_kompetensi, km.level_penguasaan]));
    const kompetensiBerubah = Object.keys(a.kompetensi)
      .sort()
      .filter((kode) => levelLama.get(kode) !== a.kompetensi[kode])
      .map((kode) => ({ kode, lama: levelLama.get(kode) ?? null, baru: a.kompetensi[kode] }));
    const kataSandiDisetel = !u.passwordCocok;
    const berubah = kolomUser.length + kolomBerubah.length + kompetensiBerubah.length > 0 || kataSandiDisetel || !m;
    return {
      email: a.email,
      aksi: berubah ? 'ubah' : 'sama',
      akun: a,
      kolom,
      userId: u.user_id,
      mahasiswaId: m?.mahasiswa_id ?? null,
      kolomUser,
      kolomBerubah,
      kompetensiBerubah,
      kataSandiDisetel,
    };
  });

  return { masalah: [], akun, adaPerubahan: akun.some((x) => x.aksi !== 'sama') };
}

/**
 * @param {{ akunDemo: object[], password: string, kotaList: object[], repository: { bacaKeadaan, terapkan },
 *           ya?: boolean, hash?: Function, verify?: Function }} args
 * @returns {Promise<{ rencana: object, ditulis: boolean }>}
 */
export async function seedDemo({ akunDemo, password, kotaList, repository, ya = false, hash = hashPassword, verify = verifyPassword }) {
  const keadaan = await repository.bacaKeadaan({ emails: akunDemo.map((a) => a.email), nims: akunDemo.map((a) => a.nim) });
  const users = await Promise.all(keadaan.users.map(async (u) => ({ ...u, passwordCocok: await verify(password, u.password) })));
  const rencana = rencanaDemo(akunDemo, { ...keadaan, users }, { kotaList, password });
  if (rencana.masalah.length > 0) {
    throw new SeedDemoError(`Akun demo belum bisa ditulis (${rencana.masalah.length} masalah); database tidak diubah.`, rencana.masalah);
  }
  if (ya !== true || !rencana.adaPerubahan) return { rencana, ditulis: false };

  // A fresh hash (own salt) for every account whose password is set.
  const hashByEmail = new Map();
  for (const x of rencana.akun) if (x.aksi !== 'sama' && x.kataSandiDisetel) hashByEmail.set(x.email, await hash(password));
  const kompetensiIdByKode = new Map(keadaan.kompetensi.map((k) => [k.kode_kompetensi, k.kompetensi_id]));
  await repository.terapkan(rencana, { hashByEmail, kompetensiIdByKode, roleId: keadaan.roleMahasiswa.role_id });
  return { rencana, ditulis: true };
}
