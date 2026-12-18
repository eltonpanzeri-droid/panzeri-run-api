-- Edicao de testes fisicos (17/12/2026): guarda o valor anterior de cada edicao. So' cria tabela nova. Rollback: DROP TABLE "PhysiologicalAssessmentEdit".
CREATE TABLE "PhysiologicalAssessmentEdit" (
    "id" TEXT NOT NULL,
    "assessmentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "editedByUserId" TEXT NOT NULL,
    "editedByRole" TEXT NOT NULL,
    "previous" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PhysiologicalAssessmentEdit_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PhysiologicalAssessmentEdit_assessmentId_createdAt_idx" ON "PhysiologicalAssessmentEdit"("assessmentId", "createdAt");
CREATE INDEX "PhysiologicalAssessmentEdit_userId_idx" ON "PhysiologicalAssessmentEdit"("userId");
ALTER TABLE "PhysiologicalAssessmentEdit" ADD CONSTRAINT "PhysiologicalAssessmentEdit_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "PhysiologicalAssessment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
