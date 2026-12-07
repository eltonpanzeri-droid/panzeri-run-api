import { PrescriptionAgentService } from '../src/training-plans/prescription-agent.service';

// Caso Lorena (07/12/2026): a IA declarou tiros na quinta e longao no sabado e nao escreveu os dois treinos.
const part = { kind: 'continua', distanceKm: 8, paceSecondsPerKmMin: 370, paceSecondsPerKmMax: 390 };
const input = {
  availability: [2, 4, 6].map((weekday) => ({ weekday, modalities: ['corrida'], availableMin: weekday === 6 ? 120 : 60 })),
  answers: {}, experience: 'intermediario',
} as never;
const week = { sessions: [{ weekday: 2, title: 't', durationMin: 51, parts: [part], notes: '', durationJustification: null, reasoning: null }], rationale: ['tiros na quinta'], recommendation: 'longao no sabado' };

function service() {
  const s = new PrescriptionAgentService({ get: jest.fn().mockReturnValue('') } as never, { run: jest.fn() } as never) as any;
  return s;
}

describe('reposicao do dia de corrida que faltou', () => {
  it('pede cada dia que faltou, com o que a semana declarou', async () => {
    const s = service();
    s.attemptRunSessionDecision = jest.fn().mockResolvedValue({ parts: [part] });
    const repaired = await s.repairRunSessions(input, {}, [{ weekday: 4, durationMin: 60 }, { weekday: 6, durationMin: 120 }], week);
    expect(repaired.map((r: { weekday: number; durationMin: number }) => [r.weekday, r.durationMin])).toEqual([[4, 60], [6, 120]]);
    const second = s.attemptRunSessionDecision.mock.calls[1][0];
    expect(second.weekContext.justificativaDaSemana).toEqual(['tiros na quinta']);
    expect(second.weekContext.outrasCorridasDaSemana).toHaveLength(2); // terca e a quinta reposta
    expect(s.buildRunSessionUserPrompt(second)).toContain('diaQueFaltouNaRespostaDaSemana');
  });

  it('falha num dia nao derruba o outro', async () => {
    const s = service();
    s.attemptRunSessionDecision = jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ parts: [part] });
    const repaired = await s.repairRunSessions(input, {}, [{ weekday: 4, durationMin: 60 }, { weekday: 6, durationMin: 120 }], week);
    expect(repaired.map((r: { weekday: number }) => r.weekday)).toEqual([6]);
  });
});
