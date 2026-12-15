-- CreateTable
CREATE TABLE "NotaPengaturan" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "namaUsaha" TEXT NOT NULL DEFAULT '',
    "alamat" TEXT NOT NULL DEFAULT '',
    "footer" TEXT NOT NULL DEFAULT 'Terima kasih',
    "logo" TEXT,
    "updatedBy" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotaPengaturan_pkey" PRIMARY KEY ("id")
);
