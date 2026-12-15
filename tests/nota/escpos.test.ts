import test from "node:test";
import assert from "node:assert/strict";
import { buildEscPos } from "../../lib/nota/escpos.ts";

test("buildEscPos emits init, raster header, padded rows, feed", () => {
  const bitmap = { width: 10, height: 2, data: new Uint8Array(20).fill(1) };
  const out = buildEscPos(bitmap);
  assert.deepEqual(
    Array.from(out.slice(0, 10)),
    [0x1b, 0x40, 0x1d, 0x76, 0x30, 0x00, 0x02, 0x00, 0x02, 0x00],
  );
  assert.deepEqual(Array.from(out.slice(10, 12)), [0xff, 0xc0]);
  assert.deepEqual(Array.from(out.slice(12, 14)), [0xff, 0xc0]);
  assert.deepEqual(Array.from(out.slice(14)), [0x1b, 0x64, 4]);
  assert.equal(out.length, 2 + 8 + 2 * 2 + 3);
});

test("buildEscPos honours feedLines", () => {
  const out = buildEscPos({ width: 8, height: 1, data: new Uint8Array(8) }, { feedLines: 7 });
  assert.equal(out[out.length - 1], 7);
});
