import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getPendingTwoFactorSetup } from "@/lib/two-factor-setup"

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.email || (session.user as any).kind === "peserta") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true, email: true } })
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 })

  const setup = await getPendingTwoFactorSetup(user)
  if (setup === "ENABLED") return NextResponse.json({ error: "2FA sudah aktif" }, { status: 409 })
  if (!setup) return NextResponse.json({ error: "Gagal menyiapkan 2FA. Coba lagi." }, { status: 500 })

  return NextResponse.json(setup, { headers: { "Cache-Control": "no-store" } })
}
