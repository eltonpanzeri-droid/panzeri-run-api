import { POPUP_CYCLE, EVOLUTION_MESSAGES, FEATURE_MESSAGES, medalPopup, pickPopup, weekPopup } from '../../mobile/home/openPopupLogic';
import type { CurrentWeekDto } from '../../mobile/home/summaryPanelLogic';

// 25/12/2026: pop-up de abertura em ciclo. So' logica pura (sem tela).
const week = (over: Partial<CurrentWeekDto> = {}): CurrentWeekDto => ({ weekStart: '2026-12-21', weekEnd: '2026-12-27', diasRestantes: 3, treinosFeitos: 3, porModalidade: [], treinosPrescritos: 8, prescritosFeitos: 3, treinosFaltam: 5, extrasFeitos: 0, kmRealizados: 20, kmPrescritos: 50, kmFaltam: 30, kmAlemDoPrescrito: 0, ...over });
const medal = (over = {}) => ({ name: '150 km no mês', threshold: 150, unit: 'km', currentValue: 100, recommendedAsNextGoal: true as boolean | null, ...over });

describe('pop-up de abertura', () => {
  it('semana: usa os numeros do programa (3 de 8, faltam 5)', () => {
    const popup = weekPopup(week());
    expect(popup?.body).toBe('Você já fez 3 de 8 treinos do programa. Faltam 5, ainda dá tempo de fechar a semana.');
  });

  it('semana completa parabeniza sem pedir mais; semana sem treinos no programa nao tem pop-up', () => {
    expect(weekPopup(week({ treinosFaltam: 0, prescritosFeitos: 8 }))?.title).toContain('Semana completa');
    expect(weekPopup(week({ treinosPrescritos: 0, treinosFaltam: 0, prescritosFeitos: 0 }))).toBeNull();
    expect(weekPopup(null)).toBeNull();
  });

  it('ultimo dia da semana nao diz "ainda da tempo"', () => {
    expect(weekPopup(week({ diasRestantes: 0 }))?.body).toBe('Você já fez 3 de 8 treinos do programa nesta semana.');
  });

  it('medalha: so informa a proxima medalha recomendada e nunca a que esta muito acima do programa', () => {
    expect(medalPopup([medal()])?.body).toContain('Você está em 100 de 150 km. A próxima medalha é "150 km no mês"');
    expect(medalPopup([medal({ recommendedAsNextGoal: false })])).toBeNull();
    expect(medalPopup([medal({ recommendedAsNextGoal: false }), medal({ name: '10 treinos', threshold: 10, unit: null, currentValue: 7 })])?.body).toContain('7 de 10.');
    expect(medalPopup([medal({ currentValue: null })])).toBeNull();
  });

  it('o ciclo anda semana -> evolucao -> medalha -> funcionalidade e depois repete com outro texto', () => {
    const ctx = { week: week(), medals: [medal()] };
    const themes: string[] = [];
    let counter = 0;
    for (let i = 0; i < 8; i++) { const picked = pickPopup(counter, ctx)!; themes.push(picked.content.theme); counter = picked.nextCounter; }
    expect(themes).toEqual([...POPUP_CYCLE, ...POPUP_CYCLE]);
    expect(pickPopup(1, ctx)!.content.title).toBe(EVOLUTION_MESSAGES[0].title);
    expect(pickPopup(5, ctx)!.content.title).toBe(EVOLUTION_MESSAGES[1].title);
    expect(pickPopup(3, ctx)!.content.title).toBe(FEATURE_MESSAGES[0].title);
  });

  it('tema sem dado e pulado para o proximo e o contador avanca ate la', () => {
    const picked = pickPopup(0, { week: null, medals: [] })!;
    expect(picked.content.theme).toBe('evolucao');
    expect(picked.nextCounter).toBe(2);
    expect(pickPopup(2, { week: null, medals: [] })!.content.theme).toBe('funcionalidade');
  });

  it('contador invalido recomeca do inicio e os textos respeitam as regras de linguagem', () => {
    expect(pickPopup(Number.NaN, { week: week(), medals: [] })!.content.theme).toBe('semana');
    const all = [...EVOLUTION_MESSAGES, ...FEATURE_MESSAGES].map((m) => `${m.title} ${m.body}`).join(' ');
    expect(all).not.toMatch(/inteligência artificial|motor|plano de treino|\bapp\b/i);
  });
});
