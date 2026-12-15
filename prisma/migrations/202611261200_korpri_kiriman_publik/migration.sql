-- AlterTable
ALTER TABLE "KorpriFoto" ADD COLUMN "sumber" TEXT NOT NULL DEFAULT 'PANITIA',
ADD COLUMN "pengunggah" TEXT,
ADD COLUMN "menunggu" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "KorpriFoto_menunggu_idx" ON "KorpriFoto"("menunggu");
