export type Bitmap = { width: number; height: number; data: Uint8Array };

/** RGBA -> 1-bit bitmap (1 = black). Alpha composited on white, Floyd-Steinberg. */
export function rgbaToBitmap(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  opts?: { dither?: boolean },
): Bitmap {
  const dither = opts?.dither ?? true;
  const lum = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const a = rgba[i * 4 + 3] / 255;
    const r = rgba[i * 4] * a + 255 * (1 - a);
    const g = rgba[i * 4 + 1] * a + 255 * (1 - a);
    const b = rgba[i * 4 + 2] * a + 255 * (1 - a);
    lum[i] = 0.299 * r + 0.587 * g + 0.114 * b;
  }
  const data = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const old = lum[i];
      const next = old < 128 ? 0 : 255;
      data[i] = next === 0 ? 1 : 0;
      if (!dither) continue;
      const err = old - next;
      if (x + 1 < width) lum[i + 1] += (err * 7) / 16;
      if (y + 1 < height) {
        if (x > 0) lum[i + width - 1] += (err * 3) / 16;
        lum[i + width] += (err * 5) / 16;
        if (x + 1 < width) lum[i + width + 1] += err / 16;
      }
    }
  }
  return { width, height, data };
}
