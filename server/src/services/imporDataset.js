/**
 * Puts the engine's dataset.json into the database: tempat magang and their kebutuhan kompetensi.
 * Run by the administrator from the terminal: `npm run impor-dataset` (look) and `--ya` (write).
 *
 *  - A tempat is matched by its code (kode_tempat, "T01"). A new code is added; an existing one is
 *    updated column by column, so its tempat_id stays and the pilihan and hasil rows that point at
 *    it keep working.
 *  - The kebutuhan of a tempat are replaced only when they differ from the dataset (nothing else
 *    points at a kebutuhan row).
 *  - A tempat in the database that is not in the dataset is NOT deleted; it is only reported.
 *  - kriteria, kompetensi, profiles, pilihan and hasil_rekomendasi are never written. A stored
 *    recommendation becomes stale by itself: its data fingerprint no longer matches (lib/sidikJari.js),
 *    and the plan says how many will.
 *  - Without `ya` nothing is written at all; with it, everything is written in one transaction.
 */
import { tetap, sidikData } from '../lib/sidikJari.js';
import { periksaDataset } from '../lib/validasiDataset.js';

/** A problem the administrator can fix: shown as a plain message, no stack trace. */
export class ImporError extends Error {
  constructor(message, masalah = []) {
    super(message);
    this.masalah = masalah;
  }
}

const tanggal = (nilai) => (nilai ? new Date(nilai).toISOString().slice(0, 10) : null);

/**
 * The columns of one tempat, written from the dataset: [column, value for the database, how two
 * values are compared]. Decimal columns are compared at their stored precision.
 */
const KOLOM = [
  ['nama_perusahaan', (t) => t.namaPerusahaan],
  ['posisi', (t) => t.posisi],
  ['bidang_industri', (t) => t.bidang],
  ['lokasi', (t) => t.lokasi],
  ['mode_kerja', (t) => t.modeKerja ?? null],
  ['latitude', (t) => t.lat ?? null, (v) => tetap(v, 6)],
  ['longitude', (t) => t.lon ?? null, (v) => tetap(v, 6)],
  ['benefit_finansial', (t) => t.benefitFinansial ?? null, (v) => tetap(v, 3)],
  ['reputasi', (t) => t.reputasi ?? null, (v) => tetap(v, 1)],
  ['status_alternatif', (t) => t.statusAlternatif],
  ['alasan_dikeluarkan', (t) => t.alasanDikeluarkan ?? null],
  ['sumber_url', (t) => t.sumberUrl ?? null],
  ['tanggal_akses', (t) => t.tanggalAkses ?? null, tanggal],
];
const sama = (v) => (v === undefined ? null : v);

/** The tempat_magang columns for a dataset tempat (tanggal_akses as a date). */
export function kolomDariDataset(t) {
  const kolom = Object.fromEntries(KOLOM.map(([nama, ambil]) => [nama, ambil(t)]));
  kolom.tanggal_akses = kolom.tanggal_akses ? new Date(`${kolom.tanggal_akses}T00:00:00Z`) : null;
  return kolom;
}

const urutKode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const teksKebutuhan = (k) => `${k.kompetensi} L${k.levelMinimum} ${k.wajib ? 'wajib' : 'opsional'}`;

/**
 * Works out what an import would do. Pure: reads nothing, writes nothing.
 * @param {object} dataset  dataset.json
 * @param {object} db       { tempat: rows with kebutuhan_kompetensi (+ kompetensi.kode_kompetensi),
 *                            kompetensi: rows, kriteria: rows, hasil: [{ sidik_data }],
 *                            pilihan: [{ tempat_magang: { kode_tempat } }] }
 */
export function rencanaImpor(dataset, db) {
  const masalah = periksaDataset(dataset, { kodeKompetensi: db.kompetensi.map((k) => k.kode_kompetensi) });
  if (masalah.length > 0) return { masalah };

  const dbByKode = new Map(db.tempat.map((t) => [t.kode_tempat, t]));
  const kebutuhanDataset = (kode) =>
    dataset.kebutuhan
      .filter((k) => k.tempatId === kode)
      .map((k) => ({ kompetensi: k.kompetensiId, levelMinimum: k.levelMinimum, wajib: k.jenis === 'wajib' }))
      .sort((a, b) => urutKode(a.kompetensi, b.kompetensi));
  const kebutuhanDb = (row) =>
    row.kebutuhan_kompetensi
      .map((k) => ({ kompetensi: k.kompetensi.kode_kompetensi, levelMinimum: k.level_minimum, wajib: Boolean(k.is_mandatory) }))
      .sort((a, b) => urutKode(a.kompetensi, b.kompetensi));

  const tambah = [];
  const ubah = [];
  const tetapSama = [];
  for (const t of dataset.tempat) {
    const baru = { kode: t.tempatId, kolom: kolomDariDataset(t), kebutuhan: kebutuhanDataset(t.tempatId) };
    const row = dbByKode.get(t.tempatId);
    if (!row) {
      tambah.push(baru);
      continue;
    }
    const kolomBerubah = KOLOM.flatMap(([nama, ambil, banding = sama]) => {
      const lama = banding(row[nama]);
      const nilaiBaru = banding(ambil(t));
      return lama === nilaiBaru ? [] : [{ kolom: nama, lama, baru: nilaiBaru }];
    });
    const lamaK = kebutuhanDb(row).map(teksKebutuhan);
    const baruK = baru.kebutuhan.map(teksKebutuhan);
    const kebutuhanBerubah = lamaK.join('|') !== baruK.join('|');
    if (kolomBerubah.length === 0 && !kebutuhanBerubah) {
      tetapSama.push(t.tempatId);
      continue;
    }
    ubah.push({
      ...baru,
      tempatId: row.tempat_id,
      kolomBerubah,
      kebutuhanBerubah,
      kebutuhanHilang: lamaK.filter((k) => !baruK.includes(k)),
      kebutuhanMasuk: baruK.filter((k) => !lamaK.includes(k)),
    });
  }

  const kodeDataset = new Set(dataset.tempat.map((t) => t.tempatId));
  const tidakDiDataset = db.tempat
    .filter((t) => !kodeDataset.has(t.kode_tempat))
    .map((t) => ({ kode: t.kode_tempat, nama: t.nama_perusahaan, status: t.status_alternatif }));

  // The data fingerprint the database will have after the import: dataset tempat in place of
  // theirs, the tempat that are not in the dataset as they are, kriteria and kompetensi unchanged.
  const tempatSesudah = [
    ...dataset.tempat.map((t) => ({
      kode_tempat: t.tempatId,
      ...kolomDariDataset(t),
      kebutuhan_kompetensi: kebutuhanDataset(t.tempatId).map((k) => ({
        kompetensi: { kode_kompetensi: k.kompetensi },
        level_minimum: k.levelMinimum,
        is_mandatory: k.wajib,
      })),
    })),
    ...db.tempat.filter((t) => !kodeDataset.has(t.kode_tempat)),
  ];
  const sidikSesudah = sidikData({ tempatRows: tempatSesudah, kompetensiRows: db.kompetensi, kriteriaRows: db.kriteria });
  const hasilAkanBasi = db.hasil.filter((h) => h.sidik_data !== sidikSesudah).length;

  const jadiDikeluarkan = new Set(
    ubah.filter((u) => u.kolom.status_alternatif === 'Dikeluarkan' && u.kolomBerubah.some((k) => k.kolom === 'status_alternatif')).map((u) => u.kode)
  );
  const pilihanTerdampak = db.pilihan
    .map((p) => p.tempat_magang.kode_tempat)
    .filter((kode) => jadiDikeluarkan.has(kode))
    .reduce((acc, kode) => ({ ...acc, [kode]: (acc[kode] ?? 0) + 1 }), {});

  return {
    masalah: [],
    tambah,
    ubah,
    tetap: tetapSama,
    tidakDiDataset,
    hasilTersimpan: db.hasil.length,
    hasilAkanBasi,
    pilihanTerdampak,
    adaPerubahan: tambah.length + ubah.length > 0,
  };
}

/**
 * @param {{ dataset: object, repository: { bacaKeadaan, terapkan }, ya?: boolean }} args
 * @returns {Promise<{ rencana: object, ditulis: boolean }>}
 */
export async function imporDataset({ dataset, repository, ya = false }) {
  const keadaan = await repository.bacaKeadaan();
  const rencana = rencanaImpor(dataset, keadaan);
  if (rencana.masalah.length > 0) {
    throw new ImporError(`dataset.json belum bisa diimpor (${rencana.masalah.length} masalah); database tidak diubah.`, rencana.masalah);
  }
  if (ya !== true || !rencana.adaPerubahan) return { rencana, ditulis: false };

  const kompetensiIdByKode = new Map(keadaan.kompetensi.map((k) => [k.kode_kompetensi, k.kompetensi_id]));
  await repository.terapkan(rencana, kompetensiIdByKode);
  return { rencana, ditulis: true };
}

export const PETUNJUK = 'Pemakaian: npm run impor-dataset [-- --ya]';

/** Only "--ya" is understood; anything else is refused, so a typo can never be read as consent. */
export function bacaArgumen(argv) {
  const lain = argv.filter((a) => a !== '--ya');
  if (lain.length > 0) throw new ImporError(`Argumen tidak dikenal: ${lain.join(' ')}. ${PETUNJUK}`);
  return { ya: argv.includes('--ya') };
}
