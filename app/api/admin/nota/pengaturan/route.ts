import { prisma } from "@/lib/prisma"
import { requireAdminRole } from "@/lib/security"
import { parsePengaturan } from "@/lib/nota/pengaturan"

const DEFAULTS = { namaUsaha: "", alamat: "", footer: "Terima kasih", logo: null as string | null }

/** Ambil pengaturan nota (nama usaha, alamat, footer, logo). */
export async function GET() {
  const session = await requireAdminRole(["SUPERADMIN", "ADMIN"])
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 })

  const row = await prisma.notaPengaturan.findUnique({ where: { id: "singleton" } })
  if (!row) return Response.json(DEFAULTS)
  return Response.json({ namaUsaha: row.namaUsaha, alamat: row.alamat, footer: row.footer, logo: row.logo })
}

/** Simpan pengaturan nota (satu baris singleton). logo: null = hapus logo. */
export async function PUT(request: Request) {
  const session = await requireAdminRole(["SUPERADMIN", "ADMIN"])
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: "Body tidak valid" }, { status: 400 })
  }
  const parsed = parsePengaturan(body)
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 })

  const data = { ...parsed.value, updatedBy: session.user?.email ?? null }
  const row = await prisma.notaPengaturan.upsert({
    where: { id: "singleton" },
    create: { id: "singleton", ...data },
    update: data,
  })
  return Response.json({ namaUsaha: row.namaUsaha, alamat: row.alamat, footer: row.footer, logo: row.logo })
}
