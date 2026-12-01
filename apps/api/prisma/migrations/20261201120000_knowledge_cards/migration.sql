-- Carrossel "Conhecimento para evoluir" (01/12/2026): tabela NOVA e aditiva; rollback: DROP TABLE "KnowledgeCard".
CREATE TABLE "KnowledgeCard" (
    "id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "subtitle" TEXT,
    "imageUrl" TEXT,
    "instagramUrl" TEXT,
    "youtubeUrl" TEXT,
    "siteUrl" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "clicksInstagram" INTEGER NOT NULL DEFAULT 0,
    "clicksYoutube" INTEGER NOT NULL DEFAULT 0,
    "clicksSite" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KnowledgeCard_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "KnowledgeCard_active_sortOrder_idx" ON "KnowledgeCard"("active", "sortOrder");
