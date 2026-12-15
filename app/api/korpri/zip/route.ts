import { Readable } from "stream"
import JSZip from "jszip"
import { prisma } from "@/lib/prisma"
import { KORPRI_ZIP_MAX_BYTES, KORPRI_ZIP_MAX_FILES } from "@/lib/korpri"
import { openKorpriFile } from "@/lib/korpri-storage"

/**
 * Unduh beberapa foto asli sekaligus sebagai .zip. Dikirim lewat <form> biasa
 * (bukan fetch) supaya browser, termasuk Safari/Chrome seluler, mengunduhnya
 * sebagai file. Field "ids" = id foto dipisah koma. ZIP dialirkan tanpa kompresi
 * (JPG sudah terkompresi) dan file dibaca sebagai stream, bukan dimuat ke memori.
 */
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null)
  const ids = String(form?.get("ids") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
  const unique = [...new Set(ids)]
  if (unique.length === 0) return new Response("Pilih minimal satu foto", { status: 400 })
  if (unique.length > KORPRI_ZIP_MAX_FILES) {
    return new Response(`Maksimal ${KORPRI_ZIP_MAX_FILES} foto per unduhan`, { status: 400 })
  }

  const fotos = await prisma.korpriFoto.findMany({
    where: { id: { in: unique }, aktif: true },
    select: { id: true, wilayah: true, judul: true, fileKey: true, ukuran: true },
  })
  if (fotos.length === 0) return new Response("Foto tidak ditemukan", { status: 404 })
  if (fotos.reduce((n, f) => n + f.ukuran, 0) > KORPRI_ZIP_MAX_BYTES) {
    return new Response("Total ukuran terlalu besar; pilih lebih sedikit foto", { status: 413 })
  }

  const zip = new JSZip()
  fotos.forEach((f, i) => {
    const ext = f.fileKey.split(".").pop()
    const name = f.judul.normalize("NFKD").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "foto"
    zip.file(`${String(i + 1).padStart(2, "0")}-${f.wilayah}-${name}.${ext}`, openKorpriFile(f.fileKey))
  })

  const stream = zip.generateNodeStream({ streamFiles: true, compression: "STORE" }) as Readable
  return new Response(Readable.toWeb(stream) as ReadableStream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="korpri55-foto.zip"',
      "Cache-Control": "no-store",
    },
  })
}
