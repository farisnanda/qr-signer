import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import bcrypt from "bcryptjs"
import { getPendingTwoFactorSetup } from "@/lib/two-factor-setup"

export async function POST(req: Request) {
  const { email, password } = await req.json().catch(() => ({}))
  if (!email || !password) return NextResponse.json({ error: "Email dan password wajib diisi" }, { status: 400 })

  const user = await prisma.user.findUnique({ where: { email } })
  if (!user?.password) return NextResponse.json({ error: "Login tidak valid" }, { status: 401 })

  const passwordMatch = await bcrypt.compare(password, user.password)
  if (!passwordMatch) return NextResponse.json({ error: "Login tidak valid" }, { status: 401 })

  const setup = await getPendingTwoFactorSetup(user)
  if (setup === "ENABLED") return NextResponse.json({ error: "2FA sudah aktif. Silakan login ulang." }, { status: 409 })
  if (!setup) return NextResponse.json({ error: "Gagal menyiapkan 2FA. Coba lagi." }, { status: 500 })

  return NextResponse.json(setup, { headers: { "Cache-Control": "no-store" } })
}
