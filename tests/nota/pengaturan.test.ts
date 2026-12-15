import { test } from "node:test"
import assert from "node:assert/strict"
import { parsePengaturan } from "../../lib/nota/pengaturan.ts"

const PNG = "data:image/png;base64,"
const base = { namaUsaha: "Toko", alamat: "Jl. A", footer: "Terima kasih", logo: null }

test("valid body is accepted and trimmed", () => {
  const r = parsePengaturan({ namaUsaha: "  Toko  ", alamat: " Jl. A ", footer: " Hai ", logo: null })
  assert.deepEqual(r, { ok: true, value: { namaUsaha: "Toko", alamat: "Jl. A", footer: "Hai", logo: null } })
})

test("length limits", () => {
  assert.equal(parsePengaturan({ ...base, namaUsaha: "a".repeat(60) }).ok, true)
  assert.equal(parsePengaturan({ ...base, namaUsaha: "a".repeat(61) }).ok, false)
  assert.equal(parsePengaturan({ ...base, alamat: "a".repeat(160) }).ok, true)
  assert.equal(parsePengaturan({ ...base, alamat: "a".repeat(161) }).ok, false)
  assert.equal(parsePengaturan({ ...base, footer: "a".repeat(120) }).ok, true)
  assert.equal(parsePengaturan({ ...base, footer: "a".repeat(121) }).ok, false)
})

test("limits apply after trimming", () => {
  assert.equal(parsePengaturan({ ...base, namaUsaha: " " + "a".repeat(60) + " " }).ok, true)
})

test("logo prefix and size", () => {
  assert.equal(parsePengaturan({ ...base, logo: PNG + "AAAA" }).ok, true)
  assert.equal(parsePengaturan({ ...base, logo: "data:image/jpeg;base64,AAAA" }).ok, false)
  assert.equal(parsePengaturan({ ...base, logo: "AAAA" }).ok, false)
  assert.equal(parsePengaturan({ ...base, logo: PNG + "A".repeat(150000 - PNG.length) }).ok, true)
  assert.equal(parsePengaturan({ ...base, logo: PNG + "A".repeat(150001 - PNG.length) }).ok, false)
})

test("logo null clears; missing logo rejected", () => {
  const r = parsePengaturan({ ...base, logo: null })
  assert.ok(r.ok && r.value.logo === null)
  const { logo: _l, ...noLogo } = base
  const r2 = parsePengaturan(noLogo)
  assert.deepEqual(r2, { ok: false, error: "Logo wajib diisi (null untuk hapus)" })
})

test("non-string fields and bad body rejected", () => {
  assert.equal(parsePengaturan({ ...base, namaUsaha: 1 }).ok, false)
  assert.equal(parsePengaturan({ ...base, alamat: null }).ok, false)
  assert.equal(parsePengaturan({ ...base, footer: {} }).ok, false)
  assert.equal(parsePengaturan({ ...base, logo: 5 }).ok, false)
  assert.equal(parsePengaturan(null).ok, false)
  assert.equal(parsePengaturan("x").ok, false)
  assert.equal(parsePengaturan([]).ok, false)
})

test("logo payload must be base64", () => {
  assert.equal(parsePengaturan({ ...base, logo: PNG }).ok, false)
  assert.equal(parsePengaturan({ ...base, logo: PNG + "not base64!" }).ok, false)
  assert.equal(parsePengaturan({ ...base, logo: PNG + "iVBORw0KGgo=" }).ok, true)
})
