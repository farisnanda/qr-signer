import { NextResponse } from "next/server"
import * as XLSX from "xlsx"
import { requireAdminRole } from "@/lib/security"
import { PEMBERHENTIAN_ROLES, parseRows } from "@/lib/pemberhentian"

export const runtime = "nodejs"
const MAX_BYTES = 5 * 1024 * 1024

export async function POST(req: Request) {
  const session = await requireAdminRole(PEMBERHENTIAN_ROLES)
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const form = await req.formData()
  const file = form.get("file")
  if (!(file instanceof File)) return NextResponse.json({ error: "File Excel wajib diunggah" }, { status: 400 })
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "File terlalu besar (maks 5 MB)" }, { status: 400 })

  try {
    const wb = XLSX.read(Buffer.from(await file.arrayBuffer()), { type: "buffer", cellDates: true })
    const ws = wb.Sheets["BUP"] ?? wb.Sheets[wb.SheetNames[0]]
    if (!ws) return NextResponse.json({ error: "Sheet tidak ditemukan" }, { status: 400 })
    const sheet = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: "", raw: true })
    const { rows, missingHeaders } = parseRows(sheet)
    if (missingHeaders.length) {
      return NextResponse.json({ error: `Kolom wajib tidak ada: ${missingHeaders.join(", ")}` }, { status: 400 })
    }
    return NextResponse.json({ rows })
  } catch {
    return NextResponse.json({ error: "File Excel tidak bisa dibaca" }, { status: 400 })
  }
}
