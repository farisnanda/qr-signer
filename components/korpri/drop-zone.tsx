"use client"

import { useRef, useState } from "react"
import { UploadCloud } from "lucide-react"

const TONE = {
  light: {
    base: "border-slate-300 bg-slate-50 text-slate-700 hover:border-slate-400",
    over: "border-blue-600 bg-blue-50 text-blue-800",
    muted: "text-slate-500",
  },
  dark: {
    base: "border-white/30 bg-white/5 text-white hover:border-white/50",
    over: "border-white bg-white/15 text-white",
    muted: "text-white/60",
  },
} as const

/**
 * Area unggah: tarik-dan-lepas atau klik untuk memilih berkas (juga bisa lewat keyboard).
 * Pemfilteran jenis/ukuran tetap tugas pemanggil; di sini hanya menyerahkan daftar berkas.
 */
export function DropZone({
  onFiles,
  accept,
  disabled = false,
  tone = "light",
  hint,
  selected = 0,
}: {
  onFiles: (files: File[]) => void
  accept: string[]
  disabled?: boolean
  tone?: keyof typeof TONE
  hint: string
  selected?: number
}) {
  const [over, setOver] = useState(false)
  const depth = useRef(0) // dragenter/leave menyala pada tiap elemen anak; hitung kedalaman agar tak berkedip
  const t = TONE[tone]

  return (
    <label
      onDragEnter={(e) => {
        e.preventDefault()
        if (disabled) return
        depth.current++
        setOver(true)
      }}
      onDragOver={(e) => {
        e.preventDefault()
        e.dataTransfer.dropEffect = disabled ? "none" : "copy"
      }}
      onDragLeave={() => {
        depth.current = Math.max(0, depth.current - 1)
        if (depth.current === 0) setOver(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        depth.current = 0
        setOver(false)
        if (disabled) return
        const files = Array.from(e.dataTransfer.files)
        if (files.length) onFiles(files)
      }}
      className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-colors duration-200 focus-within:ring-2 focus-within:ring-blue-500 ${over ? t.over : t.base} ${disabled ? "pointer-events-none opacity-50" : ""}`}
    >
      <UploadCloud className={`h-7 w-7 transition-transform duration-300 ${over ? "-translate-y-1 scale-110" : ""}`} aria-hidden />
      <span className="text-sm font-semibold">{over ? "Lepaskan untuk memilih foto" : "Tarik foto ke sini, atau klik untuk memilih"}</span>
      <span className={`text-xs ${t.muted}`}>{hint}</span>
      {selected > 0 && <span className="text-sm font-bold">{selected} foto dipilih</span>}
      <input
        type="file"
        accept={accept.join(",")}
        multiple
        disabled={disabled}
        className="sr-only"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          e.target.value = "" // pilih berkas yang sama lagi tetap memicu onChange
          if (files.length) onFiles(files)
        }}
      />
    </label>
  )
}
