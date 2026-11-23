import { Readable } from "stream"
import { prisma } from "@/lib/prisma"
import { TV_BUCKET, parseRange } from "@/lib/tv"
import { getMinioRangeStream } from "@/lib/minio"

/**
 * Stream video publik dengan dukungan HTTP Range (wajib agar <video> bisa
 * seek dan mulai putar tanpa mengunduh seluruh file). Hanya video aktif di
 * saluran aktif yang bisa diakses.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  const video = await prisma.tvVideo.findFirst({
    where: { id, aktif: true, channel: { aktif: true } },
    select: { objectKey: true, contentType: true, ukuran: true },
  })
  if (!video) return new Response("Tidak ditemukan", { status: 404 })

  const total = Number(video.ukuran)
  const range = parseRange(request.headers.get("range"), total)

  if (range === "invalid") {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } })
  }

  const start = range ? range.start : 0
  const end = range ? range.end : total - 1
  const length = end - start + 1

  let body: ReadableStream
  try {
    const nodeStream = await getMinioRangeStream(TV_BUCKET, video.objectKey, start, length)
    // toWeb meneruskan pembatalan klien (tab ditutup / seek) ke stream Minio.
    body = Readable.toWeb(nodeStream) as ReadableStream
  } catch {
    return new Response("Video tidak dapat dibaca", { status: 502 })
  }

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
