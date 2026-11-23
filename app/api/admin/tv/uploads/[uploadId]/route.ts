import { randomUUID } from "crypto"
import { prisma } from "@/lib/prisma"
import { requireAdminRole } from "@/lib/security"
import { TV_CHUNK_BYTES } from "@/lib/tv"
import { abortTvUpload, appendTvChunk, finishTvUpload, removeTvFile, tvUploadState } from "@/lib/tv-storage"

type Ctx = { params: Promise<{ uploadId: string }> }

/** Kirim satu potongan. `offset` harus sama dengan byte yang sudah diterima server. */
export async function PUT(request: Request, { params }: Ctx) {
  if (!(await requireAdminRole(["SUPERADMIN", "ADMIN"]))) return Response.json({ error: "Unauthorized" }, { status: 401 })

  const { uploadId } = await params
  const state = await tvUploadState(uploadId)
  if (!state) return Response.json({ error: "Unggahan tidak ditemukan atau kedaluwarsa" }, { status: 404 })

  const offset = Number(new URL(request.url).searchParams.get("offset"))
  if (!Number.isSafeInteger(offset) || offset < 0) return Response.json({ error: "Offset tidak valid" }, { status: 400 })
  // Klien yang tertinggal/bertabrakan diberi tahu posisi sebenarnya agar bisa melanjutkan.
  if (offset !== state.received) return Response.json({ error: "Offset tidak cocok", received: state.received }, { status: 409 })

  const declared = parseInt(request.headers.get("content-length") || "", 10)
  if (!Number.isFinite(declared) || declared <= 0 || declared > TV_CHUNK_BYTES * 2) {
    return Response.json({ error: "Ukuran potongan tidak valid" }, { status: 400 })
  }
  if (offset + declared > state.meta.size) return Response.json({ error: "Potongan melebihi ukuran file" }, { status: 400 })

  const chunk = Buffer.from(await request.arrayBuffer())
  if (chunk.length !== declared) return Response.json({ error: "Potongan tidak lengkap" }, { status: 400 })

  try {
    await appendTvChunk(uploadId, offset, chunk)
  } catch (err) {
    console.error("[TV] Simpan potongan gagal:", err instanceof Error ? err.message : err)
    return Response.json({ error: "Gagal menyimpan potongan. Coba lagi." }, { status: 500 })
  }
  return Response.json({ received: offset + chunk.length })
}

/** Status unggahan (byte diterima), untuk melanjutkan setelah gangguan. */
export async function GET(_request: Request, { params }: Ctx) {
  if (!(await requireAdminRole(["SUPERADMIN", "ADMIN"]))) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const state = await tvUploadState((await params).uploadId)
  if (!state) return Response.json({ error: "Unggahan tidak ditemukan atau kedaluwarsa" }, { status: 404 })
  return Response.json({ received: state.received, size: state.meta.size })
}

/** Selesaikan: semua byte harus sudah diterima; baru dibuat baris video di DB. */
export async function POST(_request: Request, { params }: Ctx) {
  if (!(await requireAdminRole(["SUPERADMIN", "ADMIN"]))) return Response.json({ error: "Unauthorized" }, { status: 401 })

  const { uploadId } = await params
  const state = await tvUploadState(uploadId)
  if (!state) return Response.json({ error: "Unggahan tidak ditemukan atau kedaluwarsa" }, { status: 404 })
  if (state.received !== state.meta.size) {
    return Response.json({ error: "Unggahan belum lengkap", received: state.received }, { status: 409 })
  }

  const { meta } = state
  const channel = await prisma.tvChannel.findUnique({ where: { id: meta.channelId }, select: { id: true } })
  if (!channel) {
    await abortTvUpload(uploadId)
    return Response.json({ error: "Saluran tidak ditemukan" }, { status: 404 })
  }

  const objectKey = `${meta.channelId}/${randomUUID()}.${meta.ext}`
  try {
    await finishTvUpload(uploadId, objectKey)
  } catch (err) {
    console.error("[TV] Finalisasi unggahan gagal:", err instanceof Error ? err.message : err)
    return Response.json({ error: "Gagal menyimpan video. Coba unggah ulang." }, { status: 500 })
  }

  try {
    const last = await prisma.tvVideo.aggregate({ where: { channelId: meta.channelId }, _max: { urutan: true } })
    const video = await prisma.tvVideo.create({
      data: {
        channelId: meta.channelId,
        judul: meta.judul,
        objectKey,
        contentType: meta.contentType,
        ukuran: BigInt(meta.size),
        urutan: (last._max.urutan ?? -1) + 1,
      },
    })
    // BigInt tidak bisa di-JSON-kan langsung.
    return Response.json({ ok: true, video: { ...video, ukuran: Number(video.ukuran) } })
  } catch {
    await removeTvFile(objectKey) // jangan tinggalkan file yatim
    return Response.json({ error: "Gagal menyimpan data video" }, { status: 500 })
  }
}

/** Batalkan unggahan dan buang potongan yang sudah masuk. */
export async function DELETE(_request: Request, { params }: Ctx) {
  if (!(await requireAdminRole(["SUPERADMIN", "ADMIN"]))) return Response.json({ error: "Unauthorized" }, { status: 401 })
  await abortTvUpload((await params).uploadId)
  return Response.json({ ok: true })
}
