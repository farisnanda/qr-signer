"use client"

import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { ExternalLink, Loader2, Trash2, Upload } from "lucide-react"
import { KORPRI_DENAH, KORPRI_KEGIATAN, KORPRI_WILAYAH, type KorpriSettingData, type WilayahId } from "@/lib/korpri-shared"

type Foto = {
  id: string
  wilayah: string
  kegiatan: string
  judul: string
  aktif: boolean
  ukuran: number
  menunggu: boolean
  pengunggah: string | null
}

const API = "/qr-signer/api/admin/korpri"
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/svg+xml"]
const MAX_MB = 30
const MAX_RETRY = 3

const field = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
const card = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"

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

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Kirim satu foto; ulangi bila jaringan putus / server error sementara. */
async function uploadOne(file: File, wilayah: string, kegiatan: string): Promise<string | null> {
  const judul = file.name.replace(/\.[^.]+$/, "")
  const url = `${API}/foto?wilayah=${wilayah}&kegiatan=${kegiatan}&judul=${encodeURIComponent(judul)}`
  for (let attempt = 0; attempt <= MAX_RETRY; attempt++) {
    try {
      const res = await fetch(url, { method: "PUT", credentials: "include", headers: { "Content-Type": file.type }, body: file })
      if (res.ok) return null
      const data = await res.json().catch(() => ({}))
      if (res.status < 500) return data.error || `Gagal (${res.status})`
    } catch {
      /* jaringan putus: coba lagi */
    }
    if (attempt < MAX_RETRY) await wait(1000 * 2 ** attempt)
  }
  return "Koneksi terputus. Coba unggah ulang."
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
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "left-[22px]" : "left-0.5"}`} />
    </button>
  )
}

function SettingCard({ setting }: { setting: KorpriSettingData }) {
  const router = useRouter()
  const [slug, setSlug] = useState(setting.slug)
  const [aktif, setAktif] = useState(setting.aktif)
  const [album, setAlbum] = useState({
    albumMadiun: setting.albumMadiun ?? "",
    albumPacitan: setting.albumPacitan ?? "",
    albumTrenggalek: setting.albumTrenggalek ?? "",
  })
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  async function save() {
    setBusy(true)
    setMsg(null)
    const err = await call("PUT", `${API}/setting`, { slug, aktif, ...album })
    setMsg(err ? { ok: false, text: err } : { ok: true, text: "Tersimpan." })
    setBusy(false)
    if (!err) router.refresh()
  }

  const path = `/qr-signer/${slug.trim().toLowerCase().replace(/^\/+|\/+$/g, "")}`

  return (
    <section className={card}>
      <h2 className="text-base font-bold text-slate-900">Pengaturan halaman</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
        <label className="block">
          <span className="text-sm font-medium text-slate-700">Prefix alamat</span>
          <div className="mt-1 flex items-center gap-2">
            <span className="shrink-0 font-mono text-sm text-slate-500">/qr-signer/</span>
            <input value={slug} onChange={(e) => setSlug(e.target.value)} className={`${field} font-mono`} spellCheck={false} maxLength={40} />
          </div>
        </label>
        <div className="flex items-center gap-3 pb-2">
          <span className="text-sm font-medium text-slate-700">{aktif ? "Tayang" : "Disembunyikan"}</span>
          <Switch checked={aktif} onChange={() => setAktif((v) => !v)} label="Tayangkan halaman" />
        </div>
      </div>
      <a href={path} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 font-mono text-xs text-blue-700 hover:underline">
        {path}
        <ExternalLink className="h-3 w-3" aria-hidden />
      </a>
      <p className="mt-1 text-xs text-slate-500">Alamat berubah setelah disimpan; tautan lama langsung tidak berlaku.</p>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {(
          [
            ["albumMadiun", "Album Drive Kab. Madiun"],
            ["albumPacitan", "Album Drive Kab. Pacitan"],
            ["albumTrenggalek", "Album Drive Kab. Trenggalek"],
          ] as const
        ).map(([k, label]) => (
          <label key={k} className="block">
            <span className="text-xs font-medium text-slate-600">{label} (opsional)</span>
            <input
              value={album[k]}
              onChange={(e) => setAlbum((a) => ({ ...a, [k]: e.target.value }))}
              placeholder="https://drive.google.com/…"
              className={`${field} mt-1`}
              inputMode="url"
            />
          </label>
        ))}
      </div>

      <div className="mt-5 flex items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          Simpan
        </button>
        {msg && (
          <p role="status" className={`text-sm ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>
            {msg.text}
          </p>
        )}
      </div>
    </section>
  )
}

function UploadCard() {
  const router = useRouter()
  const fileRef = useRef<HTMLInputElement>(null)
  const [wilayah, setWilayah] = useState<WilayahId>("madiun")
  const [kegiatan, setKegiatan] = useState<string>(KORPRI_KEGIATAN[0].id)
  const [files, setFiles] = useState<File[]>([])
  const [done, setDone] = useState<number | null>(null)
  const [failed, setFailed] = useState<{ name: string; error: string }[]>([])

  const uploading = done !== null

  function pick(list: FileList | null) {
    const all = Array.from(list ?? [])
    const ok = all.filter((f) => ALLOWED.includes(f.type) && f.size <= MAX_MB * 1024 * 1024)
    setFailed(
      all
        .filter((f) => !ok.includes(f))
        .map((f) => ({ name: f.name, error: ALLOWED.includes(f.type) ? `Lebih dari ${MAX_MB} MB` : "Bukan JPG/PNG/WebP/SVG" })),
    )
    setFiles(ok)
  }

  async function run() {
    setDone(0)
    const errors: { name: string; error: string }[] = []
    for (let i = 0; i < files.length; i++) {
      const err = await uploadOne(files[i], wilayah, kegiatan)
      if (err) errors.push({ name: files[i].name, error: err })
      setDone(i + 1)
    }
    setFailed(errors)
    setFiles([])
    if (fileRef.current) fileRef.current.value = ""
    setDone(null)
    router.refresh()
  }

  return (
    <section className={card}>
      <h2 className="text-base font-bold text-slate-900">Unggah foto</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs font-medium text-slate-600">Kabupaten</span>
          <select value={wilayah} onChange={(e) => setWilayah(e.target.value as WilayahId)} disabled={uploading} className={`${field} mt-1`}>
            {KORPRI_WILAYAH.map((w) => (
              <option key={w.id} value={w.id}>
                {w.nama}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-xs font-medium text-slate-600">Jenis kegiatan</span>
          <select value={kegiatan} onChange={(e) => setKegiatan(e.target.value)} disabled={uploading} className={`${field} mt-1`}>
            {KORPRI_KEGIATAN.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama}
              </option>
            ))}
            <option value={KORPRI_DENAH}>Denah lokasi (bukan foto galeri)</option>
          </select>
        </label>
      </div>
      <label className="mt-3 block">
        <span className="text-xs font-medium text-slate-600">Berkas (JPG / PNG / WebP / SVG, maks {MAX_MB} MB per foto; boleh banyak sekaligus)</span>
        <input
          ref={fileRef}
          type="file"
          accept={ALLOWED.join(",")}
          multiple
          disabled={uploading}
          onChange={(e) => pick(e.target.files)}
          className="mt-1 block w-full text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200"
        />
      </label>
      {kegiatan === KORPRI_DENAH && (
        <p className="mt-2 text-xs text-slate-500">Denah terbaru yang diunggah untuk tiap kabupaten dipakai di tombol “Lihat Denah Titik Layanan”.</p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={run}
          disabled={files.length === 0 || uploading}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
        >
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Upload className="h-4 w-4" aria-hidden />}
          {uploading ? `Mengunggah ${done}/${files.length}…` : files.length ? `Unggah ${files.length} foto` : "Unggah"}
        </button>
        {uploading && (
          <div className="h-2 w-40 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={done} aria-valuemax={files.length}>
            <div className="h-full bg-blue-600 transition-[width]" style={{ width: `${(done / files.length) * 100}%` }} />
          </div>
        )}
      </div>

      {failed.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm text-red-600" role="alert">
          {failed.map((f) => (
            <li key={f.name}>
              {f.name}: {f.error}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function PhotoList({ fotos }: { fotos: Foto[] }) {
  const router = useRouter()
  const [filter, setFilter] = useState<string>("all")
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState("")

  const list = fotos.filter((f) => filter === "all" || f.wilayah === filter)

  async function act(id: string, fn: () => Promise<string | null>) {
    setBusy(id)
    setError("")
    const err = await fn()
    if (err) setError(err)
    setBusy(null)
    router.refresh()
  }

  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold text-slate-900">
          Foto <span className="font-normal text-slate-500">({list.length})</span>
        </h2>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Saring kabupaten" className={`${field} !w-auto`}>
          <option value="all">Semua kabupaten</option>
          {KORPRI_WILAYAH.map((w) => (
            <option key={w.id} value={w.id}>
              {w.nama}
            </option>
          ))}
        </select>
      </div>
      {error && (
        <p className="mt-3 text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
      {list.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">Belum ada foto.</p>
      ) : (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((f) => (
            <li key={f.id} className={`overflow-hidden rounded-xl border border-slate-200 ${f.aktif ? "" : "opacity-60"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/qr-signer/api/korpri/foto/${f.id}?v=thumb`} alt={f.judul} loading="lazy" className="aspect-[4/3] w-full bg-slate-100 object-cover" />
              <div className="space-y-2 p-3">
                <p className="truncate text-sm font-medium text-slate-900" title={f.judul}>
                  {f.judul}
                </p>
                <p className="text-xs text-slate-500">
                  {KORPRI_WILAYAH.find((w) => w.id === f.wilayah)?.nama} · {(f.ukuran / 1024 / 1024).toFixed(1)} MB
                </p>
                <select
                  value={f.kegiatan}
                  disabled={busy === f.id}
                  aria-label={`Jenis kegiatan ${f.judul}`}
                  onChange={(e) => act(f.id, () => call("PATCH", `${API}/foto/${f.id}`, { kegiatan: e.target.value }))}
                  className={`${field} !py-1.5 text-xs`}
                >
                  {KORPRI_KEGIATAN.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama}
                    </option>
                  ))}
                  <option value={KORPRI_DENAH}>Denah lokasi</option>
                </select>
                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-2">
                    <Switch checked={f.aktif} label={`Tayangkan ${f.judul}`} onChange={() => act(f.id, () => call("PATCH", `${API}/foto/${f.id}`, { aktif: !f.aktif }))} />
                    <span className="text-xs text-slate-600">{f.aktif ? "Tayang" : "Disembunyikan"}</span>
                  </div>
                  <button
                    type="button"
                    disabled={busy === f.id}
                    aria-label={`Hapus ${f.judul}`}
                    onClick={() => {
                      if (confirm(`Hapus foto "${f.judul}"? Tidak bisa dibatalkan.`)) act(f.id, () => call("DELETE", `${API}/foto/${f.id}`))
                    }}
                    className="rounded-lg p-2 text-slate-500 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Antrean verifikasi: kiriman publik tayang hanya setelah panitia menyetujui. */
function ReviewQueue({ fotos }: { fotos: Foto[] }) {
  const router = useRouter()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState("")

  async function act(id: string, fn: () => Promise<string | null>) {
    setBusy(id)
    setError("")
    const err = await fn()
    if (err) setError(err)
    setBusy(null)
    router.refresh()
  }

  if (fotos.length === 0) return null

  return (
    <section className={`${card} border-amber-300 bg-amber-50/40`}>
      <h2 className="text-base font-bold text-slate-900">
        Menunggu verifikasi <span className="font-normal text-slate-500">({fotos.length})</span>
      </h2>
      <p className="mt-1 text-xs text-slate-600">
        Kiriman dari pengunjung. Periksa kelayakannya, atur jenis kegiatan bila perlu, lalu setujui untuk menayangkan atau tolak untuk menghapus.
      </p>
      {error && (
        <p className="mt-3 text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
      <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {fotos.map((f) => (
          <li key={f.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <a href={`/qr-signer/api/korpri/foto/${f.id}`} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/qr-signer/api/korpri/foto/${f.id}?v=thumb`} alt={f.judul} loading="lazy" className="aspect-[4/3] w-full bg-slate-100 object-cover" />
            </a>
            <div className="space-y-2 p-3">
              <p className="truncate text-sm font-medium text-slate-900" title={f.judul}>
                {f.judul}
              </p>
              <p className="text-xs text-slate-500">
                {KORPRI_WILAYAH.find((w) => w.id === f.wilayah)?.nama} · {f.pengunggah ?? "Anonim"}
              </p>
              <select
                value={f.kegiatan}
                disabled={busy === f.id}
                aria-label={`Jenis kegiatan ${f.judul}`}
                onChange={(e) => act(f.id, () => call("PATCH", `${API}/foto/${f.id}`, { kegiatan: e.target.value }))}
                className={`${field} !py-1.5 text-xs`}
              >
                {KORPRI_KEGIATAN.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nama}
                  </option>
                ))}
              </select>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  disabled={busy === f.id}
                  onClick={() => act(f.id, () => call("PATCH", `${API}/foto/${f.id}`, { aktif: true }))}
                  className="flex-1 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                >
                  Setujui
                </button>
                <button
                  type="button"
                  disabled={busy === f.id}
                  onClick={() => act(f.id, () => call("DELETE", `${API}/foto/${f.id}`))}
                  className="flex-1 rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                >
                  Tolak
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function KorpriManager({ setting, fotos }: { setting: KorpriSettingData; fotos: Foto[] }) {
  return (
    <div className="space-y-6">
      <SettingCard setting={setting} />
      <ReviewQueue fotos={fotos.filter((f) => f.menunggu)} />
      <UploadCard />
      <PhotoList fotos={fotos.filter((f) => !f.menunggu)} />
    </div>
  )
}
