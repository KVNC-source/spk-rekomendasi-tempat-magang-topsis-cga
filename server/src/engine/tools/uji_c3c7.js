/**
 * Uji C3/C7: apakah menghapus C3 (IPK) dan C7 (Pengalaman & Sertifikasi) dari TOPSIS
 * mengubah Ci atau peringkat?
 *
 * Hanya pengujian. Memakai engine apa adanya (src/matrix.js, src/topsis.js) dan
 * data/dataset.json saat ini; tidak mengubah engine, config, bobot, database, atau tampilan.
 *
 *   Dasar     : 7 kriteria, bobot criteriaC1C7() (0,30/0,20/0,15/0,10/0,10/0,10/0,05)
 *   Tanpa C3C7: 5 kriteria, bobot sisa dinormalisasi ulang (dibagi 0,80):
 *               C1 0,375; C2 0,25; C4 0,125; C5 0,125; C6 0,125
 *
 * Profil: semua profil di data/profil_contoh.json (CONTOH-WEB-MANADO adalah profil akun
 * CONTOH di seed dan di fixture tes server), ditambah varian sintetis kasus khusus
 * (IPK 0 dan/atau skor C7 0) yang diturunkan dari CONTOH-WEB-MANADO.
 *
 * Jalankan dari folder engine:
 *   node tools/uji_c3c7.js [folder-keluaran]
 * Keluaran: uji_c3c7.md (tabel ringkas) dan uji_c3c7.csv (seluruh peringkat, kedua kondisi).
 * Folder keluaran bawaan: <akar repo>/docs/uji-c3c7.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { recommend } from '../src/matrix.js';
import { criteriaC1C7 } from '../src/topsis.js';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = resolve(process.argv[2] ?? join(here, '../../../../docs/uji-c3c7'));
const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));

const dataset = readJson('../data/dataset.json');
const { profil: profilContoh } = readJson('../data/profil_contoh.json');

// --- Kondisi --------------------------------------------------------------------------
const BOBOT_DASAR = { C1: 0.3, C2: 0.2, C3: 0.15, C4: 0.1, C5: 0.1, C6: 0.1, C7: 0.05 };
const dasar = criteriaC1C7();
for (const c of dasar) {
  if (Math.abs(c.weight - BOBOT_DASAR[c.code]) > 1e-12) {
    throw new Error(`Bobot ${c.code} di engine (${c.weight}) tidak sama dengan bobot yang diuji (${BOBOT_DASAR[c.code]})`);
  }
}
const sisa = dasar.filter((c) => c.code !== 'C3' && c.code !== 'C7');
const totalSisa = sisa.reduce((s, c) => s + c.weight, 0); // 0,80
const tanpaC3C7 = sisa.map((c) => ({ ...c, weight: c.weight / totalSisa }));

// --- Profil -----------------------------------------------------------------------------
const web = profilContoh.find((p) => p.id === 'CONTOH-WEB-MANADO');
const profilUji = [
  ...profilContoh.map((p) => ({ ...p, jenis: 'Profil contoh (profil_contoh.json)' })),
  { ...web, id: 'VARIAN-C7-NOL', ipk: web.ipk, skorPengalamanSertifikasi: 0, jenis: 'Varian sintetis: CONTOH-WEB-MANADO dengan skor C7 = 0 (0 proyek, 0 sertifikasi)' },
  { ...web, id: 'VARIAN-IPK-C7-NOL', ipk: 0, skorPengalamanSertifikasi: 0, jenis: 'Varian sintetis: CONTOH-WEB-MANADO dengan IPK = 0 dan skor C7 = 0' },
];

// --- Hitung -----------------------------------------------------------------------------
const f4 = (x) => x.toFixed(4).replace('.', ',');
const sci = (x) => (x === 0 ? '0' : x.toExponential(2).replace('.', ','));
const TIE = 1e-12;

/** Pairs of neighbours whose Ci is equal (within TIE), with whether their C1-C7 values are identical. */
function cariSeri(ranking) {
  const seri = [];
  for (let i = 1; i < ranking.length; i++) {
    const [x, y] = [ranking[i - 1], ranking[i]];
    if (Math.abs(y.ci - x.ci) < TIE) seri.push({ ids: `${x.id}–${y.id}`, rank: x.rank, nilaiSama: JSON.stringify(x.values) === JSON.stringify(y.values) });
  }
  return seri;
}

const hasil = [];
for (const p of profilUji) {
  const a = recommend(p, dataset, { criteria: dasar });
  const b = recommend(p, dataset, { criteria: tanpaC3C7 });

  const urutA = a.ranking.map((r) => r.id);
  const urutB = b.ranking.map((r) => r.id);
  const ciB = new Map(b.ranking.map((r) => [r.id, r]));

  let selisihMaks = 0;
  let idSelisihMaks = null;
  const rasioD = [];
  for (const r of a.ranking) {
    const s = ciB.get(r.id);
    const d = Math.abs(r.ci - s.ci);
    if (d >= selisihMaks) {
      selisihMaks = d;
      idSelisihMaks = r.id;
    }
    if (r.dPlus > 0) rasioD.push(s.dPlus / r.dPlus);
    if (r.dMinus > 0) rasioD.push(s.dMinus / r.dMinus);
  }

  const nilaiC3 = [...new Set(a.ranking.map((r) => r.values.C3))];
  const nilaiC7 = [...new Set(a.ranking.map((r) => r.values.C7))];
  const peringkatBerubah = a.ranking.filter((r) => ciB.get(r.id).rank !== r.rank).length;

  hasil.push({
    p,
    a,
    b,
    jumlahAlternatif: a.ranking.length,
    identik: urutA.length === urutB.length && urutA.every((id, i) => id === urutB[i]),
    peringkatBerubah,
    selisihMaks,
    idSelisihMaks,
    rasioDMin: Math.min(...rasioD),
    rasioDMaks: Math.max(...rasioD),
    nilaiC3,
    nilaiC7,
    seriA: cariSeri(a.ranking),
    seriB: cariSeri(b.ranking),
    peringatanA: a.warnings,
    peringatanB: b.warnings,
  });
}

// --- Keluaran: CSV ------------------------------------------------------------------------
const csvEsc = (v) => (/[",;\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const csv = [['profil', 'kode_tempat', 'perusahaan', 'posisi', 'C3', 'C7', 'ci_7k', 'peringkat_7k', 'ci_5k', 'peringkat_5k', 'selisih_ci'].join(',')];
for (const h of hasil) {
  const ciB = new Map(h.b.ranking.map((r) => [r.id, r]));
  for (const r of h.a.ranking) {
    const s = ciB.get(r.id);
    csv.push(
      [h.p.id, r.id, r.namaPerusahaan, r.posisi, r.values.C3, r.values.C7, r.ci.toFixed(6), r.rank, s.ci.toFixed(6), s.rank, Math.abs(r.ci - s.ci).toExponential(3)]
        .map(csvEsc)
        .join(',')
    );
  }
}

// --- Keluaran: Markdown -------------------------------------------------------------------
const bobotTeks = (crit) => crit.map((c) => `${c.code} ${String(+c.weight.toFixed(4)).replace('.', ',')}`).join('; ');
const md = [];
md.push('# Uji pengaruh C3 (IPK) dan C7 (Pengalaman & Sertifikasi) terhadap TOPSIS');
md.push('');
md.push(`Data: \`${dataset.meta?.sumber ?? 'dataset.json'}\` (dibuat ${dataset.meta?.dibuat ?? '-'}), ${dataset.tempat.length} baris tempat magang; ` +
  `${hasil[0].jumlahAlternatif} lolos filter engine dan dihitung sebagai alternatif.`);
md.push('');
md.push(`- **Dasar (7 kriteria):** ${bobotTeks(dasar)}`);
md.push(`- **Tanpa C3 dan C7 (5 kriteria):** ${bobotTeks(tanpaC3C7)} (bobot sisa dibagi ${String(totalSisa.toFixed(2)).replace('.', ',')})`);
md.push('');
md.push('Engine, konfigurasi, bobot, dan database tidak diubah. Kedua kondisi dihitung dengan `recommend()` yang sama; yang berbeda hanya daftar kriteria yang diberikan.');
md.push('');
md.push('## Ringkasan');
md.push('');
md.push('| Profil | Alternatif | C3 (IPK) | C7 | C3/C7 sama di semua alternatif? | Urutan identik? | Peringkat berubah | Selisih Ci terbesar |');
md.push('|---|---:|---:|---:|---|---|---:|---:|');
for (const h of hasil) {
  const sama = h.nilaiC3.length === 1 && h.nilaiC7.length === 1;
  md.push(`| ${h.p.id} | ${h.jumlahAlternatif} | ${String(h.nilaiC3.join(' / ')).replace('.', ',')} | ${h.nilaiC7.join(' / ')} | ${sama ? `Ya (${h.jumlahAlternatif} dari ${h.jumlahAlternatif})` : 'Tidak'} | ${h.identik ? 'Ya' : 'Tidak'} | ${h.peringkatBerubah} dari ${h.jumlahAlternatif} | ${sci(h.selisihMaks)} |`);
}
md.push('');
md.push('Selisih Ci terbesar berada pada orde 10⁻¹⁶ atau nol, yaitu batas ketelitian aritmetika komputer (double precision), bukan perbedaan nyata. Pada 4 desimal Ci kedua kondisi sama persis.');
md.push('');
md.push('## Mengapa hasilnya sama');
md.push('');
md.push('Untuk satu mahasiswa, C3 dan C7 bernilai sama di setiap alternatif. Setelah normalisasi dan pembobotan, solusi ideal positif dan negatif pada kolom itu sama dengan nilai setiap alternatif, sehingga sumbangannya ke D⁺ dan D⁻ adalah nol. ' +
  'Menghapus kedua kolom lalu membagi bobot sisa dengan 0,80 membuat setiap D⁺ dan D⁻ dikalikan 1/0,80 = 1,25. Karena Ci = D⁻ / (D⁺ + D⁻), faktor 1,25 itu saling menghapus dan Ci tidak berubah.');
md.push('');
md.push('| Profil | Rasio D (5 kriteria ÷ 7 kriteria), min | maks |');
md.push('|---|---:|---:|');
for (const h of hasil) md.push(`| ${h.p.id} | ${h.rasioDMin.toFixed(12).replace('.', ',')} | ${h.rasioDMaks.toFixed(12).replace('.', ',')} |`);
md.push('');
md.push('Catatan: kesimpulan ini berlaku untuk normalisasi ulang yang proporsional (semua bobot sisa dibagi angka yang sama). Kalau bobot C3 dan C7 dipindahkan ke kriteria lain secara tidak proporsional, itu sama dengan mengubah bobot, dan peringkat bisa berubah karena alasan itu, bukan karena C3/C7 dihapus.');
md.push('');
md.push('## Lima peringkat teratas per profil');
for (const h of hasil) {
  md.push('');
  md.push(`### ${h.p.id}`);
  md.push('');
  md.push(`${h.p.jenis}. IPK ${String(h.p.ipk).replace('.', ',')}, skor C7 ${h.p.skorPengalamanSertifikasi}, minat ${h.p.minatBidang}, domisili ${h.p.domisili.kota ?? '-'}.`);
  md.push('');
  md.push('| Peringkat | Kode (7 kriteria) | Ci (7 kriteria) | Kode (5 kriteria) | Ci (5 kriteria) | Perusahaan, posisi |');
  md.push('|---:|---|---:|---|---:|---|');
  for (let i = 0; i < 5 && i < h.a.ranking.length; i++) {
    const r = h.a.ranking[i];
    const s = h.b.ranking[i];
    md.push(`| ${i + 1} | ${r.id} | ${f4(r.ci)} | ${s.id} | ${f4(s.ci)} | ${r.namaPerusahaan}, ${r.posisi} |`);
  }
  md.push('');
  md.push(`Urutan seluruh ${h.jumlahAlternatif} tempat identik: **${h.identik ? 'ya' : 'tidak'}**. Selisih Ci terbesar: ${sci(h.selisihMaks)} (${h.idSelisihMaks}).`);
}
md.push('');
const teksSeri = (h) => {
  if (h.seriA.length === 0 && h.seriB.length === 0) return 'Tidak ada Ci yang seri.';
  const daftar = (s) => s.map((x) => `${x.ids} (peringkat ${x.rank}–${x.rank + 1}${x.nilaiSama ? ', nilai C1–C7 identik' : ''})`).join(', ');
  return `Ci seri (selisih < 10⁻¹²): 7 kriteria ${daftar(h.seriA) || '-'}; 5 kriteria ${daftar(h.seriB) || '-'}. ` +
    'Pasangan dengan nilai C1–C7 identik pasti memiliki Ci yang persis sama; urutan keduanya mengikuti urutan baris di dataset, dan urutan itu sama di kedua kondisi.';
};
md.push('## Kasus khusus');
md.push('');
for (const h of hasil) {
  const nol = h.peringatanA.filter((w) => /all-zero/.test(w));
  const konstan = h.peringatanA.filter((w) => /identical value/.test(w)).map((w) => w.match(/Criterion (C\d)/)?.[1]);
  const lain = h.peringatanA.filter((w) => !/all-zero|identical value/.test(w));
  md.push(`- **${h.p.id}:** peringatan engine (7 kriteria): kolom konstan ${konstan.join(', ') || '-'}` +
    (nol.length ? `; kolom bernilai nol semua ${nol.map((w) => w.match(/Criterion (C\d)/)?.[1]).join(', ')} (engine memakai 0/0 = 0, Ci tetap terdefinisi)` : '') +
    (lain.length ? `; lainnya: ${lain.join(' | ')}` : '') +
    `. ${teksSeri(h)}`);
}
md.push('- IPK kosong (bukan angka) tidak pernah sampai ke TOPSIS: `buildDecisionMatrix` menolak profil tanpa IPK atau skor C7 dengan RangeError sebelum perhitungan.');
md.push('');
md.push(`Seluruh peringkat kedua kondisi per profil ada di \`uji_c3c7.csv\`. Dibuat oleh \`server/src/engine/tools/uji_c3c7.js\`.`);
md.push('');

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'uji_c3c7.md'), md.join('\n'), 'utf8');
writeFileSync(join(outDir, 'uji_c3c7.csv'), '﻿' + csv.join('\n') + '\n', 'utf8');

// Ringkasan di terminal
for (const h of hasil) {
  console.log(`${h.p.id}: ${h.jumlahAlternatif} alternatif, C3=${h.nilaiC3} C7=${h.nilaiC7}, identik=${h.identik}, peringkat berubah=${h.peringkatBerubah}, selisih Ci maks=${sci(h.selisihMaks)}, rasio D ${h.rasioDMin}..${h.rasioDMaks}, seri ${h.seriA.length}/${h.seriB.length}`);
  for (const w of h.peringatanA) console.log('   7K:', w);
  for (const w of h.peringatanB) console.log('   5K:', w);
}
console.log(`\nDitulis: ${join(outDir, 'uji_c3c7.md')}\n         ${join(outDir, 'uji_c3c7.csv')}`);
