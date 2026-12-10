"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Bluetooth, Globe, Plus, Printer, Save, Trash2, Upload, Usb } from "lucide-react"
import { toast } from "sonner"
import { Toaster } from "@/components/ui/sonner"
import { rgbaToBitmap } from "@/lib/nota/dither"
import { buildEscPos } from "@/lib/nota/escpos"
import { formatRupiah, notaTotal, parseAngka, type NotaItem } from "@/lib/nota/format"
import { NOTA_MAX_ALAMAT, NOTA_MAX_FOOTER, NOTA_MAX_LOGO, NOTA_MAX_NAMA } from "@/lib/nota/pengaturan"
import { forgetSerialPrinter, NotaPrintError, printViaBrowser, sendViaBluetooth, sendViaSerial } from "@/lib/nota/transport"
import { drawNota, nomorNota, NOTA_WIDTH, tanggalTeks } from "@/components/nota/draw-nota"

type Pengaturan = { namaUsaha: string; alamat: string; footer: string; logo: string | null }
type Row = { id: number; nama: string; harga: string; qty: string }

const LOGO_MAX_W = NOTA_WIDTH
const LOGO_MAX_H = 160
const API = "/qr-signer/api/admin/nota/pengaturan"

function toItem(r: Row): NotaItem {
  return { nama: r.nama.trim(), harga: parseAngka(r.harga), qty: parseAngka(r.qty) }
}

/** Baris valid: nama terisi, qty > 0, harga > 0. */
function isValid(it: NotaItem): boolean {
  return it.nama.length > 0 && it.qty > 0 && it.harga > 0
}

async function save(body: Pengaturan): Promise<string | null> {
  try {
    const res = await fetch(API, {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
    if (res.ok) return null
    const data = await res.json().catch(() => ({}))
    return data.error || `Gagal (${res.status})`
  } catch {
    return "Terjadi kesalahan koneksi."
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error("Gambar tidak bisa dibaca"))
    img.src = src
  })
}

/** Skala turun (tanpa pernah memperbesar), dither 1-bit, kembalikan PNG data URL. */
async function prepareLogo(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await loadImage(url)
    const scale = Math.min(1, LOGO_MAX_W / img.naturalWidth, LOGO_MAX_H / img.naturalHeight)
    const w = Math.max(1, Math.round(img.naturalWidth * scale))
    const h = Math.max(1, Math.round(img.naturalHeight * scale))
    const c = document.createElement("canvas")
    c.width = w
    c.height = h
    const ctx = c.getContext("2d", { willReadFrequently: true })
    if (!ctx) throw new Error("Canvas tidak tersedia")
    ctx.fillStyle = "#fff"
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(img, 0, 0, w, h)
    const px = ctx.getImageData(0, 0, w, h)
    const bmp = rgbaToBitmap(px.data, w, h)
    const out = ctx.createImageData(w, h)
    for (let i = 0; i < bmp.data.length; i++) {
      const v = bmp.data[i] ? 0 : 255
      out.data[i * 4] = v
      out.data[i * 4 + 1] = v
      out.data[i * 4 + 2] = v
      out.data[i * 4 + 3] = 255
    }
    ctx.putImageData(out, 0, 0)
    return c.toDataURL("image/png")
  } finally {
    URL.revokeObjectURL(url)
  }
}

const inputCls = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm placeholder:text-slate-400"
const labelCls = "mb-1 block text-xs font-medium text-slate-700"

export function NotaBuilder({ initial }: { initial: Pengaturan }) {
  const [namaUsaha, setNamaUsaha] = useState(initial.namaUsaha)
  const [alamat, setAlamat] = useState(initial.alamat)
  const [footer, setFooter] = useState(initial.footer)
  const [logo, setLogo] = useState<string | null>(initial.logo)
  const [loaded, setLoaded] = useState<{ src: string; img: HTMLImageElement } | null>(null)
  const [rows, setRows] = useState<Row[]>([{ id: 1, nama: "", harga: "", qty: "" }])
  const [tanggal, setTanggal] = useState("")
  const [nomor, setNomor] = useState("")
  const [saving, setSaving] = useState(false)
  const [printing, setPrinting] = useState(false)
  const [saved, setSaved] = useState<Pengaturan>(initial)
  const nextId = useRef(2)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const isiOtomatis = useCallback(() => {
    const d = new Date()
    setTanggal(tanggalTeks(d))
    setNomor(nomorNota(d))
  }, [])

  // Nilai awal terisi otomatis (di klien, supaya tidak beda dengan HTML server); admin bebas mengubahnya.
  useEffect(() => {
    const t = setTimeout(isiOtomatis, 0)
    return () => clearTimeout(t)
  }, [isiOtomatis])

  useEffect(() => {
    if (!logo) return
    let alive = true
    loadImage(logo)
      .then((img) => alive && setLoaded({ src: logo, img }))
      .catch(() => alive && setLoaded(null))
    return () => {
      alive = false
    }
  }, [logo])
  const logoImg = logo && loaded?.src === logo ? loaded.img : null

  const allItems = useMemo(() => rows.map(toItem), [rows])
  const validItems = useMemo(() => allItems.filter(isValid), [allItems])
  const total = notaTotal(validItems)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    drawNota(canvas, {
      namaUsaha,
      alamat,
      footer,
      logo: logoImg,
      logoSize: logoImg ? { width: logoImg.naturalWidth, height: logoImg.naturalHeight } : null,
      items: validItems,
      tanggal,
      nomor,
    })
  }, [namaUsaha, alamat, footer, logoImg, validItems, tanggal, nomor])

  const updateRow = (id: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)))

  async function onPickLogo(file: File | null) {
    if (!file) return
    try {
      const url = await prepareLogo(file)
      if (url.length > NOTA_MAX_LOGO) {
        toast.error("Logo terlalu besar setelah diproses. Pakai gambar yang lebih kecil atau sederhana.")
        return
      }
      setLogo(url)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Logo gagal diproses")
    } finally {
      if (fileRef.current) fileRef.current.value = ""
    }
  }

  async function onSave() {
    setSaving(true)
    const err = await save({ namaUsaha, alamat, footer, logo })
    setSaving(false)
    if (err) toast.error(err)
    else {
      setSaved({ namaUsaha, alamat, footer, logo })
      toast.success("Pengaturan tersimpan")
    }
  }

  const printBytes = useCallback(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) throw new NotaPrintError("Pratinjau belum siap")
    const px = ctx.getImageData(0, 0, canvas.width, canvas.height)
    return buildEscPos(rgbaToBitmap(px.data, canvas.width, canvas.height, { dither: false }))
  }, [])

  async function printWith(send: (bytes: Uint8Array) => Promise<void>) {
    setPrinting(true)
    try {
      await send(printBytes())
    } catch (err) {
      toast.error(err instanceof NotaPrintError ? err.message : "Gagal mencetak")
    } finally {
      setPrinting(false)
    }
  }

  async function onForget() {
    await forgetSerialPrinter()
    toast.success("Printer dilupakan. Klik Cetak untuk memilih port lagi.")
  }

  // Sinkron: window.open harus dipanggil langsung dari klik (tanpa await sebelumnya).
  function printBrowser() {
    try {
      if (!canvasRef.current) throw new NotaPrintError("Pratinjau belum siap")
      printViaBrowser(canvasRef.current)
    } catch (err) {
      toast.error(err instanceof NotaPrintError ? err.message : "Gagal mencetak")
    }
  }

  const noLines = validItems.length === 0
  const printDisabled = noLines || printing
  const dirty = namaUsaha !== saved.namaUsaha || alamat !== saved.alamat || footer !== saved.footer || logo !== saved.logo
  const btn =
    "flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50"

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_auto]">
      {/* Hapus jika Toaster global sudah dipasang di layout. */}
      <Toaster />
      <div className="space-y-6">
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Data usaha</h2>
          <div>
            <label htmlFor="nota-nama" className={labelCls}>Nama usaha</label>
            <input id="nota-nama" className={inputCls} value={namaUsaha} maxLength={NOTA_MAX_NAMA} onChange={(e) => setNamaUsaha(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="nota-tanggal" className={labelCls}>Tanggal</label>
              <input id="nota-tanggal" className={inputCls} value={tanggal} maxLength={40} placeholder="mis. 10/12/2026 14:30" onChange={(e) => setTanggal(e.target.value)} />
            </div>
            <div>
              <label htmlFor="nota-nomor" className={labelCls}>Nomor nota</label>
              <input id="nota-nomor" className={inputCls} value={nomor} maxLength={30} placeholder="mis. 001" onChange={(e) => setNomor(e.target.value)} />
            </div>
            <p className="text-xs text-slate-500 sm:col-span-2">
              Boleh diubah bebas, atau dikosongkan untuk menyembunyikan barisnya.{" "}
              <button type="button" className="font-medium text-blue-700 underline" onClick={isiOtomatis}>Isi otomatis</button>
            </p>
          </div>
          <div>
            <label htmlFor="nota-alamat" className={labelCls}>Alamat / telepon</label>
            <textarea id="nota-alamat" rows={2} className={inputCls} value={alamat} maxLength={NOTA_MAX_ALAMAT} onChange={(e) => setAlamat(e.target.value)} />
          </div>
          <div>
            <label htmlFor="nota-footer" className={labelCls}>Footer</label>
            <input id="nota-footer" className={inputCls} value={footer} maxLength={NOTA_MAX_FOOTER} onChange={(e) => setFooter(e.target.value)} />
          </div>
          <div>
            <span className={labelCls}>Logo (otomatis diperkecil, maks {LOGO_MAX_W}x{LOGO_MAX_H} px, hitam-putih)</span>
            <div className="flex flex-wrap items-center gap-3">
              <label className={`${btn} cursor-pointer bg-slate-200 text-slate-800 hover:bg-slate-300`}>
                <Upload className="h-4 w-4" aria-hidden />
                Unggah logo
                <input ref={fileRef} type="file" accept="image/png,image/jpeg" className="sr-only" onChange={(e) => onPickLogo(e.target.files?.[0] ?? null)} />
              </label>
              {logo && (
                <button type="button" onClick={() => setLogo(null)} className={`${btn} text-red-600 hover:bg-red-50`}>
                  <Trash2 className="h-4 w-4" aria-hidden />
                  Hapus logo
                </button>
              )}
            </div>
          </div>
          <button type="button" onClick={onSave} disabled={saving} className={`${btn} bg-blue-600 text-white hover:bg-blue-700`}>
            <Save className="h-4 w-4" aria-hidden />
            {saving ? "Menyimpan…" : "Simpan pengaturan"}
          </button>
          {dirty && <span className="ml-3 text-xs text-amber-600">Belum disimpan</span>}
        </section>

        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Baris nota</h2>
          <div className="space-y-2">
            {rows.map((r, i) => (
              <div key={r.id} className="grid grid-cols-[1fr_6rem_4.5rem_auto] gap-2">
                <input aria-label={`Nama barang ${i + 1}`} placeholder="Nama barang" className={inputCls} value={r.nama} onChange={(e) => updateRow(r.id, { nama: e.target.value })} />
                <input aria-label={`Harga ${i + 1}`} placeholder="Harga" inputMode="numeric" className={inputCls} value={r.harga} onChange={(e) => updateRow(r.id, { harga: e.target.value })} />
                <input aria-label={`Jumlah ${i + 1}`} placeholder="Qty" inputMode="numeric" className={inputCls} value={r.qty} onChange={(e) => updateRow(r.id, { qty: e.target.value })} />
                <button
                  type="button"
                  aria-label={`Hapus baris ${i + 1}`}
                  disabled={rows.length === 1}
                  onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}
                  className="rounded-lg p-2 text-slate-500 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between">
            <button type="button" onClick={() => setRows((rs) => [...rs, { id: nextId.current++, nama: "", harga: "", qty: "" }])} className={`${btn} bg-slate-200 text-slate-800 hover:bg-slate-300`}>
              <Plus className="h-4 w-4" aria-hidden />
              Tambah baris
            </button>
            <p className="text-sm font-semibold text-slate-900">
              Total: <span data-testid="nota-total">{formatRupiah(total)}</span>
            </p>
          </div>
          <p className="text-xs text-slate-500">
            Baris dihitung dan dicetak hanya jika nama terisi, harga lebih dari 0, dan jumlah lebih dari 0.
          </p>
        </section>

        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Cetak</h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={printDisabled} onClick={() => printWith(sendViaSerial)} className={`${btn} bg-blue-600 text-white hover:bg-blue-700`}>
              <Usb className="h-4 w-4" aria-hidden />
              Cetak (Serial/COM)
            </button>
            <button type="button" disabled={printDisabled} onClick={() => printWith(sendViaBluetooth)} className={`${btn} bg-blue-600 text-white hover:bg-blue-700`}>
              <Bluetooth className="h-4 w-4" aria-hidden />
              Cetak (Bluetooth BLE)
            </button>
            <button type="button" disabled={printDisabled} onClick={printBrowser} className={`${btn} bg-slate-700 text-white hover:bg-slate-800`}>
              <Globe className="h-4 w-4" aria-hidden />
              Cetak lewat browser
            </button>
            <button type="button" onClick={onForget} className={`${btn} text-slate-700 hover:bg-slate-100`}>
              Pilih printer lain
            </button>
          </div>
          <p className="flex items-start gap-2 text-xs text-slate-500">
            <Printer className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            Pasangkan printer di Pengaturan Windows (Bluetooth) lebih dulu, lalu gunakan Chrome atau Edge. Mode Serial memakai port COM
            printer yang sudah terpasang.
          </p>
        </section>
      </div>

      <div className="lg:sticky lg:top-4 lg:self-start">
        <p className="mb-2 text-xs font-medium text-slate-600">Pratinjau (sama dengan hasil cetak)</p>
        <canvas ref={canvasRef} width={NOTA_WIDTH} height={200} className="border border-slate-300 bg-white shadow-sm" style={{ width: NOTA_WIDTH }} />
      </div>
    </div>
  )
}
