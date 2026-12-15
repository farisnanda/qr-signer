import { Readable } from "stream"
import { prisma } from "@/lib/prisma"
import { parseRange } from "@/lib/tv"
import { openTvRange, tvFileSize } from "@/lib/tv-storage"

/**
 * Stream video publik dengan dukungan HTTP Range (wajib agar <video> bisa
 * seek dan mulai putar tanpa mengunduh seluruh file). Hanya video aktif di
 * saluran aktif yang bisa diakses.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  const video = await prisma.tvVideo.findFirst({
    where: { id, aktif: true, channel: { aktif: true } },
    select: { objectKey: true, contentType: true },
  })
  if (!video) return new Response("Tidak ditemukan", { status: 404 })

  // Ukuran diambil dari file di disk agar Content-Range selalu cocok dengan isinya.
  const total = await tvFileSize(video.objectKey)
  if (total === null) return new Response("File video tidak ada", { status: 404 })

  const range = parseRange(request.headers.get("range"), total)

  if (range === "invalid") {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } })
  }

  const start = range ? range.start : 0
  const end = range ? range.end : total - 1
  const length = end - start + 1

  // toWeb meneruskan pembatalan klien (tab ditutup / seek) ke stream file.
  const body = Readable.toWeb(openTvRange(video.objectKey, start, end)) as ReadableStream

  const headers: Record<string, string> = {
    "Content-Type": video.contentType,
    "Content-Length": String(length),
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=3600",
    "X-Content-Type-Options": "nosniff",
  }
  if (range) headers["Content-Range"] = `bytes ${start}-${end}/${total}`

  return new Response(body, { status: range ? 206 : 200, headers })
}
