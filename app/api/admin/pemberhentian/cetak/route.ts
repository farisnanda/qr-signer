import { NextResponse } from "next/server"
import JSZip from "jszip"
import { requireAdminRole } from "@/lib/security"
import { PEMBERHENTIAN_MAX_ROWS, PEMBERHENTIAN_ROLES, validateRow, type PemberhentianRow } from "@/lib/pemberhentian"
import { buatSkPdf } from "@/lib/pemberhentian-pdf"

export const runtime = "nodejs"
export const maxDuration = 300

const FIELDS: (keyof PemberhentianRow)[] = [
  "tanggalSurat", "nomorSk", "nama", "nip", "tglLahir", "usia", "usiaKapital", "opd",
  "pendidikan", "jurusan", "tahunLulus", "jenisJabatan", "namaJabatan", "tmt", "tembusan",
]

function sanitize(input: unknown): PemberhentianRow | null {
  if (!input || typeof input !== "object") return null
  const o = input as Record<string, unknown>
  const row = {} as PemberhentianRow
  for (const f of FIELDS) row[f] = typeof o[f] === "string" ? (o[f] as string).slice(0, 300) : ""
  return row
}

function disposition(name: string) {
  const ascii = name.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "")
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`
}

export async function POST(req: Request) {
  const session = await requireAdminRole(PEMBERHENTIAN_ROLES)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const body = await req.json().catch(() => null)
  const list: unknown[] = Array.isArray(body?.rows) ? body.rows : []
  if (list.length === 0) return NextResponse.json({ error: "Tidak ada baris dipilih" }, { status: 400 })
  if (list.length > PEMBERHENTIAN_MAX_ROWS) {
    return NextResponse.json({ error: `Maksimal ${PEMBERHENTIAN_MAX_ROWS} baris per cetak` }, { status: 400 })
  }
  const rows: PemberhentianRow[] = []
  for (const item of list) {
    const row = sanitize(item)
    if (!row || validateRow(row).length) {
      return NextResponse.json({ error: `Data tidak valid: ${row?.nama || "?"}` }, { status: 400 })
    }
    rows.push(row)
  }

  try {
    const results: { fileName: string; pdf: Buffer }[] = []
    const CONCURRENCY = 8
    for (let i = 0; i < rows.length; i += CONCURRENCY) {
      results.push(...(await Promise.all(rows.slice(i, i + CONCURRENCY).map(buatSkPdf))))
    }

    if (results.length === 1) {
      return new Response(new Uint8Array(results[0].pdf), {
        headers: { "Content-Type": "application/pdf", "Content-Disposition": disposition(results[0].fileName) },
      })
    }
    const zip = new JSZip()
    const used = new Set<string>()
    for (const r of results) {
      let name = r.fileName
      for (let n = 2; used.has(name); n++) name = r.fileName.replace(/\.pdf$/, `_${n}.pdf`)
      used.add(name)
      zip.file(name, r.pdf)
    }
    const out = await zip.generateAsync({ type: "uint8array" })
    return new Response(out as BodyInit, {
      headers: { "Content-Type": "application/zip", "Content-Disposition": disposition("SK Pemberhentian.zip") },
    })
  } catch (err) {
    console.error("cetak SK pemberhentian gagal", err)
    return NextResponse.json({ error: "Gagal membuat PDF. Coba lagi." }, { status: 500 })
  }
}
