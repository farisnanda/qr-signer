"use client"

import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowDown, ArrowUp, ExternalLink, Loader2, Trash2, Upload } from "lucide-react"

type Video = { id: string; judul: string; ukuran: number; aktif: boolean }
type Channel = { id: string; slug: string; nama: string; aktif: boolean; videos: Video[] }

const ALLOWED = ["video/mp4", "video/webm"]

function formatSize(bytes: number) {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

async function call(method: string, url: string, body?: unknown): Promise<string | null> {
  try {
    const res = await fetch(url, {
      method,
      credentials: "include",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
    if (res.ok) return null
    const data = await res.json().catch(() => ({}))
    return data.error || `Gagal (${res.status})`
  } catch {
    return "Terjadi kesalahan koneksi."
  }
}

const API = "/qr-signer/api/admin/tv"
const MAX_RETRY = 6

type Reply = { status: number; data: { error?: string; received?: number; uploadId?: string; chunkSize?: number } }

/** Satu request XHR (fetch tak melaporkan progres upload). status 0 = gangguan jaringan. */
function send(method: string, url: string, body: Blob | string | null, headers: Record<string, string>, onSent?: (loaded: number) => void): Promise<Reply> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest()
    xhr.open(method, url)
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v)
    if (onSent) xhr.upload.onprogress = (e) => onSent(e.loaded)
    xhr.onload = () => {
      let data: Reply["data"] = {}
      try {
        data = JSON.parse(xhr.responseText)
      } catch {}
      resolve({ status: xhr.status, data })
    }
    xhr.onerror = xhr.ontimeout = () => resolve({ status: 0, data: {} })
    xhr.send(body)
  })
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Unggah per potongan: tiap request kecil sehingga tak kena batas ukuran/waktu
 * di server atau proxy, dan potongan yang gagal diulang tanpa mengulang dari awal.
 */
async function uploadVideo(channelId: string, file: File, judul: string, onProgress: (f: number) => void): Promise<void> {
  const json = { "Content-Type": "application/json" }
  const init = await send("POST", `${API}/channels/${channelId}/uploads`, JSON.stringify({ judul, contentType: file.type, size: file.size }), json)
  if (init.status !== 200 || !init.data.uploadId || !init.data.chunkSize) {
    throw new Error(init.data.error || (init.status === 0 ? "Koneksi terputus saat mengunggah." : `Gagal (${init.status})`))
  }
  const url = `${API}/uploads/${init.data.uploadId}`
  const { chunkSize } = init.data

  try {
    let offset = 0
    let failures = 0
    while (offset < file.size) {
      const end = Math.min(offset + chunkSize, file.size)
      const res = await send("PUT", `${url}?offset=${offset}`, file.slice(offset, end), { "Content-Type": "application/octet-stream" }, (loaded) =>
        onProgress((offset + loaded) / file.size),
      )
      if (res.status === 200) {
        offset = end
        failures = 0
        onProgress(offset / file.size)
        continue
      }
      // Server sudah lebih maju/mundur dari klien (mis. balasan hilang): sinkronkan lalu lanjut.
      if (res.status === 409 && typeof res.data.received === "number") {
        offset = res.data.received
        continue
      }
      const retryable = res.status === 0 || res.status >= 500
      if (!retryable || ++failures > MAX_RETRY) {
        throw new Error(res.data.error || (res.status === 0 ? "Koneksi terputus saat mengunggah." : `Gagal (${res.status})`))
      }
      await wait(Math.min(1000 * 2 ** (failures - 1), 15000))
      // Potongan mungkin sempat tersimpan sebelum koneksi putus; tanya posisi sebenarnya.
      const st = await send("GET", url, null, {})
      if (st.status === 200 && typeof st.data.received === "number") offset = st.data.received
    }

    const done = await send("POST", url, null, {})
    if (done.status !== 200) throw new Error(done.data.error || `Gagal menyelesaikan unggahan (${done.status})`)
  } catch (e) {
    await send("DELETE", url, null, {}) // buang potongan yang sudah masuk
    throw e
  }
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? "bg-blue-600" : "bg-slate-300"}`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "left-[22px]" : "left-0.5"}`}
      />
    </button>
  )
}

function ChannelCard({ channel, maxMb }: { channel: Channel; maxMb: number }) {
  const router = useRouter()
  const fileRef = useRef<HTMLInputElement>(null)
  const [judul, setJudul] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  async function run(fn: () => Promise<string | null>) {
    setBusy(true)
    setError("")
    const err = await fn()
    if (err) setError(err)
    setBusy(false)
    router.refresh()
  }

  function pickFile(f: File | null) {
    setError("")
    if (f && !ALLOWED.includes(f.type)) {
      setError("Format tidak didukung. Gunakan MP4 atau WebM.")
      setFile(null)
      return
    }
    if (f && f.size > maxMb * 1024 * 1024) {
      setError(`File terlalu besar (maks ${maxMb} MB).`)
      setFile(null)
      return
    }
    setFile(f)
    if (f && !judul) setJudul(f.name.replace(/\.[^.]+$/, ""))
  }

  async function upload() {
    if (!file) return
    setError("")
    setProgress(0)
    try {
      await uploadVideo(channel.id, file, judul || file.name, setProgress)
      setFile(null)
      setJudul("")
      if (fileRef.current) fileRef.current.value = ""
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unggah gagal")
    }
    setProgress(null)
    router.refresh()
  }

  const publicPath = `/qr-signer/tv/${channel.slug}`
  const uploading = progress !== null

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
        <div className="min-w-0">
          <h2 className="truncate text-base font-bold text-slate-900">{channel.nama}</h2>
          <a
            href={publicPath}
            target="_blank"
            rel="noreferrer"
            className="mt-0.5 inline-flex items-center gap-1 font-mono text-xs text-blue-700 hover:underline"
          >
            {publicPath}
            <ExternalLink className="h-3 w-3" aria-hidden />
          </a>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs font-medium text-slate-600">{channel.aktif ? "Tayang" : "Disembunyikan"}</span>
          <Switch
            checked={channel.aktif}
            label={`Tayangkan saluran ${channel.nama}`}
            onChange={() => run(() => call("PATCH", `/qr-signer/api/admin/tv/channels/${channel.id}`, { aktif: !channel.aktif }))}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (confirm(`Hapus saluran "${channel.nama}" beserta ${channel.videos.length} videonya? Tidak bisa dibatalkan.`))
                run(() => call("DELETE", `/qr-signer/api/admin/tv/channels/${channel.id}`))
            }}
            aria-label={`Hapus saluran ${channel.nama}`}
            className="rounded-lg p-2 text-slate-500 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </header>

      {channel.videos.length === 0 ? (
        <p className="p-6 text-center text-sm text-slate-500">Belum ada video. Unggah video pertama di bawah.</p>
      ) : (
        <ol className="divide-y divide-slate-100">
          {channel.videos.map((v, i) => (
            <li key={v.id} className="flex items-center gap-3 px-4 py-3">
              <span className="w-6 shrink-0 text-center text-xs font-semibold text-slate-400">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className={`truncate text-sm font-medium ${v.aktif ? "text-slate-900" : "text-slate-400 line-through"}`}>
                  {v.judul}
                </p>
                <p className="text-xs text-slate-500">{formatSize(v.ukuran)}</p>
              </div>
              <Switch
                checked={v.aktif}
                label={`Tayangkan ${v.judul}`}
                onChange={() => run(() => call("PATCH", `/qr-signer/api/admin/tv/videos/${v.id}`, { aktif: !v.aktif }))}
              />
              <div className="flex items-center">
                <button
                  type="button"
                  disabled={busy || i === 0}
                  onClick={() => run(() => call("PATCH", `/qr-signer/api/admin/tv/videos/${v.id}`, { direction: "up" }))}
                  aria-label={`Naikkan ${v.judul}`}
                  className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 disabled:opacity-30"
                >
                  <ArrowUp className="h-4 w-4" aria-hidden />
                </button>
                <button
                  type="button"
                  disabled={busy || i === channel.videos.length - 1}
                  onClick={() => run(() => call("PATCH", `/qr-signer/api/admin/tv/videos/${v.id}`, { direction: "down" }))}
                  aria-label={`Turunkan ${v.judul}`}
                  className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 disabled:opacity-30"
                >
                  <ArrowDown className="h-4 w-4" aria-hidden />
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (confirm(`Hapus video "${v.judul}"?`)) run(() => call("DELETE", `/qr-signer/api/admin/tv/videos/${v.id}`))
                  }}
                  aria-label={`Hapus ${v.judul}`}
                  className="rounded-lg p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}

      <div className="space-y-3 border-t border-slate-100 bg-slate-50/60 p-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <div>
            <label htmlFor={`file-${channel.id}`} className="mb-1 block text-xs font-medium text-slate-700">
              Berkas video (MP4 / WebM, maks {maxMb} MB)
            </label>
            <input
              id={`file-${channel.id}`}
              ref={fileRef}
              type="file"
              accept="video/mp4,video/webm"
              disabled={uploading}
              onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-200 file:px-3 file:py-2 file:text-sm file:font-medium file:text-slate-800 hover:file:bg-slate-300"
            />
          </div>
          <div>
            <label htmlFor={`judul-${channel.id}`} className="mb-1 block text-xs font-medium text-slate-700">
              Judul
            </label>
            <input
              id={`judul-${channel.id}`}
              value={judul}
              maxLength={120}
              onChange={(e) => setJudul(e.target.value)}
              disabled={uploading}
              placeholder="Terisi otomatis dari nama file"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm placeholder:text-slate-400"
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={upload}
              disabled={!file || uploading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Upload className="h-4 w-4" aria-hidden />}
              {uploading ? "Mengunggah…" : "Unggah"}
            </button>
          </div>
        </div>

        {uploading && (
          <div role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-2 overflow-hidden rounded-full bg-slate-200">
              <div className="h-full rounded-full bg-blue-600 transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {Math.round(progress * 100)}%
              {progress >= 1 ? " — menyelesaikan…" : ""}
            </p>
          </div>
        )}
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      </div>
    </section>
  )
}

export function TvManager({ channels, maxMb }: { channels: Channel[]; maxMb: number }) {
  const router = useRouter()
  const [nama, setNama] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  async function create(e: React.FormEvent) {
    e.preventDefault()
    if (!nama.trim()) return
    setLoading(true)
    setError("")
    const err = await call("POST", "/qr-signer/api/admin/tv/channels", { nama })
    if (err) setError(err)
    else setNama("")
    setLoading(false)
    router.refresh()
  }

  return (
    <div className="space-y-6">
      <form onSubmit={create} className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="min-w-[200px] flex-1">
          <label htmlFor="nama-saluran" className="mb-1 block text-sm font-medium text-slate-700">
            Saluran baru
          </label>
          <input
            id="nama-saluran"
            value={nama}
            maxLength={60}
            onChange={(e) => setNama(e.target.value)}
            placeholder="mis. Info Sumpah PNS"
            className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm placeholder:text-slate-400"
          />
        </div>
        <button
          type="submit"
          disabled={loading || !nama.trim()}
          className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Membuat…" : "Buat Saluran"}
        </button>
        {error && <p className="w-full rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      </form>

      {channels.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
          Belum ada saluran. Buat saluran pertama di atas.
        </p>
      ) : (
        channels.map((c) => <ChannelCard key={c.id} channel={c} maxMb={maxMb} />)
      )}
    </div>
  )
}
