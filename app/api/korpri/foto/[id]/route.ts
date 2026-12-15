import { Readable } from "stream"
import { prisma } from "@/lib/prisma"
import { requireAdminRole } from "@/lib/security"
import { korpriFileSize, openKorpriFile } from "@/lib/korpri-storage"

/**
 * Foto publik. ?v=thumb (WebP kecil untuk galeri) atau v=full (file asli);
 * ?dl=1 memicu unduhan. Publik hanya melihat foto aktif. File tak pernah berubah per id,
 * jadi boleh di-cache lama.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const q = new URL(request.url).searchParams
  const thumb = q.get("v") === "thumb"

  const foto = await prisma.korpriFoto.findUnique({
    where: { id },
    select: { fileKey: true, thumbKey: true, contentType: true, judul: true, aktif: true },
  })
  if (!foto) return new Response("Tidak ditemukan", { status: 404 })
  // Foto yang disembunyikan hanya boleh dilihat admin (pratinjau di halaman kelola).
  if (!foto.aktif && !(await requireAdminRole(["SUPERADMIN", "ADMIN"]))) {
    return new Response("Tidak ditemukan", { status: 404 })
  }

  const key = thumb ? foto.thumbKey : foto.fileKey
  const size = await korpriFileSize(key)
  if (size === null) return new Response("File tidak ada", { status: 404 })

  const headers: Record<string, string> = {
    "Content-Type": thumb ? "image/webp" : foto.contentType,
    "Content-Length": String(size),
    "Cache-Control": foto.aktif ? "public, max-age=31536000, immutable" : "private, no-store",
    "X-Content-Type-Options": "nosniff",
  }
  if (q.get("dl") === "1" && !thumb) {
    const ext = key.split(".").pop()
    const name = foto.judul.normalize("NFKD").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "foto"
    headers["Content-Disposition"] = `attachment; filename="korpri55-${name}.${ext}"`
  }
  return new Response(Readable.toWeb(openKorpriFile(key)) as ReadableStream, { headers })
}
