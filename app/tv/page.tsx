import Link from "next/link"
import { Play, Tv } from "lucide-react"
import { prisma } from "@/lib/prisma"

export const dynamic = "force-dynamic"
export const metadata = { title: "TV BKD Jatim" }

export default async function TvIndexPage() {
  // Hanya saluran aktif yang punya minimal satu video aktif, agar tak ada jalan buntu.
  const channels = await prisma.tvChannel.findMany({
    where: { aktif: true, videos: { some: { aktif: true } } },
    orderBy: { createdAt: "asc" },
    select: { slug: true, nama: true, _count: { select: { videos: { where: { aktif: true } } } } },
  })

  return (
    <main className="min-h-screen bg-neutral-950 px-4 py-10 text-white sm:px-8 sm:py-14">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs uppercase tracking-wider text-white/40">BKD Provinsi Jawa Timur</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">TV BKD Jatim</h1>
        <p className="mt-2 text-white/60">Pilih saluran untuk mulai menonton. Video diputar berurutan dan berulang.</p>

        {channels.length === 0 ? (
          <div className="mt-10 flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] py-16 text-center">
            <Tv className="h-10 w-10 text-white/40" aria-hidden />
            <p className="font-medium text-white/80">Belum ada saluran yang tayang</p>
          </div>
        ) : (
          <ul className="mt-8 grid gap-3 sm:grid-cols-2">
            {channels.map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/tv/${c.slug}`}
                  className="group flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-5 transition hover:border-white/25 hover:bg-white/[0.08] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <div className="min-w-0">
                    <p className="truncate text-lg font-semibold">{c.nama}</p>
                    <p className="mt-1 text-sm text-white/50">{c._count.videos} video</p>
                  </div>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-neutral-950 transition group-hover:scale-105">
                    <Play className="h-4 w-4 translate-x-px" aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  )
}
