import sharp from "sharp"

export type ProcessedImage = { buffer: Buffer; contentType: string; ext: string; lebar: number; tinggi: number }

const RASTER: Record<string, { contentType: string; ext: string }> = {
  jpeg: { contentType: "image/jpeg", ext: "jpg" },
  png: { contentType: "image/png", ext: "png" },
  webp: { contentType: "image/webp", ext: "webp" },
}

/** Lebar hasil render SVG: cukup tajam untuk diperbesar di layar retina, tetap ringan. */
const SVG_TARGET_WIDTH = 3000

/**
 * Validasi gambar dari ISI berkas (bukan header) dan normalkan:
 * - JPG/PNG/WebP disimpan apa adanya (dimensi memperhitungkan orientasi EXIF).
 * - SVG (mis. denah 3D hasil Canva/Illustrator) dirender jadi WebP agar aman ditampilkan
 *   publik (tanpa skrip) dan seragam. SVG berisi raster sering sangat besar, jadi dirender ulang.
 * Mengembalikan null bila formatnya tidak didukung; melempar bila berkas bukan gambar.
 */
export async function normalizeImage(input: Buffer): Promise<ProcessedImage | null> {
  const meta = await sharp(input, { limitInputPixels: false }).metadata()

  if (meta.format === "svg") {
    const w = meta.width && meta.width > 0 ? meta.width : 1000
    // sharp memberi ukuran SVG pada 72 dpi; naikkan density agar render mencapai lebar target.
    const density = Math.min(600, Math.max(72, Math.round((72 * SVG_TARGET_WIDTH) / w)))
    const buffer = await sharp(input, { density, limitInputPixels: false })
      .resize({ width: SVG_TARGET_WIDTH, withoutEnlargement: false })
      .webp({ quality: 88, alphaQuality: 90 })
      .toBuffer()
    const out = await sharp(buffer).metadata()
    if (!out.width || !out.height) return null
    return { buffer, contentType: "image/webp", ext: "webp", lebar: out.width, tinggi: out.height }
  }

  const kind = meta.format ? RASTER[meta.format] : undefined
  if (!kind || !meta.width || !meta.height) return null
  // Orientasi EXIF 5-8 = foto diputar 90 derajat; simpan dimensi setelah diputar.
  const turned = (meta.orientation ?? 1) >= 5
  return {
    buffer: input,
    contentType: kind.contentType,
    ext: kind.ext,
    lebar: turned ? meta.height : meta.width,
    tinggi: turned ? meta.width : meta.height,
  }
}
