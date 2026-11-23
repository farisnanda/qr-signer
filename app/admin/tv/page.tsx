import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { requireAdminRole } from "@/lib/security"
import { tvMaxUploadBytes } from "@/lib/tv"
import { TvManager } from "@/components/tv/tv-manager"

export const dynamic = "force-dynamic"

export default async function AdminTvPage() {
  const session = await requireAdminRole(["SUPERADMIN", "ADMIN"])
  if (!session) redirect("/admin")

  const channels = await prisma.tvChannel.findMany({
    orderBy: { createdAt: "asc" },
    include: { videos: { orderBy: [{ urutan: "asc" }, { createdAt: "asc" }] } },
  })

  const data = channels.map((c) => ({
    id: c.id,
    slug: c.slug,
    nama: c.nama,
    aktif: c.aktif,
    videos: c.videos.map((v) => ({ id: v.id, judul: v.judul, ukuran: Number(v.ukuran), aktif: v.aktif })),
  }))

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">IPTV</h1>
        <p className="mt-1 text-sm text-slate-600">
          Atur saluran dan playlist video yang tayang publik di <span className="font-mono">/tv</span>. Video diputar
          berurutan dan berulang; perubahan tayang otomatis di akhir putaran.
        </p>
      </div>
      <TvManager channels={data} maxMb={Math.floor(tvMaxUploadBytes() / 1024 / 1024)} />
    </div>
  )
}
