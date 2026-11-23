import { createReadStream, createWriteStream } from "fs"
import { mkdir, rename, rm, stat, statfs } from "fs/promises"
import path from "path"
import { Readable } from "stream"
import { pipeline } from "stream/promises"

/**
 * Penyimpanan video IPTV di disk server (bukan Minio). Di Docker, folder ini
 * adalah volume `signer-tv` sehingga file bertahan saat container dibuat ulang.
 * Kunci file = "<channelId>/<uuid>.<ext>" (sama dengan TvVideo.objectKey).
 */
export const TV_DIR = process.env.TV_STORAGE_DIR || path.join(process.cwd(), "private", "tv")

/**
 * Ruang bebas yang selalu disisakan agar disk server tidak sampai habis total.
 * Env TV_MIN_FREE_MB, default 2048 (2 GiB).
 */
function minFreeBytes(): number {
  const mb = parseInt(process.env.TV_MIN_FREE_MB || "2048", 10)
  return (Number.isFinite(mb) && mb >= 0 ? mb : 2048) * 1024 * 1024
}

export class StorageFullError extends Error {}

/** Path absolut sebuah kunci; menolak kunci yang keluar dari folder TV (path traversal). */
function resolveKey(key: string): string {
  const root = path.resolve(TV_DIR)
  const full = path.resolve(root, key)
  if (!full.startsWith(root + path.sep)) throw new Error("Kunci file tidak valid")
  return full
}

/** Pastikan disk punya ruang untuk `size` byte ditambah cadangan; lempar StorageFullError bila tidak. */
export async function assertFreeSpace(size: number): Promise<void> {
  await mkdir(TV_DIR, { recursive: true })
  let free: number
  try {
    const s = await statfs(TV_DIR)
    free = Number(s.bavail) * Number(s.bsize)
  } catch {
    return // platform tak mendukung statfs: lewati pengecekan, jangan blokir upload
  }
  if (free < size + minFreeBytes()) {
    throw new StorageFullError("Ruang penyimpanan server tidak cukup untuk video ini")
  }
}

/**
 * Simpan stream ke disk. Ditulis ke file `.part` dulu lalu di-rename, jadi
 * unggahan yang terputus tak pernah meninggalkan file setengah jadi yang tampak valid.
 */
export async function saveTvFile(key: string, stream: Readable, expectedSize: number): Promise<void> {
  const full = resolveKey(key)
  const tmp = `${full}.part`
  await mkdir(path.dirname(full), { recursive: true })
  try {
    await pipeline(stream, createWriteStream(tmp))
    const { size } = await stat(tmp)
    if (size !== expectedSize) throw new Error("Unggahan tidak lengkap")
    await rename(tmp, full)
  } catch (err) {
    await rm(tmp, { force: true })
    throw err
  }
}

/** Ukuran file di disk; null bila file tidak ada. */
export async function tvFileSize(key: string): Promise<number | null> {
  try {
    return (await stat(resolveKey(key))).size
  } catch {
    return null
  }
}

/** Stream byte start..end (inklusif) dari file. */
export function openTvRange(key: string, start: number, end: number): Readable {
  return createReadStream(resolveKey(key), { start, end })
}

/** Hapus satu file; kegagalan hanya dicatat. File yang memang sudah tak ada dianggap beres. */
export async function removeTvFile(key: string): Promise<void> {
  try {
    await rm(resolveKey(key), { force: true })
  } catch (err) {
    console.error(`[TV] Hapus file gagal ${key}:`, err instanceof Error ? err.message : err)
  }
}

/** Hapus seluruh folder sebuah saluran (setelah semua videonya dihapus). */
export async function removeTvChannelDir(channelId: string): Promise<void> {
  try {
    await rm(resolveKey(channelId), { recursive: true, force: true })
  } catch (err) {
    console.error(`[TV] Hapus folder saluran gagal ${channelId}:`, err instanceof Error ? err.message : err)
  }
}
