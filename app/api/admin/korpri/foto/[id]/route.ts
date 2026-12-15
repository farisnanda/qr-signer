import { prisma } from "@/lib/prisma"
import { requireAdminRole } from "@/lib/security"
import { isKegiatan, isWilayah } from "@/lib/korpri"
import { removeKorpriFiles } from "@/lib/korpri-storage"

type Ctx = { params: Promise<{ id: string }> }

/** Ubah metadata foto: aktif, judul, wilayah, kegiatan (admin). */
export async function PATCH(request: Request, { params }: Ctx) {
  if (!(await requireAdminRole(["SUPERADMIN", "ADMIN"]))) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return Response.json({ error: "Data tidak valid" }, { status: 400 })

  const data: { aktif?: boolean; menunggu?: boolean; judul?: string; wilayah?: string; kegiatan?: string } = {}
  if (typeof body.aktif === "boolean") {
    data.aktif = body.aktif
    if (body.aktif) data.menunggu = false // menayangkan = menyetujui kiriman publik
  }
  if (typeof body.judul === "string" && body.judul.trim()) data.judul = body.judul.trim().slice(0, 120)
  if (body.wilayah !== undefined) {
    if (!isWilayah(body.wilayah)) return Response.json({ error: "Wilayah tidak valid" }, { status: 400 })
    data.wilayah = body.wilayah
  }
  if (body.kegiatan !== undefined) {
    if (!isKegiatan(body.kegiatan)) return Response.json({ error: "Jenis kegiatan tidak valid" }, { status: 400 })
    data.kegiatan = body.kegiatan as string
  }

  try {
    await prisma.korpriFoto.update({ where: { id }, data })
  } catch {
    return Response.json({ error: "Foto tidak ditemukan" }, { status: 404 })
  }
  return Response.json({ ok: true })
}

export async function DELETE(_request: Request, { params }: Ctx) {
  if (!(await requireAdminRole(["SUPERADMIN", "ADMIN"]))) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const foto = await prisma.korpriFoto.findUnique({ where: { id }, select: { fileKey: true, thumbKey: true } })
  if (!foto) return Response.json({ error: "Foto tidak ditemukan" }, { status: 404 })
  await prisma.korpriFoto.delete({ where: { id } })
  await removeKorpriFiles(foto.fileKey, foto.thumbKey)
  return Response.json({ ok: true })
}
