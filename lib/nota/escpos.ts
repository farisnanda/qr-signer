// Same shape as Bitmap in ./dither.ts (duplicated: lib/nota modules do not import each other).
type Bitmap = { width: number; height: number; data: Uint8Array };

/** ESC @ + GS v 0 raster image + ESC d feed. */
export function buildEscPos(
  bitmap: Bitmap,
  opts: { feedLines?: number } = {},
): Uint8Array {
  const feed = opts.feedLines ?? 4;
  const { width, height, data } = bitmap;
  const rowBytes = Math.ceil(width / 8);
  const out = new Uint8Array(2 + 8 + rowBytes * height + 3);
  let p = 0;
  out[p++] = 0x1b;
  out[p++] = 0x40;
  out[p++] = 0x1d;
  out[p++] = 0x76;
  out[p++] = 0x30;
  out[p++] = 0x00;
  out[p++] = rowBytes & 0xff;
  out[p++] = (rowBytes >> 8) & 0xff;
  out[p++] = height & 0xff;
  out[p++] = (height >> 8) & 0xff;
  for (let y = 0; y < height; y++) {
    for (let bx = 0; bx < rowBytes; bx++) {
      let byte = 0;
      for (let bit = 0; bit < 8; bit++) {
        const x = bx * 8 + bit;
        if (x < width && data[y * width + x]) byte |= 0x80 >> bit;
      }
      out[p++] = byte;
    }
  }
  out[p++] = 0x1b;
  out[p++] = 0x64;
  out[p++] = feed & 0xff;
  return out;
}
