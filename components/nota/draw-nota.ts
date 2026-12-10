import { formatRupiah, lineTotal, wrapText, type NotaItem } from "@/lib/nota/format"

export const NOTA_WIDTH = 384
const FONT = "22px monospace"
const FONT_BOLD = "bold 22px monospace"
const LINE_H = 28
const PAD = 8

export type NotaModel = {
  namaUsaha: string
  alamat: string
  footer: string
  logo: CanvasImageSource | null
  logoSize: { width: number; height: number } | null
  items: NotaItem[] // hanya baris valid
  tanggal: Date
}

export function nomorNota(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
}

function tanggalTeks(d: Date): string {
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

  const logoH = model.logo && model.logoSize ? model.logoSize.height + 10 : 0

  if (model.namaUsaha.trim()) for (const l of wrapText(model.namaUsaha, cols)) { push(l, "center", true); next() }
  if (model.alamat.trim()) for (const l of wrapText(model.alamat, cols)) { push(l, "center"); next() }
  push(rule, "left"); next()
  push(tanggalTeks(model.tanggal), "left"); next()
  push(`No: ${nomorNota(model.tanggal)}`, "left"); next()
  push(rule, "left"); next()
  let total = 0
  for (const it of model.items) {
    const lt = lineTotal(it)
    total += lt
    for (const l of wrapText(it.nama, cols)) { push(l, "left"); next() }
    push(`${formatRupiah(it.qty)} x ${formatRupiah(it.harga)}`, "left")
    push(formatRupiah(lt), "right")
    next()
  }
  push(rule, "left"); next()
  push("TOTAL", "left", true)
  push(formatRupiah(total), "right", true)
  next()
  if (model.footer.trim()) {
    next()
    for (const l of wrapText(model.footer, cols)) { push(l, "center"); next() }
  }

  const height = PAD + logoH + row * LINE_H + PAD + 8
  canvas.width = NOTA_WIDTH
  canvas.height = height
  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, NOTA_WIDTH, height)
  ctx.fillStyle = "#000"
  ctx.textBaseline = "top"

  if (model.logo && model.logoSize) {
    const { width, height: h } = model.logoSize
    ctx.drawImage(model.logo, Math.round((NOTA_WIDTH - width) / 2), PAD, width, h)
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
