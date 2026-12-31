import { BadRequestException, NotFoundException } from '@nestjs/common';
import { STUDENT_SPORT_OPTIONS, coarseSportFor, isSportKey, sportKey, sportLabel } from '../src/common/sport-label';
import { StudentActivityMarkService } from '../src/activity-execution/student-activity-mark.service';
import { STUDENT_SPORTS } from '../../mobile/src/studentSports';

type Row = { id: string; userId: string; sport: string | null; studentSport: string | null; providerSport: string | null; studentConfirmedAt: Date | null; startedAt: Date; utcOffsetMinutes: number | null; excludedAt: Date | null };

function setup(row?: Partial<Row>) {
  const db: Row = { id: 'a1', userId: 'u1', sport: 'outra', studentSport: null, providerSport: null, studentConfirmedAt: null, startedAt: new Date('2026-12-30T08:00:00Z'), utcOffsetMinutes: -180, excludedAt: null, ...row };
  const updates: Array<Record<string, unknown>> = [];
  const prisma = {
    activityLog: {
      findFirst: jest.fn(async ({ where }: { where: { id: string; userId: string; excludedAt: null } }) => (where.id === db.id && where.userId === db.userId && db.excludedAt === null ? { ...db } : null)),
      update: jest.fn(async ({ data }: { data: Record<string, unknown> }) => { updates.push(data); Object.assign(db, data); return db; }),
    },
  };
  const links = { recomputeAfterCorrection: jest.fn(async () => undefined), syncExtraSessionModality: jest.fn(async () => true) };
  const service = new StudentActivityMarkService(prisma as never, links as never);
  return { service, db, updates, links };
}

describe('esporte escolhido pela aluna e confirmacao da atividade', () => {
  it('a lista do aplicativo tem as mesmas chaves e nomes do servidor', () => {
    expect(STUDENT_SPORTS.map((o) => [o.key, o.label])).toEqual(STUDENT_SPORT_OPTIONS.map((o) => [o.key, o.label]));
  });

  it('a escolha da aluna manda no nome e no icone, e a coluna grossa acompanha', () => {
    const log = { sport: 'outra', providerMetrics: {}, studentSport: 'strength' };
    expect(sportKey(log)).toBe('strength');
    expect(sportLabel(log)?.label).toBe('Musculação');
    expect(sportKey({ sport: 'outra', providerMetrics: {} })).toBeNull();
    expect(sportKey({ sport: 'outra', providerMetrics: {}, studentSport: 'invalido' })).toBeNull();
    expect(coarseSportFor('strength')).toBe('forca');
    expect(coarseSportFor('crossfit')).toBe('funcional');
    expect(coarseSportFor('walk')).toBe('caminhada');
    expect(coarseSportFor('run')).toBe('corrida');
    expect(coarseSportFor('yoga')).toBe('outra');
    expect(isSportKey('strength')).toBe(true);
    expect(isSportKey('__proto__')).toBe(false);
  });

  it('escolher grava a escolha, guarda o que a plataforma mandou, ajusta o treino extra e recalcula', async () => {
    const { service, db, links } = setup();
    const result = await service.setSport('u1', 'a1', 'strength');
    expect(result).toMatchObject({ studentSport: 'strength', changed: true });
    expect(db).toMatchObject({ sport: 'forca', studentSport: 'strength', providerSport: 'outra' });
    expect(links.syncExtraSessionModality).toHaveBeenCalledWith('u1', 'a1', 'forca');
    expect(links.recomputeAfterCorrection).toHaveBeenCalledTimes(1);
  });

  it('trocar de escolha mantem o valor ORIGINAL da plataforma, e voltar restaura', async () => {
    const { service, db } = setup();
    await service.setSport('u1', 'a1', 'strength');
    await service.setSport('u1', 'a1', 'crossfit');
    expect(db).toMatchObject({ sport: 'funcional', studentSport: 'crossfit', providerSport: 'outra' });
    await service.setSport('u1', 'a1', null);
    expect(db).toMatchObject({ sport: 'outra', studentSport: null, providerSport: null });
  });

  it('repetir a mesma escolha nao grava de novo nem recalcula', async () => {
    const { service, updates, links } = setup({ studentSport: 'strength', sport: 'forca', providerSport: 'outra' });
    expect(await service.setSport('u1', 'a1', 'strength')).toMatchObject({ changed: false });
    expect(await service.setSport('u1', 'a1', null)).toMatchObject({ changed: true });
    expect(updates).toHaveLength(1);
    expect(links.recomputeAfterCorrection).toHaveBeenCalledTimes(1);
  });

  it('esporte invalido e atividade de outra aluna ou excluida sao recusados', async () => {
    const { service } = setup();
    await expect(service.setSport('u1', 'a1', 'nada')).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.setSport('u1', 'a1', 123)).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.setSport('outra-aluna', 'a1', 'strength')).rejects.toBeInstanceOf(NotFoundException);
    await expect(setup({ excludedAt: new Date() }).service.setSport('u1', 'a1', 'strength')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('confirmar so guarda a data (a primeira) e nao mexe em sport nem recalcula', async () => {
    const { service, db, links } = setup();
    const first = await service.confirm('u1', 'a1');
    expect(first.changed).toBe(true);
    const stamp = db.studentConfirmedAt;
    expect(stamp).toBeInstanceOf(Date);
    expect(db.sport).toBe('outra');
    expect((await service.confirm('u1', 'a1')).changed).toBe(false);
    expect(db.studentConfirmedAt).toBe(stamp);
    expect(links.recomputeAfterCorrection).not.toHaveBeenCalled();
    await expect(service.confirm('outra-aluna', 'a1')).rejects.toBeInstanceOf(NotFoundException);
  });
});
