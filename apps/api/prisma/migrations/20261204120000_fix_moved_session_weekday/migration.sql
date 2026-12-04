-- Treinos movidos pelo vinculo (desde 22/11/2026) gravaram o dia da semana contando segunda = 0; o sistema conta domingo = 0.
-- Recalcula a partir da data do treino (DOW do Postgres: domingo = 0). Idempotente; nao muda data, conteudo nem vinculo.
UPDATE "TrainingSession"
SET "weekday" = EXTRACT(DOW FROM "scheduledDate")::int
WHERE "weekday" <> EXTRACT(DOW FROM "scheduledDate")::int;
