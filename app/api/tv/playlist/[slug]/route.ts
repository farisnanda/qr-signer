import { prisma } from "@/lib/prisma"

/** Playlist publik sebuah saluran: hanya saluran & video yang aktif, berurutan. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params

  const channel = await prisma.tvChannel.findFirst({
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
  if (!channel) return Response.json({ error: "Saluran tidak ditemukan" }, { status: 404 })

  return Response.json(channel, { headers: { "Cache-Control": "no-store" } })
}
