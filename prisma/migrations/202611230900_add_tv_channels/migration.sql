-- CreateTable
CREATE TABLE "TvChannel" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TvChannel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TvVideo" (
    "id" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "judul" TEXT NOT NULL,
    "objectKey" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "ukuran" INTEGER NOT NULL,
    "urutan" INTEGER NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TvVideo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TvChannel_slug_key" ON "TvChannel"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "TvVideo_objectKey_key" ON "TvVideo"("objectKey");

-- CreateIndex
CREATE INDEX "TvVideo_channelId_urutan_idx" ON "TvVideo"("channelId", "urutan");

-- AddForeignKey
ALTER TABLE "TvVideo" ADD CONSTRAINT "TvVideo_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "TvChannel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

