-- 31/12/2026 (ordem de Elton): "Confirmar treino e pular feedback". Coluna opcional: data em que a aluna confirmou o treino e preferiu nao responder o feedback.
-- Nada existente muda (NULL = comportamento de sempre). Rollback: ALTER TABLE "WorkoutCompletion" DROP COLUMN "feedbackSkippedAt";
ALTER TABLE "WorkoutCompletion" ADD COLUMN "feedbackSkippedAt" TIMESTAMP(3);
