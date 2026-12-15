import { prisma } from "@/lib/prisma"
import { requireAdminRole } from "@/lib/security"
import { cleanUrl, validateSlug } from "@/lib/korpri"

/** Simpan prefix URL landing HUT KORPRI, status tayang, dan tautan album (admin). */
export async function PUT(request: Request) {
  const session = await requireAdminRole(["SUPERADMIN", "ADMIN"])
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 })

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return Response.json({ error: "Data tidak valid" }, { status: 400 })

  const slug = validateSlug(typeof body.slug === "string" ? body.slug : "")
  if (!slug.ok) return Response.json({ error: slug.error }, { status: 400 })

  const albumMadiun = cleanUrl(body.albumMadiun)
  const albumPacitan = cleanUrl(body.albumPacitan)
  const albumTrenggalek = cleanUrl(body.albumTrenggalek)
  if (albumMadiun === "invalid" || albumPacitan === "invalid" || albumTrenggalek === "invalid") {
    return Response.json({ error: "Tautan album harus berupa alamat http(s) yang valid." }, { status: 400 })
  }

  const data = {
    slug: slug.slug,
    aktif: body.aktif !== false,
    albumMadiun,
    albumPacitan,
    albumTrenggalek,
    updatedBy: (session.user as { email?: string | null }).email ?? null,
  }
  await prisma.korpriSetting.upsert({ where: { id: "singleton" }, create: { id: "singleton", ...data }, update: data })
  return Response.json({ ok: true, slug: slug.slug })
}
