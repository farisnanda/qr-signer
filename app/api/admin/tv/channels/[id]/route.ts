import { prisma } from "@/lib/prisma"
import { requireAdminRole } from "@/lib/security"
import { TV_BUCKET } from "@/lib/tv"
import { removeFromMinio } from "@/lib/minio"

type Ctx = { params: Promise<{ id: string }> }

/** Ubah nama / aktif saluran (admin). Slug tidak berubah agar link publik tetap valid. */
export async function PATCH(request: Request, { params }: Ctx) {
  const session = await requireAdminRole(["SUPERADMIN", "ADMIN"])
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  const body = await request.json().catch(() => ({}))
  const data: { aktif?: boolean; nama?: string } = {}

  if (typeof body.aktif === "boolean") data.aktif = body.aktif
  if (typeof body.nama === "string") {
    const nama = body.nama.trim()
    if (!nama || nama.length > 60) {
      return Response.json({ error: "Nama saluran wajib diisi (maks 60 karakter)" }, { status: 400 })
    }
    data.nama = nama
  }
  if (Object.keys(data).length === 0) {
    return Response.json({ error: "Tidak ada perubahan" }, { status: 400 })
  }

  try {
    await prisma.tvChannel.update({ where: { id }, data })
  } catch {
    return Response.json({ error: "Saluran tidak ditemukan" }, { status: 404 })
  }
  return Response.json({ ok: true })
}

/** Hapus saluran beserta seluruh videonya (DB cascade + file di Minio). */
export async function DELETE(_request: Request, { params }: Ctx) {
  const session = await requireAdminRole(["SUPERADMIN", "ADMIN"])
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  const videos = await prisma.tvVideo.findMany({ where: { channelId: id }, select: { objectKey: true } })

  try {
    await prisma.tvChannel.delete({ where: { id } })
  } catch {
    return Response.json({ error: "Saluran tidak ditemukan" }, { status: 404 })
  }

  // Baris DB sudah hilang; file yatim di Minio dibersihkan sebisanya.
  await Promise.all(videos.map((v) => removeFromMinio(TV_BUCKET, v.objectKey)))
  return Response.json({ ok: true })
}
