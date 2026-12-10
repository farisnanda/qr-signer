import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { requireAdminRole } from "@/lib/security"
import { NotaBuilder } from "@/components/nota/nota-builder"

export const dynamic = "force-dynamic"

export default async function AdminNotaPage() {
  const session = await requireAdminRole(["SUPERADMIN", "ADMIN"])
  if (!session) redirect("/admin")

  const row = await prisma.notaPengaturan.findUnique({ where: { id: "singleton" } })
  const initial = row
    ? { namaUsaha: row.namaUsaha, alamat: row.alamat, footer: row.footer, logo: row.logo }
    : { namaUsaha: "", alamat: "", footer: "Terima kasih", logo: null }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Nota</h1>
        <p className="mt-1 text-sm text-slate-600">
          Susun nota, lihat pratinjau, lalu cetak ke printer thermal 58 mm.
        </p>
      </div>
      <NotaBuilder initial={initial} />
    </div>
  )
}
