import { notFound } from "next/navigation"
import { ArrowDown, ArrowRight } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { KORPRI_DENAH, getKorpriSetting, isWilayah } from "@/lib/korpri"
import { MITRA, WILAYAH_INFO } from "@/lib/korpri-content"
import { WilayahTabs, type DenahSrc } from "@/components/korpri/wilayah-tabs"
import { Gallery, type GalleryPhoto } from "@/components/korpri/gallery"
import { KirimFoto } from "@/components/korpri/kirim-foto"
import { HeroTrio } from "@/components/korpri/hero-trio"

export const dynamic = "force-dynamic"

const TITLE = "HUT KORPRI ke-55 | KORPRI Berkah & Peduli Jawa Timur"
const DESC =
  "Rangkaian pelayanan gratis Pemprov Jatim di Madiun, Pacitan, dan Trenggalek, 28-30 November 2026. Lihat kegiatan per wilayah dan unduh foto dokumentasi."

/** Landing hanya ada di prefix yang diatur admin; selain itu (atau bila dimatikan) 404. */
async function activeSetting(slug: string) {
  const setting = await getKorpriSetting()
  return setting.aktif && setting.slug === slug ? setting : null
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  if (!(await activeSetting(slug))) return { title: "Halaman tidak ditemukan" }
  return { title: TITLE, description: DESC, openGraph: { title: TITLE, description: DESC, type: "website" } }
}

const delay = (ms: number) => ({ "--d": `${ms}ms` }) as React.CSSProperties

/** Label bernomor di kolom kiri tiap bagian; menempel saat bagian digulir (desktop). */
function SectionLabel({ no, children }: { no: string; children: React.ReactNode }) {
  return (
    <p className="kp-overline text-[var(--kp-ink-3)] md:sticky md:top-24 md:col-span-3 md:self-start">
      <span className="kp-num mr-3 text-[var(--kp-accent)]">{no}</span>
      {children}
    </p>
  )
}

export default async function KorpriLandingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const setting = await activeSetting(slug)
  if (!setting) notFound()

  const rows = await prisma.korpriFoto.findMany({
    where: { aktif: true },
    orderBy: { createdAt: "desc" },
    select: { id: true, wilayah: true, kegiatan: true, judul: true, lebar: true, tinggi: true },
  })

  const photos: GalleryPhoto[] = []
  // Denah bawaan (aset statis per kabupaten); denah yang diunggah admin menimpanya.
  const denah: Record<string, DenahSrc> = Object.fromEntries(
    WILAYAH_INFO.map((w) => [
      w.id,
      { thumb: `/qr-signer/assets/korpri/denah-${w.id}-thumb.webp`, full: `/qr-signer/assets/korpri/denah-${w.id}.webp` },
    ]),
  )
  const denahDiganti = new Set<string>()
  for (const r of rows) {
    if (!isWilayah(r.wilayah)) continue
    if (r.kegiatan === KORPRI_DENAH) {
      if (!denahDiganti.has(r.wilayah)) {
        denahDiganti.add(r.wilayah) // terbaru menang
        denah[r.wilayah] = { thumb: `/qr-signer/api/korpri/foto/${r.id}?v=thumb`, full: `/qr-signer/api/korpri/foto/${r.id}` }
      }
    } else {
      photos.push({ ...r, wilayah: r.wilayah })
    }
  }

  const albums = {
    madiun: setting.albumMadiun,
    pacitan: setting.albumPacitan,
    trenggalek: setting.albumTrenggalek,
  }

  return (
    <main className="kp">
      {/* Navigasi: satu baris tipis dengan garis kemajuan gulir */}
      <nav aria-label="Navigasi halaman" className="fixed inset-x-0 top-0 z-30 bg-[var(--kp-bg)]/70 backdrop-blur-md">
        <div className="kp-wrap flex h-14 items-center justify-between">
          <a href="#" className="flex items-center gap-2.5 whitespace-nowrap text-sm font-bold tracking-tight no-underline">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/qr-signer/assets/korpri/logo-hut55.webp" alt="" width={720} height={734} className="h-8 w-auto" />
            KORPRI Jatim
          </a>
          <div className="flex items-center gap-6 text-sm font-semibold text-[var(--kp-ink-2)]">
            <a href="#wilayah" className="no-underline transition-colors hover:text-[var(--kp-ink)]">
              Kegiatan
            </a>
            <a href="#galeri" className="no-underline transition-colors hover:text-[var(--kp-ink)]">
              Galeri
            </a>
          </div>
        </div>
        <div className="h-px bg-[var(--kp-line)]">
          <div className="kp-progress h-full bg-[var(--kp-accent)]" aria-hidden />
        </div>
      </nav>

      {/* ───────── Hero ───────── */}
      <header className="kp-hero relative flex min-h-[100svh] flex-col justify-end overflow-hidden pb-8 pt-24 sm:pb-12">
        {/* Logo HUT 55 sebagai cahaya merek raksasa di belakang hero: transparan, lembut, memudar di tepi */}
        <div aria-hidden className="pointer-events-none absolute inset-0 flex justify-center overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <div className="kp-drift relative"><img src="/qr-signer/assets/korpri/logo-hut55.webp" alt="" width={720} height={734} fetchPriority="low" decoding="async" className="kp-logo-ghost" /></div>
        </div>

        <div className="kp-wrap relative">
          <div className="flex flex-col items-center text-center">
            <p className="kp-overline kp-in text-[var(--kp-accent)]">Hari Jadi KORPRI ke-55 · Provinsi Jawa Timur</p>
            <h1 className="kp-display kp-in mt-5 max-w-4xl text-[clamp(1.9rem,3.9vw,3.4rem)]" style={delay(90)}>
              Sambut Hari Jadi KORPRI Ke-55, Pemprov Jatim Fasilitasi Pelayanan Gratis{" "}
              <span className="text-[var(--kp-accent)]">KORPRI Berkah &amp; Peduli</span>
            </h1>
            <p className="kp-in mt-5 max-w-lg text-pretty text-[var(--kp-ink-2)]" style={delay(180)}>
              28–30 November 2026, pukul 07.00 WIB hingga selesai, di tiga kabupaten: Madiun, Pacitan, dan Trenggalek.
            </p>
            <div className="kp-in mt-6 flex flex-col gap-3 sm:flex-row" style={delay(260)}>
              <a href="#wilayah" className="kp-btn kp-btn-primary">
                Jelajahi Kegiatan Wilayah
                <ArrowDown className="h-4 w-4" aria-hidden />
              </a>
              <a href="#galeri" className="kp-btn kp-btn-ghost">
                Galeri &amp; Unduh Foto
                <ArrowRight className="h-4 w-4" aria-hidden />
              </a>
            </div>
            {/* Tiga tokoh di tengah sebagai titik sorot hero */}
            <HeroTrio className="mt-5 w-full max-w-[38rem]" />
          </div>

          {/* Tiga hari sebagai tiga kolom bergaris; jalan pintas ke tab wilayah */}
          <ol className="grid grid-cols-3 border-t border-[var(--kp-line-strong)]">
            {WILAYAH_INFO.map((w, i) => (
              <li key={w.id} className="kp-in border-l border-[var(--kp-line)] first:border-l-0" style={delay(380 + i * 70)}>
                <a
                  href="#wilayah"
                  data-wilayah={w.id}
                  className="group block pb-1 pl-3 pt-5 no-underline first:pl-0 sm:pl-6 sm:first:pl-0"
                >
                  <span className="kp-overline block text-[var(--kp-ink-3)]">{w.hari}</span>
                  <span className="kp-display kp-num mt-2 block text-[clamp(2.6rem,7vw,5.6rem)] transition-colors duration-300 group-hover:text-[var(--kp-accent)]">
                    {w.tanggal}
                  </span>
                  <span className="mt-1 block text-[0.8rem] font-bold sm:text-base">{w.nama.replace("Kabupaten ", "")}</span>
                  <span className="hidden text-sm text-[var(--kp-ink-3)] sm:block">{w.lokasi.split(" & ")[0]}</span>
                </a>
              </li>
            ))}
          </ol>
        </div>
      </header>

      {/* ───────── 01 Kegiatan per wilayah ───────── */}
      <section id="wilayah" className="kp-sec scroll-mt-14">
        <div className="kp-wrap grid gap-10 md:grid-cols-12">
          <SectionLabel no="01">Kegiatan</SectionLabel>
          <div className="min-w-0 md:col-span-9">
            <div className="kp-reveal">
              <h2 className="kp-display max-w-3xl text-[clamp(2rem,4.8vw,4rem)]">Tiga kabupaten, tiga hari pelayanan.</h2>
              <p className="mt-6 max-w-xl text-pretty text-[var(--kp-ink-2)]">
                Dari khitan dan nikah massal, layanan kesehatan, hingga bantuan sosial dan pasar murah. Pilih
                kabupaten untuk melihat titik layanan dan rangkaian kegiatannya.
              </p>
            </div>
            <WilayahTabs wilayah={WILAYAH_INFO} denah={denah} />
          </div>
        </div>
      </section>

      {/* ───────── 02 Galeri ───────── */}
      <section id="galeri" className="kp-sec kp-dark scroll-mt-14">
        <div className="kp-wrap grid gap-10 md:grid-cols-12">
          <SectionLabel no="02">Galeri</SectionLabel>
          <div className="min-w-0 md:col-span-9">
            <div className="kp-reveal">
              <h2 className="kp-display max-w-3xl text-[clamp(2rem,4.8vw,4rem)]">Simpan momennya, unduh fotonya.</h2>
              <p className="mt-6 max-w-xl text-pretty text-[var(--kp-ink-2)]">
                Foto kegiatan dikelompokkan per kabupaten dan jenis kegiatan. Unduh satuan, atau pilih beberapa foto
                lalu unduh sekaligus dalam satu berkas ZIP.
              </p>
            </div>
            <Gallery photos={photos} albums={albums} />
          </div>
        </div>
      </section>

      {/* ───────── 03 Kirim foto ───────── */}
      <section id="kirim-foto" className="kp-sec scroll-mt-14">
        <div className="kp-wrap grid gap-10 md:grid-cols-12">
          <SectionLabel no="03">Kirim foto</SectionLabel>
          <div className="min-w-0 md:col-span-9">
            <div className="kp-reveal flex flex-col gap-8 border-t border-[var(--kp-ink)] pt-8 md:flex-row md:items-end md:justify-between">
              <div>
                <h2 className="kp-display max-w-2xl text-[clamp(1.7rem,3.6vw,2.9rem)]">Punya foto kegiatan? Kirimkan.</h2>
                <p className="mt-5 max-w-xl text-pretty text-[var(--kp-ink-2)]">
                  Foto dari kamu diperiksa panitia lebih dulu. Yang layak akan ditayangkan di galeri, lengkap dengan nama pengirim bila diisi.
                </p>
              </div>
              <KirimFoto />
            </div>
          </div>
        </div>
      </section>

      {/* ───────── 04 Mitra ───────── */}
      <section className="kp-sec kp-tint">
        <div className="kp-wrap grid gap-10 md:grid-cols-12">
          <SectionLabel no="04">Didukung oleh</SectionLabel>
          <div className="min-w-0 md:col-span-9">
            <h2 className="kp-display kp-reveal max-w-3xl text-[clamp(1.7rem,3.6vw,2.9rem)]">
              Perangkat daerah, rumah sakit, dan mitra yang bergerak bersama.
            </h2>
            <div className="mt-14 grid gap-12 lg:grid-cols-3">
              {MITRA.map((m) => (
                <div key={m.judul} className="kp-reveal">
                  <h3 className="kp-overline border-t border-[var(--kp-ink)] pt-4 text-[var(--kp-ink)]">{m.judul}</h3>
                  <ul className="mt-4 space-y-1.5 text-[0.94rem] leading-snug text-[var(--kp-ink-2)]">
                    {m.items.map((it) => (
                      <li key={it}>{it}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <footer className="kp-dark border-t border-[var(--kp-line)]">
        <div className="kp-wrap flex flex-col gap-2 py-8 text-sm text-[var(--kp-ink-3)] sm:flex-row sm:items-center sm:justify-between">
          <p>
            <span className="font-bold text-[var(--kp-ink)]">Hari Jadi KORPRI ke-55</span> · Pemerintah Provinsi Jawa Timur
          </p>
          <p>Panitia HUT KORPRI ke-55 · BKD Provinsi Jawa Timur</p>
        </div>
      </footer>
    </main>
  )
}
