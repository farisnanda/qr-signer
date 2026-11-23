import { randomUUID } from "crypto"
import { Readable } from "stream"
import { prisma } from "@/lib/prisma"
import { requireAdminRole } from "@/lib/security"
import { TV_ALLOWED_TYPES, TV_BUCKET, tvMaxUploadBytes } from "@/lib/tv"
import { removeFromMinio, uploadStreamToMinio } from "@/lib/minio"

/**
 * Upload satu video ke playlist saluran (admin). Body = berkas video mentah
 * (bukan multipart) supaya bisa dialirkan ke Minio tanpa ditampung di memori.
 * Judul dikirim di header x-judul (percent-encoded).
 */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminRole(["SUPERADMIN", "ADMIN"])
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  const channel = await prisma.tvChannel.findUnique({ where: { id }, select: { id: true } })
  if (!channel) return Response.json({ error: "Saluran tidak ditemukan" }, { status: 404 })

  const contentType = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase()
  const ext = TV_ALLOWED_TYPES[contentType]
  if (!ext) {
    return Response.json({ error: "Format tidak didukung. Gunakan MP4 atau WebM." }, { status: 415 })
  }

  const size = parseInt(request.headers.get("content-length") || "", 10)
  if (!Number.isFinite(size) || size <= 0) {
    return Response.json({ error: "Ukuran file tidak diketahui" }, { status: 411 })
  }
  const max = tvMaxUploadBytes()
  if (size > max) {
    return Response.json({ error: `File terlalu besar (maks ${Math.floor(max / 1024 / 1024)} MB)` }, { status: 413 })
  }
  if (!request.body) return Response.json({ error: "File kosong" }, { status: 400 })

  let judul = ""
  try {
    judul = decodeURIComponent(request.headers.get("x-judul") || "")
  } catch {
    judul = ""
  }
  judul = judul.trim().slice(0, 120) || "Video"

  const objectKey = `${id}/${randomUUID()}.${ext}`
  try {
    await uploadStreamToMinio(TV_BUCKET, objectKey, Readable.fromWeb(request.body as any), size, contentType)
  } catch (err: any) {
    return Response.json({ error: err?.message || "Upload gagal" }, { status: 502 })
  }

  try {
    const last = await prisma.tvVideo.aggregate({ where: { channelId: id }, _max: { urutan: true } })
    const video = await prisma.tvVideo.create({
      data: {
        channelId: id,
        judul,
        objectKey,
        contentType,
        ukuran: BigInt(size),
        urutan: (last._max.urutan ?? -1) + 1,
      },
    })
    // BigInt tidak bisa di-JSON-kan langsung.
    return Response.json({ ok: true, video: { ...video, ukuran: Number(video.ukuran) } })
  } catch {
    // Jangan tinggalkan file yatim kalau pencatatan DB gagal.
    await removeFromMinio(TV_BUCKET, objectKey)
    return Response.json({ error: "Gagal menyimpan data video" }, { status: 500 })
  }
}
