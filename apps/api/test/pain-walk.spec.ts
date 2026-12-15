import { isNotAWalk, PAIN_WALK_INSTRUCTION } from '../src/training-plans/pain-walk';
import { TrainingPlansService } from '../src/training-plans/training-plans.service';
import { PrescriptionAgentService } from '../src/training-plans/prescription-agent.service';

// Dor forte: caminhada no lugar da corrida; rotina sem corrida precisa gerar (14/12/2026, caso Karla).
const strengthOnly: any = { availability: [{ weekday: 1, modalities: ['fortalecimento_corredores'], availableMin: 40 }], answers: {}, experience: '' };

const agent = () => {
  const service: any = new PrescriptionAgentService({ get: () => undefined } as any, {} as any);
  service.client = {};
  service.attemptDecision = jest.fn().mockResolvedValue('semana');
  return service;
};

describe('dor forte: caminhada no lugar da corrida', () => {
  it.each(['normal', 'reduced', 'remove_running'])('rotina só de fortalecimento gera (dor: %s)', async (painTier) => {
    await expect(agent().proposeWeeklyDecision({ ...strengthOnly, painTier }, {}, [], {})).resolves.toBe('semana');
  });

  it('intervalado não passa como caminhada', () => {
    expect(isNotAWalk([{ kind: 'continua' }])).toBe(false);
    expect(isNotAWalk([{ kind: 'continua' }, { kind: 'intervalada' }])).toBe(true);
    expect(PAIN_WALK_INSTRUCTION).toContain('CAMINHADA CURTA');
  });
});

describe('botão de gerar: volta 10 min e 1 s depois da tentativa', () => {
  const service = (used: number, at: Date | null) => new TrainingPlansService(...([{ user: { findUnique: async () => ({ generationAttemptsUsed: used, lastGenerationAttemptAt: at }) } }] as any as ConstructorParameters<typeof TrainingPlansService>));
  const start = new Date('2026-12-14T12:00:00Z');
  it('conta os segundos que faltam e libera no tempo certo', async () => {
    await expect(service(1, start).generationRetry('a', start.getTime())).resolves.toEqual({ retryInSeconds: 601 });
    await expect(service(1, start).generationRetry('a', start.getTime() + 600_000)).resolves.toEqual({ retryInSeconds: 1 });
    await expect(service(1, start).generationRetry('a', start.getTime() + 601_000)).resolves.toEqual({ retryInSeconds: 0 });
    await expect(service(0, null).generationRetry('a', start.getTime())).resolves.toEqual({ retryInSeconds: 0 });
  });
});
