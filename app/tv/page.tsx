import { Tv } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { ChannelCard } from "@/components/tv/channel-card"

export const dynamic = "force-dynamic"
export const metadata = { title: "TV BKD Jatim" }

export default async function TvIndexPage() {
  // Hanya saluran aktif yang punya minimal satu video aktif, agar tak ada jalan buntu.
  const channels = await prisma.tvChannel.findMany({
    where: { aktif: true, videos: { some: { aktif: true } } },
    orderBy: { createdAt: "asc" },
    select: {
      slug: true,
      nama: true,
      _count: { select: { videos: { where: { aktif: true } } } },
      // Video pertama dipakai sebagai latar kartu.
      videos: { where: { aktif: true }, orderBy: [{ urutan: "asc" }, { createdAt: "asc" }], take: 1, select: { id: true } },
    },
  })

  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-20 pt-10 sm:px-8 sm:pt-16">
      <header className="max-w-3xl">
        <p className="tv-overline tv-rise">BKD Provinsi Jawa Timur</p>
        <h1 className="tv-display tv-rise mt-4 text-[clamp(3rem,9vw,6.5rem)]" style={{ "--d": "80ms" } as React.CSSProperties}>
          TV BKD <span className="text-[var(--tv-accent)]">Jatim</span>
        </h1>
        <p
          className="tv-rise mt-6 max-w-xl text-pretty text-lg leading-relaxed text-[var(--tv-text-2)]"
          style={{ "--d": "160ms" } as React.CSSProperties}
        >
          Siaran internal BKD. Pilih saluran, videonya diputar berurutan dan berulang tanpa henti.
        </p>
      </header>

      {channels.length === 0 ? (
        <div
          className="tv-rise mt-14 flex flex-col items-center gap-4 rounded-3xl border border-[var(--tv-border)] bg-[var(--tv-surface)] px-6 py-20 text-center"
          style={{ "--d": "240ms" } as React.CSSProperties}
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--tv-accent-soft)] text-[var(--tv-accent)]">
            <Tv className="h-6 w-6" aria-hidden />
          </span>
          <div>
            <p className="text-lg font-semibold tracking-tight">Belum ada saluran yang tayang</p>
            <p className="mt-1 text-sm text-[var(--tv-text-2)]">Silakan kembali beberapa saat lagi.</p>
          </div>
        </div>
      ) : (
        <ul className="mt-14 grid gap-4 sm:grid-cols-2">
          {channels.map((c, i) => (
            <li
              key={c.slug}
              className={`tv-rise ${i === 0 ? "sm:col-span-2" : ""}`}
              style={{ "--d": `${240 + i * 70}ms` } as React.CSSProperties}
            >
              <ChannelCard
                slug={c.slug}
                nama={c.nama}
                count={c._count.videos}
                posterId={c.videos[0]?.id ?? null}
                number={i + 1}
                featured={i === 0}
              />
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
