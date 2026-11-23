import { prisma } from "@/lib/prisma"
import { requireAdminRole } from "@/lib/security"
import { uniqueChannelSlug } from "@/lib/tv"

/** Buat saluran TV baru (admin). Slug dibuat otomatis dari nama. */
export async function POST(request: Request) {
  const session = await requireAdminRole(["SUPERADMIN", "ADMIN"])
  if (!session?.user?.email) return Response.json({ error: "Unauthorized" }, { status: 401 })

  const body = await request.json().catch(() => ({}))
  const nama = String(body.nama || "").trim()
  if (!nama || nama.length > 60) {
    return Response.json({ error: "Nama saluran wajib diisi (maks 60 karakter)" }, { status: 400 })
  }

  const channel = await prisma.tvChannel.create({
    data: { nama, slug: await uniqueChannelSlug(nama), createdBy: session.user.email },
  })
  return Response.json({ ok: true, channel })
}
