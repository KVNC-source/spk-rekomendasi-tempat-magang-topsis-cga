import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AKUN_DEMO, AWALAN_NAMA_DEMO, AWALAN_NIM_DEMO } from '../src/config/akunDemo.js';
import { AWALAN_NIM_CONTOH, EMAIL_AKUN_CONTOH } from '../src/config/akunContoh.js';
import { DAFTAR_KOTA } from '../src/lib/kotaDomisili.js';
import { createSeedDemoRepository } from '../src/repositories/seedDemo.repository.js';
import { SeedDemoError, bacaArgumen, periksaAkunDemo, periksaLingkungan, seedDemo } from '../src/services/seedDemo.js';

const KODE_KOMPETENSI = JSON.parse(readFileSync(new URL('../prisma/data/kompetensi.json', import.meta.url), 'utf8')).kompetensi.map((k) => k.id);
const skrip = readFileSync(new URL('../scripts/seed-demo.js', import.meta.url), 'utf8');
const PASSWORD = skrip.match(/const PASSWORD_DEMO = '([^']+)';/)?.[1];

// Fast stand-ins for scrypt: a hash remembers its password and gets a counter as its "salt".
let urut = 0;
const hash = async (p) => `uji$${p}$${(urut += 1)}`;
const verify = async (p, stored) => typeof stored === 'string' && stored.startsWith(`uji$${p}$`);

// --- an in-memory database (only the tables and calls the repository uses)

/**
 * Two roles, the 21 kompetensi, an administrator, the CONTOH mahasiswa and one respondent with a
 * full profile. Decimal columns are kept as text, as Prisma returns them.
 */
function buatDb() {
  const kompetensi = KODE_KOMPETENSI.map((kode_kompetensi, i) => ({ kompetensi_id: 101 + i, kode_kompetensi }));
  const level = (mahasiswa_id, n) => kompetensi.map((k, i) => ({ km_id: mahasiswa_id * 100 + i, mahasiswa_id, kompetensi_id: k.kompetensi_id, level_penguasaan: (i + n) % 5 }));
  const profil = (mahasiswa_id, user_id, nim, nama) => ({
    mahasiswa_id, user_id, nim, nama, angkatan: 2023, persetujuan_pada: null, ipk: '3.45', minat_bidang: 'Web Development',
    domisili_latitude: '1.474800', domisili_longitude: '124.842100', kota_domisili: 'Manado', jumlah_proyek: 2, jumlah_sertifikasi: 2,
  });
  return {
    role: [{ role_id: 1, nama_role: 'mahasiswa' }, { role_id: 2, nama_role: 'administrator' }],
    kompetensi,
    user: [
      { user_id: 1, role_id: 2, username: 'admin', email: 'contoh-admin@example.invalid', password: 'scrypt$admin', status: 'aktif' },
      { user_id: 2, role_id: 1, username: 'contoh-web-manado', email: 'contoh-web-manado@example.invalid', password: 'scrypt$contoh', status: 'aktif' },
      { user_id: 3, role_id: 1, username: 'responden', email: 'resp-a@example.invalid', password: 'scrypt$resp', status: 'aktif' },
    ],
    mahasiswa: [profil(20, 2, 'CONTOH-0001', 'Keefa Lasut'), profil(30, 3, '230211060001', 'Responden A')],
    km: [...level(20, 1), ...level(30, 3)],
  };
}

/** A fake Prisma over `db` for exactly the calls in seedDemo.repository.js; it logs every write. */
function prismaPalsu(db) {
  const tulisan = [];
  let idBerikut = 1000;
  const unik = () => {
    for (const [tabel, kolom] of [['user', 'email'], ['mahasiswa', 'nim'], ['mahasiswa', 'user_id']]) {
      const nilai = db[tabel].map((r) => r[kolom]);
      if (new Set(nilai).size !== nilai.length) throw new Error(`unique ${tabel}.${kolom}`);
    }
  };
  const buatMahasiswa = (user_id, { kompetensi_mahasiswa, ...kolom }) => {
    const mahasiswa_id = (idBerikut += 1);
    db.mahasiswa.push({ persetujuan_pada: null, ...kolom, user_id, mahasiswa_id, ipk: String(kolom.ipk), domisili_latitude: String(kolom.domisili_latitude), domisili_longitude: String(kolom.domisili_longitude) });
    for (const k of kompetensi_mahasiswa?.create ?? []) db.km.push({ km_id: (idBerikut += 1), mahasiswa_id, ...k });
  };
  const desimal = (data) => Object.fromEntries(Object.entries(data).map(([k, v]) => [k, ['ipk', 'domisili_latitude', 'domisili_longitude'].includes(k) ? String(v) : v]));
  const tx = {
    user: {
      findMany: async ({ where }) =>
        db.user
          .filter((u) => where.email.in.includes(u.email))
          .map((u) => {
            const m = db.mahasiswa.find((x) => x.user_id === u.user_id);
            return {
              ...u,
              role: db.role.find((r) => r.role_id === u.role_id),
              mahasiswa: m && {
                ...m,
                kompetensi_mahasiswa: db.km
                  .filter((k) => k.mahasiswa_id === m.mahasiswa_id)
                  .map((k) => ({ ...k, kompetensi: { kode_kompetensi: db.kompetensi.find((x) => x.kompetensi_id === k.kompetensi_id).kode_kompetensi } })),
              },
            };
          }),
      create: async ({ data: { mahasiswa, ...kolom } }) => {
        tulisan.push(`user.create ${kolom.email}`);
        const user_id = (idBerikut += 1);
        db.user.push({ ...kolom, user_id });
        if (mahasiswa) buatMahasiswa(user_id, mahasiswa.create);
        unik();
      },
      update: async ({ where, data }) => {
        tulisan.push(`user.update ${where.user_id}`);
        Object.assign(db.user.find((u) => u.user_id === where.user_id), data);
      },
    },
    mahasiswa: {
      findMany: async ({ where }) =>
        db.mahasiswa.filter((m) => where.nim.in.includes(m.nim)).map((m) => ({ nim: m.nim, user: { email: db.user.find((u) => u.user_id === m.user_id).email } })),
      create: async ({ data: { user_id, ...kolom } }) => {
        tulisan.push(`mahasiswa.create user ${user_id}`);
        buatMahasiswa(user_id, kolom);
        unik();
      },
      update: async ({ where, data }) => {
        tulisan.push(`mahasiswa.update ${where.mahasiswa_id}`);
        Object.assign(db.mahasiswa.find((m) => m.mahasiswa_id === where.mahasiswa_id), desimal(data));
        unik();
      },
    },
    kompetensiMahasiswa: {
      upsert: async ({ where: { mahasiswa_id_kompetensi_id: kunci }, update, create }) => {
        tulisan.push(`kompetensiMahasiswa.upsert ${kunci.mahasiswa_id}`);
        const ada = db.km.find((k) => k.mahasiswa_id === kunci.mahasiswa_id && k.kompetensi_id === kunci.kompetensi_id);
        if (ada) Object.assign(ada, update);
        else db.km.push({ km_id: (idBerikut += 1), ...create });
      },
    },
    kompetensi: { findMany: async () => db.kompetensi.map((k) => ({ ...k })) },
    role: { findFirst: async ({ where }) => db.role.find((r) => r.nama_role.toLowerCase() === where.nama_role.equals.toLowerCase()) ?? null },
  };
  const prisma = {
    ...tx,
    $transaction: async (fn) => {
      tulisan.push('$transaction');
      const cadangan = structuredClone(db);
      try {
        return await fn(tx);
      } catch (err) {
        for (const k of Object.keys(db)) db[k] = cadangan[k];
        throw err;
      }
    },
  };
  return { prisma, tulisan };
}

const jalankan = (db, opsi = {}) => {
  const { prisma, tulisan } = prismaPalsu(db);
  const hasil = seedDemo({ akunDemo: AKUN_DEMO, password: PASSWORD, kotaList: DAFTAR_KOTA, repository: createSeedDemoRepository(prisma), hash, verify, ...opsi });
  return { hasil, tulisan };
};

/** Every row that does not belong to a demo account, so a test can check they did not change. */
function bukanDemo(db) {
  const userDemo = new Set(db.user.filter((u) => u.email.endsWith('@demo.local')).map((u) => u.user_id));
  const mhsDemo = new Set(db.mahasiswa.filter((m) => userDemo.has(m.user_id)).map((m) => m.mahasiswa_id));
  return structuredClone({
    role: db.role,
    kompetensi: db.kompetensi,
    user: db.user.filter((u) => !userDemo.has(u.user_id)),
    mahasiswa: db.mahasiswa.filter((m) => !mhsDemo.has(m.mahasiswa_id)),
    km: db.km.filter((k) => !mhsDemo.has(k.mahasiswa_id)),
  });
}

const profilDemo = (db, email) => {
  const u = db.user.find((x) => x.email === email);
  const m = db.mahasiswa.find((x) => x.user_id === u.user_id);
  const level = Object.fromEntries(
    db.km.filter((k) => k.mahasiswa_id === m.mahasiswa_id).map((k) => [db.kompetensi.find((x) => x.kompetensi_id === k.kompetensi_id).kode_kompetensi, k.level_penguasaan])
  );
  return { u, m, level };
};

// --- the demo data itself

test('the four demo accounts: the agreed emails, "Contoh – " names, DEMO- NIMs, valid data for all 21 kompetensi', () => {
  assert.deepEqual(
    AKUN_DEMO.map((a) => a.email),
    ['demo-web@demo.local', 'demo-data@demo.local', 'demo-jaringan@demo.local', 'demo-pemula@demo.local']
  );
  for (const a of AKUN_DEMO) {
    assert.ok(a.nama.startsWith(AWALAN_NAMA_DEMO), a.nama);
    assert.ok(a.nim.startsWith(AWALAN_NIM_DEMO), a.nim);
    assert.ok(!a.nim.startsWith(AWALAN_NIM_CONTOH) && !EMAIL_AKUN_CONTOH.includes(a.email), 'a demo account is not a protected CONTOH account');
    assert.deepEqual(Object.keys(a.kompetensi).sort(), [...KODE_KOMPETENSI].sort());
  }
  assert.deepEqual(
    AKUN_DEMO.map((a) => [a.minat_bidang, a.kota_domisili]),
    [['Web Development', 'Manado'], ['Data Science', 'Jakarta Selatan'], ['Jaringan Komputer', 'Manado'], ['Mobile Development', 'Manado']]
  );
  assert.deepEqual(periksaAkunDemo(AKUN_DEMO, { kodeKompetensi: KODE_KOMPETENSI, kotaList: DAFTAR_KOTA, password: PASSWORD }), []);
  // The pemula is mostly at levels 0-2, with several "Belum punya".
  const pemula = Object.values(AKUN_DEMO[3].kompetensi);
  assert.ok(pemula.every((l) => l <= 2) && pemula.filter((l) => l === 0).length >= 5);
});

test('the demo password is the agreed one, in the script and in the README; the admin password is not there', () => {
  assert.equal(PASSWORD, 'DemoMagang2026');
  const readme = readFileSync(new URL('../../README.md', import.meta.url), 'utf8');
  assert.ok(readme.includes(PASSWORD), 'README names the demo password');
  for (const a of AKUN_DEMO) assert.ok(readme.includes(a.email), `README lists ${a.email}`);
  assert.doesNotMatch(skrip, /SEED_PASSWORD_ADMIN|SEED_PASSWORD_MAHASISWA/);
});

test('the checks catch bad demo data: unknown kota, missing level, short password', () => {
  const salah = [{ ...AKUN_DEMO[0], kota_domisili: 'Atlantis', kompetensi: { ...AKUN_DEMO[0].kompetensi, K21: undefined } }];
  delete salah[0].kompetensi.K21;
  const masalah = periksaAkunDemo(salah, { kodeKompetensi: KODE_KOMPETENSI, kotaList: DAFTAR_KOTA, password: 'pendek' });
  assert.equal(masalah.length, 3, masalah.join('\n'));
});

// --- arguments and environment

test('only --ya is understood; a typo is refused', () => {
  assert.deepEqual(bacaArgumen([]), { ya: false });
  assert.deepEqual(bacaArgumen(['--ya']), { ya: true });
  for (const salah of [['--yes'], ['-y'], ['ya'], ['--ya', '--paksa']]) assert.throws(() => bacaArgumen(salah), SeedDemoError);
});

const DB_LAPTOP = 'postgresql://u:p@localhost:5432/spk_magang';
const DB_NEON = 'postgresql://u:p@ep-contoh-123.ap-southeast-1.aws.neon.tech/neondb?sslmode=require';

test('production is refused unless SEED_AKUN_DEMO=ya; on a laptop database it runs', () => {
  assert.throws(() => periksaLingkungan({ NODE_ENV: 'production', DATABASE_URL: DB_LAPTOP }), /NODE_ENV=production/);
  assert.throws(() => periksaLingkungan({ NODE_ENV: 'production', DATABASE_URL: DB_NEON, SEED_AKUN_DEMO: 'tidak' }), SeedDemoError);
  assert.doesNotThrow(() => periksaLingkungan({ NODE_ENV: 'production', DATABASE_URL: DB_NEON, SEED_AKUN_DEMO: 'ya' }));
  assert.doesNotThrow(() => periksaLingkungan({ DATABASE_URL: DB_LAPTOP }));
  assert.doesNotThrow(() => periksaLingkungan({ DATABASE_URL: 'postgresql://u:p@127.0.0.1:5432/x' }));
  assert.throws(() => periksaLingkungan({ DATABASE_URL: DB_LAPTOP, SEED_AKUN_DEMO: 'yes' }), SeedDemoError, 'a typo is never consent');
});

test('a database that is not on this laptop is refused even without NODE_ENV, unless SEED_AKUN_DEMO=ya', () => {
  // The case it is for: an env file pointing at Neon that forgot NODE_ENV=production.
  assert.throws(() => periksaLingkungan({ DATABASE_URL: DB_NEON }), /bukan database di laptop ini/);
  assert.throws(() => periksaLingkungan({ DATABASE_URL: 'postgresql://u:p@192.168.1.20:5432/x' }), SeedDemoError);
  assert.doesNotThrow(() => periksaLingkungan({ DATABASE_URL: DB_NEON, SEED_AKUN_DEMO: 'ya' }));
  // No readable target: refused too, rather than guessed.
  for (const DATABASE_URL of [undefined, '', 'bukan-url', 'mysql://u:p@localhost/x']) {
    assert.throws(() => periksaLingkungan({ DATABASE_URL }), /DATABASE_URL kosong atau tidak terbaca/);
  }
  // The message names the host only, never the user or password.
  assert.throws(() => periksaLingkungan({ DATABASE_URL: DB_NEON }), (err) => !/u:p|p@/.test(err.message));
});

// --- the whole run, on the in-memory database

test('without --ya nothing is written: the plan says four new accounts, the database is unchanged', async () => {
  const db = buatDb();
  const sebelum = structuredClone(db);
  const { hasil, tulisan } = jalankan(db);
  const { rencana, ditulis } = await hasil;
  assert.equal(ditulis, false);
  assert.deepEqual(rencana.akun.map((x) => x.aksi), ['buat', 'buat', 'buat', 'buat']);
  assert.deepEqual(tulisan, []);
  assert.deepEqual(db, sebelum);
});

test('with --ya: four accounts with profile, coordinates and 21 levels, in one transaction; other accounts untouched', async () => {
  const db = buatDb();
  const lain = bukanDemo(db);
  const { hasil, tulisan } = jalankan(db, { ya: true });
  assert.equal((await hasil).ditulis, true);
  assert.equal(tulisan.filter((t) => t === '$transaction').length, 1);
  assert.deepEqual(bukanDemo(db), lain);
  assert.equal(db.user.length, 3 + 4);

  for (const a of AKUN_DEMO) {
    const { u, m, level } = profilDemo(db, a.email);
    const kota = DAFTAR_KOTA.find((k) => k.kota === a.kota_domisili);
    assert.equal(u.role_id, 1);
    assert.equal(u.status, 'aktif');
    assert.ok(await verify(PASSWORD, u.password));
    assert.equal(m.nim, a.nim);
    assert.equal(m.nama, a.nama);
    assert.equal(Number(m.ipk), a.ipk);
    assert.equal(Number(m.domisili_latitude), kota.lat);
    assert.equal(Number(m.domisili_longitude), kota.lon);
    assert.equal(m.persetujuan_pada, null);
    assert.deepEqual(level, a.kompetensi);
  }
});

test('running again creates no duplicates: the second plan is "sudah sama" and writes nothing', async () => {
  const db = buatDb();
  await jalankan(db, { ya: true }).hasil;
  const sesudahPertama = structuredClone(db);
  const { hasil, tulisan } = jalankan(db, { ya: true });
  const { rencana, ditulis } = await hasil;
  assert.deepEqual(rencana.akun.map((x) => x.aksi), ['sama', 'sama', 'sama', 'sama']);
  assert.equal(rencana.adaPerubahan, false);
  assert.equal(ditulis, false);
  assert.deepEqual(tulisan, []);
  assert.deepEqual(db, sesudahPertama);
  assert.equal(db.user.filter((u) => u.email.endsWith('@demo.local')).length, 4);
});

test('an existing demo account that was changed is set back in place (same ids), and only what differs is written', async () => {
  const db = buatDb();
  await jalankan(db, { ya: true }).hasil;
  const { u, m } = profilDemo(db, 'demo-web@demo.local');
  const idSebelum = [u.user_id, m.mahasiswa_id];
  // As if someone used the demo account: new password, new profile values, two levels changed, deactivated.
  Object.assign(u, { password: await hash('kata-sandi-lain'), status: 'nonaktif' });
  Object.assign(m, { ipk: '2.10', kota_domisili: 'Bitung', jumlah_proyek: 9 });
  db.km.filter((k) => k.mahasiswa_id === m.mahasiswa_id).slice(0, 2).forEach((k) => (k.level_penguasaan = 0));
  const lain = bukanDemo(db);
  const demoLain = structuredClone(db.user.filter((x) => x.email !== 'demo-web@demo.local'));

  const { hasil: lihat } = jalankan(db);
  const x = (await lihat).rencana.akun.find((a) => a.email === 'demo-web@demo.local');
  assert.equal(x.aksi, 'ubah');
  assert.deepEqual(x.kolomUser, [{ kolom: 'status', lama: 'nonaktif', baru: 'aktif' }]);
  assert.deepEqual(x.kolomBerubah.map((k) => k.kolom), ['ipk', 'kota_domisili', 'jumlah_proyek']);
  assert.equal(x.kompetensiBerubah.length, 2);
  assert.equal(x.kataSandiDisetel, true);

  const { hasil, tulisan } = jalankan(db, { ya: true });
  assert.equal((await hasil).ditulis, true);
  assert.deepEqual(tulisan.filter((t) => t !== '$transaction').map((t) => t.split(' ')[0]), [
    'user.update', 'mahasiswa.update', 'kompetensiMahasiswa.upsert', 'kompetensiMahasiswa.upsert',
  ]);
  const sesudah = profilDemo(db, 'demo-web@demo.local');
  assert.deepEqual([sesudah.u.user_id, sesudah.m.mahasiswa_id], idSebelum);
  assert.equal(sesudah.u.status, 'aktif');
  assert.ok(await verify(PASSWORD, sesudah.u.password));
  assert.equal(sesudah.m.kota_domisili, 'Manado');
  assert.deepEqual(sesudah.level, AKUN_DEMO[0].kompetensi);
  assert.deepEqual(bukanDemo(db), lain);
  assert.deepEqual(db.user.filter((y) => y.email !== 'demo-web@demo.local'), demoLain);
});

test('a demo account without a mahasiswa row gets its profile created, not a second account', async () => {
  const db = buatDb();
  db.user.push({ user_id: 50, role_id: 1, username: 'demo-data', email: 'demo-data@demo.local', password: await hash(PASSWORD), status: 'aktif' });
  await jalankan(db, { ya: true }).hasil;
  assert.equal(db.user.filter((u) => u.email === 'demo-data@demo.local').length, 1);
  assert.deepEqual(profilDemo(db, 'demo-data@demo.local').level, AKUN_DEMO[1].kompetensi);
  assert.equal(profilDemo(db, 'demo-data@demo.local').u.password.startsWith(`uji$${PASSWORD}$`), true);
});

test('a demo email held by an administrator, or a demo NIM held by another account: refused, nothing written', async () => {
  const pakaiEmailAdmin = buatDb();
  pakaiEmailAdmin.user[0].email = 'demo-web@demo.local';
  const pakaiNim = buatDb();
  pakaiNim.mahasiswa[1].nim = 'DEMO-0003';

  for (const db of [pakaiEmailAdmin, pakaiNim]) {
    const sebelum = structuredClone(db);
    const { hasil, tulisan } = jalankan(db, { ya: true });
    await assert.rejects(hasil, SeedDemoError);
    assert.deepEqual(tulisan, []);
    assert.deepEqual(db, sebelum);
  }
});

test('a failure halfway through the transaction leaves the database as it was', async () => {
  const db = buatDb();
  const sebelum = structuredClone(db);
  // The 3rd create fails, after two accounts were already created inside the transaction.
  const { prisma } = prismaPalsu(db);
  const asli = prisma.user.create;
  let n = 0;
  prisma.user.create = async (args) => {
    n += 1;
    if (n === 3) throw new Error('koneksi putus');
    return asli(args);
  };
  const repository = createSeedDemoRepository(prisma);
  await assert.rejects(seedDemo({ akunDemo: AKUN_DEMO, password: PASSWORD, kotaList: DAFTAR_KOTA, repository, hash, verify, ya: true }), /koneksi putus/);
  assert.deepEqual(db, sebelum);
});

// --- the script and the package

test('the script and the package: --ya is the only way to write, production is checked, and the script has no file writes', () => {
  assert.match(skrip, /bacaArgumen\(process\.argv\.slice\(2\)\)/);
  assert.match(skrip, /periksaLingkungan\(process\.env\)/);
  assert.match(skrip, /Database tujuan/);
  assert.doesNotMatch(skrip, /writeFile|appendFile|createWriteStream|console\.log\(.*PASSWORD/);
  const paket = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(paket.scripts['seed-demo'], 'node scripts/seed-demo.js');
});
