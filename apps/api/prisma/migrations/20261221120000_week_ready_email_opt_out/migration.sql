-- Aviso de domingo (21/12/2026): o aluno pode pedir para nao receber. So' cria coluna com padrao. Rollback: ALTER TABLE "User" DROP COLUMN "weekReadyEmailOptOut".
ALTER TABLE "User" ADD COLUMN "weekReadyEmailOptOut" BOOLEAN NOT NULL DEFAULT false;
