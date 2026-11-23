"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Maximize, Minimize, Pause, Play, Tv, Volume2, VolumeX } from "lucide-react"

type Item = { id: string; judul: string }

const MEDIA = (id: string) => `/qr-signer/api/tv/media/${id}`
const PLAYLIST = (slug: string) => `/qr-signer/api/tv/playlist/${slug}`
const IDLE_MS = 3000

const controlBtn =
  "flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tv-accent)]"

/**
 * Pemutar saluran: playlist berurutan dan berulang terus. Playlist diambil
 * ulang di akhir tiap putaran, jadi perubahan admin tayang tanpa refresh.
 *
 * - Satu elemen <video> dipakai untuk SEMUA video dan putaran (tanpa `key`):
 *   fullscreen menempel pada elemen, jadi mengganti elemen = keluar fullscreen.
 * - Fullscreen diterapkan pada seluruh panggung, bukan hanya <video>, supaya
 *   judul dan kontrol kita tetap tampil di layar penuh.
 * - Mulai dalam keadaan senyap karena browser memblokir autoplay bersuara.
 */
export function TvPlayer({ slug, nama, initial }: { slug: string; nama: string; initial: Item[] }) {
  const [items, setItems] = useState<Item[]>(initial)
  const [index, setIndex] = useState(0)
  const [round, setRound] = useState(0) // naik tiap putaran agar video tunggal ikut diputar ulang
  const [muted, setMuted] = useState(true)
  const [paused, setPaused] = useState(false)
  const [nativeFs, setNativeFs] = useState(false)
  const [fake, setFake] = useState(false)
  const isFs = nativeFs || fake
  const [idle, setIdle] = useState(false)

  const stageRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const progressRef = useRef<HTMLDivElement>(null)
  const errorsInRow = useRef(0)
  const lastId = useRef<string | null>(null)
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const current = items[index]

  const clearRetry = () => {
    if (retryTimer.current) clearTimeout(retryTimer.current)
    retryTimer.current = null
  }

  // Kontrol memudar bila diam selama IDLE_MS saat video berputar; saat jeda tetap tampil.
  const armIdle = useCallback(() => {
    if (idleTimer.current) clearTimeout(idleTimer.current)
    idleTimer.current = setTimeout(() => {
      if (!videoRef.current?.paused) setIdle(true)
    }, IDLE_MS)
  }, [])

  // Disentuh/digerakkan: tampilkan kontrol lalu mulai hitung mundur lagi.
  const wake = useCallback(() => {
    setIdle(false)
    armIdle()
  }, [armIdle])

  useEffect(() => {
    armIdle() // awalnya idle=false; cukup mulai pewaktunya
    return () => {
      clearRetry()
      if (idleTimer.current) clearTimeout(idleTimer.current)
    }
  }, [armIdle])

  useEffect(() => {
    const onChange = () => setNativeFs(!!document.fullscreenElement)
    document.addEventListener("fullscreenchange", onChange)
    return () => document.removeEventListener("fullscreenchange", onChange)
  }, [])

  // Layar penuh buatan: kunci scroll halaman dan izinkan Esc untuk keluar.
  useEffect(() => {
    if (!fake) return
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFake(false)
    window.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener("keydown", onKey)
    }
  }, [fake])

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
    clearRetry()
    // Bila semua video berturut-turut gagal, jangan berputar cepat: tunggu lebih lama.
    const delay = errorsInRow.current >= Math.max(items.length, 1) ? 15000 : 2500
    retryTimer.current = setTimeout(() => {
      if (errorsInRow.current >= Math.max(items.length, 1)) errorsInRow.current = 0
      next()
    }, delay)
  }

  function handleTimeUpdate() {
    const v = videoRef.current
    const bar = progressRef.current
    if (!v || !bar) return
    const d = v.duration
    // Hanya transform: murah untuk digambar. Durasi tak terhingga (WebM live) = tanpa progres.
    bar.style.transform = `scaleX(${Number.isFinite(d) && d > 0 ? Math.min(v.currentTime / d, 1) : 0})`
  }

  function togglePlay() {
    const v = videoRef.current
    if (!v) return
    if (v.paused) void v.play().catch(() => {})
    else v.pause()
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      void document.exitFullscreen()
      return
    }
    if (fake) {
      setFake(false)
      return
    }
    const stage = stageRef.current
    if (stage?.requestFullscreen) void stage.requestFullscreen().catch(() => {})
    // iPhone hanya mengizinkan fullscreen asli pada <video>, dan itu putus tiap video berganti.
    // Maka pakai layar penuh buatan sendiri: panggung menutupi seluruh layar lewat CSS.
    else setFake(true)
  }

  if (!current) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-4 rounded-2xl border border-[var(--tv-border)] bg-[var(--tv-surface)] px-6 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--tv-accent-soft)] text-[var(--tv-accent)]">
          <Tv className="h-6 w-6" aria-hidden />
        </span>
        <div>
          <p className="text-lg font-semibold tracking-tight">Belum ada video di saluran ini</p>
          <p className="mt-1 text-sm text-[var(--tv-text-2)]">Halaman memeriksa ulang otomatis; tak perlu dimuat ulang.</p>
        </div>
      </div>
    )
  }

  const upcoming = items.length > 1 ? [...items.slice(index + 1), ...items.slice(0, index)].slice(0, 5) : []

  return (
    <div className="w-full">
      <div
        ref={stageRef}
        role="region"
        aria-label={`Pemutar saluran ${nama}`}
        onPointerMove={wake}
        onPointerDown={wake}
        onFocus={wake}
        className={`tv-stage group relative overflow-hidden bg-black ring-1 ring-[var(--tv-border)] ${
          isFs ? "h-full w-full rounded-none" : "aspect-video rounded-2xl shadow-2xl shadow-black/40"
        } ${
          fake ? "!fixed inset-0 z-[100] !h-[100dvh] !w-screen" : ""
        } ${idle ? "tv-idle" : ""}`}
      >
        <video
          ref={videoRef}
          src={MEDIA(current.id)}
          className="absolute inset-0 h-full w-full bg-black object-contain"
          autoPlay
          muted={muted}
          playsInline
          preload="auto"
          onLoadStart={() => {
            if (progressRef.current) progressRef.current.style.transform = "scaleX(0)"
          }}
          onTimeUpdate={handleTimeUpdate}
          onPlaying={() => {
            errorsInRow.current = 0
          }}
          onPlay={() => setPaused(false)}
          onPause={() => setPaused(true)}
          onEnded={next}
          onError={handleError}
          // Status senyap tetap sinkron bila diubah dari luar (mis. kontrol sistem).
          onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
        />

        {/* Atas: identitas saluran */}
        <div className="tv-chrome pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 bg-gradient-to-b from-black/70 to-transparent p-4 sm:p-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex shrink-0 items-center gap-2 rounded-full bg-black/50 px-3 py-1 backdrop-blur-md">
              <span className="tv-live-dot h-2 w-2 rounded-full bg-[var(--tv-accent)]" aria-hidden />
              <span className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-white">Tayang</span>
            </span>
            <span className="truncate text-sm font-medium text-white/90">{nama}</span>
          </div>
          <span className="shrink-0 text-xs tabular-nums text-white/70">
            {index + 1} / {items.length}
          </span>
        </div>

        {/* Bawah: judul video + kontrol. Di HP judul pindah ke bawah panggung (layar terlalu sempit),
            kecuali saat layar penuh. */}
        <div className="tv-chrome absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-3 pt-14 sm:p-6 sm:pt-20">
          <p
            className={`min-w-0 truncate text-base font-semibold tracking-tight text-white sm:block sm:text-lg ${
              isFs ? "block" : "hidden"
            }`}
          >
            {current.judul}
          </p>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            {muted ? (
              <button
                type="button"
                onClick={() => setMuted(false)}
                className="flex h-11 items-center gap-2 rounded-full bg-[var(--tv-accent)] px-4 text-sm font-semibold text-[oklch(0.2_0.03_200)] transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <VolumeX className="h-4 w-4" aria-hidden />
                Aktifkan suara
              </button>
            ) : (
              <button type="button" onClick={() => setMuted(true)} aria-label="Matikan suara" className={controlBtn}>
                <Volume2 className="h-5 w-5" aria-hidden />
              </button>
            )}
            <button type="button" onClick={togglePlay} aria-label={paused ? "Putar" : "Jeda"} className={controlBtn}>
              {paused ? <Play className="h-5 w-5 translate-x-px" aria-hidden /> : <Pause className="h-5 w-5" aria-hidden />}
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFs ? "Keluar dari layar penuh" : "Layar penuh"}
              className={controlBtn}
            >
              {isFs ? <Minimize className="h-5 w-5" aria-hidden /> : <Maximize className="h-5 w-5" aria-hidden />}
            </button>
          </div>
        </div>

        {/* Progres video yang sedang tayang */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-white/15" aria-hidden>
          <div ref={progressRef} className="h-full origin-left bg-[var(--tv-accent)]" style={{ transform: "scaleX(0)" }} />
        </div>
      </div>

      {/* Judul yang sedang tayang (hanya HP; di layar lebar judul ada di dalam panggung) */}
      {!isFs && (
        <div className="mt-5 sm:hidden">
          <p className="tv-overline">Sedang diputar</p>
          <p className="mt-1 text-lg font-semibold leading-snug tracking-tight">{current.judul}</p>
        </div>
      )}

      {/* Antrean berikutnya */}
      {!isFs && upcoming.length > 0 && (
        <section aria-label="Antrean video" className="mt-8">
          <h2 className="tv-overline">Berikutnya</h2>
          <ol className="mt-3 flex snap-x gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {upcoming.map((it, i) => (
              <li
                key={it.id}
                className="w-60 shrink-0 snap-start rounded-xl border border-[var(--tv-border)] bg-[var(--tv-surface)] p-4 sm:w-64"
              >
                <span className="text-xs tabular-nums text-[var(--tv-text-3)]">{String(i + 1).padStart(2, "0")}</span>
                <p className="mt-1 line-clamp-2 text-sm font-medium leading-snug text-[var(--tv-text)]">{it.judul}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      <p className="sr-only" aria-live="polite">
        Sedang diputar: {current.judul}
      </p>
    </div>
  )
}
