import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { coarseSportFor, isSportKey } from '../common/sport-label';
import { SessionExecutionLinkService, localCalendarDate } from './session-execution-link.service';

// Marcas da aluna sobre uma atividade (31/12/2026, Elton): escolher qual esporte foi e confirmar que o card esta certo.
// Escolher o esporte vale nas contas: "sport" passa a ser a escolha (todas as leituras usam "sport"), o que a plataforma mandou fica em "providerSport"
// e um gatilho do banco impede que um reenvio da plataforma desfaca a escolha. Confirmar so' guarda a data: nao muda nenhuma conta.
@Injectable()
export class StudentActivityMarkService {
  constructor(private readonly prisma: PrismaService, private readonly links: SessionExecutionLinkService) {}

  private async ownActivity(userId: string, activityLogId: string) {
    const row = await this.prisma.activityLog.findFirst({
      where: { id: activityLogId, userId, excludedAt: null },
      select: { id: true, sport: true, studentSport: true, providerSport: true, studentConfirmedAt: true, startedAt: true, utcOffsetMinutes: true },
    });
    if (!row) throw new NotFoundException('Atividade nao encontrada.');
    return row;
  }

  /** sport = chave do esporte escolhido, ou null para voltar ao que a plataforma mandou. */
  async setSport(userId: string, activityLogId: string, sport: unknown) {
    const row = await this.ownActivity(userId, activityLogId);
    if (sport !== null && !isSportKey(sport)) throw new BadRequestException('Esporte invalido.');
    if ((sport ?? null) === (row.studentSport ?? null)) return { activityLogId, studentSport: row.studentSport, changed: false as const };
    if (sport === null) {
      await this.prisma.activityLog.update({ where: { id: row.id }, data: { studentSport: null, studentSportAt: null, sport: row.providerSport ?? row.sport, providerSport: null } });
    } else {
      await this.prisma.activityLog.update({
        where: { id: row.id },
        data: { studentSport: sport, studentSportAt: new Date(), providerSport: row.studentSport == null ? row.sport : row.providerSport, sport: coarseSportFor(sport) },
      });
    }
    // O treino extra que ja' existe para esta atividade acompanha a nova modalidade (o calendario e as contas leem a sessao).
    const newSport = sport === null ? (row.providerSport ?? row.sport) : coarseSportFor(sport);
    await this.links.syncExtraSessionModality(userId, row.id, newSport ?? 'outra');
    // Contas e relatorios da semana/mes lidos de novo; falha aqui nunca desfaz a escolha ja gravada (o proprio metodo registra o erro).
    await this.links.recomputeAfterCorrection(userId, null, { kind: 'sport_corrected', origin: 'student', actorId: userId, activityLogIds: [row.id], affectedDates: [localCalendarDate(row.startedAt, row.utcOffsetMinutes)] });
    return { activityLogId, studentSport: sport, changed: true as const };
  }

  /** "Esta atividade esta certa": so' guarda quando; confirmar de novo mantem a primeira data. */
  async confirm(userId: string, activityLogId: string) {
    const row = await this.ownActivity(userId, activityLogId);
    if (row.studentConfirmedAt) return { activityLogId, confirmedAt: row.studentConfirmedAt, changed: false as const };
    const confirmedAt = new Date();
    await this.prisma.activityLog.update({ where: { id: row.id }, data: { studentConfirmedAt: confirmedAt } });
    return { activityLogId, confirmedAt, changed: true as const };
  }
}
