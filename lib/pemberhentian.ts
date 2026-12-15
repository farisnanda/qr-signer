// Logika murni SK Pemberhentian (PPPK Paruh Waktu BUP): baca baris Excel,
// validasi, susun nilai placeholder template DOCX, dan nama file. Tanpa import
// "@/" supaya bisa dites dengan `node --test`.

export const PEMBERHENTIAN_ROLES = ["SUPERADMIN", "ADMIN", "ADMIN_PEMBERHENTIAN"] as const
export const PEMBERHENTIAN_MAX_ROWS = 50

export type PemberhentianRow = {
  tanggalSurat: string
  nomorSk: string
  nama: string
  nip: string
  tglLahir: string
  usia: string
  usiaKapital: string
  opd: string
  pendidikan: string
  jurusan: string
  tahunLulus: string
  jenisJabatan: string
  namaJabatan: string
  tmt: string
  tembusan: string
}

export type ParsedRow = { row: PemberhentianRow; errors: string[]; excelRow: number }

const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
]

// Header Excel (huruf kecil, spasi dirapikan) -> field.
const HEADERS: Record<string, keyof PemberhentianRow> = {
  "tanggal surat": "tanggalSurat",
  "nomor sk": "nomorSk",
  "nama": "nama",
  "nip": "nip",
  "tgl lahir": "tglLahir",
  "usia 2026": "usia",
  "usia kapital": "usiaKapital",
  "opd": "opd",
  "pendidikan": "pendidikan",
  "jurusan": "jurusan",
  "tahun lulus": "tahunLulus",
  "jenis jabatan": "jenisJabatan",
  "nama jabatan": "namaJabatan",
  "tmt": "tmt",
  "tembusan": "tembusan",
}

const REQUIRED: [keyof PemberhentianRow, string][] = [
  ["tanggalSurat", "Tanggal Surat"],
  ["nomorSk", "Nomor SK"],
  ["nama", "Nama"],
  ["nip", "NIP"],
  ["tglLahir", "Tgl Lahir"],
  ["usia", "Usia"],
  ["usiaKapital", "Usia Kapital"],
  ["opd", "OPD"],
  ["pendidikan", "Pendidikan"],
  ["namaJabatan", "Nama Jabatan"],
  ["tmt", "TMT"],
  ["tembusan", "Tembusan"],
]

const DATE_FIELDS: [keyof PemberhentianRow, string][] = [
  ["tanggalSurat", "Tanggal Surat"],
  ["tglLahir", "Tgl Lahir"],
  ["tmt", "TMT"],
]

/** Tanggal Excel (serial) -> "dd Bulan yyyy". */
function excelSerialToText(n: number): string {
  const d = new Date(Math.round((n - 25569) * 86400 * 1000))
  return `${String(d.getUTCDate()).padStart(2, "0")} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}

function cell(v: unknown, isDate = false): string {
  if (v == null) return ""
  if (v instanceof Date) {
    return `${String(v.getUTCDate()).padStart(2, "0")} ${BULAN[v.getUTCMonth()]} ${v.getUTCFullYear()}`
  }
  if (typeof v === "number") {
    if (isDate && v > 20000 && v < 80000) return excelSerialToText(v)
    return String(v)
  }
  return String(v).replace(/\s+/g, " ").trim()
}

/** "02 Desember 2026" / "1 Januari 2027" -> {d, m(0-11), y}; null kalau tidak valid. */
export function parseTanggalIndo(s: string): { d: number; m: number; y: number } | null {
  const m = /^(\d{1,2}) ([A-Za-z]+) (\d{4})$/.exec(s.trim())
  if (!m) return null
  const mi = BULAN.findIndex((b) => b.toLowerCase() === m[2].toLowerCase())
  if (mi < 0) return null
  const d = Number(m[1])
  const y = Number(m[3])
  const dt = new Date(Date.UTC(y, mi, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mi || dt.getUTCDate() !== d) return null
  return { d, m: mi, y }
}

export function validateRow(r: PemberhentianRow): string[] {
  const errors: string[] = []
  for (const [k, label] of REQUIRED) {
    if (!r[k]) errors.push(`${label} kosong`)
  }
  if (r.nip && !/^\d{18}$/.test(r.nip)) errors.push("NIP harus 18 digit")
  for (const [k, label] of DATE_FIELDS) {
    if (r[k] && !parseTanggalIndo(r[k])) errors.push(`${label} tidak valid (contoh: 02 Desember 2026)`)
  }
  if (r.usia && !/^\d{1,3}$/.test(r.usia)) errors.push("Usia harus angka")
  if (r.nomorSk && !/^[\w.\-]+$/.test(r.nomorSk)) errors.push("Nomor SK hanya boleh huruf, angka, titik, strip")
  return errors
}

/** Baris sheet (array of array, baris pertama = header) -> baris ter-parse. */
export function parseRows(sheet: unknown[][]): { rows: ParsedRow[]; missingHeaders: string[] } {
  if (!sheet.length) return { rows: [], missingHeaders: Object.keys(HEADERS) }
  const index: Partial<Record<keyof PemberhentianRow, number>> = {}
  sheet[0].forEach((h, i) => {
    const key = HEADERS[cell(h).toLowerCase()]
    if (key && index[key] === undefined) index[key] = i
  })
  const missingHeaders = REQUIRED.filter(([k]) => index[k] === undefined).map(([, label]) => label)
  if (missingHeaders.length) return { rows: [], missingHeaders }

  const rows: ParsedRow[] = []
  for (let i = 1; i < sheet.length; i++) {
    const src = sheet[i]
    const row = {} as PemberhentianRow
    let any = false
    for (const key of Object.values(HEADERS)) {
      const col = index[key]
      const isDate = key === "tanggalSurat" || key === "tglLahir" || key === "tmt"
      row[key] = col === undefined ? "" : cell(src[col], isDate)
      if (row[key]) any = true
    }
    if (!any) continue
    rows.push({ row, errors: validateRow(row), excelRow: i + 1 })
  }
  return { rows, missingHeaders: [] }
}

/** "S-1" + "PENDIDIKAN AGAMA ISLAM" + "1991" -> "S-1 PENDIDIKAN AGAMA ISLAM/1991". */
export function pendidikanTahun(r: Pick<PemberhentianRow, "pendidikan" | "jurusan" | "tahunLulus">): string {
  const base = [r.pendidikan, r.jurusan].filter(Boolean).join(" ")
  return r.tahunLulus ? `${base}/${r.tahunLulus}` : base
}

/** Nilai untuk {{KEY}} di template. */
export function buildPlaceholders(r: PemberhentianRow): Record<string, string> {
  const tahun = parseTanggalIndo(r.tanggalSurat)?.y ?? ""
  return {
    NOMOR_SK: r.nomorSk,
    NO: r.nomorSk,
    TAHUN: String(tahun),
    NAMA: r.nama,
    NIP: r.nip,
    TGL_LAHIR: r.tglLahir,
    USIA: r.usia,
    USIA_KAPITAL: r.usiaKapital,
    BAGI_JENIS: r.jenisJabatan ? ` bagi ${r.jenisJabatan}` : "",
    PENDIDIKAN_TAHUN: pendidikanTahun(r),
    JABATAN: r.namaJabatan,
    OPD: r.opd,
    TMT: r.tmt,
    TGL_SURAT: r.tanggalSurat,
    TEMBUSAN: r.tembusan,
  }
}

function escapeXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

export function fillTemplateXml(xml: string, data: Record<string, string>): string {
  let out = xml
  for (const [key, value] of Object.entries(data)) {
    out = out.split(`{{${key}}}`).join(escapeXml(value))
  }
  return out
}

/** "SK Pemberhentian_Nama_NIP_OPD.pdf" dengan karakter terlarang dibuang. */
export function buildFileName(r: Pick<PemberhentianRow, "nama" | "nip" | "opd">): string {
  const clean = (s: string, max: number) =>
    s.replace(/[\\/:*?"<>|\x00-\x1f]/g, "").replace(/\s+/g, " ").trim().slice(0, max)
  return `SK Pemberhentian_${clean(r.nama, 60)}_${clean(r.nip, 18)}_${clean(r.opd, 60)}.pdf`
}
