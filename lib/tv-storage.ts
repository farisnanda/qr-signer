import { randomUUID } from "crypto"
import { createReadStream } from "fs"
import { appendFile, mkdir, readFile, readdir, rename, rm, stat, statfs, truncate, writeFile } from "fs/promises"
import path from "path"
import { Readable } from "stream"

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

/* ---------- Unggah per potongan (resumable) ---------- */

export type TvUploadMeta = { channelId: string; judul: string; contentType: string; ext: string; size: number }

const INCOMING = ".incoming"
const INCOMING_MAX_AGE_MS = 24 * 60 * 60 * 1000
const UPLOAD_ID = /^[0-9a-f-]{36}$/

function incomingPaths(uploadId: string) {
  if (!UPLOAD_ID.test(uploadId)) throw new Error("ID unggahan tidak valid")
  return { part: resolveKey(`${INCOMING}/${uploadId}.part`), meta: resolveKey(`${INCOMING}/${uploadId}.json`) }
}

/** Hapus unggahan terbengkalai (>24 jam) agar disk tak terisi sisa upload yang ditinggalkan. */
async function cleanStaleIncoming(): Promise<void> {
  const dir = resolveKey(INCOMING)
  let names: string[]
  try {
    names = await readdir(dir)
  } catch {
    return
  }
  const now = Date.now()
  for (const name of names) {
    try {
      const p = path.join(dir, name)
      if (now - (await stat(p)).mtimeMs > INCOMING_MAX_AGE_MS) await rm(p, { force: true })
    } catch {
      // abaikan; dicoba lagi di unggahan berikutnya
    }
  }
}

export async function startTvUpload(meta: TvUploadMeta): Promise<string> {
  await cleanStaleIncoming()
  const uploadId = randomUUID()
  const { part, meta: metaPath } = incomingPaths(uploadId)
  await mkdir(path.dirname(part), { recursive: true })
  await writeFile(part, "")
  await writeFile(metaPath, JSON.stringify(meta))
  return uploadId
}

/** Metadata + byte yang sudah diterima; null bila unggahan tidak ada. */
export async function tvUploadState(uploadId: string): Promise<{ meta: TvUploadMeta; received: number } | null> {
  try {
    const { part, meta } = incomingPaths(uploadId)
    return { meta: JSON.parse(await readFile(meta, "utf8")) as TvUploadMeta, received: (await stat(part)).size }
  } catch {
    return null
  }
}

/** Tambahkan satu potongan di `offset`; bila gagal di tengah, file dipotong kembali ke `offset`. */
export async function appendTvChunk(uploadId: string, offset: number, chunk: Buffer): Promise<void> {
  const { part } = incomingPaths(uploadId)
  try {
    await appendFile(part, chunk)
  } catch (err) {
    await truncate(part, offset).catch(() => {})
    throw err
  }
}

/** Pindahkan unggahan lengkap ke tempat akhir (kunci "<channelId>/<uuid>.<ext>"). */
export async function finishTvUpload(uploadId: string, key: string): Promise<void> {
  const { part, meta } = incomingPaths(uploadId)
  const full = resolveKey(key)
  await mkdir(path.dirname(full), { recursive: true })
  await rename(part, full)
  await rm(meta, { force: true })
}

export async function abortTvUpload(uploadId: string): Promise<void> {
  const { part, meta } = incomingPaths(uploadId)
  await rm(part, { force: true })
  await rm(meta, { force: true })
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
