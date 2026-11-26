import type { WilayahId } from "@/lib/korpri-shared"

/** Isi landing HUT KORPRI ke-55 (bersumber dari PRD panitia). Teks acara, bukan data yang diubah admin. */

export type ServiceGroup = { judul: string; items: string[] }

export type WilayahInfo = {
  id: WilayahId
  nama: string
  hari: string
  tanggal: string // angka tanggal besar
  bulan: string
  lokasi: string
  alamat?: string
  denahCatatan: string
  grup: ServiceGroup[]
}

export const WILAYAH_INFO: WilayahInfo[] = [
  {
    id: "madiun",
    nama: "Kabupaten Madiun",
    hari: "Sabtu",
    tanggal: "28",
    bulan: "November 2026",
    lokasi: "RSUD Dungus Madiun",
    alamat: "Jl. Raya Dungus, Kec. Wungu",
    denahCatatan: "Tenda Utama, Tenda UMKM, Posko Kesehatan, Area Parkir",
    grup: [
      {
        judul: "Bhakti Sosial",
        items: [
          "Khitan Massal",
          "Vaksinasi HPV",
          "Cek Kesehatan Gratis (CKG)",
          "Dukungan Psikososial Ibu & Anak",
          "Bazar UMKM",
          "Perpustakaan Keliling",
        ],
      },
      {
        judul: "Sapa Bansos & Bantuan",
        items: [
          "Kursi roda & kaki palsu",
          "Hadiah MTQ VIII KORPRI",
          "Tali asih ASN purna tugas, TKSK & Tagana",
          "PKH Plus",
          "Bantuan disabilitas",
          "Jatim Puspa",
          "Bedah rumah",
          "Alsintan",
          "Pembinaan jalan / aspal",
          "Rombong UMKM",
          "Gizi stunting",
        ],
      },
      {
        judul: "Layanan Publik",
        items: ["Pasar Murah", "Layanan Kependudukan (IKD, Perlinsos, Isbath Nikah)", "Dapur Airku & Bakso Ikan"],
      },
    ],
  },
  {
    id: "pacitan",
    nama: "Kabupaten Pacitan",
    hari: "Minggu",
    tanggal: "29",
    bulan: "November 2026",
    lokasi: "Kantor Bupati / Pendopo Pacitan & RSUD Darsono",
    denahCatatan: "Pendopo dan area Bapperida",
    grup: [
      {
        judul: "Bhakti Sosial Utama",
        items: [
          "Khitanan Massal (area Bapperida)",
          "Nikah Massal (area Pendopo)",
          "Isbath Nikah",
          "Operasi Katarak (RSUD Darsono)",
        ],
      },
      {
        judul: "Fasilitas Pendukung",
        items: ["Ruang transit MUA Nikah Massal di Ruang Rapat RK / Ruang Kerja Asisten I, II, III"],
      },
    ],
  },
  {
    id: "trenggalek",
    nama: "Kabupaten Trenggalek",
    hari: "Senin",
    tanggal: "30",
    bulan: "November 2026",
    lokasi: "GOR Gajah Putih & Pendopo Kab. Trenggalek",
    denahCatatan: "Zonasi A–H, Tenda UMKM, Area Alsintan",
    grup: [
      {
        judul: "Bhakti Sosial",
        items: [
          "Khitan Massal",
          "Vaksinasi HPV",
          "Cek Kesehatan Gratis",
          "Akad Nikah Massal",
          "Dukungan Psikososial",
          "Bazar UMKM",
          "Layanan Perpustakaan / Mobil Literasi",
        ],
      },
      {
        judul: "Sapa Bansos & Bantuan",
        items: [
          "Alsintan",
          "Bantuan jalan / aspal",
          "Rombong UMKM",
          "Gizi stunting",
          "PKH Plus",
          "Bantuan disabilitas",
          "Bedah rumah",
          "Tali asih TKSK / Tagana",
        ],
      },
      {
        judul: "Layanan Publik",
        items: ["Pasar Murah", "Layanan Kependudukan (IKD, Perlinsos, Isbath Nikah)", "Dapur Airku & Bakso Ikan"],
      },
    ],
  },
]

export const MITRA: { judul: string; items: string[] }[] = [
  {
    judul: "Perangkat Daerah Pemprov Jatim",
    items: [
      "Bakorwil Madiun",
      "Dinas Kesehatan",
      "Dinas Sosial",
      "BPBD",
      "Dinas Kehutanan",
      "Dinas Perhubungan",
      "Dinas Koperasi & UKM",
      "DP3AK",
      "Satpol PP",
      "Disperindag",
      "DPMD",
      "Dinas Kelautan dan Perikanan",
      "Dinas Pertanian & Ketahanan Pangan",
      "Dinas PU Bina Marga",
      "Dinas Peternakan",
      "Diskominfo",
      "Perpustakaan",
    ],
  },
  {
    judul: "Rumah Sakit & Organisasi Profesi",
    items: [
      "RSUD Dr. Soedono Madiun",
      "RSUD Dungus Madiun",
      "RSUD Darsono Pacitan",
      "RS KORPRI Pura Raharja",
      "Perdami (Perhimpunan Dokter Spesialis Mata Indonesia)",
    ],
  },
  {
    judul: "Mitra & Pemerintah Daerah",
    items: [
      "BAZNAS Provinsi Jawa Timur",
      "Bank Jatim",
      "Pemerintah Kabupaten Madiun",
      "Pemerintah Kabupaten Pacitan",
      "Pemerintah Kabupaten Trenggalek",
    ],
  },
]
