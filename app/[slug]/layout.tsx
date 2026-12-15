import "./korpri.css"
import { Plus_Jakarta_Sans } from "next/font/google"

// Satu keluarga huruf untuk semuanya: hierarki dibangun dari bobot dan ukuran, bukan dari campuran font.
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-kp", display: "swap" })

export default function KorpriLayout({ children }: { children: React.ReactNode }) {
  return <div className={jakarta.variable}>{children}</div>
}
