import { notFound } from "next/navigation"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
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
    <main className="min-h-screen bg-neutral-950 px-4 py-6 text-white sm:px-8 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <div className="mb-5 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <Link
              href="/tv"
              className="mb-2 inline-flex items-center gap-1 text-sm text-white/50 transition hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden />
              Semua saluran
            </Link>
            <h1 className="truncate text-2xl font-bold tracking-tight">{channel.nama}</h1>
          </div>
          <p className="shrink-0 text-xs text-white/40">BKD Provinsi Jawa Timur</p>
        </div>
        <TvPlayer slug={channel.slug} nama={channel.nama} initial={channel.videos} />
      </div>
    </main>
  )
}
