-- Modalidade escolhida pela aluna e confirmacao da atividade (31/12/2026).
-- "studentSport": esporte que a aluna escolheu (chave de sport-label.ts); "studentSportAt": quando; "providerSport": o que a plataforma mandou, preservado;
-- "studentConfirmedAt": confirmacao ("esta atividade esta certa"), sem efeito nas contas.
-- A coluna "sport" passa a valer a escolha da aluna (todas as contas leem "sport"). O gatilho abaixo impede que uma nova entrega da plataforma
-- (reenvio, reprocessamento) desfaca a escolha: o valor novo da plataforma vai para "providerSport" e "sport" fica como esta.
-- Rollback: DROP TRIGGER activity_log_keep_student_sport ON "ActivityLog"; DROP FUNCTION activity_log_keep_student_sport();
-- depois, para devolver o valor original: UPDATE "ActivityLog" SET "sport" = "providerSport" WHERE "studentSport" IS NOT NULL AND "providerSport" IS NOT NULL;
-- e por fim DROP das quatro colunas.
ALTER TABLE "ActivityLog" ADD COLUMN "studentSport" TEXT;
ALTER TABLE "ActivityLog" ADD COLUMN "studentSportAt" TIMESTAMP(3);
ALTER TABLE "ActivityLog" ADD COLUMN "providerSport" TEXT;
ALTER TABLE "ActivityLog" ADD COLUMN "studentConfirmedAt" TIMESTAMP(3);

CREATE OR REPLACE FUNCTION activity_log_keep_student_sport() RETURNS trigger AS $$
BEGIN
  IF OLD."studentSport" IS NOT NULL
     AND NEW."studentSport" IS NOT DISTINCT FROM OLD."studentSport"
     AND NEW."sport" IS DISTINCT FROM OLD."sport" THEN
    NEW."providerSport" := NEW."sport";
    NEW."sport" := OLD."sport";
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER activity_log_keep_student_sport
BEFORE UPDATE ON "ActivityLog"
FOR EACH ROW EXECUTE FUNCTION activity_log_keep_student_sport();
