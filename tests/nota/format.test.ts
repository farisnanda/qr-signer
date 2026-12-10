import test from "node:test";
import assert from "node:assert/strict";
import { formatRupiah, lineTotal, notaTotal, wrapText } from "../../lib/nota/format.ts";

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
