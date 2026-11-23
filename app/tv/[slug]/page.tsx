import { notFound } from "next/navigation"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { TvPlayer } from "@/components/tv/tv-player"

export const dynamic = "force-dynamic"

async function getChannel(slug: string) {
  return prisma.tvChannel.findFirst({
    where: { slug, aktif: true },
    select: {
      slug: true,
      nama: true,
      videos: {
        where: { aktif: true },
        orderBy: [{ urutan: "asc" }, { createdAt: "asc" }],
        select: { id: true, judul: true },
      },
    },
  })
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const channel = await getChannel(slug)
  return { title: channel ? `${channel.nama} — TV BKD Jatim` : "Saluran tidak ditemukan" }
}

export default async function TvChannelPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const channel = await getChannel(slug)
  if (!channel) notFound()

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-8 sm:pt-8">
      <nav className="tv-rise flex items-center justify-between gap-4">
        <Link
          href="/tv"
          className="group inline-flex items-center gap-2 rounded-full py-1 pr-3 text-sm text-[var(--tv-text-2)] transition hover:text-[var(--tv-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--tv-accent)]"
        >
          <ArrowLeft className="h-4 w-4 transition group-hover:-translate-x-0.5 motion-reduce:transition-none" aria-hidden />
          Semua saluran
        </Link>
        <p className="tv-overline hidden sm:block">BKD Provinsi Jawa Timur</p>
      </nav>

      <h1
        className="tv-display tv-rise mb-6 mt-6 text-[clamp(2rem,5vw,3.75rem)] sm:mb-8 sm:mt-8"
        style={{ "--d": "80ms" } as React.CSSProperties}
      >
        {channel.nama}
      </h1>

      <div className="tv-rise" style={{ "--d": "160ms" } as React.CSSProperties}>
        <TvPlayer slug={channel.slug} nama={channel.nama} initial={channel.videos} />
      </div>
    </main>
  )
}
