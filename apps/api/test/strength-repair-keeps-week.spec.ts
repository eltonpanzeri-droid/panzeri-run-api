import { PrescriptionAgentService } from '../src/training-plans/prescription-agent.service';
import { buildMissingStrengthNotice } from '../src/training-plans/missing-strength-notice';

// 28/12/2026 (caso de 28/12/2026): o reparo de um dia de fortalecimento bateu no teto de tokens e derrubou a semana inteira, que estava boa.
// Ordem de Elton: teto de 10.000 nas chamadas de um dia, semana mantida quando o reparo falhar e aviso no Telegram.
const usage = { input_tokens: 10, output_tokens: 10, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
const runDay = { weekday: 1, title: 'Corrida leve', durationMin: 45, parts: [{ kind: 'continua', distanceKm: 6, paceSecondsPerKmMin: 360, paceSecondsPerKmMax: 380 }], notes: 'Leve.', durationJustification: null, reasoning: null };
const strengthDay = (weekday: number, modality: string) => ({ weekday, modality, title: 't', exerciseIds: ['a', 'b', 'c'], sets: 3, reps: '10', restSeconds: 45, intensity: 'Leve', notes: 'n' });
const input = {
  availability: [
    { weekday: 1, modalities: ['corrida'], availableMin: 45 },
    { weekday: 3, modalities: ['forca'], availableMin: 40 },
    { weekday: 0, modalities: ['fortalecimento_corredores'], availableMin: 30 },
  ],
  answers: {}, experience: 'intermediario', weekDates: [], targetRaces: [],
} as never;

function build(weeklyStrength: unknown[]) {
  const service = new PrescriptionAgentService({ get: jest.fn().mockReturnValue('') } as never, { run: (fn: () => Promise<unknown>) => fn() } as never) as any;
  service.buildSystemPromptStable = () => 's';
  service.buildSafetyGuidance = () => '';
  service.buildUserPrompt = () => 'u';
  service.compareTokenCounts = jest.fn().mockResolvedValue(undefined);
  const weekly = { parsed_output: { sessions: [runDay], strengthSessions: weeklyStrength, recommendation: 'ok', rationale: ['r'], ajusteDeReferenciaFisiologica: null }, stop_reason: 'end_turn', usage, content: [] };
  const parse = jest.fn();
  service.client = { messages: { stream: () => ({ on: jest.fn(), finalMessage: async () => weekly }), parse } };
  return { service, parse };
}

describe('reparo de forca que falha: a semana boa fica', () => {
  it('um dia reparado e outro nao: semana mantida, o dia que falhou vai em missingStrengthDays e o motivo vira aviso', async () => {
    const { service, parse } = build([]);
    // Os reparos rodam em paralelo: a resposta depende do dia pedido, nao da ordem das chamadas.
    service.buildSingleStrengthUserPrompt = (_input: unknown, slot: { weekday: number }) => String(slot.weekday);
    parse.mockImplementation(async (args: { messages: Array<{ content: string }> }) =>
      args.messages[0].content === '3'
        ? { parsed_output: strengthDay(3, 'forca'), stop_reason: 'end_turn', usage }
        : { parsed_output: null, stop_reason: 'max_tokens', usage: { ...usage, output_tokens: 10000 } });
    const failure: { reason?: string } = {};
    const result = await service.attemptDecision(input, {}, 'medium', undefined, failure);
    expect(result).not.toBeNull();
    expect(failure.reason).toBeUndefined();
    expect(result.strengthSessions.map((s: { weekday: number }) => s.weekday)).toEqual([3]);
    expect(result.missingStrengthDays).toEqual([{ weekday: 0, modality: 'fortalecimento_corredores', reason: expect.stringContaining('stop_reason=max_tokens') }]);
    expect(result.sessions).toHaveLength(1);
  });
  it('todos os reparos falham: a semana de corrida continua valendo', async () => {
    const { service, parse } = build([]);
    parse.mockResolvedValue({ parsed_output: null, stop_reason: 'max_tokens', usage });
    const result = await service.attemptDecision(input, {}, 'medium', undefined, {});
    expect(result).not.toBeNull();
    expect(result.sessions).toHaveLength(1);
    expect(result.strengthSessions).toEqual([]);
    expect(result.missingStrengthDays).toHaveLength(2);
  });
  it('semana completa: nenhum dia faltando e nenhum reparo chamado', async () => {
    const { service, parse } = build([strengthDay(3, 'forca'), strengthDay(0, 'fortalecimento_corredores')]);
    const result = await service.attemptDecision(input, {}, 'medium', undefined, {});
    expect(parse).not.toHaveBeenCalled();
    expect(result.missingStrengthDays).toBeUndefined();
  });
  it('as chamadas de um dia usam o teto de 10.000 tokens', async () => {
    const { service, parse } = build([]);
    parse.mockResolvedValue({ parsed_output: strengthDay(3, 'forca'), stop_reason: 'end_turn', usage });
    await service.attemptStrengthSessionDecision(input, { weekday: 3, modality: 'forca' });
    expect(parse.mock.calls[0][0].max_tokens).toBe(10000);
    const runParse = jest.fn().mockResolvedValue({ parsed_output: null, stop_reason: 'end_turn', usage });
    service.client = { messages: { parse: runParse } };
    await service.attemptRunSessionDecision({ durationMin: 45, evidence: {}, studentDirectives: [], activeObservations: [], painTier: 'normal' });
    expect(runParse.mock.calls[0][0].max_tokens).toBe(10000);
  });
});

describe('aviso do Telegram: reparo de forca falhou', () => {
  it('um dia: texto simples com dia, modalidade, o que foi mantido e o que fazer', () => {
    const text = buildMissingStrengthNotice({ studentName: 'Aluna Teste', studentCode: '0000001', days: [{ dateLabel: 'domingo, 03/01', modality: 'fortalecimento_corredores', reason: '0:fortalecimento_corredores resposta vazia ou invalida (stop_reason=max_tokens output_tokens=10000)' }] });
    expect(text).toContain('faltou 1 treino de força');
    expect(text).toContain('Aluno: Aluna Teste (Cod. 0000001)');
    expect(text).toContain('• domingo, 03/01: fortalecimento para corredores');
    expect(text).toContain('A semana foi mantida');
    expect(text).toContain('O que fazer:');
    expect(text).toContain('stop_reason=max_tokens');
  });
  it('varios dias: plural e motivos repetidos aparecem uma vez', () => {
    const reason = 'resposta vazia';
    const text = buildMissingStrengthNotice({ studentName: 'A', studentCode: '1', days: [{ dateLabel: 'terça', modality: 'forca', reason }, { dateLabel: 'sexta', modality: 'forca', reason }] });
    expect(text).toContain('faltaram 2 treinos de força');
    expect(text).toContain('• terça: musculação');
    expect(text.split(reason).length - 1).toBe(1);
  });
});
