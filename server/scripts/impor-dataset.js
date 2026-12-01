/**
 * Puts the engine's dataset.json (src/engine/data/dataset.json) into the database (administrator use):
 *
 *   npm run impor-dataset              shows what would change, writes nothing
 *   npm run impor-dataset -- --ya      writes it, in one transaction
 *
 * Tempat magang are matched by code (T01 ...): new ones are added, existing ones updated, and their
 * kebutuhan kompetensi replaced when they differ. A tempat that is not in the dataset is never deleted.
 * Stored recommendations are not touched; they become "perlu dihitung ulang" by themselves.
 */
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { teksTarget } from '../src/lib/dbTarget.js';
import { prisma } from '../src/lib/prisma.js';
import { createImporDatasetRepository } from '../src/repositories/imporDataset.repository.js';
import { ImporError, bacaArgumen, imporDataset } from '../src/services/imporDataset.js';

const SUMBER = new URL('../src/engine/data/dataset.json', import.meta.url);
const tampil = (v) => (v === null || v === undefined ? '(kosong)' : String(v));
const tulis = (baris) => process.stdout.write(`${baris.join('\n')}\n`);

function ringkasan(dataset, rencana, ditulis, ya) {
  const dipakai = dataset.tempat.filter((t) => t.statusAlternatif === 'Dipakai').length;
  const wajib = dataset.kebutuhan.filter((k) => k.jenis === 'wajib').length;
  const baris = [
    `Sumber: src/engine/data/dataset.json (dari ${dataset.meta?.sumber ?? '?'}, dibuat ${dataset.meta?.dibuat ?? '?'})`,
    `  ${dataset.tempat.length} tempat (${dipakai} Dipakai, ${dataset.tempat.length - dipakai} Dikeluarkan), ` +
      `${dataset.kebutuhan.length} kebutuhan (${wajib} wajib, ${dataset.kebutuhan.length - wajib} opsional), ${dataset.kompetensi.length} kompetensi`,
    '',
    `Ditambah: ${rencana.tambah.length}` + (rencana.tambah.length ? `  ${rencana.tambah.map((t) => t.kode).join(', ')}` : ''),
    `Diubah:   ${rencana.ubah.length}`,
  ];
  for (const u of rencana.ubah) {
    baris.push(`  ${u.kode}`);
    for (const k of u.kolomBerubah) baris.push(`      ${k.kolom.padEnd(18)} ${tampil(k.lama)} -> ${tampil(k.baru)}`);
    if (u.kebutuhanBerubah) {
      baris.push(`      kebutuhan diganti: ${u.kebutuhanHilang.length} keluar, ${u.kebutuhanMasuk.length} masuk`);
      for (const k of u.kebutuhanHilang) baris.push(`        - ${k}`);
      for (const k of u.kebutuhanMasuk) baris.push(`        + ${k}`);
    }
  }
  baris.push(`Tetap:    ${rencana.tetap.length}`);
  baris.push(
    `Di database tetapi tidak ada di dataset (tidak dihapus): ${rencana.tidakDiDataset.length}` +
      rencana.tidakDiDataset.map((t) => `\n  ${t.kode} ${t.nama} (${t.status})`).join('')
  );
  baris.push('');
  baris.push(`Hasil rekomendasi tersimpan: ${rencana.hasilTersimpan}; yang akan ditandai perlu dihitung ulang: ${rencana.hasilAkanBasi}`);
  const terdampak = Object.entries(rencana.pilihanTerdampak);
  baris.push(
    terdampak.length
      ? `Pilihan mahasiswa pada tempat yang menjadi Dikeluarkan: ${terdampak.map(([kode, n]) => `${kode} (${n})`).join(', ')}`
      : 'Pilihan mahasiswa pada tempat yang menjadi Dikeluarkan: tidak ada'
  );
  baris.push('');
  if (!rencana.adaPerubahan) baris.push('Database sudah sama dengan dataset. Tidak ada yang perlu ditulis.');
  else if (ditulis) baris.push('Sudah ditulis ke database dalam satu transaksi.');
  else if (!ya) baris.push('Belum ada yang ditulis. Tambahkan --ya untuk menulis:', '    npm run impor-dataset -- --ya');
  tulis(baris);
}

let kodeKeluar = 0;
try {
  const { ya } = bacaArgumen(process.argv.slice(2));
  tulis([`Database tujuan: ${teksTarget()}`]);
  const dataset = JSON.parse(readFileSync(SUMBER, 'utf8'));
  const { rencana, ditulis } = await imporDataset({ dataset, repository: createImporDatasetRepository(prisma), ya });
  ringkasan(dataset, rencana, ditulis, ya);
} catch (err) {
  if (err instanceof ImporError) {
    console.error([err.message, ...err.masalah.map((m) => `  - ${m}`)].join('\n'));
  } else {
    console.error(`Impor gagal, database tidak diubah: ${err.message}`);
  }
  kodeKeluar = 1;
} finally {
  await prisma.$disconnect();
}
process.exit(kodeKeluar);
