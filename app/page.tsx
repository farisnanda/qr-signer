import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"
import Link from "next/link"
import QRCode from "qrcode"
import { ArrowRight } from "lucide-react"
import { IBM_Plex_Mono, Plus_Jakarta_Sans } from "next/font/google"
import { authOptions } from "@/lib/auth"
import "./landing.css"

const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sp-sans", style: ["normal", "italic"], display: "swap" })
const mono = IBM_Plex_Mono({ subsets: ["latin"], variable: "--font-sp-mono", weight: ["400", "500"], display: "swap" })

const SITE = "https://bkd.jatimprov.go.id/qr-signer"
// Gambar logo disajikan dari /public dan harus memakai basePath secara eksplisit.
const BKD = "/qr-signer/assets/brand/bkd-jatim.png"
const BSRE = "/qr-signer/assets/brand/bsre.png"

export const metadata = {
  title: "SUPER · Tanda tangan elektronik BKD Jawa Timur",
  description:
    "SUPER menerbitkan SK massal dan menandatangani dokumen resmi BKD Provinsi Jawa Timur dengan sertifikat elektronik BSrE, lengkap dengan QR untuk memeriksa keasliannya.",
}

const STEPS = [
  { n: "1", t: "Siapkan berkas", d: "Unggah data Excel untuk menyusun SK massal, atau PDF yang sudah jadi." },
  { n: "2", t: "Tandatangani", d: "Penandatangan masuk dengan kode 2FA, lalu dokumen ditandatangani memakai sertifikat elektronik BSrE." },
  { n: "3", t: "Bagikan, lalu periksa", d: "Setiap dokumen membawa QR. Penerima cukup memindainya untuk memastikan dokumen itu asli." },
]

const LEDGER = [
  { t: "Bulk Sign SK", d: "Susun SK massal dari Excel, lalu tandatangani sekaligus dalam satu proses." },
  { t: "Bulk Sign PDF", d: "Tandatangani banyak PDF sekaligus. QR verifikasi dibubuhkan otomatis di tiap dokumen." },
  { t: "Verifikasi terbuka", d: "Setiap QR membuka halaman pemeriksaan keaslian. Tidak perlu akun untuk melihatnya." },
  { t: "Keamanan 2FA", d: "Masuk dan penandatanganan meminta kode dari aplikasi autentikator di ponsel penandatangan." },
  { t: "Jejak audit", d: "Setiap penandatanganan tercatat, sehingga riwayat dokumen dapat ditelusuri kembali." },
  { t: "Portal peserta", d: "Peserta masuk dengan NIP untuk melihat data dan tanda tangan miliknya." },
]

export default async function HomePage() {
  const session = await getServerSession(authOptions)
  if (session?.user) redirect("/admin")

  const qrOpts = { type: "svg" as const, margin: 0, errorCorrectionLevel: "M" as const }
  const [qrInk, qrLight] = await Promise.all([
    QRCode.toString(SITE, { ...qrOpts, color: { dark: "#14213f", light: "#00000000" } }),
    QRCode.toString(SITE, { ...qrOpts, color: { dark: "#f4efe3", light: "#00000000" } }),
  ])

  return (
    <div className={`sp ${sans.variable} ${mono.variable}`}>
      {/* ───── Bilah atas ───── */}
      <header className="sp-wrap sp-bar">
        <Link href="/" className="sp-brand" aria-label="SUPER, beranda">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={BKD} alt="BKD Jatim" />
          <b>SUPER</b>
        </Link>
        <nav className="sp-nav" aria-label="Utama">
          <Link href="/peserta/login" className="sp-link">
            Portal peserta
          </Link>
          <Link href="/login" className="sp-btn sp-btn-solid sp-btn-sm">
            Masuk
          </Link>
        </nav>
      </header>

      <main>
        {/* ───── Hero ───── */}
        <section className="sp-wrap sp-hero" aria-labelledby="judul">
          <div>
            <p className="sp-overline sp-in" style={{ ["--d" as string]: "0ms" }}>
              Badan Kepegawaian Daerah · Provinsi Jawa Timur
            </p>
            <h1 id="judul" className="sp-h1 sp-in" style={{ ["--d" as string]: "80ms" }}>
              SK dan dokumen resmi, <em>ditandatangani elektronik</em> dalam satu kali proses.
            </h1>
            <p className="sp-lead sp-in" style={{ ["--d" as string]: "180ms" }}>
              SUPER menyusun SK massal dari Excel, membubuhkan tanda tangan bersertifikat BSrE, dan menyematkan QR agar
              siapa pun dapat memeriksa keaslian dokumennya.
            </p>
            <div className="sp-cta sp-in" style={{ ["--d" as string]: "280ms" }}>
              <Link href="/login" className="sp-btn sp-btn-solid">
                Masuk ke SUPER
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <a href="#verifikasi" className="sp-btn sp-btn-line">
                Cara memeriksa dokumen
              </a>
            </div>
            <p className="sp-aside sp-in" style={{ ["--d" as string]: "360ms" }}>
              Peserta pelantikan atau sumpah? <Link href="/peserta/login">Masuk lewat portal peserta</Link>.
            </p>
          </div>

          {/* Contoh tampilan dokumen: isi sengaja berupa garis, bukan teks palsu */}
          <figure className="sp-specwrap sp-in" style={{ ["--d" as string]: "200ms" }} aria-label="Contoh tampilan dokumen bertanda tangan elektronik">
            <figcaption className="sp-cap sp-overline">
              <span>Contoh tampilan</span>
              <span>Hasil tanda tangan</span>
            </figcaption>
            <div className="sp-doc" aria-hidden>
              <div className="sp-doc-head">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={BKD} alt="" />
                <span className="sp-mono">
                  Pemerintah Provinsi Jawa Timur
                  <br />
                  Badan Kepegawaian Daerah
                </span>
              </div>
              <div className="sp-doc-title">
                <b>SURAT KEPUTUSAN</b>
                <span className="sp-mono">Nomor 000/000/000.00/2026</span>
              </div>
              <div className="sp-lines">
                {[100, 94, 98, 62, 0, 100, 91, 96, 70].map((w, i) =>
                  w === 0 ? <span key={i} style={{ height: "0.5rem" }} /> : <i key={i} style={{ width: `${w}%` }} />,
                )}
              </div>
              <div className="sp-sign">
                <div>
                  <small className="sp-mono">Ditandatangani secara elektronik</small>
                  <svg className="sp-sig" viewBox="0 0 160 52" role="presentation">
                    <path
                      pathLength={1}
                      d="M4 40 C 14 8, 24 4, 28 24 S 30 48, 42 28 S 58 6, 62 26 C 64 38, 72 40, 84 20 S 104 36, 118 24 C 128 16, 138 32, 154 24"
                    />
                  </svg>
                  <span className="sp-sign-name" style={{ display: "block" }} />
                </div>
                <div className="sp-qr">
                  <div dangerouslySetInnerHTML={{ __html: qrInk }} />
                  <small className="sp-mono">Pindai</small>
                </div>
              </div>
              <p className="sp-doc-foot sp-mono">Sertifikat elektronik BSrE · BSSN</p>
              <span className="sp-stamp">CONTOH</span>
            </div>
          </figure>
        </section>

        {/* ───── Cara kerja ───── */}
        <section className="sp-wrap sp-sec" aria-labelledby="cara" style={{ paddingTop: 0 }}>
          <div className="sp-reveal">
            <p className="sp-overline">Cara kerja</p>
            <h2 id="cara" className="sp-h2" style={{ marginTop: "0.9rem", maxWidth: "30rem" }}>
              Tiga langkah dari berkas mentah sampai dokumen yang bisa diperiksa.
            </h2>
          </div>
          <ol className="sp-steps sp-reveal">
            {STEPS.map((s) => (
              <li key={s.n}>
                <span className="sp-num" aria-hidden>
                  {s.n}
                </span>
                <h3>{s.t}</h3>
                <p>{s.d}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* ───── Kemampuan ───── */}
        <section className="sp-wrap sp-sec sp-sec-tight" aria-labelledby="fitur" style={{ paddingTop: 0 }}>
          <div className="sp-ledger">
            <div className="sp-reveal">
              <p className="sp-overline">Yang tersedia</p>
              <h2 id="fitur" className="sp-h2" style={{ marginTop: "0.9rem" }}>
                Dibuat untuk pekerjaan penandatanganan di BKD.
              </h2>
            </div>
            <dl className="sp-rows sp-reveal">
              {LEDGER.map((r, i) => (
                <div key={r.t} className="sp-row">
                  <span className="sp-overline" aria-hidden>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <dt>{r.t}</dt>
                  <dd>{r.d}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ───── Verifikasi (ruang tinta) ───── */}
        <section id="verifikasi" className="sp-room sp-sec" aria-labelledby="periksa" style={{ scrollMarginTop: "0" }}>
          <div className="sp-wrap sp-verify">
            <div className="sp-reveal">
              <p className="sp-overline">Untuk penerima dokumen</p>
              <h2 id="periksa" className="sp-h2" style={{ marginTop: "0.9rem" }}>
                Menerima dokumen dari BKD Jatim? Periksa sendiri keasliannya.
              </h2>
              <ul className="sp-points">
                <li>Arahkan kamera ponsel ke QR di dekat tanda tangan, tanpa aplikasi tambahan.</li>
                <li>Halaman pemeriksaan menampilkan nomor dan tanggal dokumen, dan berkas aslinya bisa dibuka.</li>
                <li>Tidak perlu akun. Dokumen yang tidak ditemukan akan dinyatakan jelas.</li>
              </ul>
            </div>
            <div className="sp-scan" aria-hidden>
              <b />
              <b />
              <b />
              <b />
              <div className="sp-qrbig" dangerouslySetInnerHTML={{ __html: qrLight }} />
              <span className="sp-scan-track" />
            </div>
          </div>
        </section>
      </main>

      {/* ───── Kaki ───── */}
      <footer className="sp-wrap sp-foot">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={BSRE} alt="Balai Besar Sertifikasi Elektronik" />
        <p>
          Dokumen ditandatangani secara elektronik memakai sertifikat yang diterbitkan Balai Besar Sertifikasi Elektronik
          (BSrE), Badan Siber dan Sandi Negara. © {new Date().getFullYear()} Badan Kepegawaian Daerah Provinsi Jawa Timur.
        </p>
      </footer>
    </div>
  )
}
