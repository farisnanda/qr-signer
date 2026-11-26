"use client"

import { useEffect, useRef, useState } from "react"
import { Check, Loader2, Send, X } from "lucide-react"
import {
  KORPRI_KEGIATAN,
  KORPRI_PUBLIC_MAX_BYTES,
  KORPRI_PUBLIC_MAX_FILES,
  KORPRI_WILAYAH,
  type WilayahId,
} from "@/lib/korpri-shared"

const API = "/qr-signer/api/korpri/unggah"
const ALLOWED = ["image/jpeg", "image/png", "image/webp"]
const MAX_MB = KORPRI_PUBLIC_MAX_BYTES / 1024 / 1024

const input =
  "mt-1.5 block w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-base text-white placeholder:text-white/40 focus:border-white/60 focus:outline-none [&>option]:text-slate-900"

async function send(file: File, wilayah: string, kegiatan: string, nama: string): Promise<string | null> {
  const judul = file.name.replace(/\.[^.]+$/, "")
  try {
    const res = await fetch(`${API}?wilayah=${wilayah}&kegiatan=${kegiatan}`, {
      method: "POST",
      headers: { "Content-Type": file.type, "X-Judul": encodeURIComponent(judul), "X-Nama": encodeURIComponent(nama) },
      body: file,
    })
    if (res.ok) return null
    const data = await res.json().catch(() => ({}))
    return data.error || `Gagal (${res.status})`
  } catch {
    return "Koneksi terputus. Coba lagi."
  }
}

/** Tombol + dialog kiriman foto dari pengunjung. Foto baru tayang setelah diverifikasi panitia. */
export function KirimFoto() {
  const ref = useRef<HTMLDialogElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [wilayah, setWilayah] = useState<WilayahId>("madiun")
  const [kegiatan, setKegiatan] = useState<string>(KORPRI_KEGIATAN[0].id)
  const [nama, setNama] = useState("")
  const [setuju, setSetuju] = useState(false)
  const [files, setFiles] = useState<File[]>([])
  const [problems, setProblems] = useState<string[]>([])
  const [progress, setProgress] = useState<number | null>(null)
  const [sent, setSent] = useState<number | null>(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  function pick(list: FileList | null) {
    const all = Array.from(list ?? [])
    const issues: string[] = []
    const ok = all.filter((f) => {
      if (!ALLOWED.includes(f.type)) return issues.push(`${f.name}: bukan JPG/PNG/WebP`), false
      if (f.size > KORPRI_PUBLIC_MAX_BYTES) return issues.push(`${f.name}: lebih dari ${MAX_MB} MB`), false
      return true
    })
    if (ok.length > KORPRI_PUBLIC_MAX_FILES) issues.push(`Maksimal ${KORPRI_PUBLIC_MAX_FILES} foto per kiriman; sisanya diabaikan.`)
    setFiles(ok.slice(0, KORPRI_PUBLIC_MAX_FILES))
    setProblems(issues)
  }

  async function run() {
    setProgress(0)
    setSent(null)
    const issues: string[] = []
    let okCount = 0
    for (let i = 0; i < files.length; i++) {
      const err = await send(files[i], wilayah, kegiatan, nama)
      if (err) issues.push(`${files[i].name}: ${err}`)
      else okCount++
      setProgress(i + 1)
      if (err && /terlalu banyak|penuh/i.test(err)) break
    }
    setProblems(issues)
    setSent(okCount)
    setFiles([])
    if (fileRef.current) fileRef.current.value = ""
    setProgress(null)
  }

  const sending = progress !== null

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="kp-btn kp-btn-primary shrink-0">
        <Send className="h-4 w-4" aria-hidden />
        Kirim Fotomu
      </button>

      <dialog ref={ref} className="kp-dialog" aria-label="Kirim foto" onClose={() => setOpen(false)}>
        <div className="flex h-full flex-col overflow-y-auto">
          <div className="flex items-center justify-between gap-4 p-4 sm:p-6">
            <p className="kp-overline text-[var(--kp-on-dark-2)]">Kirim foto kegiatan</p>
            <button type="button" className="kp-iconbtn" aria-label="Tutup" onClick={() => setOpen(false)}>
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>

          <div className="mx-auto w-full max-w-xl px-4 pb-10 sm:px-6">
            {sent !== null && sent > 0 && (
              <div role="status" className="mb-6 flex items-start gap-3 rounded-2xl bg-white/10 p-4">
                <Check className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
                <p>
                  <strong>{sent} foto terkirim.</strong> Panitia akan memeriksanya dulu; foto yang layak akan tampil di galeri.
                </p>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold">
                Kabupaten
                <select value={wilayah} onChange={(e) => setWilayah(e.target.value as WilayahId)} disabled={sending} className={input}>
                  {KORPRI_WILAYAH.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.nama}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-semibold">
                Jenis kegiatan
                <select value={kegiatan} onChange={(e) => setKegiatan(e.target.value)} disabled={sending} className={input}>
                  {KORPRI_KEGIATAN.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="mt-4 block text-sm font-semibold">
              Nama (opsional)
              <input
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                maxLength={60}
                autoComplete="name"
                placeholder="Dicantumkan sebagai pengirim"
                disabled={sending}
                className={input}
              />
            </label>

            <label className="mt-4 block text-sm font-semibold">
              Foto (JPG, PNG, WebP · maks {MAX_MB} MB · hingga {KORPRI_PUBLIC_MAX_FILES} foto)
              <input
                ref={fileRef}
                type="file"
                accept={ALLOWED.join(",")}
                multiple
                disabled={sending}
                onChange={(e) => pick(e.target.files)}
                className="mt-1.5 block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-white file:px-4 file:py-2.5 file:text-sm file:font-semibold file:text-slate-900"
              />
            </label>

            <label className="mt-5 flex items-start gap-3 text-sm text-[var(--kp-on-dark-2)]">
              <input type="checkbox" checked={setuju} onChange={(e) => setSetuju(e.target.checked)} className="mt-1 h-4 w-4 shrink-0" />
              <span>
                Saya pemilik foto ini dan mengizinkan panitia menampilkan serta membagikannya di galeri HUT KORPRI ke-55 bila
                lolos verifikasi. Lokasi dan data kamera pada foto dihapus otomatis.
              </span>
            </label>

            {problems.length > 0 && (
              <ul className="mt-4 space-y-1 text-sm text-red-300" role="alert">
                {problems.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            )}

            <button
              type="button"
              onClick={run}
              disabled={!setuju || files.length === 0 || sending}
              className="kp-btn kp-btn-light mt-6 w-full disabled:opacity-50"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
              {sending ? `Mengirim ${progress}/${files.length}…` : files.length ? `Kirim ${files.length} foto` : "Kirim"}
            </button>
          </div>
        </div>
      </dialog>
    </>
  )
}
