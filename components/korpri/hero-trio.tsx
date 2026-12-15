/**
 * Tiga tokoh KORPRI Jatim di hero. Potongan berlatar transparan (public/assets/korpri,
 * diekspor dari SVG sumber) berdiri di atas garis jadwal dan naik dari garis itu saat halaman
 * dibuka. Urutan: Ketua DP KORPRI, Gubernur (tengah, sedikit lebih besar), Wakil Gubernur.
 */
const TOKOH = [
  { src: "/qr-signer/assets/korpri/ketua-dp.webp", w: 637, h: 760, alt: "Adhy Karyono, Ketua Dewan Pengurus KORPRI Provinsi Jawa Timur", scale: 1 },
  { src: "/qr-signer/assets/korpri/gubernur.webp", w: 717, h: 760, alt: "Khofifah Indar Parawansa, Gubernur Jawa Timur", scale: 1.07 },
  { src: "/qr-signer/assets/korpri/wagub.webp", w: 508, h: 760, alt: "Emil Elestianto Dardak, Wakil Gubernur Jawa Timur", scale: 1 },
] as const

export function HeroTrio({ className = "" }: { className?: string }) {
  return (
    <figure className={`kp-trio m-0 ${className}`}>
      <figcaption className="mb-4 text-center">
        <span className="kp-overline block text-[var(--kp-ink-3)]">Penasehat &amp; Ketua Dewan Pengurus</span>
        <span className="mt-1 block text-sm font-semibold text-[var(--kp-ink)]">
          Adhy Karyono · Khofifah Indar Parawansa · Emil Elestianto Dardak
        </span>
      </figcaption>
      <div className="kp-trio-row relative flex items-end justify-center overflow-hidden">
        <span aria-hidden className="kp-halo" />
        {TOKOH.map((t, i) => (
          <div
            key={t.src}
            className="kp-rise relative shrink-0"
            style={{ "--d": `${200 + i * 120}ms`, marginLeft: i === 0 ? 0 : "-9%", zIndex: i === 1 ? 2 : 1 } as React.CSSProperties}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={t.src}
              alt={t.alt}
              width={t.w}
              height={t.h}
              fetchPriority="high"
              decoding="async"
              style={{ height: `calc(var(--h) * ${t.scale})`, width: "auto" }}
              className="kp-tokoh block max-w-none select-none"
            />
          </div>
        ))}
      </div>
    </figure>
  )
}
