import { severePainCounts } from '../src/pain-reports/severe-pain-alert';
import { REFERRAL_INSTRUCTION } from '../src/training-plans/referral-instruction';
import { PrescriptionAgentService } from '../src/training-plans/prescription-agent.service';

// 14/12/2026 (Elton): dor acima de 8 mais de 2 vezes em uma semana, ou mais de 3 em duas.
describe('aviso de dor forte repetida', () => {
  const now = new Date('2026-12-14T15:00:00Z');
  it('avisa na terceira vez na semana, nunca na segunda', () => {
    expect(severePainCounts(['2026-12-12', '2026-12-14'], '2026-12-14', now)).toBeNull();
    expect(severePainCounts(['2026-12-10', '2026-12-12', '2026-12-14'], '2026-12-14', now)).toEqual({ week: 3, fortnight: 3 });
  });
  it('avisa na quarta vez em duas semanas, mesmo sem tres na mesma semana', () => {
    expect(severePainCounts(['2026-12-02', '2026-12-04', '2026-12-14'], '2026-12-14', now)).toBeNull();
    expect(severePainCounts(['2026-12-02', '2026-12-04', '2026-12-09', '2026-12-14'], '2026-12-14', now)).toEqual({ week: 2, fortnight: 4 });
  });
  it('o mesmo dia conta uma vez e nao repete o aviso; registro de mais de duas semanas nao dispara', () => {
    expect(severePainCounts(['2026-12-10', '2026-12-12', '2026-12-14', '2026-12-14'], '2026-12-14', now)).toBeNull();
    expect(severePainCounts(['2026-11-20', '2026-12-10', '2026-12-12', '2026-12-14'], '2026-11-20', now)).toBeNull();
  });
  it('os tres prompts de prescricao proibem mandar o aluno a outro profissional', () => {
    const agent = new PrescriptionAgentService({ get: () => undefined } as never, {} as never) as unknown as Record<string, () => string>;
    for (const name of ['buildSystemPromptStable', 'buildRunSessionSystemPrompt', 'buildSingleStrengthSystemPrompt']) expect(agent[name]()).toContain(REFERRAL_INSTRUCTION);
  });
});
