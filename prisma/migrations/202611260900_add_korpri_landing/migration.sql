-- CreateTable
CREATE TABLE "KorpriSetting" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "slug" TEXT NOT NULL DEFAULT 'hutkorpri55',
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "albumMadiun" TEXT,
    "albumPacitan" TEXT,
    "albumTrenggalek" TEXT,
    "updatedBy" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KorpriSetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KorpriFoto" (
    "id" TEXT NOT NULL,
    "wilayah" TEXT NOT NULL,
    "kegiatan" TEXT NOT NULL,
    "judul" TEXT NOT NULL,
    "fileKey" TEXT NOT NULL,
    "thumbKey" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "ukuran" INTEGER NOT NULL,
    "lebar" INTEGER NOT NULL,
    "tinggi" INTEGER NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "KorpriFoto_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "KorpriFoto_fileKey_key" ON "KorpriFoto"("fileKey");

-- CreateIndex
CREATE UNIQUE INDEX "KorpriFoto_thumbKey_key" ON "KorpriFoto"("thumbKey");

-- CreateIndex
CREATE INDEX "KorpriFoto_wilayah_kegiatan_idx" ON "KorpriFoto"("wilayah", "kegiatan");

