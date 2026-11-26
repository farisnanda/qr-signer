"use client"

import { useEffect, useRef, useState } from "react"
import { Map as MapIcon, MapPin, Minus, Plus, X } from "lucide-react"
import type { ServiceGroup, WilayahInfo } from "@/lib/korpri-content"

export type DenahSrc = { thumb: string; full: string }
const VISIBLE = 5 // layanan yang langsung tampil per kelompok; sisanya lewat tombol rincian

/** Lightbox denah lokasi: dapat diperbesar (tombol, atau ketuk gambar). */
function DenahDialog({ src, judul, onClose }: { src: string; judul: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [zoom, setZoom] = useState(1)

  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      className="kp-dialog"
      aria-label={`Denah ${judul}`}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-4 p-4 sm:p-6">
          <p className="kp-overline text-[var(--kp-on-dark-2)]">Denah · {judul}</p>
          <div className="flex items-center gap-2">
            <button type="button" className="kp-iconbtn" aria-label="Perkecil" onClick={() => setZoom((z) => Math.max(1, z - 0.75))}>
              <Minus className="h-5 w-5" aria-hidden />
            </button>
            <button type="button" className="kp-iconbtn" aria-label="Perbesar" onClick={() => setZoom((z) => Math.min(4, z + 0.75))}>
              <Plus className="h-5 w-5" aria-hidden />
            </button>
            <button type="button" className="kp-iconbtn" aria-label="Tutup" onClick={() => ref.current?.close()}>
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-auto px-4 pb-6 sm:px-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={`Denah titik layanan ${judul}`}
            onClick={() => setZoom((z) => (z > 1 ? 1 : 2.5))}
            style={{ width: `${zoom * 100}%`, maxWidth: "none", cursor: zoom > 1 ? "zoom-out" : "zoom-in" }}
            className="mx-auto block h-auto rounded-2xl bg-white/5"
          />
        </div>
      </div>
    </dialog>
  )
}

/** Satu kelompok layanan sebagai daftar bergaris; daftar panjang dilipat dan dibuka dengan tombol. */
function GroupList({ group, index }: { group: ServiceGroup; index: number }) {
  const [open, setOpen] = useState(false)
  const rest = group.items.length - VISIBLE
  const items = open || rest <= 0 ? group.items : group.items.slice(0, VISIBLE)

  return (
    <section aria-label={group.judul}>
      <div className="flex items-baseline justify-between gap-4 border-t border-[var(--kp-ink)] pt-4">
        <h4 className="text-xl font-extrabold leading-snug tracking-tight">{group.judul}</h4>
        <span className="kp-overline kp-num shrink-0 text-[var(--kp-ink-3)]">
          {String(index + 1).padStart(2, "0")} · {group.items.length}
        </span>
      </div>
      <ul className="mt-3">
        {items.map((it) => (
          <li key={it} className="border-b border-[var(--kp-line)] py-3 text-[var(--kp-ink-2)]">
            {it}
          </li>
        ))}
      </ul>
      {rest > 0 && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="kp-link mt-4 text-sm text-[var(--kp-accent)]"
        >
          {open ? "Tampilkan lebih sedikit" : `Lihat rincian layanan (+${rest})`}
        </button>
      )}
    </section>
  )
}

export function WilayahTabs({ wilayah, denah }: { wilayah: WilayahInfo[]; denah: Record<string, DenahSrc> }) {
  const [active, setActive] = useState(wilayah[0].id)
  const [denahOpen, setDenahOpen] = useState(false)
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])

  // Kotak jadwal di hero (a[data-wilayah]) memilih tab yang sesuai sebelum halaman bergulir.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest<HTMLAnchorElement>("a[data-wilayah]")
      const id = a?.dataset.wilayah
      if (id && wilayah.some((w) => w.id === id)) setActive(id as WilayahInfo["id"])
    }
    document.addEventListener("click", onClick)
    return () => document.removeEventListener("click", onClick)
  }, [wilayah])

  const index = wilayah.findIndex((w) => w.id === active)
  const w = wilayah[index]
  const denahSrc = denah[w.id]

  function onKeyDown(e: React.KeyboardEvent) {
    const n = wilayah.length
    const to = e.key === "ArrowRight" ? (index + 1) % n : e.key === "ArrowLeft" ? (index - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1
    if (to < 0) return
    e.preventDefault()
    setActive(wilayah[to].id)
    tabRefs.current[to]?.focus()
  }

  return (
    <div className="mt-14 sm:mt-20">
      <div role="tablist" aria-label="Pilih kabupaten" onKeyDown={onKeyDown} className="kp-seg">
        {wilayah.map((x, i) => (
          <button
            key={x.id}
            ref={(el) => {
              tabRefs.current[i] = el
            }}
            type="button"
            role="tab"
            id={`tab-${x.id}`}
            aria-selected={x.id === active}
            aria-controls={`panel-${x.id}`}
            tabIndex={x.id === active ? 0 : -1}
            onClick={() => setActive(x.id)}
            className="kp-seg-btn"
          >
            <span className="kp-overline kp-num block text-[var(--kp-ink-3)]">{x.tanggal} Nov</span>
            <span className="mt-0.5 block text-lg sm:text-2xl">{x.nama.replace("Kabupaten ", "")}</span>
          </button>
        ))}
      </div>

      <div
        key={w.id}
        role="tabpanel"
        id={`panel-${w.id}`}
        aria-labelledby={`tab-${w.id}`}
        className="kp-panel mt-12 grid gap-14 lg:grid-cols-12 lg:gap-10"
      >
        {/* Tanggal & lokasi */}
        <div className="lg:sticky lg:top-24 lg:col-span-5 lg:self-start">
          <p className="kp-display kp-num text-[clamp(7rem,17vw,12rem)] leading-[0.8] tracking-[-0.07em] text-[var(--kp-accent)]" aria-hidden>
            {w.tanggal}
          </p>
          <p className="kp-overline mt-6 text-[var(--kp-ink-3)]">
            {w.hari}, {w.tanggal} {w.bulan}
          </p>
          <h3 className="mt-3 text-[clamp(1.4rem,2.4vw,1.9rem)] font-extrabold leading-tight tracking-tight">{w.lokasi}</h3>
          {w.alamat && (
            <p className="mt-3 flex items-start gap-2 text-[var(--kp-ink-2)]">
              <MapPin className="mt-1 h-4 w-4 shrink-0 text-[var(--kp-accent)]" aria-hidden />
              {w.alamat}
            </p>
          )}
          <p className="mt-1 text-[var(--kp-ink-2)]">07.00 WIB – selesai</p>
          <p className="mt-5 max-w-xs text-sm text-[var(--kp-ink-3)]">Denah: {w.denahCatatan}.</p>
          {denahSrc && (
            <button
              type="button"
              onClick={() => setDenahOpen(true)}
              aria-label={`Perbesar denah titik layanan ${w.nama}`}
              className="group mt-7 block w-full overflow-hidden rounded-[var(--kp-r-md)] border border-[var(--kp-line-strong)] bg-[var(--kp-bg-2)] text-left"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={denahSrc.thumb}
                alt={`Denah titik layanan ${w.nama}`}
                loading="lazy"
                decoding="async"
                className="block h-auto max-h-[38svh] w-full object-contain transition-transform duration-700 [transition-timing-function:var(--kp-ease)] group-hover:scale-[1.02]"
              />
              <span className="flex items-center justify-between gap-3 border-t border-[var(--kp-line)] bg-[var(--kp-bg)] px-4 py-3 text-sm font-bold text-[var(--kp-accent)]">
                <span className="inline-flex items-center gap-2">
                  <MapIcon className="h-4 w-4" aria-hidden />
                  Denah titik layanan
                </span>
                <span className="font-semibold text-[var(--kp-ink-3)]">Ketuk untuk memperbesar</span>
              </span>
            </button>
          )}
        </div>

        {/* Daftar layanan */}
        <div className="space-y-12 lg:col-span-7">
          {w.grup.map((g, gi) => (
            <GroupList key={g.judul} group={g} index={gi} />
          ))}
        </div>
      </div>

      {denahOpen && denahSrc && <DenahDialog src={denahSrc.full} judul={w.nama} onClose={() => setDenahOpen(false)} />}
    </div>
  )
}
