import Link from "next/link"
import { ArrowLeft, Tv } from "lucide-react"

export default function TvChannelNotFound() {
  return (
    <main className="mx-auto flex min-h-[80svh] w-full max-w-xl flex-col items-center justify-center px-6 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--tv-accent-soft)] text-[var(--tv-accent)]">
        <Tv className="h-7 w-7" aria-hidden />
      </span>
      <p className="tv-overline mt-8">Kode 404</p>
      <h1 className="tv-display mt-3 text-[clamp(2rem,6vw,3.25rem)]">Saluran tidak ditemukan</h1>
      <p className="mt-4 max-w-md text-pretty text-[var(--tv-text-2)]">
        Saluran ini mungkin sudah tidak tayang, atau alamatnya keliru. Pilih saluran lain dari daftar.
      </p>
      <Link
        href="/tv"
        className="mt-8 inline-flex items-center gap-2 rounded-full bg-[var(--tv-accent)] px-6 py-3 text-sm font-semibold text-[oklch(0.2_0.03_200)] transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Lihat semua saluran
      </Link>
    </main>
  )
}
