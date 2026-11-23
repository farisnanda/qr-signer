import { prisma } from "@/lib/prisma"
import { requireAdminRole } from "@/lib/security"
import { TV_ALLOWED_TYPES, TV_CHUNK_BYTES, tvMaxUploadBytes } from "@/lib/tv"
import { StorageFullError, assertFreeSpace, startTvUpload } from "@/lib/tv-storage"

/**
 * Mulai unggahan video per potongan (admin). Body JSON: { judul, contentType, size }.
 * Klien lalu mengirim potongan ke PUT /api/admin/tv/uploads/[uploadId]?offset=N.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminRole(["SUPERADMIN", "ADMIN"])
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  const channel = await prisma.tvChannel.findUnique({ where: { id }, select: { id: true } })
  if (!channel) return Response.json({ error: "Saluran tidak ditemukan" }, { status: 404 })

  const body = (await request.json().catch(() => null)) as { judul?: unknown; contentType?: unknown; size?: unknown } | null
  const contentType = typeof body?.contentType === "string" ? body.contentType.toLowerCase() : ""
  const ext = TV_ALLOWED_TYPES[contentType]
  if (!ext) return Response.json({ error: "Format tidak didukung. Gunakan MP4 atau WebM." }, { status: 415 })

  const size = typeof body?.size === "number" ? body.size : NaN
  if (!Number.isSafeInteger(size) || size <= 0) return Response.json({ error: "Ukuran file tidak valid" }, { status: 400 })
  const max = tvMaxUploadBytes()
  if (size > max) {
    return Response.json({ error: `File terlalu besar (maks ${Math.floor(max / 1024 / 1024)} MB)` }, { status: 413 })
  }

  try {
    await assertFreeSpace(size)
  } catch (err) {
    if (err instanceof StorageFullError) return Response.json({ error: err.message }, { status: 507 })
    return Response.json({ error: "Gagal memeriksa penyimpanan" }, { status: 500 })
  }

  const judul = (typeof body?.judul === "string" ? body.judul.trim().slice(0, 120) : "") || "Video"
  const uploadId = await startTvUpload({ channelId: id, judul, contentType, ext, size })
  return Response.json({ uploadId, chunkSize: TV_CHUNK_BYTES })
}
