/**
 * Pembatas sederhana di memori untuk endpoint publik (satu proses/kontainer).
 * Cukup untuk meredam penyalahgunaan; hilang saat restart, dan itu dapat diterima.
 */

const WINDOW_MS = 10 * 60 * 1000
const MAX_PER_WINDOW = 30
const hits = new Map<string, number[]>()

/** IP klien di belakang Apache: entri TERAKHIR X-Forwarded-For ditambahkan proxy kita, jadi tak bisa dipalsukan klien. */
export function clientIp(request: Request): string {
  const xff = request.headers.get("x-forwarded-for")
  const last = xff?.split(",").pop()?.trim()
  return last || request.headers.get("x-real-ip") || "unknown"
}

/** true bila IP ini masih boleh mengirim; mencatat satu pemakaian. */
export function allowUpload(ip: string): boolean {
  const now = Date.now()
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS)
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(ip, recent)
    return false
  }
  recent.push(now)
  hits.set(ip, recent)
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (v.every((t) => now - t >= WINDOW_MS)) hits.delete(k)
  }
  return true
}

/** Batasi pemrosesan gambar serentak agar kiriman beramai-ramai tak menghabiskan CPU/RAM. */
let active = 0
const MAX_ACTIVE = 3
export async function withImageSlot<T>(fn: () => Promise<T>): Promise<T | "busy"> {
  if (active >= MAX_ACTIVE) return "busy"
  active++
  try {
    return await fn()
  } finally {
    active--
  }
}

/** Bersihkan teks bebas dari pengunjung: buang karakter kontrol & pembentuk markup, rapikan spasi, batasi panjang. */
export function cleanText(v: string | null, max: number): string {
  return (v ?? "")
    .normalize("NFKC")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩<>"`]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
}
