import { prisma } from "@/lib/prisma"

/** Tipe video yang diterima (browser memutar langsung, tanpa transcoding). */
export const TV_ALLOWED_TYPES: Record<string, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
}

/** Batas ukuran upload per video. Env TV_MAX_UPLOAD_MB, default dan maksimum 2048 MB. */
export function tvMaxUploadBytes(): number {
  const mb = parseInt(process.env.TV_MAX_UPLOAD_MB || "2048", 10)
  const safe = Number.isFinite(mb) && mb > 0 ? Math.min(mb, 2048) : 2048
  return safe * 1024 * 1024
}

/** Ukuran potongan unggahan. Kecil agar tiap request selesai dalam hitungan detik. */
export const TV_CHUNK_BYTES = 8 * 1024 * 1024

export function slugify(nama: string): string {
  return nama
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "")
}

/** Slug unik dari nama saluran; bentrok diberi akhiran -2, -3, dst. */
export async function uniqueChannelSlug(nama: string): Promise<string> {
  const base = slugify(nama) || "saluran"
  let slug = base
  for (let i = 2; i < 1000; i++) {
    const clash = await prisma.tvChannel.findUnique({ where: { slug }, select: { id: true } })
    if (!clash) return slug
    slug = `${base}-${i}`
  }
  throw new Error("Gagal membuat slug unik")
}

/**
 * Parse header Range ("bytes=a-b", "bytes=a-", "bytes=-n") untuk objek berukuran `total`.
 * null = tidak ada Range (kirim penuh), "invalid" = tak bisa dipenuhi (416).
 */
export function parseRange(header: string | null, total: number): { start: number; end: number } | "invalid" | null {
  if (!header) return null
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!m || (m[1] === "" && m[2] === "")) return "invalid"

  let start: number
  let end: number
  if (m[1] === "") {
    // suffix: n byte terakhir
    const n = parseInt(m[2], 10)
    if (n === 0) return "invalid"
    start = Math.max(total - n, 0)
    end = total - 1
  } else {
    start = parseInt(m[1], 10)
    end = m[2] === "" ? total - 1 : Math.min(parseInt(m[2], 10), total - 1)
  }
  if (start >= total || start > end) return "invalid"
  return { start, end }
}
