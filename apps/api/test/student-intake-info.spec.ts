import { ACQUISITION_SOURCE_LABELS, acquisitionSourceText, ageInYears, studentIntakeInfoLines } from '../src/me/student-intake-info';
import { stripRoutineKeysFromAnswers } from '../src/training-plans/training-methodology';

// 21/12/2026: aviso do Telegram com mais dados da pessoa + pergunta "Como conheceu o Panzeri Run?".
describe('acquisitionSourceText', () => {
  it('traduz o codigo, repete o desconhecido e avisa quando nao respondeu', () => {
    expect(acquisitionSourceText('busca_loja')).toBe('Busca na App Store ou Google Play');
    expect(acquisitionSourceText('codigo_novo')).toBe('codigo_novo');
    expect(acquisitionSourceText(undefined)).toBe('não informou');
    expect(acquisitionSourceText('  ')).toBe('não informou');
  });
  it('todo codigo oferecido no aplicativo tem texto', () => {
    expect(Object.keys(ACQUISITION_SOURCE_LABELS)).toHaveLength(13);
  });
});

describe('ageInYears', () => {
  const now = new Date('2026-12-21T12:00:00Z');
  it('conta o aniversario', () => {
    expect(ageInYears(new Date('1990-12-21T12:00:00Z'), now)).toBe(36);
    expect(ageInYears(new Date('1990-12-22T12:00:00Z'), now)).toBe(35);
  });
  it('data invalida, futura ou absurda vira nulo', () => {
    expect(ageInYears(null, now)).toBeNull();
    expect(ageInYears(new Date('x'), now)).toBeNull();
    expect(ageInYears(new Date('2030-01-01T12:00:00Z'), now)).toBeNull();
    expect(ageInYears(new Date('1800-01-01T12:00:00Z'), now)).toBeNull();
  });
});

describe('studentIntakeInfoLines', () => {
  it('traz contato, idade, cidade, pagamento e origem', () => {
    const lines = studentIntakeInfoLines({ email: 'a@b.com', phone: '(51) 99999-0000', age: 36, city: 'Passo Fundo', state: 'RS', hasAccess: false, acquisitionSource: 'indicacao' });
    expect(lines).toEqual([
      'E-mail: a@b.com', 'WhatsApp: (51) 99999-0000', 'Idade: 36 anos', 'Cidade: Passo Fundo/RS',
      'Pagamento: ainda não confirmado (o programa de treino só é montado depois)',
      'Como conheceu o Panzeri Run: Indicação de alguém (amigo, aluno ou treinador)',
    ]);
  });
  it('omite o que nao foi informado e marca pagamento confirmado', () => {
    const lines = studentIntakeInfoLines({ age: null, hasAccess: true });
    expect(lines).toEqual(['Pagamento: confirmado', 'Como conheceu o Panzeri Run: não informou']);
  });
});

describe('origem nao vai para a IA de prescricao', () => {
  it('stripRoutineKeysFromAnswers remove acquisition_source e preserva o resto', () => {
    const out = stripRoutineKeysFromAnswers({ acquisition_source: 'anuncio_tiktok', objective: 'Completar 5 km', routine_observation: 'x' });
    expect(out).toEqual({ objective: 'Completar 5 km' });
  });
});
