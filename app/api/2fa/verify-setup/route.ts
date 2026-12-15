import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import * as OTPAuth from "otpauth"
import { decryptTwoFactorSecret } from "@/lib/db-security"
import { TWO_FACTOR_BAD_CODE } from "@/lib/two-factor-setup"

export async function POST(req: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { code } = await req.json()
  const userId = (session.user as any).id

  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user?.twoFactorSecret) {
    return NextResponse.json({ error: "Secret belum dibuat" }, { status: 400 })
  }

  const totp = new OTPAuth.TOTP({
    issuer: "SIGNER BKD Jawa Timur",
    label: user.email ?? "user",
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(decryptTwoFactorSecret(user.twoFactorSecret)),
  })

  const delta = totp.validate({ token: code, window: 1 })
  if (delta === null) {
    return NextResponse.json({ error: TWO_FACTOR_BAD_CODE }, { status: 400 })
  }

  // Aktifkan 2FA
  await prisma.user.update({
    where: { id: userId },
    data: { twoFactorEnabled: true },
  })

  return NextResponse.json({ success: true })
}
