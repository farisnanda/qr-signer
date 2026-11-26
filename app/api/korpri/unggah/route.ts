import { randomUUID } from "crypto"
import sharp from "sharp"
import { sanitizePublicImage, type ProcessedImage } from "@/lib/korpri-image"
import { allowUpload, cleanText, clientIp, withImageSlot } from "@/lib/korpri-limit"
import { prisma } from "@/lib/prisma"
import { getKorpriSetting } from "@/lib/korpri"
import {
  KORPRI_KEGIATAN,
  KORPRI_PUBLIC_MAX_BYTES,
  KORPRI_PUBLIC_QUEUE_MAX,
  isWilayah,
} from "@/lib/korpri-shared"
import { KorpriStorageFullError, assertKorpriSpace, removeKorpriFiles, writeKorpriFile } from "@/lib/korpri-storage"

const THUMB_WIDTH = 900

/**
 * Kiriman foto dari publik (tanpa login). Body = berkas gambar mentah, satu per request.
 * Foto disanitasi (di-encode ulang, metadata dibuang), disimpan TIDAK tayang (menunggu = true),
 * dan baru tampil setelah panitia menyetujuinya di halaman admin.
 */
export async function POST(request: Request) {
  const setting = await getKorpriSetting()
  if (!setting.aktif) return Response.json({ error: "Halaman tidak aktif" }, { status: 404 })

  const q = new URL(request.url).searchParams
  const wilayah = q.get("wilayah")
  const kegiatan = q.get("kegiatan")
  if (!isWilayah(wilayah)) return Response.json({ error: "Pilih kabupaten" }, { status: 400 })
  if (!KORPRI_KEGIATAN.some((k) => k.id === kegiatan)) return Response.json({ error: "Pilih jenis kegiatan" }, { status: 400 })
  // Nama pengirim lewat header (bukan URL) agar tak tercatat di log akses proxy.
  const header = (name: string) => {
    try {
      return decodeURIComponent(request.headers.get(name) ?? "")
    } catch {
      return ""
    }
  }
  const judul = cleanText(header("x-judul"), 80) || "Kiriman peserta"
  const pengunggah = cleanText(header("x-nama"), 60) || null

  if (!allowUpload(clientIp(request))) {
    return Response.json({ error: "Terlalu banyak kiriman. Coba lagi beberapa menit lagi." }, { status: 429 })
  }

  const declared = parseInt(request.headers.get("content-length") || "", 10)
  if (!Number.isFinite(declared) || declared <= 0) return Response.json({ error: "Ukuran file tidak diketahui" }, { status: 411 })
  if (declared > KORPRI_PUBLIC_MAX_BYTES) {
    return Response.json({ error: `Foto terlalu besar (maks ${KORPRI_PUBLIC_MAX_BYTES / 1024 / 1024} MB)` }, { status: 413 })
  }

  const pending = await prisma.korpriFoto.count({ where: { menunggu: true } })
  if (pending >= KORPRI_PUBLIC_QUEUE_MAX) {
    return Response.json({ error: "Antrean verifikasi sedang penuh. Coba lagi nanti." }, { status: 503 })
  }

  const input = Buffer.from(await request.arrayBuffer())
  if (input.length !== declared) return Response.json({ error: "Unggahan tidak lengkap" }, { status: 400 })

  let file: ProcessedImage | null | "busy"
  try {
    file = await withImageSlot(() => sanitizePublicImage(input))
  } catch {
    return Response.json({ error: "Berkas bukan gambar yang valid" }, { status: 415 })
  }
  if (file === "busy") return Response.json({ error: "Server sedang sibuk. Coba lagi sebentar." }, { status: 503 })
  if (!file) return Response.json({ error: "Format tidak didukung. Gunakan JPG, PNG, atau WebP." }, { status: 415 })

  try {
    await assertKorpriSpace(file.buffer.length)
  } catch (err) {
    if (err instanceof KorpriStorageFullError) return Response.json({ error: "Penyimpanan penuh. Hubungi panitia." }, { status: 507 })
    return Response.json({ error: "Gagal memeriksa penyimpanan" }, { status: 500 })
  }

  const base = `${wilayah}/${randomUUID()}`
  const fileKey = `${base}.${file.ext}`
  const thumbKey = `${base}.thumb.webp`
  try {
    const thumb = await sharp(file.buffer).resize({ width: THUMB_WIDTH, withoutEnlargement: true }).webp({ quality: 70 }).toBuffer()
    await writeKorpriFile(thumbKey, thumb)
    await writeKorpriFile(fileKey, file.buffer)
    await prisma.korpriFoto.create({
      data: {
        wilayah,
        kegiatan: kegiatan as string,
        judul,
        fileKey,
        thumbKey,
        contentType: file.contentType,
        ukuran: file.buffer.length,
        lebar: file.lebar,
        tinggi: file.tinggi,
        aktif: false,
        sumber: "PUBLIK",
        pengunggah,
        menunggu: true,
      },
    })
    return Response.json({ ok: true })
  } catch (err) {
    console.error("[KORPRI] Simpan kiriman publik gagal:", err instanceof Error ? err.message : err)
    await removeKorpriFiles(fileKey, thumbKey)
    return Response.json({ error: "Gagal menyimpan foto. Coba lagi." }, { status: 500 })
  }
}
