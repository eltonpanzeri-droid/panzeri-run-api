import { blocksToStructure, newContinuousBlock, newIntervalBlock, type ExtraBlockDraft } from '../../mobile/src/run/extraWorkout';
import { structureToWorkout } from '../../mobile/src/run/prescription';
import { compileWorkout } from '../../mobile/src/run/workout';

// 01/12/2026 — "Estruturar treino extra": a aluna monta o treino; so' conversao e validacao de estrutura (nenhuma prescricao).
const cont = (over: Partial<Extract<ExtraBlockDraft, { type: 'continuo' }>> = {}): ExtraBlockDraft => ({ ...(newContinuousBlock('Aquecimento') as Extract<ExtraBlockDraft, { type: 'continuo' }>), km: '2', ...over });
const inter = (over: Partial<Extract<ExtraBlockDraft, { type: 'intervalado' }>> = {}): ExtraBlockDraft => ({ ...(newIntervalBlock() as Extract<ExtraBlockDraft, { type: 'intervalado' }>), repeat: '5', workM: '400', recoveryM: '200', ...over });

describe('estruturar treino extra (conversao do que a aluna digitou)', () => {
  it('aquecimento + intervalado + desaquecimento viram etapas executaveis, com o nome que ela deu e a faixa de ritmo', () => {
    const { structure, error } = blocksToStructure([
      cont({ label: 'Aquecimento', km: '2', paceMin: '6:00', paceMax: '6:30' }),
      inter({ workPaceMin: '4:30', workPaceMax: '4:50' }),
      cont({ label: 'Desaquecimento', km: '1,5' }),
    ]);
    expect(error).toBeNull();
    expect(structure).toMatchObject({ type: 'run', source: 'student' });
    const workout = structureToWorkout({ id: 'extra-custom', title: 'x', structure })!;
    const steps = compileWorkout(workout);
    expect(steps.map((s) => s.name)).toEqual(['Aquecimento', ...Array(5).fill(['Forte', 'Leve']).flat(), 'Desaquecimento']);
    expect(steps[0].targets).toEqual([{ metric: 'pace', minSecPerKm: 360, maxSecPerKm: 390 }]);
    expect(steps[1].completion).toEqual({ kind: 'distance', meters: 400 });
    expect(steps[1].targets).toEqual([{ metric: 'pace', minSecPerKm: 270, maxSecPerKm: 290 }]);
    expect(steps[2].targets).toEqual([]); // recuperacao sem faixa = sem meta de ritmo
    expect(steps.at(-1)!.completion).toEqual({ kind: 'distance', meters: 1500 });
  });

  it('sem blocos, distancia vazia/zero ou repeticao invalida: mensagem clara, nada e montado', () => {
    expect(blocksToStructure([]).error).toMatch(/pelo menos um bloco/);
    expect(blocksToStructure([cont({ km: '' })]).error).toMatch(/Bloco 1: informe a distância em km/);
    expect(blocksToStructure([cont({ km: '0' })]).error).toMatch(/maior que zero/);
    expect(blocksToStructure([cont(), inter({ repeat: '2,5' })]).error).toMatch(/Bloco 2: informe quantas repetições/);
    expect(blocksToStructure([cont(), inter({ workM: '' })]).error).toMatch(/trecho forte/);
    expect(blocksToStructure([cont(), inter({ recoveryM: '-5' })]).error).toMatch(/recuperação/);
  });

  it('faixa de ritmo incompleta, invertida ou fora do formato e erro (nunca adivinha); vazia e permitida', () => {
    expect(blocksToStructure([cont({ paceMin: '5:30' })]).error).toMatch(/Ritmo/);
    expect(blocksToStructure([cont({ paceMin: '6:30', paceMax: '5:30' })]).error).toMatch(/Ritmo/);
    expect(blocksToStructure([cont({ paceMin: 'rapido', paceMax: 'lento' })]).error).toMatch(/Ritmo/);
    expect(blocksToStructure([cont({ paceMin: '', paceMax: '' })]).error).toBeNull();
  });

  it('a prescricao da IA continua com o nome "Continuo" nas etapas (so o treino da aluna usa o nome que ela escolheu)', () => {
    const prescribed = structureToWorkout({ id: 's1', title: 't', structure: { type: 'run', blocks: [{ label: 'Parte 1', distanceValue: 5, distanceUnit: 'km', durationType: 'distance', paceRange: '5:30 a 6:00' }] } })!;
    expect(compileWorkout(prescribed)[0].name).toBe('Contínuo');
  });
});
