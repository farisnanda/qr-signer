import test from "node:test";
import assert from "node:assert/strict";
import { rgbaToBitmap } from "../../lib/nota/dither.ts";

function solid(w: number, h: number, r: number, g: number, b: number, a: number) {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) px.set([r, g, b, a], i * 4);
  return px;
}

test("all-white RGBA gives all-0 bitmap", () => {
  const bm = rgbaToBitmap(solid(4, 3, 255, 255, 255, 255), 4, 3);
  assert.equal(bm.width, 4);
  assert.equal(bm.height, 3);
  assert.ok(bm.data.every((v) => v === 0));
});

test("all-black opaque gives all-1 bitmap", () => {
  const bm = rgbaToBitmap(solid(4, 3, 0, 0, 0, 255), 4, 3);
  assert.ok(bm.data.every((v) => v === 1));
});

test("fully transparent black pixel is white", () => {
  const bm = rgbaToBitmap(solid(2, 2, 0, 0, 0, 0), 2, 2);
  assert.ok(bm.data.every((v) => v === 0));
});

test("dither:false thresholds by luminance without error diffusion", () => {
  // grey 140 (>=128) -> white; grey 100 (<128) -> black; with dither neighbours would flip
  const bright = rgbaToBitmap(solid(6, 4, 140, 140, 140, 255), 6, 4, { dither: false });
  assert.ok(bright.data.every((v) => v === 0));
  const dark = rgbaToBitmap(solid(6, 4, 100, 100, 100, 255), 6, 4, { dither: false });
  assert.ok(dark.data.every((v) => v === 1));
  const dithered = rgbaToBitmap(solid(6, 4, 100, 100, 100, 255), 6, 4);
  assert.ok(dithered.data.some((v) => v === 0));
});
