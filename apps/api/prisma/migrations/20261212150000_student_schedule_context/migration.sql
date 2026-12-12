-- Atividades que o aluno faz por conta propria e horarios habituais (12/12/2026). Fica FORA da rotina prescrita: nunca conta como treino.
CREATE TABLE "StudentScheduleContext" (
    "userId" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "StudentScheduleContext_pkey" PRIMARY KEY ("userId")
);
ALTER TABLE "StudentScheduleContext" ADD CONSTRAINT "StudentScheduleContext_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
