import { redirect } from "next/navigation"
import { requireAdminRole } from "@/lib/security"
import { PEMBERHENTIAN_ROLES } from "@/lib/pemberhentian"
import { PemberhentianClient } from "@/components/pemberhentian/pemberhentian-client"

export const dynamic = "force-dynamic"

export default async function PemberhentianPage() {
  const session = await requireAdminRole(PEMBERHENTIAN_ROLES)
  if (!session) redirect("/admin")

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Cetak SK Pemberhentian</h1>
        <p className="mt-1 text-sm text-slate-600">
          Unggah Excel BUP PPPK Paruh Waktu, pilih pegawai, lalu unduh SK dalam bentuk PDF.
        </p>
      </div>
      <PemberhentianClient />
    </div>
  )
}
