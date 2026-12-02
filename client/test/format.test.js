import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { formatNumber, formatTrim, parseDecimal } from "../src/lib/format.js";

// Indonesian decimals: a comma, never a space around it ("95,6", not "95 , 6").
test("formatNumber writes Indonesian decimals with no space around the comma", () => {
  assert.equal(formatNumber(95.6, 1), "95,6");
  assert.equal(formatNumber(97.2, 1), "97,2");
  assert.equal(formatNumber(0.3561, 3), "0,356");
  assert.equal(formatNumber(4.6, 1), "4,6");
  assert.equal(formatNumber(2172, 0), "2.172");
  assert.equal(formatNumber(1.225, 3), "1,225");
  for (const teks of [formatNumber(95.6, 1), formatNumber(2172.5, 2), formatNumber(0.0141, 4)]) {
    assert.doesNotMatch(teks, /\s/, `"${teks}" must not contain any (no-break) space`);
  }
  assert.equal(formatNumber(null), "–");
});

test("formatTrim drops trailing zeros and keeps the comma tight", () => {
  assert.equal(formatTrim(4.6), "4,6");
  assert.equal(formatTrim(1.75), "1,75");
  assert.equal(formatTrim(5), "5");
  assert.equal(formatTrim(0.875), "0,88");
  assert.doesNotMatch(formatTrim(1234.5), /\s/);
});

test("parseDecimal reads a comma or a point", () => {
  assert.equal(parseDecimal("3,62"), 3.62);
  assert.equal(parseDecimal("3.62"), 3.62);
  assert.equal(parseDecimal("tiga"), null);
});

// The comma looked spaced because numbers were set in a monospace font. The number face is now the
// sans face with tabular figures; this keeps it that way.
test("the number face is IBM Plex Sans with tabular figures, not a monospace font", () => {
  const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
  const wajah = css.match(/--font-mono:\s*([^;]+);/)[1];
  assert.match(wajah, /^"IBM Plex Sans"/);
  assert.doesNotMatch(wajah, /Mono|monospace/);
  assert.match(css, /\.font-mono\s*\{\s*font-variant-numeric:\s*tabular-nums;/);
});
