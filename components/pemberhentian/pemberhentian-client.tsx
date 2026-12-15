"use client"

import { useState } from "react"
import { Download, FileDown, Loader2, Upload } from "lucide-react"
import { toast } from "sonner"
import { Toaster } from "@/components/ui/sonner"
import { PEMBERHENTIAN_MAX_ROWS, type ParsedRow } from "@/lib/pemberhentian"

const API = "/qr-signer/api/admin/pemberhentian"

export function PemberhentianClient() {
  const [rows, setRows] = useState<ParsedRow[]>([])
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState<number | "bulk" | null>(null)

  async function onFile(file: File | undefined) {
    if (!file) return
    setUploading(true)
    try {
      const form = new FormData()
      form.append("file", file)
      const res = await fetch(`${API}/parse`, { method: "POST", body: form })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || "Gagal membaca Excel")
      setRows(data.rows)
      setSelected(new Set())
      if (!data.rows.length) toast.error("Tidak ada baris data di Excel")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal membaca Excel")
    } finally {
      setUploading(false)
    }
  }

  async function cetak(excelRows: number[], marker: number | "bulk") {
    setBusy(marker)
    try {
      const payload = rows.filter((r) => excelRows.includes(r.excelRow)).map((r) => r.row)
      const res = await fetch(`${API}/cetak`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: payload }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || "Gagal mencetak")
      }
      const blob = await res.blob()
      const cd = res.headers.get("Content-Disposition") || ""
      const star = /filename\*=UTF-8''([^;]+)/.exec(cd)
      const name = star ? decodeURIComponent(star[1]) : "SK Pemberhentian.pdf"
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = name
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal mencetak")
    } finally {
      setBusy(null)
    }
  }

  const valid = rows.filter((r) => r.errors.length === 0)
  const allValidSelected = valid.length > 0 && valid.every((r) => selected.has(r.excelRow))

  function toggleAll() {
    setSelected(allValidSelected ? new Set() : new Set(valid.map((r) => r.excelRow)))
  }
  function toggle(n: number) {
    const next = new Set(selected)
    if (next.has(n)) next.delete(n)
    else next.add(n)
    setSelected(next)
  }

  return (
    <div className="space-y-4">
      <Toaster />
      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-600 hover:bg-slate-50">
        {uploading ? <Loader2 className="size-5 animate-spin" /> : <Upload className="size-5" />}
        <span>{uploading ? "Membaca Excel…" : "Pilih file Excel (.xlsx, sheet “BUP”)"}</span>
        <input
          type="file"
          accept=".xlsx"
          className="hidden"
          disabled={uploading}
          onChange={(e) => {
            void onFile(e.target.files?.[0])
            e.target.value = ""
          }}
        />
      </label>

      {rows.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">
              {rows.length} baris, {valid.length} siap cetak, {rows.length - valid.length} bermasalah.
            </p>
            <button
              type="button"
              disabled={busy !== null || selected.size === 0 || selected.size > PEMBERHENTIAN_MAX_ROWS}
              onClick={() => cetak([...selected], "bulk")}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {busy === "bulk" ? <Loader2 className="size-4 animate-spin" /> : <FileDown className="size-4" />}
              Cetak terpilih ({selected.size})
            </button>
          </div>
          {selected.size > PEMBERHENTIAN_MAX_ROWS && (
            <p className="text-sm text-red-600">Maksimal {PEMBERHENTIAN_MAX_ROWS} baris per cetak.</p>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-3">
                    <input type="checkbox" checked={allValidSelected} onChange={toggleAll} aria-label="Pilih semua" />
                  </th>
                  <th className="p-3">No SK</th>
                  <th className="p-3">Nama</th>
                  <th className="p-3">NIP</th>
                  <th className="p-3">OPD</th>
                  <th className="p-3">Status</th>
                  <th className="p-3" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const ok = r.errors.length === 0
                  return (
                    <tr key={r.excelRow} className="border-t border-slate-100 align-top">
                      <td className="p-3">
                        <input
                          type="checkbox"
                          disabled={!ok}
                          checked={selected.has(r.excelRow)}
                          onChange={() => toggle(r.excelRow)}
                          aria-label={`Pilih ${r.row.nama}`}
                        />
                      </td>
                      <td className="p-3">{r.row.nomorSk}</td>
                      <td className="p-3 font-medium text-slate-900">{r.row.nama}</td>
                      <td className="p-3 font-mono text-xs">{r.row.nip}</td>
                      <td className="p-3">{r.row.opd}</td>
                      <td className="p-3">
                        {ok ? (
                          <span className="text-emerald-600">Siap</span>
                        ) : (
                          <ul className="list-disc pl-4 text-red-600">
                            {r.errors.map((e) => (
                              <li key={e}>{e}</li>
                            ))}
                          </ul>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          disabled={!ok || busy !== null}
                          onClick={() => cetak([r.excelRow], r.excelRow)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 disabled:opacity-50"
                        >
                          {busy === r.excelRow ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
                          PDF
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
