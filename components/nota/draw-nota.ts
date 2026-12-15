import { formatRupiah, lineTotal, wrapText, type NotaItem } from "@/lib/nota/format"

export const NOTA_WIDTH = 384
const FONT = "22px monospace"
const FONT_BOLD = "bold 22px monospace"
const LOGO_MAX_H = 160
const qtyNf = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 })

/** Pecah per baris baru, lalu bungkus tiap baris. */
function wrapLines(text: string, cols: number): string[] {
  return text.split(/\r?\n/).flatMap((l) => (l.trim() ? wrapText(l, cols) : []))
}

const LINE_H = 28
const PAD = 8

export type NotaModel = {
  namaUsaha: string
  alamat: string
  footer: string
  logo: CanvasImageSource | null
  logoSize: { width: number; height: number } | null
  items: NotaItem[] // hanya baris valid
  /** Teks bebas (diketik admin); kosong = baris dilewati. */
  tanggal: string
  nomor: string
}

export function nomorNota(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
}

export function tanggalTeks(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0")
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`
}

type Op = { text: string; x: "left" | "center" | "right"; bold?: boolean; row: number }

/** Menggambar nota 384 px lebar di canvas (tinggi menyesuaikan isi). Mengembalikan tinggi. */
export function drawNota(canvas: HTMLCanvasElement, model: NotaModel): number {
  const ctx = canvas.getContext("2d", { willReadFrequently: true })
  if (!ctx) return 0
  ctx.font = FONT
  const charW = ctx.measureText("0").width || 12
  const cols = Math.max(8, Math.floor((NOTA_WIDTH - PAD * 2) / charW))
  const rule = "-".repeat(cols)

  const ops: Op[] = []
  let row = 0
  const push = (text: string, x: Op["x"], bold = false) => ops.push({ text, x, bold, row })
  const next = () => row++

  let logoW = 0
  let logoHt = 0
  if (model.logo && model.logoSize && model.logoSize.width > 0 && model.logoSize.height > 0) {
    const sc = Math.min(1, NOTA_WIDTH / model.logoSize.width, LOGO_MAX_H / model.logoSize.height)
    logoW = Math.round(model.logoSize.width * sc)
    logoHt = Math.round(model.logoSize.height * sc)
  }
  const logoH = logoHt ? logoHt + 10 : 0

  if (model.namaUsaha.trim()) for (const l of wrapText(model.namaUsaha, cols)) { push(l, "center", true); next() }
  if (model.alamat.trim()) for (const l of wrapLines(model.alamat, cols)) { push(l, "center"); next() }
  push(rule, "left"); next()
  if (model.tanggal.trim()) { push(model.tanggal.trim(), "left"); next() }
  if (model.nomor.trim()) { push(`No: ${model.nomor.trim()}`, "left"); next() }
  push(rule, "left"); next()
  let total = 0
  for (const it of model.items) {
    const lt = lineTotal(it)
    total += lt
    for (const l of wrapText(it.nama, cols)) { push(l, "left"); next() }
    push(`${qtyNf.format(it.qty)} x ${formatRupiah(it.harga)}`, "left")
    push(formatRupiah(lt), "right")
    next()
  }
  push(rule, "left"); next()
  push("TOTAL", "left", true)
  push(formatRupiah(total), "right", true)
  next()
  if (model.footer.trim()) {
    next()
    for (const l of wrapLines(model.footer, cols)) { push(l, "center"); next() }
  }

  const height = PAD + logoH + row * LINE_H + PAD + 8
  canvas.width = NOTA_WIDTH
  canvas.height = height
  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, NOTA_WIDTH, height)
  ctx.fillStyle = "#000"
  ctx.textBaseline = "top"

  if (model.logo && logoHt) {
    ctx.drawImage(model.logo, Math.round((NOTA_WIDTH - logoW) / 2), PAD, logoW, logoHt)
  }
  for (const op of ops) {
    ctx.font = op.bold ? FONT_BOLD : FONT
    const y = PAD + logoH + op.row * LINE_H
    if (op.x === "left") {
      ctx.textAlign = "left"
      ctx.fillText(op.text, PAD, y)
    } else if (op.x === "right") {
      ctx.textAlign = "right"
      ctx.fillText(op.text, NOTA_WIDTH - PAD, y)
    } else {
      ctx.textAlign = "center"
      ctx.fillText(op.text, NOTA_WIDTH / 2, y)
    }
  }
  return height
}
