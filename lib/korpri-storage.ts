import { createReadStream } from "fs"
import { mkdir, rm, stat, statfs, writeFile } from "fs/promises"
import path from "path"
import { Readable } from "stream"

/**
 * Penyimpanan foto HUT KORPRI di disk server. Di Docker, folder ini adalah
 * volume `signer-korpri` sehingga file bertahan saat container dibuat ulang.
 * Kunci file = "<wilayah>/<uuid>.<ext>" (asli) dan "<wilayah>/<uuid>.thumb.webp".
 */
export const KORPRI_DIR = process.env.KORPRI_STORAGE_DIR || path.join(process.cwd(), "private", "korpri")

const MIN_FREE_BYTES = 1024 * 1024 * 1024 // sisakan 1 GiB agar disk server tak habis total

export class KorpriStorageFullError extends Error {}

/** Path absolut sebuah kunci; menolak kunci yang keluar dari folder (path traversal). */
function resolveKey(key: string): string {
  const root = path.resolve(KORPRI_DIR)
  const full = path.resolve(root, key)
  if (!full.startsWith(root + path.sep)) throw new Error("Kunci file tidak valid")
  return full
}

export async function assertKorpriSpace(size: number): Promise<void> {
  await mkdir(KORPRI_DIR, { recursive: true })
  try {
    const s = await statfs(KORPRI_DIR)
    if (Number(s.bavail) * Number(s.bsize) < size + MIN_FREE_BYTES) {
      throw new KorpriStorageFullError("Ruang penyimpanan server tidak cukup")
    }
  } catch (err) {
    if (err instanceof KorpriStorageFullError) throw err
    // statfs tak didukung: lewati pengecekan
  }
}

export async function writeKorpriFile(key: string, data: Buffer): Promise<void> {
  const full = resolveKey(key)
  await mkdir(path.dirname(full), { recursive: true })
  await writeFile(full, data)
}

export async function korpriFileSize(key: string): Promise<number | null> {
  try {
    return (await stat(resolveKey(key))).size
  } catch {
    return null
  }
}

export function openKorpriFile(key: string): Readable {
  return createReadStream(resolveKey(key))
}

export async function removeKorpriFiles(...keys: string[]): Promise<void> {
  for (const key of keys) {
    try {
      await rm(resolveKey(key), { force: true })
    } catch (err) {
      console.error(`[KORPRI] Hapus file gagal ${key}:`, err instanceof Error ? err.message : err)
    }
  }
}
