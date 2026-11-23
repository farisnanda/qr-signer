"use client"

import { useState } from "react"
import Link from "next/link"
import { Play } from "lucide-react"

/**
 * Kartu saluran. Latarnya bingkai pertama video asli saluran itu (bukan gambar
 * stok); bila video tak bisa dimuat, jatuh ke latar gradien.
 */
export function ChannelCard({
  slug,
  nama,
  count,
  posterId,
  number,
  featured,
}: {
  slug: string
  nama: string
  count: number
  posterId: string | null
  number: number
  featured: boolean
}) {
  const [broken, setBroken] = useState(false)

  return (
    <Link
      href={`/tv/${slug}`}
      className={`group relative isolate flex min-h-[16rem] overflow-hidden rounded-3xl border border-[var(--tv-border)] bg-[var(--tv-surface)] transition duration-500 hover:border-[var(--tv-accent)]/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--tv-accent)] ${
        featured ? "sm:min-h-[22rem]" : ""
      }`}
    >
      {posterId && !broken ? (
        <video
          src={`/qr-signer/api/tv/media/${posterId}#t=0.5`}
          preload="metadata"
          muted
          playsInline
          aria-hidden
          tabIndex={-1}
          onError={() => setBroken(true)}
          className="absolute inset-0 -z-20 h-full w-full object-cover opacity-80 transition-transform duration-700 [transition-timing-function:var(--tv-ease)] group-hover:scale-[1.04] motion-reduce:transition-none"
        />
      ) : (
        <div
          aria-hidden
          className="absolute inset-0 -z-20 bg-[radial-gradient(40rem_20rem_at_30%_0%,var(--tv-accent-soft),transparent_70%)]"
        />
      )}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-gradient-to-t from-[var(--tv-bg)] via-[var(--tv-bg)]/55 to-transparent"
      />

      <div className="flex w-full flex-col justify-between p-6 sm:p-7">
        <span className="tv-overline">Saluran {String(number).padStart(2, "0")}</span>
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h2
              className={`tv-display ${featured ? "text-3xl sm:text-5xl" : "text-2xl sm:text-3xl"} [overflow-wrap:anywhere]`}
            >
              {nama}
            </h2>
            <p className="mt-2 text-sm text-[var(--tv-text-2)]">{count} video · diputar berulang</p>
          </div>
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--tv-accent)] text-[oklch(0.2_0.03_200)] transition duration-500 [transition-timing-function:var(--tv-ease)] group-hover:scale-110 motion-reduce:transition-none">
            <Play className="h-5 w-5 translate-x-px" aria-hidden />
          </span>
        </div>
      </div>
    </Link>
  )
}
