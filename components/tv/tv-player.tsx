"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Volume2, VolumeX, Tv } from "lucide-react"

type Item = { id: string; judul: string }

const MEDIA = (id: string) => `/qr-signer/api/tv/media/${id}`
const PLAYLIST = (slug: string) => `/qr-signer/api/tv/playlist/${slug}`

/**
 * Pemutar saluran: memutar playlist berurutan dan berulang terus. Playlist
 * diambil ulang di akhir tiap putaran, jadi perubahan admin tayang otomatis
 * tanpa layar perlu di-refresh. Mulai dalam keadaan senyap karena browser
 * memblokir autoplay bersuara; satu ketukan "Aktifkan suara" cukup, sesudah itu
 * video berikutnya ikut bersuara.
 */
export function TvPlayer({ slug, nama, initial }: { slug: string; nama: string; initial: Item[] }) {
  const [items, setItems] = useState<Item[]>(initial)
  const [index, setIndex] = useState(0)
  const [round, setRound] = useState(0) // naik tiap putaran agar video tunggal ikut diputar ulang
  const [muted, setMuted] = useState(true)
  const videoRef = useRef<HTMLVideoElement>(null)
  const errorsInRow = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const current = items[index]

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }
  useEffect(() => clearTimer, [])

  // Mulai putaran baru: ambil playlist terbaru, kembali ke video pertama.
  const restartCycle = useCallback(async () => {
    try {
      const res = await fetch(PLAYLIST(slug), { cache: "no-store" })
      if (res.ok) {
        const data = await res.json()
        setItems(data.videos as Item[])
      }
    } catch {
      /* jaringan putus: pakai playlist yang ada */
    }
    setIndex(0)
    setRound((r) => r + 1)
  }, [slug])

  const next = useCallback(() => {
    if (index + 1 < items.length) setIndex(index + 1)
    else void restartCycle()
  }, [index, items.length, restartCycle])

  // Saluran kosong: cek berkala sampai admin menambahkan video.
  useEffect(() => {
    if (items.length > 0) return
    const t = setInterval(() => void restartCycle(), 15000)
    return () => clearInterval(t)
  }, [items.length, restartCycle])

  // Satu elemen <video> yang sama dipakai untuk SEMUA video dan putaran (tanpa
  // `key`). Fullscreen menempel pada elemen; kalau elemennya diganti, layar
  // otomatis keluar dari fullscreen. Jadi hanya `src` yang berganti.
  const lastId = useRef<string | null>(null)
  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = muted
  }, [muted])

  useEffect(() => {
    const v = videoRef.current
    if (!v || !current) return
    // Video yang sama diputar lagi (playlist hanya satu video): src tak berubah,
    // jadi ulang dari awal secara manual.
    if (lastId.current === current.id) v.currentTime = 0
    lastId.current = current.id
    v.play().catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id, round])

  function handleError() {
    errorsInRow.current += 1
    clearTimer()
    // Bila semua video berturut-turut gagal, jangan berputar cepat: tunggu lebih lama.
    const delay = errorsInRow.current >= Math.max(items.length, 1) ? 15000 : 2500
    timer.current = setTimeout(() => {
      if (errorsInRow.current >= Math.max(items.length, 1)) errorsInRow.current = 0
      next()
    }, delay)
  }

  if (!current) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] text-center">
        <Tv className="h-10 w-10 text-white/40" aria-hidden />
        <p className="text-base font-medium text-white/80">Belum ada video di saluran ini</p>
        <p className="text-sm text-white/50">Halaman memeriksa ulang secara otomatis.</p>
      </div>
    )
  }

  const upcoming = items[index + 1] ?? items[0]

  return (
    <div className="w-full">
      <div className="relative overflow-hidden rounded-2xl bg-black ring-1 ring-white/10">
        <video
          ref={videoRef}
          src={MEDIA(current.id)}
          className="aspect-video w-full bg-black object-contain"
          autoPlay
          muted={muted}
          playsInline
          controls
          preload="auto"
          onPlaying={() => {
            errorsInRow.current = 0
          }}
          onEnded={next}
          onError={handleError}
          // Sinkronkan status senyap dengan kontrol bawaan (satu-satunya kontrol
          // yang tampil saat fullscreen), supaya video berikutnya tidak dibisukan lagi.
          onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
        />
        {muted && (
          <button
            type="button"
            onClick={() => setMuted(false)}
            className="absolute bottom-16 right-4 flex items-center gap-2 rounded-full bg-black/70 px-4 py-2 text-sm font-medium text-white backdrop-blur transition hover:bg-black/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <VolumeX className="h-4 w-4" aria-hidden />
            Aktifkan suara
          </button>
        )}
      </div>

      <div className="mt-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-wider text-white/50">
            Sedang diputar · {index + 1} dari {items.length}
          </p>
          <p className="mt-1 truncate text-lg font-semibold text-white">{current.judul}</p>
          {items.length > 1 && (
            <p className="mt-1 truncate text-sm text-white/50">Berikutnya: {upcoming.judul}</p>
          )}
        </div>
        {!muted && (
          <button
            type="button"
            onClick={() => setMuted(true)}
            aria-label="Matikan suara"
            className="shrink-0 rounded-full border border-white/15 p-2 text-white/70 transition hover:bg-white/10 hover:text-white"
          >
            <Volume2 className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
      <span className="sr-only">Saluran {nama}</span>
    </div>
  )
}
