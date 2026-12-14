-- Importar historico: guardar tudo (14/12/2026). So' cria tabelas novas. Rollback: DROP TABLE "ImportedFile", "ImportedActivityDetail".
CREATE TABLE "ImportedFile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "byteSize" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ImportedFile_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ImportedFile_userId_sha256_key" ON "ImportedFile"("userId", "sha256");

CREATE TABLE "ImportedActivityDetail" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "activityLogId" TEXT,
    "source" TEXT NOT NULL,
    "externalKey" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ImportedActivityDetail_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ImportedActivityDetail_userId_source_externalKey_key" ON "ImportedActivityDetail"("userId", "source", "externalKey");
CREATE INDEX "ImportedActivityDetail_activityLogId_idx" ON "ImportedActivityDetail"("activityLogId");
