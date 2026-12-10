import test from "node:test";
import assert from "node:assert/strict";
import { parseAngka, formatRupiah, lineTotal, notaTotal, wrapText } from "../../lib/nota/format.ts";

test("formatRupiah groups thousands with dots", () => {
  assert.equal(formatRupiah(1050000), "1.050.000");
});

test("lineTotal multiplies harga by qty", () => {
  assert.equal(lineTotal({ nama: "Nasi Kotak", harga: 35000, qty: 30 }), 1050000);
});

test("lineTotal treats non-finite or negative as 0", () => {
  assert.equal(lineTotal({ nama: "x", harga: NaN, qty: 2 }), 0);
  assert.equal(lineTotal({ nama: "x", harga: -5, qty: 2 }), 0);
});

test("notaTotal sums lines", () => {
  assert.equal(notaTotal([]), 0);
  assert.equal(
    notaTotal([
      { nama: "a", harga: 1000, qty: 2 },
      { nama: "b", harga: 500, qty: 1 },
    ]),
    2500,
  );
});

test("wrapText wraps at word boundaries", () => {
  const lines = wrapText("Nasi kotak ayam bakar komplit", 12);
  assert.ok(lines.length > 1);
  for (const l of lines) assert.ok(l.length <= 12, l);
});

test("wrapText splits long words", () => {
  const lines = wrapText("a".repeat(30), 12);
  assert.deepEqual(lines.map((l) => l.length), [12, 12, 6]);
});

test("lineTotal edge cases", () => {
  const it = (harga: number, qty: number) => ({ nama: "x", harga, qty });
  assert.equal(lineTotal(it(1000, 0)), 0);
  assert.equal(lineTotal(it(1000, Infinity)), 0);
  assert.equal(lineTotal(it(1000, NaN)), 0);
  assert.equal(lineTotal(it(1000, -1)), 0);
  assert.equal(lineTotal(it(1000, 1.5)), 1500);
  assert.equal(lineTotal(it(1e308, 10)), 0);
  assert.equal(notaTotal([it(1e308, 10), it(1e308, 10)]), 0);
});

test("formatRupiah zero and NaN", () => {
  assert.equal(formatRupiah(0), "0");
  assert.equal(formatRupiah(NaN), "0");
});

test("wrapText terminates on bad maxChars", () => {
  for (const m of [0, -3, NaN]) {
    const lines = wrapText("abc def", m);
    assert.ok(lines.length > 0);
    for (const l of lines) assert.ok(l.length <= 1, String(m));
  }
});

test("wrapText empty returns single empty line", () => {
  assert.deepEqual(wrapText("", 12), [""]);
  assert.deepEqual(wrapText("   ", 12), [""]);
});

test("parseAngka reads Indonesian number format", () => {
  assert.equal(parseAngka("35.000"), 35000);
  assert.equal(parseAngka("1.050.000"), 1050000);
  assert.equal(parseAngka("1,5"), 1.5);
  assert.equal(parseAngka("Rp 35.000"), 35000);
  assert.equal(parseAngka("30"), 30);
  assert.equal(parseAngka(""), 0);
  assert.equal(parseAngka("abc"), 0);
  assert.equal(parseAngka("-5"), -5);
});
