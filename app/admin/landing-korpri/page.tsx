import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { requireAdminRole } from "@/lib/security"
import { getKorpriSetting } from "@/lib/korpri"
import { KorpriManager } from "@/components/korpri/korpri-manager"

export const dynamic = "force-dynamic"

export default async function AdminKorpriPage() {
  const session = await requireAdminRole(["SUPERADMIN", "ADMIN"])
  if (!session) redirect("/admin")

  const [setting, fotos] = await Promise.all([
    getKorpriSetting(),
    prisma.korpriFoto.findMany({
      orderBy: { createdAt: "desc" },
      select: { id: true, wilayah: true, kegiatan: true, judul: true, aktif: true, ukuran: true, menunggu: true, pengunggah: true },
    }),
  ])

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Landing HUT KORPRI ke-55</h1>
        <p className="mt-1 text-sm text-slate-600">
          Atur alamat halaman publik, lalu unggah foto dokumentasi per kabupaten dan jenis kegiatan.
        </p>
      </div>
      <KorpriManager setting={setting} fotos={fotos} />
    </div>
  )
}
