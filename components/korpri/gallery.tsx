"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { ArrowUpRight, Check, ChevronLeft, ChevronRight, Download, Images, X } from "lucide-react"
import { KORPRI_WILAYAH, KORPRI_ZIP_MAX_FILES, type WilayahId } from "@/lib/korpri-shared"

export type GalleryPhoto = { id: string; wilayah: WilayahId; kegiatan: string; judul: string; lebar: number; tinggi: number }
type Albums = Record<WilayahId, string | null>

const FOTO = (id: string) => `/qr-signer/api/korpri/foto/${id}`
const PAGE = 24

const wilayahNama = (id: string) => KORPRI_WILAYAH.find((w) => w.id === id)

/** Pratinjau layar penuh: thumbnail tampil seketika, file asli menyusul di atasnya. */
function Lightbox({
  photos,
  index,
  onIndex,
  onClose,
}: {
  photos: GalleryPhoto[]
  index: number
  onIndex: (i: number) => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [loaded, setLoaded] = useState<string | null>(null)
  const [dir, setDir] = useState(1)
  const drag = useRef<number | null>(null)
  const strip = useRef<HTMLDivElement>(null)
  const p = photos[index]
  const w = wilayahNama(p.wilayah)

  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])

  // Muat lebih dulu foto sebelum/sesudahnya agar "next" terasa seketika.
  useEffect(() => {
    if (photos.length < 2) return
    for (const d of [1, -1]) {
      const n = photos[(index + d + photos.length) % photos.length]
      new Image().src = `${FOTO(n.id)}?v=thumb`
      new Image().src = FOTO(n.id)
    }
  }, [index, photos])

  // Thumbnail aktif selalu di tengah deretan.
  useEffect(() => {
    strip.current?.querySelector<HTMLElement>("[aria-current='true']")?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" })
  }, [index])

  const jump = (to: number) => {
    if (to === index) return
    setDir(to > index ? 1 : -1)
    onIndex(to)
  }
  const go = (d: number) => {
    setDir(d)
    onIndex((index + d + photos.length) % photos.length)
  }

  return (
    <dialog
      ref={ref}
      className="kp-dialog"
      aria-label={`Foto: ${p.judul}`}
      onClose={onClose}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(1)
        if (e.key === "ArrowLeft") go(-1)
      }}
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-3 p-3 sm:p-5">
          <p className="kp-overline tabular-nums text-[var(--kp-on-dark-3)]">
            {index + 1} / {photos.length}
          </p>
          <div className="flex items-center gap-2">
            <a href={`${FOTO(p.id)}?dl=1`} download className="kp-btn kp-btn-light !min-h-[2.9rem] !px-5">
              <Download className="h-4 w-4" aria-hidden />
              Unduh Foto
            </a>
            <button type="button" className="kp-iconbtn" aria-label="Tutup" onClick={() => ref.current?.close()}>
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </div>

        <div
          className="kp-stage relative min-h-0 flex-1"
          onPointerDown={(e) => {
            drag.current = e.clientX
          }}
          onPointerUp={(e) => {
            const start = drag.current
            drag.current = null
            if (start !== null && photos.length > 1 && Math.abs(e.clientX - start) > 50) go(e.clientX < start ? 1 : -1)
          }}
          onPointerCancel={() => (drag.current = null)}
        >
          {/* Dibungkus dan diberi key per foto, sehingga tiap pindah foto memutar animasi geser searah. */}
          <div key={p.id} className="kp-slide absolute inset-0" style={{ ["--dir" as string]: dir }}>
            {/* eslint-disable @next/next/no-img-element */}
            <img
              src={`${FOTO(p.id)}?v=thumb`}
              alt=""
              aria-hidden
              draggable={false}
              className="absolute inset-0 h-full w-full object-contain p-2 sm:p-6"
            />
            <img
              src={FOTO(p.id)}
              alt={p.judul}
              draggable={false}
              onLoad={() => setLoaded(p.id)}
              className={`kp-photo absolute inset-0 h-full w-full object-contain p-2 transition-opacity duration-500 sm:p-6 ${loaded === p.id ? "opacity-100" : "opacity-0"}`}
            />
            {/* eslint-enable @next/next/no-img-element */}
          </div>
          {photos.length > 1 && (
            <>
              <button type="button" className="kp-iconbtn absolute left-2 top-1/2 -translate-y-1/2 sm:left-5" aria-label="Foto sebelumnya" onClick={() => go(-1)}>
                <ChevronLeft className="h-5 w-5" aria-hidden />
              </button>
              <button type="button" className="kp-iconbtn absolute right-2 top-1/2 -translate-y-1/2 sm:right-5" aria-label="Foto berikutnya" onClick={() => go(1)}>
                <ChevronRight className="h-5 w-5" aria-hidden />
              </button>
            </>
          )}
        </div>

        <div className="p-4 pb-2 sm:p-6 sm:pb-3">
          <p className="kp-display text-xl sm:text-2xl">{p.judul}</p>
          <p className="mt-1 text-sm text-[var(--kp-on-dark-2)]">
            {w?.nama} · {w?.tanggal} November
          </p>
        </div>

        {photos.length > 1 && (
          <div ref={strip} className="kp-strip flex gap-2 overflow-x-auto px-4 pb-4 sm:px-6 sm:pb-6" role="group" aria-label="Pilih foto">
            {photos.map((t, i) => (
              <button
                key={t.id}
                type="button"
                aria-label={`Foto ${i + 1}: ${t.judul}`}
                aria-current={i === index}
                onClick={() => jump(i)}
                className="kp-thumb"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`${FOTO(t.id)}?v=thumb`} alt="" loading="lazy" decoding="async" draggable={false} />
              </button>
            ))}
          </div>
        )}
      </div>
    </dialog>
  )
}

export function Gallery({ photos, albums }: { photos: GalleryPhoto[]; albums: Albums }) {
  const [wilayah, setWilayah] = useState<WilayahId | "all">("all")
  const [shown, setShown] = useState(PAGE)
  const [open, setOpen] = useState<number | null>(null)
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<string[]>([])

  const filtered = useMemo(
    () => photos.filter((p) => wilayah === "all" || p.wilayah === wilayah),
    [photos, wilayah],
  )
  const visible = filtered.slice(0, shown)

  const countW = (id: WilayahId | "all") => photos.filter((p) => id === "all" || p.wilayah === id).length

  function setFilter(fn: () => void) {
    fn()
    setShown(PAGE)
  }
  function toggle(id: string) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= KORPRI_ZIP_MAX_FILES ? s : [...s, id]))
  }
  function leaveSelect() {
    setSelecting(false)
    setSelected([])
  }

  const albumLinks = KORPRI_WILAYAH.filter((w) => albums[w.id])

  if (photos.length === 0) {
    return (
      <div className="kp-reveal mt-14 flex flex-col items-start gap-5 border-t border-[var(--kp-line)] pt-10 sm:mt-20">
        <Images className="h-8 w-8 text-[var(--kp-accent)]" aria-hidden />
        <p className="kp-display text-[clamp(1.5rem,3vw,2.2rem)]">Dokumentasi menyusul setelah kegiatan berlangsung.</p>
        <p className="max-w-lg text-[var(--kp-ink-2)]">
          Foto resmi akan diunggah panitia di sini selama 28–30 November 2026. Kunjungi lagi untuk melihat dan mengunduhnya.
        </p>
        <AlbumLinks links={albumLinks} albums={albums} />
      </div>
    )
  }

  return (
    <div className="mt-14 sm:mt-20">
      {/* Filter */}
      <div className="space-y-3">
        <div role="group" aria-label="Filter kabupaten" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
          <button type="button" className="kp-chip" aria-pressed={wilayah === "all"} onClick={() => setFilter(() => setWilayah("all"))}>
            Semua Wilayah <small>{countW("all")}</small>
          </button>
          {KORPRI_WILAYAH.map((w) => (
            <button key={w.id} type="button" className="kp-chip" aria-pressed={wilayah === w.id} onClick={() => setFilter(() => setWilayah(w.id))}>
              {w.nama} <small>{countW(w.id)}</small>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm font-medium text-[var(--kp-ink-2)]" aria-live="polite">
          {filtered.length} foto
        </p>
        <button
          type="button"
          className="kp-chip"
          aria-pressed={selecting}
          onClick={() => (selecting ? leaveSelect() : setSelecting(true))}
        >
          <Check className="h-4 w-4" aria-hidden />
          {selecting ? "Selesai memilih" : "Pilih beberapa foto"}
        </button>
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <p className="mt-10 border-t border-[var(--kp-line)] pt-8 text-[var(--kp-ink-2)]">
          Belum ada foto untuk kombinasi ini. Coba pilihan lain.
        </p>
      ) : (
        <ul className="mt-6 columns-2 gap-3 sm:gap-4 lg:columns-3">
          {visible.map((p, i) => {
            const isSel = selected.includes(p.id)
            return (
              <li key={p.id} className="kp-tile relative mb-3 break-inside-avoid sm:mb-4">
                <button
                  type="button"
                  aria-label={selecting ? `${isSel ? "Batal pilih" : "Pilih"} ${p.judul}` : `Buka foto: ${p.judul}`}
                  aria-pressed={selecting ? isSel : undefined}
                  onClick={() => (selecting ? toggle(p.id) : setOpen(i))}
                  className="relative block w-full overflow-hidden rounded-[var(--kp-r-md)] bg-[var(--kp-line)]"
                  style={{ aspectRatio: `${p.lebar} / ${p.tinggi}` }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`${FOTO(p.id)}?v=thumb`}
                    alt={p.judul}
                    width={p.lebar}
                    height={p.tinggi}
                    loading="lazy"
                    decoding="async"
                    className={`h-full w-full object-cover ${isSel ? "opacity-60" : ""}`}
                  />
                  {!selecting && (
                    <span
                      aria-hidden
                      className="kp-cap pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/40 to-transparent px-3.5 pb-3.5 pt-12 text-left text-white"
                    >
                      <span className="block truncate text-sm font-bold leading-snug">{p.judul}</span>
                      <span className="block truncate text-xs opacity-80">
                        {wilayahNama(p.wilayah)?.nama}
                      </span>
                    </span>
                  )}
                  {selecting && (
                    <span
                      className={`absolute left-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full border-2 ${isSel ? "border-[var(--kp-accent)] bg-[var(--kp-accent)] text-[var(--kp-on-accent)]" : "border-white/80 bg-black/30"}`}
                    >
                      {isSel && <Check className="h-4 w-4" aria-hidden />}
                    </span>
                  )}
                </button>
                {!selecting && (
                  <a
                    href={`${FOTO(p.id)}?dl=1`}
                    download
                    aria-label={`Unduh foto: ${p.judul}`}
                    className="kp-iconbtn kp-dl absolute right-2 top-2 !h-11 !w-11 bg-black/45 backdrop-blur-sm"
                  >
                    <Download className="h-[1.15rem] w-[1.15rem]" aria-hidden />
                  </a>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {filtered.length > shown && (
        <div className="mt-10 flex justify-center">
          <button type="button" className="kp-btn kp-btn-ghost" onClick={() => setShown((s) => s + PAGE)}>
            Muat {Math.min(PAGE, filtered.length - shown)} foto lagi
          </button>
        </div>
      )}

      <AlbumLinks links={albumLinks} albums={albums} />

      {/* Bilah unduhan ZIP; tetap di bawah layar selama memilih */}
      {selecting && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--kp-line)] bg-[var(--kp-card)]/95 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 sm:px-10">
            <p className="text-sm text-[var(--kp-ink-2)]" aria-live="polite">
              <span className="font-bold text-[var(--kp-ink)]">{selected.length}</span> dipilih
              {selected.length >= KORPRI_ZIP_MAX_FILES ? ` (maks ${KORPRI_ZIP_MAX_FILES})` : ""}
            </p>
            <div className="flex items-center gap-2">
              <button type="button" className="kp-chip" onClick={() => setSelected(filtered.slice(0, KORPRI_ZIP_MAX_FILES).map((p) => p.id))}>
                Pilih {Math.min(filtered.length, KORPRI_ZIP_MAX_FILES)} teratas
              </button>
              {/* <form> biasa: browser (juga di HP) mengunduh ZIP sebagai berkas */}
              <form method="post" action="/qr-signer/api/korpri/zip">
                <input type="hidden" name="ids" value={selected.join(",")} />
                <button type="submit" disabled={selected.length === 0} className="kp-btn kp-btn-primary !min-h-[2.75rem] disabled:cursor-not-allowed disabled:opacity-40">
                  <Download className="h-4 w-4" aria-hidden />
                  Unduh ZIP
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {open !== null && filtered[open] && <Lightbox photos={filtered} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </div>
  )
}

function AlbumLinks({ links, albums }: { links: (typeof KORPRI_WILAYAH)[number][]; albums: Albums }) {
  if (links.length === 0) return null
  return (
    <div className="mt-14 border-t border-[var(--kp-line)] pt-6">
      <p className="kp-overline text-[var(--kp-ink-3)]">Arsip lengkap</p>
      <div className="mt-4 flex flex-wrap gap-3">
        {links.map((w) => (
          <a key={w.id} href={albums[w.id]!} target="_blank" rel="noopener noreferrer" className="kp-btn kp-btn-ghost">
            Album {w.nama}
            <ArrowUpRight className="h-4 w-4" aria-hidden />
          </a>
        ))}
      </div>
    </div>
  )
}
