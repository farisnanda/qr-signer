import { prisma } from "@/lib/prisma"
import { requireAdminRole } from "@/lib/security"
import { TV_BUCKET } from "@/lib/tv"
import { removeFromMinio } from "@/lib/minio"

type Ctx = { params: Promise<{ id: string }> }

/** Ubah judul / aktif, atau geser urutan (direction: "up" | "down") sebuah video. */
export async function PATCH(request: Request, { params }: Ctx) {
  const session = await requireAdminRole(["SUPERADMIN", "ADMIN"])
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  const body = await request.json().catch(() => ({}))

  const video = await prisma.tvVideo.findUnique({ where: { id }, select: { id: true, channelId: true } })
  if (!video) return Response.json({ error: "Video tidak ditemukan" }, { status: 404 })

  if (body.direction === "up" || body.direction === "down") {
    // Nomori ulang seluruh playlist lalu tukar dua posisi; tahan terhadap urutan ganda.
    const all = await prisma.tvVideo.findMany({
      where: { channelId: video.channelId },
      orderBy: [{ urutan: "asc" }, { createdAt: "asc" }],
      select: { id: true },
    })
    const from = all.findIndex((v) => v.id === id)
    const to = body.direction === "up" ? from - 1 : from + 1
    if (to >= 0 && to < all.length) {
      ;[all[from], all[to]] = [all[to], all[from]]
    }
    await prisma.$transaction(
      all.map((v, i) => prisma.tvVideo.update({ where: { id: v.id }, data: { urutan: i } }))
    )
    return Response.json({ ok: true })
  }

  const data: { aktif?: boolean; judul?: string } = {}
  if (typeof body.aktif === "boolean") data.aktif = body.aktif
  if (typeof body.judul === "string") {
    const judul = body.judul.trim()
    if (!judul || judul.length > 120) {
      return Response.json({ error: "Judul wajib diisi (maks 120 karakter)" }, { status: 400 })
    }
    data.judul = judul
  }
  if (Object.keys(data).length === 0) {
    return Response.json({ error: "Tidak ada perubahan" }, { status: 400 })
  }

  await prisma.tvVideo.update({ where: { id }, data })
  return Response.json({ ok: true })
}

/** Hapus video dari playlist beserta file-nya di Minio. */
export async function DELETE(_request: Request, { params }: Ctx) {
  const session = await requireAdminRole(["SUPERADMIN", "ADMIN"])
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  const video = await prisma.tvVideo.findUnique({ where: { id }, select: { objectKey: true } })
  if (!video) return Response.json({ error: "Video tidak ditemukan" }, { status: 404 })

  await prisma.tvVideo.delete({ where: { id } })
  await removeFromMinio(TV_BUCKET, video.objectKey)
  return Response.json({ ok: true })
}
