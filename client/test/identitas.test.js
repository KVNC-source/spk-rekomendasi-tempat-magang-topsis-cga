import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const baca = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");
const indexHtml = baca("index.html");

test("the browser tab: the KompasMagang title, and the favicon is the logo file", () => {
  assert.match(indexHtml, /<title>KompasMagang · Rekomendasi Tempat Magang<\/title>/);
  const ikon = indexHtml.match(/<link rel="icon" type="image\/svg\+xml" href="([^"]+)"/)?.[1];
  assert.equal(ikon, "/kompasmagang.svg");
  assert.ok(existsSync(new URL(`../public${ikon}`, import.meta.url)), "the favicon file exists in public/");
});

test("one logo file: the favicon and BrandMark use the same SVG, which is not copied into components", () => {
  const svg = baca("public/kompasmagang.svg");
  assert.match(svg, /viewBox="0 0 48 48"/);
  assert.match(svg, /aria-label="KompasMagang"/);
  assert.match(baca("src/components/ui/BrandMark.jsx"), /LOGO_SRC = "\/kompasmagang\.svg"/);

  // The compass needle (its polygon points) appears in the SVG file only.
  const jarum = "39,9 27.4,27.4 20.6,20.6";
  const salinan = [];
  const jalan = (dir) => {
    for (const nama of readdirSync(dir)) {
      const p = join(dir, nama);
      if (statSync(p).isDirectory()) jalan(p);
      else if (readFileSync(p, "utf8").includes(jarum)) salinan.push(p);
    }
  };
  jalan(fileURLToPath(new URL("../src", import.meta.url)));
  assert.deepEqual(salinan, []);
});

test('no "SPK Magang" left in what the app shows (the localStorage keys are internal and stay)', () => {
  const sisa = [];
  const jalan = (dir) => {
    for (const nama of readdirSync(dir)) {
      const p = join(dir, nama);
      if (statSync(p).isDirectory()) jalan(p);
      else if (/\.(jsx?|css|html)$/.test(nama) && /SPK Magang/i.test(readFileSync(p, "utf8"))) sisa.push(p);
    }
  };
  jalan(fileURLToPath(new URL("../src", import.meta.url)));
  assert.deepEqual(sisa, []);
  assert.doesNotMatch(indexHtml, /SPK Magang/);
});

test("the wordmark: one word, the print variant is black and white with an outlined label", () => {
  const wm = baca("src/components/ui/Wordmark.jsx");
  assert.match(wm, />Kompas<\/span>/);
  assert.match(wm, /\bMagang\b/);
  assert.match(wm, /-rotate-3/);
  assert.match(wm, /border border-black text-black/);
  assert.match(baca("src/features/rekomendasi/RingkasanCetak.jsx"), /<Wordmark variant="cetak" \/>/);
  // The print summary shows no logo (a filled navy square would print as a dark grey block).
  assert.doesNotMatch(baca("src/features/rekomendasi/RingkasanCetak.jsx"), /BrandMark/);
});
