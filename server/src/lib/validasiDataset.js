/**
 * Checks a dataset.json (the engine's shape) before it is written to the database.
 *
 * The same rules as tools/xlsx_to_json.py checks on the workbook, so a dataset.json that was edited by
 * hand, or made by an older converter, cannot put bad data in the database:
 *   tempat     tempatId unique; namaPerusahaan, posisi, lokasi filled (and within the column sizes);
 *              statusAlternatif Dipakai | Dikeluarkan; bidang one of the engine's BIDANG;
 *              a Dipakai tempat has lat -11..6 and lon 95..141 (Indonesia, Batasan 3);
 *              reputasi null or 1..5 with at most 1 decimal; benefitFinansial null or >= 0 with at most 3 decimals
 *   kebutuhan  levelMinimum a whole number 1..4; jenis wajib | opsional; tempatId and kompetensiId known;
 *              kebutuhanId and the pair (tempatId, kompetensiId) appear once
 *   every Dipakai tempat has at least one wajib kebutuhan
 *
 * Pure: returns the list of problems (empty = fine).
 */
import { BIDANG } from '../engine/src/config.js';

export const LINTANG = Object.freeze({ min: -11, max: 6 });
export const BUJUR = Object.freeze({ min: 95, max: 141 });

const STATUS = ['Dipakai', 'Dikeluarkan'];
const JENIS = ['wajib', 'opsional'];
const PANJANG = { tempatId: 10, namaPerusahaan: 255, posisi: 255, bidang: 100, lokasi: 255, modeKerja: 100, statusAlternatif: 50, sumberUrl: 500 };

const angka = (v) => typeof v === 'number' && Number.isFinite(v);
const desimalMaks = (n, d) => Math.abs(n * 10 ** d - Math.round(n * 10 ** d)) < 1e-7;
const kosong = (v) => v === null || v === undefined || String(v).trim() === '';

/**
 * @param {{ tempat: object[], kebutuhan: object[], kompetensi: object[] }} dataset
 * @param {{ kodeKompetensi?: Iterable<string>, bidang?: string[] }} [opsi]
 *   kodeKompetensi: the kompetensi codes that exist where the data goes (the database); default: the dataset's own list
 */
export function periksaDataset(dataset, { kodeKompetensi, bidang = BIDANG } = {}) {
  const masalah = [];
  if (!dataset || !Array.isArray(dataset.tempat) || !Array.isArray(dataset.kebutuhan) || !Array.isArray(dataset.kompetensi)) {
    return ['dataset.json harus berisi daftar tempat, kebutuhan, dan kompetensi'];
  }

  const tempatIds = new Set();
  for (const t of dataset.tempat) {
    const tanda = `tempat ${t.tempatId ?? '(tanpa tempatId)'}`;
    if (kosong(t.tempatId)) masalah.push(`${tanda}: tempatId kosong`);
    else if (tempatIds.has(t.tempatId)) masalah.push(`${tanda}: tempatId muncul lebih dari sekali`);
    tempatIds.add(t.tempatId);

    for (const kolom of ['namaPerusahaan', 'posisi', 'lokasi']) if (kosong(t[kolom])) masalah.push(`${tanda}: ${kolom} kosong`);
    for (const [kolom, maks] of Object.entries(PANJANG)) {
      if (typeof t[kolom] === 'string' && t[kolom].length > maks) masalah.push(`${tanda}: ${kolom} lebih dari ${maks} karakter`);
    }
    if (!STATUS.includes(t.statusAlternatif)) masalah.push(`${tanda}: statusAlternatif harus Dipakai atau Dikeluarkan, ditemukan "${t.statusAlternatif ?? ''}"`);
    if (!bidang.includes(t.bidang)) masalah.push(`${tanda}: bidang "${t.bidang ?? ''}" bukan salah satu dari: ${bidang.join(', ')}`);

    if (t.statusAlternatif === 'Dipakai') {
      for (const [nama, nilai, { min, max }] of [['lat', t.lat, LINTANG], ['lon', t.lon, BUJUR]]) {
        if (nilai === null || nilai === undefined) masalah.push(`${tanda}: ${nama} kosong (wajib untuk tempat Dipakai, C4)`);
        else if (!angka(nilai)) masalah.push(`${tanda}: ${nama} bukan angka`);
        else if (nilai < min || nilai > max) masalah.push(`${tanda}: ${nama} ${nilai} di luar wilayah Indonesia (${min} sampai ${max})`);
      }
    } else {
      for (const nama of ['lat', 'lon']) if (t[nama] !== null && t[nama] !== undefined && !angka(t[nama])) masalah.push(`${tanda}: ${nama} bukan angka`);
    }

    if (t.reputasi !== null && t.reputasi !== undefined && (!angka(t.reputasi) || t.reputasi < 1 || t.reputasi > 5 || !desimalMaks(t.reputasi, 1))) {
      masalah.push(`${tanda}: reputasi harus kosong atau angka 1 sampai 5 dengan paling banyak 1 desimal, ditemukan ${JSON.stringify(t.reputasi)}`);
    }
    const benefit = t.benefitFinansial;
    if (benefit !== null && benefit !== undefined && (!angka(benefit) || benefit < 0 || benefit > 999999.999 || !desimalMaks(benefit, 3))) {
      masalah.push(`${tanda}: benefitFinansial harus kosong atau angka >= 0 dengan paling banyak 3 desimal, ditemukan ${JSON.stringify(benefit)}`);
    }
  }

  const kompetensiDataset = new Set(dataset.kompetensi.map((k) => k.id));
  const kompetensiAda = new Set(kodeKompetensi ?? kompetensiDataset);
  const kebutuhanIds = new Set();
  const pasangan = new Set();
  for (const k of dataset.kebutuhan) {
    const tanda = `kebutuhan ${k.kebutuhanId ?? '(tanpa kebutuhanId)'} (${k.tempatId} ${k.kompetensiId})`;
    if (!Number.isInteger(k.levelMinimum) || k.levelMinimum < 1 || k.levelMinimum > 4) {
      masalah.push(`${tanda}: levelMinimum harus bilangan bulat 1–4, ditemukan ${JSON.stringify(k.levelMinimum ?? null)}`);
    }
    if (!JENIS.includes(k.jenis)) masalah.push(`${tanda}: jenis harus "wajib" atau "opsional", ditemukan "${k.jenis ?? ''}"`);
    if (!tempatIds.has(k.tempatId)) masalah.push(`${tanda}: tempatId ${k.tempatId} tidak ada di daftar tempat`);
    if (!kompetensiDataset.has(k.kompetensiId)) masalah.push(`${tanda}: kompetensiId ${k.kompetensiId} tidak ada di daftar kompetensi dataset`);
    else if (!kompetensiAda.has(k.kompetensiId)) masalah.push(`${tanda}: kompetensi ${k.kompetensiId} belum ada di tabel kompetensi database`);
    if (kebutuhanIds.has(k.kebutuhanId)) masalah.push(`${tanda}: kebutuhanId muncul lebih dari sekali`);
    kebutuhanIds.add(k.kebutuhanId);
    const p = `${k.tempatId} ${k.kompetensiId}`;
    if (pasangan.has(p)) masalah.push(`${tanda}: pasangan ${k.tempatId}–${k.kompetensiId} muncul lebih dari sekali`);
    pasangan.add(p);
  }

  for (const t of dataset.tempat) {
    if (t.statusAlternatif === 'Dipakai' && !dataset.kebutuhan.some((k) => k.tempatId === t.tempatId && k.jenis === 'wajib')) {
      masalah.push(`tempat ${t.tempatId}: tempat Dipakai tanpa kebutuhan wajib`);
    }
  }
  return masalah;
}
