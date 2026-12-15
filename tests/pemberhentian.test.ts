import test from "node:test"
import assert from "node:assert/strict"
import X from "xlsx"
import { buildFileName, buildPlaceholders, fillTemplateXml, parseRows, parseTanggalIndo, pendidikanTahun } from "../lib/pemberhentian.ts"

import { fileURLToPath } from "node:url"
const XLSX_PATH = fileURLToPath(new URL("./fixtures/bup.xlsx", import.meta.url))

test("parseTanggalIndo valid/invalid", () => {
  assert.deepEqual(parseTanggalIndo("02 Desember 2026"), { d: 2, m: 11, y: 2026 })
  assert.equal(parseTanggalIndo("31 Februari 2026"), null)
  assert.equal(parseTanggalIndo("abc"), null)
})

test("pendidikanTahun: jurusan/tahun opsional", () => {
  assert.equal(pendidikanTahun({ pendidikan: "S-1", jurusan: "PENDIDIKAN AGAMA ISLAM", tahunLulus: "1991" }), "S-1 PENDIDIKAN AGAMA ISLAM/1991")
  assert.equal(pendidikanTahun({ pendidikan: "SLTA", jurusan: "", tahunLulus: "1990" }), "SLTA/1990")
  assert.equal(pendidikanTahun({ pendidikan: "SD", jurusan: "", tahunLulus: "" }), "SD")
})

test("buildFileName membuang karakter terlarang", () => {
  assert.equal(
    buildFileName({ nama: "Dra. A/B", nip: "196612122025212001", opd: "SMAN 4: SIDOARJO" }),
    "SK Pemberhentian_Dra. AB_196612122025212001_SMAN 4 SIDOARJO.pdf",
  )
})

test("fillTemplateXml escape XML", () => {
  assert.equal(fillTemplateXml("<w:t>{{NAMA}}</w:t>", { NAMA: "A & <B>" }), "<w:t>A &amp; &lt;B&gt;</w:t>")
})

test("Excel contoh: semua baris valid, placeholder benar", () => {
  const wb = X.readFile(XLSX_PATH)
  const sheet = X.utils.sheet_to_json<unknown[]>(wb.Sheets["BUP"], { header: 1, defval: "" })
  const { rows, missingHeaders } = parseRows(sheet)
  assert.deepEqual(missingHeaders, [])
  assert.ok(rows.length >= 3)
  for (const r of rows) assert.deepEqual(r.errors, [], `baris ${r.excelRow}`)
  const p = buildPlaceholders(rows[0].row)
  assert.equal(p.NO, "14897")
  assert.equal(p.TAHUN, "2026")
  assert.equal(p.BAGI_JENIS, " bagi AHLI PERTAMA")
  assert.equal(p.PENDIDIKAN_TAHUN, "S-1 PENDIDIKAN AGAMA ISLAM/1991")
  assert.equal(buildPlaceholders(rows[2].row).BAGI_JENIS, "")
})

test("baris cacat ditandai", () => {
  const { rows } = parseRows([
    ["Tanggal Surat","Nomor SK","NAMA","NIP","TGL LAHIR","usia 2026","Usia Kapital","OPD","PENDIDIKAN","NAMA JABATAN","TMT","TEMBUSAN"],
    ["02 Desember 2026", 1, "X", "123", "99 Mei 2026", 60, "Enam Puluh", "OPD", "S-1", "", "1 Januari 2027", "Dinas"],
  ])
  assert.ok(rows[0].errors.includes("NIP harus 18 digit"))
  assert.ok(rows[0].errors.includes("Nama Jabatan kosong"))
  assert.ok(rows[0].errors.some((e) => e.startsWith("Tgl Lahir tidak valid")))
})
