-- Mensalidades pagas pela loja (21/12/2026). So' cria tabela nova; nada existente muda.
-- Rollback: DROP TABLE "StorePayment";
CREATE TABLE "StorePayment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "transactionId" TEXT NOT NULL,
    "originalTransactionId" TEXT,
    "store" TEXT,
    "productId" TEXT,
    "eventType" TEXT NOT NULL,
    "periodType" TEXT,
    "environment" TEXT NOT NULL,
    "purchasedAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "amount" DECIMAL(65,30),
    "currency" TEXT,
    "source" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StorePayment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StorePayment_transactionId_key" ON "StorePayment"("transactionId");
CREATE INDEX "StorePayment_userId_purchasedAt_idx" ON "StorePayment"("userId", "purchasedAt");

ALTER TABLE "StorePayment" ADD CONSTRAINT "StorePayment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
