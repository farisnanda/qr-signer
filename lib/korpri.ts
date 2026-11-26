import { prisma } from "@/lib/prisma"
import { DEFAULT_SLUG, type KorpriSettingData } from "@/lib/korpri-shared"

export * from "@/lib/korpri-shared"

/** Pengaturan aktif; bila belum pernah disimpan, pakai bawaan (prefix hutkorpri55, aktif). */
export async function getKorpriSetting(): Promise<KorpriSettingData> {
  const row = await prisma.korpriSetting.findUnique({ where: { id: "singleton" } })
  return {
    slug: row?.slug ?? DEFAULT_SLUG,
    aktif: row?.aktif ?? true,
    albumMadiun: row?.albumMadiun ?? null,
    albumPacitan: row?.albumPacitan ?? null,
    albumTrenggalek: row?.albumTrenggalek ?? null,
  }
}
