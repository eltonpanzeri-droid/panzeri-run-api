-- Testes de 3 km sem data real: vale o dia do cadastro (horario de Brasilia). Permite ordenar pela data do teste.
UPDATE "FitnessTest" SET "performedAt" = (("createdAt" - INTERVAL '3 hours')::date) WHERE "performedAt" IS NULL;
