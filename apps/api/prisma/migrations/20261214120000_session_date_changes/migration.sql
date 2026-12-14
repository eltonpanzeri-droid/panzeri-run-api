-- Historico de mudancas de dia do treino. Aditiva. Rollback: ALTER TABLE "TrainingSession" DROP COLUMN "dateChanges";
ALTER TABLE "TrainingSession" ADD COLUMN "dateChanges" JSONB;
