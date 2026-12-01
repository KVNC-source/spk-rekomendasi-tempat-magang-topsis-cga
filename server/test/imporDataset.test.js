import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sidikData } from '../src/lib/sidikJari.js';
import { periksaDataset } from '../src/lib/validasiDataset.js';
import { createImporDatasetRepository } from '../src/repositories/imporDataset.repository.js';
import { ImporError, bacaArgumen, imporDataset, rencanaImpor } from '../src/services/imporDataset.js';
import { dataset as datasetAsli, kompetensiRows, kriteriaRows, tempatRows } from './fixtures-db.js';

// ---- a small dataset of its own, so these tests do not depend on the real one

const KOMPETENSI = ['K01', 'K02', 'K03'].map((id) => ({ id, nama: `Kompetensi ${id}` }));
const tempatJson = (tempatId, ubah = {}) => ({
  tempatId,
  namaPerusahaan: `PT ${tempatId}`,
  posisi: 'Web Developer Intern',
  bidang: 'Web Development',
  lokasi: 'Manado',
  modeKerja: 'On-site',
  lat: 1.4748,
  lon: 124.8421,
  benefitFinansial: null,
  reputasi: null,
  statusAlternatif: 'Dipakai',
  alasanDikeluarkan: null,
  sumberUrl: 'https://contoh.example/lowongan',
  tanggalAkses: '2026-11-29',
  ...ubah,
});
const kebutuhanJson = (kebutuhanId, tempatId, kompetensiId, levelMinimum = 2, jenis = 'wajib') => ({ kebutuhanId, tempatId, kompetensiId, levelMinimum, jenis });

const datasetKecil = (ubah = {}) => ({
  meta: { sumber: 'uji.xlsx', dibuat: '2026-12-01' },
  tempat: [tempatJson('T01'), tempatJson('T02', { reputasi: 4.6, benefitFinansial: 1.225 })],
  kebutuhan: [kebutuhanJson('KB001', 'T01', 'K01'), kebutuhanJson('KB002', 'T01', 'K02', 3, 'opsional'), kebutuhanJson('KB003', 'T02', 'K01')],
  kompetensi: KOMPETENSI,
  ...ubah,
});

const kompetensiDb = KOMPETENSI.map((k, i) => ({ kompetensi_id: i + 1, kode_kompetensi: k.id, nama_kompetensi: k.nama }));

/** A tempat_magang row as Prisma returns it (Decimal columns as text), from a dataset tempat. */
const barisDb = (t, tempat_id, kebutuhan) => ({
  tempat_id,
  kode_tempat: t.tempatId,
  nama_perusahaan: t.namaPerusahaan,
  posisi: t.posisi,
  bidang_industri: t.bidang,
  lokasi: t.lokasi,
  mode_kerja: t.modeKerja,
  latitude: t.lat === null ? null : String(t.lat),
  longitude: t.lon === null ? null : String(t.lon),
  benefit_finansial: t.benefitFinansial === null ? null : String(t.benefitFinansial),
  reputasi: t.reputasi === null ? null : String(t.reputasi),
  status_alternatif: t.statusAlternatif,
  alasan_dikeluarkan: t.alasanDikeluarkan,
  sumber_url: t.sumberUrl,
  tanggal_akses: t.tanggalAkses ? new Date(`${t.tanggalAkses}T00:00:00Z`) : null,
  kebutuhan_kompetensi: kebutuhan.map((k) => ({
    level_minimum: k.levelMinimum,
    is_mandatory: k.jenis === 'wajib',
    kompetensi: { kode_kompetensi: k.kompetensiId },
  })),
});

/** The database as it would be after importing `ds`. */
const dbDari = (ds, tambahan = {}) => ({
  tempat: ds.tempat.map((t, i) => barisDb(t, i + 1, ds.kebutuhan.filter((k) => k.tempatId === t.tempatId))),
  kompetensi: kompetensiDb,
  kriteria: kriteriaRows(),
  hasil: [],
  pilihan: [],
  ...tambahan,
});

/** A repository that records every call; `terapkan` is the only one that writes. */
function repositoryPerekam(keadaan) {
  const panggilan = { bacaKeadaan: 0, terapkan: [] };
  return {
    panggilan,
    bacaKeadaan: async () => (panggilan.bacaKeadaan++, keadaan),
    terapkan: async (rencana, peta) => panggilan.terapkan.push({ rencana, peta }),
  };
}

// ---- the plan

test('plan: an empty database gets every tempat added with its kebutuhan', () => {
  const r = rencanaImpor(datasetKecil(), dbDari({ tempat: [], kebutuhan: [] }));
  assert.deepEqual(r.masalah, []);
  assert.deepEqual(r.tambah.map((t) => t.kode), ['T01', 'T02']);
  assert.deepEqual(r.tambah[0].kebutuhan, [
    { kompetensi: 'K01', levelMinimum: 2, wajib: true },
    { kompetensi: 'K02', levelMinimum: 3, wajib: false },
  ]);
  assert.equal(r.tambah[1].kolom.reputasi, 4.6);
  assert.equal(r.tambah[1].kolom.benefit_finansial, 1.225);
  assert.deepEqual([r.ubah.length, r.tetap.length], [0, 0]);
  assert.equal(r.adaPerubahan, true);
});

test('plan: a database that already holds the dataset has nothing to do (Decimal text equals the number)', () => {
  const ds = datasetKecil();
  const r = rencanaImpor(ds, dbDari(ds));
  assert.deepEqual(r.tetap, ['T01', 'T02']);
  assert.deepEqual([r.tambah.length, r.ubah.length], [0, 0]);
  assert.equal(r.adaPerubahan, false);
});

test('plan: changed columns are listed with old and new values; kebutuhan are replaced only when they differ', () => {
  const lama = datasetKecil({ tempat: [tempatJson('T01'), tempatJson('T02', { reputasi: null, benefitFinansial: 1.23 })] });
  const baru = datasetKecil({
    kebutuhan: [kebutuhanJson('KB001', 'T01', 'K01'), kebutuhanJson('KB002', 'T01', 'K02', 3, 'opsional'), kebutuhanJson('KB003', 'T02', 'K01', 3), kebutuhanJson('KB004', 'T02', 'K03')],
  });
  const r = rencanaImpor(baru, dbDari(lama));
  assert.deepEqual(r.tetap, ['T01']);
  assert.equal(r.ubah.length, 1);
  const t02 = r.ubah[0];
  assert.equal(t02.kode, 'T02');
  assert.equal(t02.tempatId, 2, 'the existing row is updated, its id stays');
  assert.deepEqual(t02.kolomBerubah, [
    { kolom: 'benefit_finansial', lama: '1.230', baru: '1.225' },
    { kolom: 'reputasi', lama: null, baru: '4.6' },
  ]);
  assert.equal(t02.kebutuhanBerubah, true);
  assert.deepEqual(t02.kebutuhanHilang, ['K01 L2 wajib']);
  assert.deepEqual(t02.kebutuhanMasuk, ['K01 L3 wajib', 'K03 L2 wajib']);
});

test('plan: a tempat in the database but not in the dataset is reported, never deleted', () => {
  const ds = datasetKecil();
  const db = dbDari(ds);
  db.tempat.push(barisDb(tempatJson('T99', { namaPerusahaan: 'PT Lama' }), 99, []));
  const r = rencanaImpor(ds, db);
  assert.deepEqual(r.tidakDiDataset, [{ kode: 'T99', nama: 'PT Lama', status: 'Dipakai' }]);
  assert.equal(r.adaPerubahan, false);
});

test('plan: tells how many stored recommendations become stale, using the real data fingerprint', () => {
  const lama = datasetKecil();
  const baru = datasetKecil({ tempat: [tempatJson('T01', { reputasi: 4.1 }), lama.tempat[1]] });
  const dbLama = dbDari(lama);
  const sidikLama = sidikData({ tempatRows: dbLama.tempat, kompetensiRows: kompetensiDb, kriteriaRows: dbLama.kriteria });
  const sidikBaru = sidikData({ tempatRows: dbDari(baru).tempat, kompetensiRows: kompetensiDb, kriteriaRows: dbLama.kriteria });
  dbLama.hasil = [{ sidik_data: sidikLama }, { sidik_data: sidikLama }, { sidik_data: sidikBaru }];
  const r = rencanaImpor(baru, dbLama);
  assert.equal(r.hasilTersimpan, 3);
  assert.equal(r.hasilAkanBasi, 2, 'the one already made on the new data stays current');
  // nothing changes -> nothing becomes stale
  assert.equal(rencanaImpor(lama, { ...dbDari(lama), hasil: [{ sidik_data: sidikLama }] }).hasilAkanBasi, 0);
});

test('plan: pilihan on a tempat that becomes Dikeluarkan are counted (and left alone)', () => {
  const lama = datasetKecil();
  const baru = datasetKecil({ tempat: [tempatJson('T01', { statusAlternatif: 'Dikeluarkan', alasanDikeluarkan: 'Lowongan ditutup', lat: null, lon: null }), lama.tempat[1]] });
  const db = dbDari(lama, { pilihan: [{ tempat_magang: { kode_tempat: 'T01' } }, { tempat_magang: { kode_tempat: 'T01' } }, { tempat_magang: { kode_tempat: 'T02' } }] });
  assert.deepEqual(rencanaImpor(baru, db).pilihanTerdampak, { T01: 2 });
});

// ---- validation stops the import

test('validation: an invalid dataset is refused with a list of problems, and nothing is written', async () => {
  const salah = datasetKecil({
    tempat: [tempatJson('T01', { reputasi: 5.1 }), tempatJson('T02', { lat: null }), tempatJson('T03', { bidang: 'Backend' })],
    kebutuhan: [kebutuhanJson('KB001', 'T01', 'K01', 0), kebutuhanJson('KB002', 'T01', 'K01'), kebutuhanJson('KB003', 'T02', 'K09'), kebutuhanJson('KB004', 'T03', 'K01', 2, 'opsional')],
  });
  const repository = repositoryPerekam(dbDari({ tempat: [], kebutuhan: [] }));
  await assert.rejects(
    () => imporDataset({ dataset: salah, repository, ya: true }),
    (e) => {
      assert.ok(e instanceof ImporError);
      const semua = e.masalah.join('\n');
      for (const potongan of ['T01: reputasi', 'T02: lat kosong', 'T03: bidang "Backend"', 'KB001 (T01 K01): levelMinimum', 'pasangan T01–K01', 'K09 tidak ada', 'T03: tempat Dipakai tanpa kebutuhan wajib']) {
        assert.ok(semua.includes(potongan), `missing: ${potongan}\n${semua}`);
      }
      return true;
    }
  );
  assert.equal(repository.panggilan.terapkan.length, 0);
});

test('validation: reputasi 4.6 is accepted, 5.1 and 4.65 are not; benefit 1.225 is accepted, 1.2345 is not', () => {
  const cek = (ubah) => periksaDataset(datasetKecil({ tempat: [tempatJson('T01', ubah), tempatJson('T02')] }));
  assert.deepEqual(cek({ reputasi: 4.6 }), []);
  assert.deepEqual(cek({ reputasi: 5 }), []);
  assert.deepEqual(cek({ benefitFinansial: 1.225 }), []);
  assert.match(cek({ reputasi: 5.1 }).join(), /reputasi harus/);
  assert.match(cek({ reputasi: 4.65 }).join(), /reputasi harus/);
  assert.match(cek({ benefitFinansial: 1.2345 }).join(), /benefitFinansial harus/);
  assert.match(cek({ benefitFinansial: -1 }).join(), /benefitFinansial harus/);
});

test('validation: a Dipakai tempat needs coordinates inside Indonesia; a Dikeluarkan one may have none', () => {
  const cek = (ubah) => periksaDataset(datasetKecil({ tempat: [tempatJson('T01', ubah), tempatJson('T02')] }));
  assert.match(cek({ lat: 51.5, lon: -0.12 }).join('\n'), /lat 51\.5 di luar wilayah Indonesia[\s\S]*lon -0\.12 di luar/);
  assert.match(cek({ lon: 94.9 }).join(), /lon 94\.9 di luar/);
  assert.deepEqual(cek({ lat: -11, lon: 141 }), []);
  assert.deepEqual(cek({ statusAlternatif: 'Dikeluarkan', alasanDikeluarkan: 'Remote', lat: null, lon: null }), []);
});

test('validation: a kompetensi code that the database does not have stops the import', () => {
  const r = rencanaImpor(datasetKecil(), { ...dbDari({ tempat: [], kebutuhan: [] }), kompetensi: kompetensiDb.filter((k) => k.kode_kompetensi !== 'K02') });
  assert.match(r.masalah.join(), /K02 belum ada di tabel kompetensi database/);
});

// ---- writing only with --ya

test('without --ya nothing is written: the plan is shown and terapkan is never called', async () => {
  const repository = repositoryPerekam(dbDari({ tempat: [], kebutuhan: [] }));
  const { rencana, ditulis } = await imporDataset({ dataset: datasetKecil(), repository });
  assert.equal(ditulis, false);
  assert.equal(rencana.tambah.length, 2);
  assert.equal(repository.panggilan.terapkan.length, 0);
  // also not with any other value than true
  for (const ya of [undefined, false, 'ya', 1]) {
    await imporDataset({ dataset: datasetKecil(), repository, ya });
  }
  assert.equal(repository.panggilan.terapkan.length, 0);
});

test('with --ya the plan is written once, with the kompetensi codes mapped to their ids', async () => {
  const repository = repositoryPerekam(dbDari({ tempat: [], kebutuhan: [] }));
  const { ditulis } = await imporDataset({ dataset: datasetKecil(), repository, ya: true });
  assert.equal(ditulis, true);
  assert.equal(repository.panggilan.terapkan.length, 1);
  assert.equal(repository.panggilan.terapkan[0].peta.get('K02'), 2);
  // nothing to change -> nothing written even with --ya
  const sudahSama = repositoryPerekam(dbDari(datasetKecil()));
  assert.equal((await imporDataset({ dataset: datasetKecil(), repository: sudahSama, ya: true })).ditulis, false);
  assert.equal(sudahSama.panggilan.terapkan.length, 0);
});

test('only --ya is understood; a typo is refused', () => {
  assert.deepEqual(bacaArgumen([]), { ya: false });
  assert.deepEqual(bacaArgumen(['--ya']), { ya: true });
  for (const salah of [['--yes'], ['-y'], ['ya'], ['--ya', '--paksa']]) assert.throws(() => bacaArgumen(salah), ImporError);
});

// ---- the real repository, on a recording fake of Prisma

function prismaPerekam() {
  const log = [];
  const model = (nama) =>
    new Proxy({}, { get: (_, metode) => async (args) => (log.push(`${nama}.${String(metode)}`), metode === 'findMany' ? [] : {}) });
  const prisma = {
    tempatMagang: model('tempatMagang'),
    kebutuhanKompetensi: model('kebutuhanKompetensi'),
    kompetensi: model('kompetensi'),
    kriteriaTopsis: model('kriteriaTopsis'),
    hasilRekomendasi: model('hasilRekomendasi'),
    pilihan: model('pilihan'),
    $transaction: async (fn, opsi) => (log.push(`$transaction(timeout=${opsi?.timeout})`), fn(prisma)),
  };
  return { prisma, log };
}

test('repository: reading the state only reads (findMany), never writes', async () => {
  const { prisma, log } = prismaPerekam();
  await createImporDatasetRepository(prisma).bacaKeadaan();
  assert.ok(log.length === 5 && log.every((l) => l.endsWith('.findMany')), log.join());
});

test('repository: the plan is written inside one transaction; untouched tempat and kebutuhan are left alone', async () => {
  const lama = datasetKecil();
  const baru = datasetKecil({
    tempat: [...lama.tempat, tempatJson('T03')],
    kebutuhan: [...lama.kebutuhan, kebutuhanJson('KB004', 'T03', 'K03')],
  });
  const rencana = rencanaImpor(baru, dbDari(lama));
  const { prisma, log } = prismaPerekam();
  await createImporDatasetRepository(prisma).terapkan(rencana, new Map(kompetensiDb.map((k) => [k.kode_kompetensi, k.kompetensi_id])));
  assert.deepEqual(log, ['$transaction(timeout=120000)', 'tempatMagang.create']);
});

// ---- the real dataset.json against the database built from it

test('the real dataset.json passes the checks, and a database holding it has nothing to import', () => {
  assert.deepEqual(periksaDataset(datasetAsli), []);
  const r = rencanaImpor(datasetAsli, { tempat: tempatRows, kompetensi: kompetensiRows, kriteria: kriteriaRows(), hasil: [], pilihan: [] });
  assert.deepEqual(r.masalah, []);
  assert.equal(r.adaPerubahan, false);
  assert.equal(r.tetap.length, datasetAsli.tempat.length);
});

test('the script and the package: --ya is the only way to write, and the script has no file writes', () => {
  const skrip = readFileSync(new URL('../scripts/impor-dataset.js', import.meta.url), 'utf8');
  assert.match(skrip, /bacaArgumen\(process\.argv\.slice\(2\)\)/);
  assert.match(skrip, /Database tujuan/);
  assert.doesNotMatch(skrip, /writeFile|appendFile|createWriteStream/);
  const paket = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(paket.scripts['impor-dataset'], 'node scripts/impor-dataset.js');
});
