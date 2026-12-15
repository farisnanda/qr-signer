import * as OTPAuth from "otpauth"
import QRCode from "qrcode"
import { prisma } from "@/lib/prisma"
import { decryptTwoFactorSecret, encryptTwoFactorSecret } from "@/lib/db-security"

export const TOTP_ISSUER = "SIGNER BKD Jawa Timur"

/**
 * Secret 2FA yang SUDAH dibuat tapi belum dikonfirmasi dipakai ulang, tidak diganti tiap QR diminta.
 * Sebelumnya setiap muat ulang halaman / klik "kembali" / permintaan ganda menimpa secret di DB,
 * sehingga QR yang sudah di-scan di Authenticator tak lagi cocok dan kode 6 digit selalu "tidak valid".
 * Pembuatan memakai updateMany bersyarat agar dua permintaan serentak berakhir pada secret yang sama.
 */
export async function getPendingTwoFactorSetup(user: { id: string; email: string | null }) {
  let row = await prisma.user.findUnique({ where: { id: user.id }, select: { twoFactorSecret: true, twoFactorEnabled: true } })
  if (!row) return null
  if (row.twoFactorEnabled) return "ENABLED" as const

  if (!row.twoFactorSecret) {
    const fresh = new OTPAuth.Secret({ size: 20 }).base32
    await prisma.user.updateMany({
      where: { id: user.id, twoFactorEnabled: false, twoFactorSecret: null },
      data: { twoFactorSecret: encryptTwoFactorSecret(fresh) },
    })
    row = await prisma.user.findUnique({ where: { id: user.id }, select: { twoFactorSecret: true, twoFactorEnabled: true } })
    if (!row?.twoFactorSecret) return null
  }

  const secret = decryptTwoFactorSecret(row.twoFactorSecret)
  const totp = new OTPAuth.TOTP({
    issuer: TOTP_ISSUER,
    label: user.email ?? "user",
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secret),
  })
  return { secret, qrCode: await QRCode.toDataURL(totp.toString(), { margin: 2, width: 320 }) }
}

/** Pesan galat verifikasi: penyebab terbanyak kode ditolak adalah jam HP tidak sinkron atau kode kedaluwarsa. */
export const TWO_FACTOR_BAD_CODE =
  "Kode tidak cocok. Pakai kode terbaru yang sedang tampil, dan pastikan jam HP diatur otomatis (sinkron)."
