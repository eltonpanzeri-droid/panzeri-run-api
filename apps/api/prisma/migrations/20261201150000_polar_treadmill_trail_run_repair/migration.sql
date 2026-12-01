-- Reparo automatico (01/12/2026, ordem de Elton: sem rodar nada na mao): corrida Polar de esteira (TREADMILL_RUNNING) e trilha (TRAIL_RUNNING)
-- estava gravada como 'outra' e ficava fora das melhores marcas. A regra corrigida (polar-activity-normalizer.ts) vale para o que chega agora;
-- este UPDATE aplica a mesma regra ao payload bruto ja guardado. So' troca 'outra' -> 'corrida'; nao apaga nada, nao mexe no payload nem em vinculos.
-- Idempotente: na segunda execucao nenhuma linha ainda e' 'outra'.
UPDATE "ActivityLog" AS a
SET "sport" = 'corrida'
FROM "RawExternalActivity" AS r
WHERE a."rawActivityId" = r."id"
  AND a."provider" = 'polar'
  AND a."sport" = 'outra'
  AND UPPER(r."payload"->>'sport') IN ('TREADMILL_RUNNING', 'TRAIL_RUNNING');
