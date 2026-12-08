import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import * as OTPAuth from "otpauth"
import { encode } from "next-auth/jwt"
import bcrypt from "bcryptjs"
import { decryptTwoFactorSecret } from "@/lib/db-security"
import { TWO_FACTOR_BAD_CODE } from "@/lib/two-factor-setup"

export async function POST(req: Request) {
  const { email, password, code } = await req.json().catch(() => ({}))
  if (!email || !password || !code) {
    return NextResponse.json({ error: "Email, password, dan kode wajib diisi" }, { status: 400 })
  }

  const user = await prisma.user.findUnique({ where: { email } })
  if (!user?.password || !user.twoFactorSecret) {
    return NextResponse.json({ error: "Secret tidak ditemukan" }, { status: 400 })
  }

  const passwordMatch = await bcrypt.compare(password, user.password)
  if (!passwordMatch) return NextResponse.json({ error: "Login tidak valid" }, { status: 401 })

  const totp = new OTPAuth.TOTP({
    issuer: "SIGNER BKD Jawa Timur",
    label: email,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(decryptTwoFactorSecret(user.twoFactorSecret)),
  })

  const delta = totp.validate({ token: code, window: 1 })
  if (delta === null) {
    return NextResponse.json({ error: TWO_FACTOR_BAD_CODE }, { status: 400 })
  }

  await prisma.user.update({
    where: { email },
    data: { twoFactorEnabled: true },
  })

  const now = Math.floor(Date.now() / 1000)
  const newToken = await encode({
    token: {
      sub: user.id,
      id: user.id,
      email: user.email,
      name: user.name ?? undefined,
      role: user.role,
      bidang: user.bidang ?? undefined,
      twoFactorEnabled: true,
      twoFactorVerified: true,
      iat: now,
      exp: now + 8 * 60 * 60,
    },
    secret: process.env.NEXTAUTH_SECRET!,
  })

  const isProduction = process.env.NODE_ENV === "production"
  const cookieName = isProduction
    ? "__Secure-next-auth.session-token"
    : "next-auth.session-token"

  const response = NextResponse.json({ success: true })
  response.cookies.set(cookieName, newToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: 8 * 60 * 60,
  })

  return response
}
