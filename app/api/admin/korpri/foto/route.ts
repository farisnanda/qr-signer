import { randomUUID } from "crypto"
import sharp from "sharp"
import { normalizeImage, type ProcessedImage } from "@/lib/korpri-image"
import { prisma } from "@/lib/prisma"
import { requireAdminRole } from "@/lib/security"
import { KORPRI_FOTO, KORPRI_MAX_PHOTO_BYTES, isKegiatan, isWilayah } from "@/lib/korpri"
import { KorpriStorageFullError, assertKorpriSpace, removeKorpriFiles, writeKorpriFile } from "@/lib/korpri-storage"

const THUMB_WIDTH = 900
const THUMB_MAX_BYTES = 150 * 1024

/** Thumbnail WebP; kualitas diturunkan bertahap sampai di bawah 150 KB. */
async function makeThumb(input: Buffer): Promise<Buffer> {
  let out: Buffer<ArrayBufferLike> = Buffer.alloc(0)
  for (const quality of [74, 62, 50, 40]) {
    out = await sharp(input).rotate().resize({ width: THUMB_WIDTH, withoutEnlargement: true }).webp({ quality }).toBuffer()
    if (out.length <= THUMB_MAX_BYTES) break
  }
  return out
}

/**
 * Unggah SATU foto galeri (admin). Body = berkas gambar mentah; klien mengirim
 * foto satu per satu sehingga bulk upload tak menumpuk dalam satu request besar.
 * Query: wilayah, kegiatan, judul. File asli disimpan tanpa diubah.
 */
export async function PUT(request: Request) {
  const session = await requireAdminRole(["SUPERADMIN", "ADMIN"])
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 })

  const q = new URL(request.url).searchParams
  const wilayah = q.get("wilayah")
  const kegiatan = q.get("kegiatan") ?? KORPRI_FOTO
  if (!isWilayah(wilayah)) return Response.json({ error: "Wilayah tidak valid" }, { status: 400 })
  if (!isKegiatan(kegiatan)) return Response.json({ error: "Jenis berkas tidak valid" }, { status: 400 })
  const judul = (q.get("judul") || "").trim().slice(0, 120) || "Dokumentasi"

  const declared = parseInt(request.headers.get("content-length") || "", 10)
  if (!Number.isFinite(declared) || declared <= 0) return Response.json({ error: "Ukuran file tidak diketahui" }, { status: 411 })
  if (declared > KORPRI_MAX_PHOTO_BYTES) {
    return Response.json({ error: `Foto terlalu besar (maks ${KORPRI_MAX_PHOTO_BYTES / 1024 / 1024} MB)` }, { status: 413 })
  }

  const input = Buffer.from(await request.arrayBuffer())
  if (input.length !== declared) return Response.json({ error: "Unggahan tidak lengkap" }, { status: 400 })

  // Jenis file ditentukan dari isinya, bukan dari header yang bisa dipalsukan. SVG dirender jadi WebP.
  let file: ProcessedImage | null
  try {
    file = await normalizeImage(input)
  } catch {
    return Response.json({ error: "Berkas bukan gambar yang valid" }, { status: 415 })
  }
  if (!file) return Response.json({ error: "Format tidak didukung. Gunakan JPG, PNG, WebP, atau SVG." }, { status: 415 })

  try {
    await assertKorpriSpace(file.buffer.length)
  } catch (err) {
    if (err instanceof KorpriStorageFullError) return Response.json({ error: err.message }, { status: 507 })
    return Response.json({ error: "Gagal memeriksa penyimpanan" }, { status: 500 })
  }

  const base = `${wilayah}/${randomUUID()}`
  const fileKey = `${base}.${file.ext}`
  const thumbKey = `${base}.thumb.webp`
  try {
    await writeKorpriFile(thumbKey, await makeThumb(file.buffer))
    await writeKorpriFile(fileKey, file.buffer)
    const foto = await prisma.korpriFoto.create({
      data: { wilayah, kegiatan, judul, fileKey, thumbKey, contentType: file.contentType, ukuran: file.buffer.length, lebar: file.lebar, tinggi: file.tinggi },
    })
    return Response.json({ ok: true, id: foto.id })
  } catch (err) {
    console.error("[KORPRI] Simpan foto gagal:", err instanceof Error ? err.message : err)
    await removeKorpriFiles(fileKey, thumbKey) // jangan tinggalkan file yatim
    return Response.json({ error: "Gagal menyimpan foto. Coba lagi." }, { status: 500 })
  }
}
