/**
 * Uji analisis sensitivitas TOPSIS (Subbab 3.9.3).
 *
 * Hanya pengujian. Memakai engine apa adanya (src/matrix.js, src/topsis.js), bobot dari
 * criteriaC1C7() dan pemetaan C2 dari src/config.js yang berlaku saat dijalankan; tidak
 * mengubah engine, config, bobot, pemetaan C2, database, data/dataset.json, atau tampilan.
 *
 * Urutan dasar: ketujuh kriteria criteriaC1C7() dengan bobot hasil validasi (C1-C7 final).
 * KRITERIA_DIHAPUS kosong; isi hanya untuk menguji tanpa kriteria tertentu (bobot sisa lalu
 * dinormalisasi ulang secara proporsional). C5/C6 kosong diisi median oleh engine.
 *
 * Skenario (masing-masing mengubah satu hal dari dasar):
 *   - Bobot: setiap kriteria dikali FAKTOR_BOBOT; bobot kriteria lain disesuaikan
 *     proporsional agar total tetap 1:  w_j' = w_j * (1 - w_k') / (1 - w_k).
 *   - Nilai pengganti: C5 atau C6 kosong diisi nilai minimum atau maksimum dari lowongan
 *     (status Dipakai) yang nilainya terisi. Engine tidak punya opsi untuk nilai pengganti,
 *     jadi nilai kosong diisi pada SALINAN dataset di memori sebelum recommend() dipanggil;
 *     data/dataset.json tidak diubah.
 *
 * Jalankan dari folder engine:
 *   node tools/uji_sensitivitas.js [folder-keluaran]
 * Keluaran: uji_sensitivitas.md dan uji_sensitivitas.csv. Bawaan: <akar repo>/docs/uji-sensitivitas.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { recommend, computeImputationValues } from '../src/matrix.js';
import { criteriaC1C7 } from '../src/topsis.js';

const PROFIL_DIPAKAI = ['CONTOH-WEB-MANADO', 'CONTOH-DATA-JAKARTA'];
const KRITERIA_DIHAPUS = []; // kriteria final: C1-C7 tetap dipakai (keputusan dosen pembimbing)
const FAKTOR_BOBOT = [0.8, 0.9, 1.1, 1.2];
const TOP = 5;
const TIE = 1e-12; // Ci closer than this counts as a tie (average rank)
const KOLOM_PENGGANTI = { C5: 'benefitFinansial', C6: 'reputasi' };

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = resolve(process.argv[2] ?? join(here, '../../../../docs/uji-sensitivitas'));
const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));

const datasetAsli = readJson('../data/dataset.json');
const sidikAsli = JSON.stringify(datasetAsli);
const profilSemua = readJson('../data/profil_contoh.json').profil;
const profilUji = PROFIL_DIPAKAI.map((id) => {
  const p = profilSemua.find((x) => x.id === id);
  if (!p) throw new Error(`Profil ${id} tidak ada di profil_contoh.json`);
  return p;
});

// --- Dasar ---------------------------------------------------------------------------------
const sisa = criteriaC1C7().filter((c) => !KRITERIA_DIHAPUS.includes(c.code));
const totalSisa = sisa.reduce((s, c) => s + c.weight, 0);
const dasar = sisa.map((c) => ({ ...c, weight: c.weight / totalSisa }));

// --- Skenario ------------------------------------------------------------------------------
const skenario = [{ id: 'dasar', nama: 'Dasar', criteria: dasar, dataset: datasetAsli }];

for (const k of dasar) {
  for (const f of FAKTOR_BOBOT) {
    const wk = k.weight * f;
    const skala = (1 - wk) / (1 - k.weight);
    const criteria = dasar.map((c) => ({ ...c, weight: c.code === k.code ? wk : c.weight * skala }));
    skenario.push({ id: `${k.code}x${f}`, nama: `${k.code} × ${String(f).replace('.', ',')}`, jenis: 'bobot', criteria, dataset: datasetAsli });
  }
}

// Min/max of the real values, over the same lowongan the engine's median uses (status Dipakai).
const dipakai = datasetAsli.tempat.filter((t) => t.statusAlternatif === 'Dipakai');
const median = computeImputationValues(datasetAsli.tempat);
const statistik = {};
for (const [code, kolom] of Object.entries(KOLOM_PENGGANTI)) {
  const nyata = dipakai.map((t) => t[kolom]).filter((v) => typeof v === 'number');
  statistik[code] = {
    kolom,
    n: nyata.length,
    kosong: dipakai.length - nyata.length,
    min: Math.min(...nyata),
    maks: Math.max(...nyata),
    median: median[code].nilai,
  };
}

/** A deep copy of the dataset with every empty `kolom` filled with `nilai`. The original is untouched. */
function isiKosong(kolom, nilai) {
  const salinan = structuredClone(datasetAsli);
  for (const t of salinan.tempat) if (typeof t[kolom] !== 'number') t[kolom] = nilai;
  return salinan;
}

for (const code of Object.keys(KOLOM_PENGGANTI)) {
  for (const batas of ['min', 'maks']) {
    const nilai = statistik[code][batas];
    skenario.push({
      id: `${code}-${batas}`,
      nama: `${code} kosong = ${batas === 'min' ? 'minimum' : 'maksimum'} (${String(nilai).replace('.', ',')})`,
      jenis: 'pengganti',
      criteria: dasar,
      dataset: isiKosong(KOLOM_PENGGANTI[code], nilai),
    });
  }
}

for (const s of skenario) {
  const total = s.criteria.reduce((a, c) => a + c.weight, 0);
  if (Math.abs(total - 1) > 1e-9) throw new Error(`Bobot skenario ${s.id} berjumlah ${total}`);
}

// --- Statistik peringkat ---------------------------------------------------------------------
/** Average ranks by Ci (descending); ties (|ΔCi| < TIE) share the mean of their positions. */
function peringkatRata(ranking) {
  const urut = [...ranking].sort((a, b) => b.ci - a.ci);
  const hasil = new Map();
  for (let i = 0; i < urut.length; ) {
    let j = i;
    while (j + 1 < urut.length && Math.abs(urut[j + 1].ci - urut[i].ci) < TIE) j++;
    const rata = (i + 1 + j + 1) / 2;
    for (let k = i; k <= j; k++) hasil.set(urut[k].id, rata);
    i = j + 1;
  }
  return hasil;
}

/** Spearman ρ as the Pearson correlation of the (average) ranks. */
function spearman(rA, rB, ids) {
  const a = ids.map((id) => rA.get(id));
  const b = ids.map((id) => rB.get(id));
  const ma = a.reduce((s, x) => s + x, 0) / a.length;
  const mb = b.reduce((s, x) => s + x, 0) / b.length;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < a.length; i++) {
    sab += (a[i] - ma) * (b[i] - mb);
    saa += (a[i] - ma) ** 2;
    sbb += (b[i] - mb) ** 2;
  }
  return sab / Math.sqrt(saa * sbb);
}

// --- Hitung ------------------------------------------------------------------------------------
const hasil = [];
for (const p of profilUji) {
  const perSkenario = skenario.map((s) => ({ s, out: recommend(p, s.dataset, { criteria: s.criteria }) }));
  const dasarOut = perSkenario[0].out;
  const ids = dasarOut.ranking.map((r) => r.id);
  const rankDasar = new Map(dasarOut.ranking.map((r) => [r.id, r.rank]));
  const rataDasar = peringkatRata(dasarOut.ranking);
  const topDasar = dasarOut.ranking.slice(0, TOP).map((r) => r.id);
  const ciDasar = new Map(dasarOut.ranking.map((r) => [r.id, r.ci]));
  // Criteria whose value is the same for every alternative of this student (C3, C7).
  const konstan = dasar.map((c) => c.code).filter((code) => new Set(dasarOut.ranking.map((r) => r.values[code])).size === 1);

  const baris = perSkenario.map(({ s, out }) => {
    if (out.ranking.length !== ids.length) throw new Error(`Jumlah alternatif berbeda di skenario ${s.id}`);
    const rank = new Map(out.ranking.map((r) => [r.id, r.rank]));
    const rata = peringkatRata(out.ranking);
    const top = out.ranking.slice(0, TOP).map((r) => r.id);
    const masuk = top.filter((id) => !topDasar.includes(id));
    const keluar = topDasar.filter((id) => !top.includes(id));
    const geser = ids.map((id) => ({ id, dari: rankDasar.get(id), ke: rank.get(id), d: rankDasar.get(id) - rank.get(id) }));
    const maksGeser = Math.max(...geser.map((g) => Math.abs(g.d)));
    return {
      s,
      out,
      rank,
      rata,
      top,
      sama: TOP - masuk.length,
      masuk,
      keluar,
      rho: spearman(rataDasar, rata, ids),
      maksGeser,
      tergeser: geser.filter((g) => Math.abs(g.d) === maksGeser && maksGeser > 0),
      selisihCi: Math.max(...out.ranking.map((r) => Math.abs(r.ci - ciDasar.get(r.id)))),
      seri: out.ranking.filter((r, i, arr) => i > 0 && Math.abs(r.ci - arr[i - 1].ci) < TIE).length,
    };
  });
  hasil.push({ p, ids, baris, topDasar, dasarOut, konstan });
}

if (JSON.stringify(datasetAsli) !== sidikAsli) throw new Error('Dataset asli berubah di memori; uji dibatalkan.');

// --- Format ------------------------------------------------------------------------------------
const koma = (x, d) => x.toFixed(d).replace('.', ',');
const bobotTeks = (criteria) => criteria.map((c) => koma(c.weight, 4)).join(' / ');
const teksGeser = (b) => {
  if (b.maksGeser === 0) return '0';
  const arah = (g) => `${g.id} ${g.d > 0 ? 'naik' : 'turun'} ${Math.abs(g.d)} (${g.dari}→${g.ke})`;
  const tampil = b.tergeser.slice(0, 2).map(arah).join('; ');
  return b.tergeser.length > 2 ? `${tampil}; +${b.tergeser.length - 2} lainnya` : tampil;
};
const teksTop = (b) => {
  const inti = `${b.sama} dari ${TOP}`;
  return b.masuk.length ? `${inti} (masuk ${b.masuk.join(', ')}; keluar ${b.keluar.join(', ')})` : inti;
};

// --- Markdown ----------------------------------------------------------------------------------
const md = [];
md.push('# Uji analisis sensitivitas TOPSIS');
md.push('');
md.push('> **Catatan.** Kriteria C1–C7 dan bobotnya sudah final (bobot hasil validasi). ' +
  'Pemetaan C2 (nilai 50 untuk bidang serumpun dan daftar pasangan bidang serumpun di config.js) masih menunggu konfirmasi dosen pembimbing, ' +
  'sehingga angka di bawah ini perlu dihitung ulang bila pemetaan itu berubah.');
md.push('');
md.push(`Data: \`${datasetAsli.meta?.sumber ?? 'dataset.json'}\` (dibuat ${datasetAsli.meta?.dibuat ?? '-'}), ${hasil[0].ids.length} alternatif setelah filter engine. ` +
  `Profil: ${PROFIL_DIPAKAI.join(' dan ')} (data/profil_contoh.json).`);
md.push('');
md.push('## Metode');
md.push('');
md.push(`- **Dasar:** ${dasar.length} kriteria, ${dasar.map((c) => `${c.code} ${koma(c.weight, 2)}`).join('; ')} ` +
  (KRITERIA_DIHAPUS.length ? `(bobot criteriaC1C7() tanpa ${KRITERIA_DIHAPUS.join(' dan ')}, dibagi ${koma(totalSisa, 2)}). ` : '(bobot hasil validasi, dibaca dari criteriaC1C7()). ') +
  `C5/C6 kosong diisi median oleh engine (C5 ${koma(statistik.C5.median, 2)}, C6 ${koma(statistik.C6.median, 2)}).`);
md.push(`- **Skenario bobot (${dasar.length * FAKTOR_BOBOT.length}):** bobot satu kriteria dikali ${FAKTOR_BOBOT.map((f) => koma(f, 1)).join('; ')}; ` +
  `bobot ${dasar.length - 1} kriteria lain disesuaikan proporsional agar total tetap 1: w′ⱼ = wⱼ × (1 − w′ₖ) / (1 − wₖ). Nilai pengganti tetap median.`);
md.push(`- **Skenario nilai pengganti (4):** C5 atau C6 yang kosong diisi nilai minimum atau maksimum dari lowongan berstatus Dipakai yang nilainya terisi (dihitung dari data). Bobot tetap bobot dasar.`);
md.push('- **Cara menjalankan skenario nilai pengganti:** engine tidak punya opsi untuk mengganti nilai pengganti, jadi nilai kosong diisi pada **salinan dataset di memori** sebelum `recommend()` dipanggil. ' +
  'Engine lalu memakai nilai itu seperti nilai terisi; Ci dan peringkatnya sama dengan bila engine mengimputasi nilai tersebut. **`data/dataset.json` tidak diubah** (skrip juga memeriksa bahwa dataset asli di memori tidak berubah).');
md.push('- **Lima teratas sama:** jumlah tempat di lima teratas skenario yang juga ada di lima teratas dasar.');
md.push(`- **ρ Spearman:** atas ${hasil[0].ids.length} peringkat. Peringkat diberikan menurut Ci menurun; Ci yang seri (selisih < 10⁻¹²) mendapat peringkat rata-rata. ` +
  'ρ dihitung sebagai korelasi Pearson atas peringkat: ρ = Σ(Rᵢ − R̄)(Sᵢ − S̄) / √[Σ(Rᵢ − R̄)² · Σ(Sᵢ − S̄)²], ' +
  'dengan Rᵢ peringkat tempat i di dasar dan Sᵢ di skenario. Tanpa seri, rumus ini sama dengan ρ = 1 − 6Σdᵢ² / (n(n² − 1)).');
md.push('- **Pergeseran terbesar:** selisih posisi terbesar antara peringkat dasar dan skenario (naik = posisi lebih baik).');
md.push('');
{
  const kode = [...new Set(hasil.flatMap((h) => h.konstan))];
  if (kode.length) {
    const cek = hasil.flatMap((h) => h.baris.filter((b) => b.s.jenis === 'bobot' && h.konstan.some((k) => b.s.id.startsWith(k + 'x'))));
    const semuaSatu = cek.every((b) => Math.abs(b.rho - 1) < 1e-12 && b.maksGeser === 0);
    const selisihMaks = Math.max(...cek.map((b) => b.selisihCi));
    md.push(`**Skenario bobot ${kode.join(' dan ')}.** ${kode.join(' dan ')} bernilai konstan untuk satu mahasiswa (sama di semua alternatif), sehingga mengubah bobotnya diharapkan menghasilkan ρ = 1 tanpa pergeseran peringkat. ` +
      `Hasil: ${semuaSatu ? 'sesuai harapan' : '**tidak sesuai harapan**'}; di ${cek.length} skenario (${FAKTOR_BOBOT.length} faktor × ${kode.length} kriteria × ${hasil.length} profil) ` +
      `${semuaSatu ? 'semuanya ρ = 1 dan tidak ada tempat yang bergeser' : 'ada yang ρ ≠ 1 atau ada pergeseran'}; selisih Ci terbesar terhadap dasar ${selisihMaks === 0 ? '0' : selisihMaks.toExponential(2).replace('.', ',')} (batas ketelitian aritmetika komputer).`);
    md.push('');
  }
}
md.push('### Nilai pengganti dari data');
md.push('');
md.push('| Kriteria | Kolom | Terisi | Kosong | Minimum | Median (dasar) | Maksimum |');
md.push('|---|---|---:|---:|---:|---:|---:|');
for (const [code, st] of Object.entries(statistik)) {
  md.push(`| ${code} | ${st.kolom} | ${st.n} | ${st.kosong} | ${koma(st.min, 2)} | ${koma(st.median, 2)} | ${koma(st.maks, 2)} |`);
}
md.push('');
md.push('Terisi dan kosong dihitung atas lowongan berstatus Dipakai.');
md.push('');
md.push('### Bobot per skenario');
md.push('');
md.push(`| Skenario | ${dasar.map((c) => c.code).join(' | ')} | Total |`);
md.push(`|---|${dasar.map(() => '---:').join('|')}|---:|`);
for (const s of skenario) {
  md.push(`| ${s.nama} | ${s.criteria.map((c) => koma(c.weight, 4)).join(' | ')} | ${koma(s.criteria.reduce((a, c) => a + c.weight, 0), 4)} |`);
}

for (const h of hasil) {
  md.push('');
  md.push(`## ${h.p.id}`);
  md.push('');
  md.push(`Lima teratas dasar: ${h.dasarOut.ranking.slice(0, TOP).map((r) => `${r.id} (${koma(r.ci, 4)})`).join(', ')}.`);
  const top = h.dasarOut.ranking.slice(0, TOP);
  const nC5 = top.filter((r) => r.flags.c5Imputasi).length;
  const nC6 = top.filter((r) => r.flags.c6Imputasi).length;
  md.push(`Di lima teratas dasar, ${nC5} dari ${TOP} tempat memakai nilai pengganti C5 dan ${nC6} dari ${TOP} memakai nilai pengganti C6 (median).`);
  md.push('');
  md.push('| Skenario | Lima teratas sama | ρ Spearman | Pergeseran terbesar |');
  md.push('|---|---|---:|---|');
  for (const b of h.baris.slice(1)) {
    md.push(`| ${b.s.nama} | ${teksTop(b)} | ${koma(b.rho, 4)} | ${teksGeser(b)} |`);
  }
  const rhoMin = Math.min(...h.baris.slice(1).map((b) => b.rho));
  const topTetap = h.baris.slice(1).filter((b) => b.sama === TOP).length;
  md.push('');
  md.push(`Ringkas: lima teratas tetap sama di ${topTetap} dari ${h.baris.length - 1} skenario; ρ terkecil ${koma(rhoMin, 4)}.`);
  const seri = h.baris.filter((b) => b.seri > 0);
  if (seri.length) md.push(`Ada Ci yang seri di ${seri.length} dari ${h.baris.length} urutan (dasar dan ${h.baris.length - 1} skenario); untuk ρ dipakai peringkat rata-rata.`);
}
md.push('');
md.push('Peringkat lengkap setiap skenario ada di `uji_sensitivitas.csv`. Dibuat oleh `server/src/engine/tools/uji_sensitivitas.js`.');
md.push('');

// --- CSV ---------------------------------------------------------------------------------------
const esc = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const csv = [['profil', 'skenario', 'bobot_' + dasar.map((c) => c.code).join('_'), 'kode_tempat', 'perusahaan', 'posisi', 'ci', 'peringkat', 'peringkat_rata', 'peringkat_dasar', 'geser'].join(',')];
for (const h of hasil) {
  const rankDasar = new Map(h.dasarOut.ranking.map((r) => [r.id, r.rank]));
  for (const b of h.baris) {
    for (const r of b.out.ranking) {
      csv.push([h.p.id, b.s.id, b.s.criteria.map((c) => c.weight.toFixed(4)).join(' '), r.id, r.namaPerusahaan, r.posisi, r.ci.toFixed(6), r.rank, b.rata.get(r.id), rankDasar.get(r.id), rankDasar.get(r.id) - r.rank].map(esc).join(','));
    }
  }
}

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'uji_sensitivitas.md'), md.join('\n'), 'utf8');
writeFileSync(join(outDir, 'uji_sensitivitas.csv'), '﻿' + csv.join('\n') + '\n', 'utf8');

console.log('Nilai pengganti:', JSON.stringify(statistik));
for (const h of hasil) {
  console.log(`\n${h.p.id}  dasar top5: ${h.topDasar.join(' ')}`);
  for (const b of h.baris.slice(1)) {
    console.log(`  ${b.s.nama.padEnd(28)} ${bobotTeks(b.s.criteria).padEnd(42)} top5 ${teksTop(b).padEnd(40)} rho ${b.rho.toFixed(4)}  geser ${teksGeser(b)}`);
  }
}
console.log(`\nDitulis: ${join(outDir, 'uji_sensitivitas.md')}\n         ${join(outDir, 'uji_sensitivitas.csv')}`);
