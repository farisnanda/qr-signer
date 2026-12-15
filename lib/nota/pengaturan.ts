/** Validasi pengaturan nota (nama usaha, alamat, footer, logo PNG data URL). Tanpa import proyek agar mudah diuji. */

export const NOTA_MAX_NAMA = 60
export const NOTA_MAX_ALAMAT = 160
export const NOTA_MAX_FOOTER = 120
export const NOTA_MAX_LOGO = 150_000
export const NOTA_LOGO_PREFIX = "data:image/png;base64,"

export type PengaturanValue = { namaUsaha: string; alamat: string; footer: string; logo: string | null }
export type PengaturanResult = { ok: true; value: PengaturanValue } | { ok: false; error: string }

function teks(v: unknown, label: string, max: number): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof v !== "string") return { ok: false, error: `${label} harus berupa teks` }
  const t = v.trim()
  if (t.length > max) return { ok: false, error: `${label} maksimal ${max} karakter` }
  return { ok: true, value: t }
}

export function parsePengaturan(body: unknown): PengaturanResult {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, error: "Body tidak valid" }
  const b = body as Record<string, unknown>

  const nama = teks(b.namaUsaha, "Nama usaha", NOTA_MAX_NAMA)
  if (!nama.ok) return nama
  const alamat = teks(b.alamat, "Alamat", NOTA_MAX_ALAMAT)
  if (!alamat.ok) return alamat
  const footer = teks(b.footer, "Footer", NOTA_MAX_FOOTER)
  if (!footer.ok) return footer

  let logo: string | null = null
  if (b.logo === undefined) return { ok: false, error: "Logo wajib diisi (null untuk hapus)" }
  if (b.logo !== null) {
    if (typeof b.logo !== "string") return { ok: false, error: "Logo harus berupa teks" }
    if (!b.logo.startsWith(NOTA_LOGO_PREFIX)) return { ok: false, error: "Logo harus PNG (data URL base64)" }
    if (b.logo.length > NOTA_MAX_LOGO) return { ok: false, error: "Logo terlalu besar" }
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b.logo.slice(NOTA_LOGO_PREFIX.length))) return { ok: false, error: "Logo bukan base64 yang valid" }
    logo = b.logo
  }
  return { ok: true, value: { namaUsaha: nama.value, alamat: alamat.value, footer: footer.value, logo } }
}
