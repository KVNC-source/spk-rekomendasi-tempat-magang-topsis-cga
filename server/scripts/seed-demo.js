/**
 * Creates or updates the four demo mahasiswa accounts (src/config/akunDemo.js):
 *
 *   npm run seed-demo              shows what would change, writes nothing
 *   npm run seed-demo -- --ya      writes it, in one transaction
 *
 * Accounts are matched by email: a missing one is created, an existing one gets the demo password,
 * profile and kompetensi levels set again (never duplicated). No other account, tempat magang,
 * kebutuhan, kompetensi, kriteria or weight is written. In production (NODE_ENV=production), and
 * against a database that is not on this laptop, it refuses to run unless SEED_AKUN_DEMO=ya.
 *
 * The demo password below is shared by the four demo accounts and is public on purpose (README,
 * "Akun demo"). It is NOT the administrator password, which only lives in server/.env.
 */
import 'dotenv/config';
import { AKUN_DEMO } from '../src/config/akunDemo.js';
import { teksTarget } from '../src/lib/dbTarget.js';
import { DAFTAR_KOTA } from '../src/lib/kotaDomisili.js';
import { prisma } from '../src/lib/prisma.js';
import { createSeedDemoRepository } from '../src/repositories/seedDemo.repository.js';
import { SeedDemoError, bacaArgumen, periksaLingkungan, seedDemo } from '../src/services/seedDemo.js';

const PASSWORD_DEMO = 'DemoMagang2026';

const tampil = (v) => (v === null || v === undefined ? '(kosong)' : String(v));
const tulis = (baris) => process.stdout.write(`${baris.join('\n')}\n`);
const LABEL = { buat: 'baru', ubah: 'diubah', sama: 'sudah sama' };

function ringkasan(rencana, ditulis, ya) {
  const baris = [''];
  for (const x of rencana.akun) {
    const a = x.akun;
    baris.push(`${a.email.padEnd(26)} ${LABEL[x.aksi].padEnd(11)} ${a.nim}  ${a.nama}`);
    baris.push(
      `    ${a.minat_bidang}; ${a.kota_domisili}; IPK ${a.ipk.toFixed(2)}; C7 ${a.jumlah_proyek} proyek + ${a.jumlah_sertifikasi} sertifikasi = ${a.jumlah_proyek + a.jumlah_sertifikasi}`
    );
    if (x.aksi === 'buat') {
      baris.push(`    akun, profil dan ${Object.keys(a.kompetensi).length} level kompetensi dibuat; kata sandi demo dipasang`);
      continue;
    }
    for (const k of [...(x.kolomUser ?? []), ...x.kolomBerubah]) baris.push(`    ${k.kolom.padEnd(19)} ${tampil(k.lama)} -> ${tampil(k.baru)}`);
    if (x.kompetensiBerubah.length > 0) {
      baris.push(`    level kompetensi berubah (${x.kompetensiBerubah.length}): ` + x.kompetensiBerubah.map((k) => `${k.kode} ${tampil(k.lama)}->${k.baru}`).join(', '));
    }
    if (x.mahasiswaId === null) baris.push('    profil mahasiswa belum ada: dibuat');
    if (x.kataSandiDisetel) baris.push('    kata sandi: disetel ke kata sandi demo');
  }
  baris.push('');
  baris.push(
    `Baru: ${rencana.akun.filter((x) => x.aksi === 'buat').length}, diubah: ${rencana.akun.filter((x) => x.aksi === 'ubah').length}, ` +
      `sudah sama: ${rencana.akun.filter((x) => x.aksi === 'sama').length}. Akun lain, tempat magang, kebutuhan, kriteria dan bobot tidak disentuh.`
  );
  if (!rencana.adaPerubahan) baris.push('Akun demo sudah sesuai. Tidak ada yang perlu ditulis.');
  else if (ditulis) baris.push('Sudah ditulis ke database dalam satu transaksi.');
  else if (!ya) baris.push('Belum ada yang ditulis. Tambahkan --ya untuk menulis:', '    npm run seed-demo -- --ya');
  tulis(baris);
}

let kodeKeluar = 0;
try {
  const { ya } = bacaArgumen(process.argv.slice(2));
  tulis([`Database tujuan: ${teksTarget()}`]);
  periksaLingkungan(process.env);
  const { rencana, ditulis } = await seedDemo({
    akunDemo: AKUN_DEMO,
    password: PASSWORD_DEMO,
    kotaList: DAFTAR_KOTA,
    repository: createSeedDemoRepository(prisma),
    ya,
  });
  ringkasan(rencana, ditulis, ya);
} catch (err) {
  if (err instanceof SeedDemoError) {
    console.error([err.message, ...err.masalah.map((m) => `  - ${m}`)].join('\n'));
  } else {
    console.error(`seed-demo gagal, database tidak diubah: ${err.message}`);
  }
  kodeKeluar = 1;
} finally {
  await prisma.$disconnect();
}
process.exit(kodeKeluar);
