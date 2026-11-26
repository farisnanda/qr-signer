/** Konstanta & validasi HUT KORPRI yang aman dipakai di komponen klien (tanpa akses DB). */

export const KORPRI_WILAYAH = [
  { id: "madiun", nama: "Kab. Madiun", tanggal: "Sabtu, 28 November 2026" },
  { id: "pacitan", nama: "Kab. Pacitan", tanggal: "Minggu, 29 November 2026" },
  { id: "trenggalek", nama: "Kab. Trenggalek", tanggal: "Senin, 30 November 2026" },
] as const

export type WilayahId = (typeof KORPRI_WILAYAH)[number]["id"]

/** "denah" bukan foto galeri: gambar denah lokasi tiap wilayah (lightbox di bagian wilayah). */
export const KORPRI_KEGIATAN = [
  { id: "khitan", nama: "Khitan Massal" },
  { id: "nikah", nama: "Nikah Massal" },
  { id: "kesehatan", nama: "Layanan Kesehatan & Vaksin" },
  { id: "bansos", nama: "Sapa Bansos" },
  { id: "bazar", nama: "Bazar UMKM & Pasar Murah" },
  { id: "seremonial", nama: "Seremonial" },
] as const

export const KORPRI_DENAH = "denah"

export function isWilayah(v: unknown): v is WilayahId {
  return KORPRI_WILAYAH.some((w) => w.id === v)
}
export function isKegiatan(v: unknown): v is string {
  return v === KORPRI_DENAH || KORPRI_KEGIATAN.some((k) => k.id === v)
}

/** Maks ukuran satu foto (byte). Foto asli disimpan apa adanya, jadi diberi batas longgar. */
export const KORPRI_MAX_PHOTO_BYTES = 30 * 1024 * 1024

/** Maks foto per unduhan ZIP, dan maks total byte-nya (ZIP dirakit di server). */
/** Kiriman foto dari publik: batas ukuran mentah, foto per unggahan di klien, dan antrean verifikasi. */
export const KORPRI_PUBLIC_MAX_BYTES = 15 * 1024 * 1024
export const KORPRI_PUBLIC_MAX_FILES = 5
export const KORPRI_PUBLIC_QUEUE_MAX = 400
export const KORPRI_ZIP_MAX_FILES = 40
export const KORPRI_ZIP_MAX_BYTES = 300 * 1024 * 1024

export const DEFAULT_SLUG = "hutkorpri55"

/** Folder/route bawaan aplikasi yang tak boleh dipakai sebagai prefix landing. */
const RESERVED_SLUGS = new Set([
  "admin", "api", "login", "peserta", "tv", "verify", "setup-2fa", "verify-2fa",
  "fonts", "files", "favicon", "logo", "robots", "sitemap", "static", "public",
])

/** Prefix harus huruf kecil/angka/strip, 3-40 karakter, awal-akhir bukan strip. */
export function validateSlug(raw: string): { ok: true; slug: string } | { ok: false; error: string } {
  const slug = raw.trim().toLowerCase().replace(/^\/+|\/+$/g, "")
  if (!/^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$/.test(slug)) {
    return { ok: false, error: "Prefix 3–40 karakter: huruf kecil, angka, dan tanda strip (bukan di awal/akhir)." }
  }
  if (RESERVED_SLUGS.has(slug)) return { ok: false, error: `Prefix "${slug}" dipakai sistem. Pilih yang lain.` }
  return { ok: true, slug }
}

export type KorpriSettingData = {
  slug: string
  aktif: boolean
  albumMadiun: string | null
  albumPacitan: string | null
  albumTrenggalek: string | null
}

/** Hanya tautan http(s); selain itu ditolak (mencegah javascript:/data: di href publik). */
export function cleanUrl(raw: unknown): string | null | "invalid" {
  if (typeof raw !== "string" || !raw.trim()) return null
  try {
    const u = new URL(raw.trim())
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : "invalid"
  } catch {
    return "invalid"
  }
}
