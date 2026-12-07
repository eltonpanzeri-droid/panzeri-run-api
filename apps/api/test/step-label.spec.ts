import { shortStepLabel } from '../src/training-plans/step-label';
import { AiRunDaySchema } from '../src/training-plans/prescription-agent.service';

const long = 'Correr forte em subida mantendo a postura ereta';

describe('rotulo longo de trecho intervalado (caso Roberta, 07/12/2026)', () => {
  it('nao rejeita a resposta da IA', () => {
    const parts = [{ kind: 'intervalada', repeatCount: 6, stimulusLabel: long, stimulusStepKm: 0.4, stimulusPaceSecondsPerKm: 360, stimulusPaceSecondsPerKmMin: 350, stimulusPaceSecondsPerKmMax: 370, recoveryLabel: long, recoveryStepKm: 0.2, recoveryPaceSecondsPerKm: 540, recoveryPaceSecondsPerKmMin: 530, recoveryPaceSecondsPerKmMax: 550 }];
    expect(AiRunDaySchema.safeParse({ parts, reasoning: null }).success).toBe(true);
  });
  it('corta em palavra inteira, ate 40 caracteres', () => {
    expect(shortStepLabel(long)).toBe('Correr forte em subida mantendo a');
    expect(shortStepLabel('Trotar')).toBe('Trotar');
    expect(shortStepLabel('x'.repeat(60))).toHaveLength(40);
  });
});
