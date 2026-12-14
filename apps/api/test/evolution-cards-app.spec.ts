import * as fs from 'fs';
jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }), { virtual: true });
jest.mock('../../mobile/home/homeApi', () => ({ fetchJsonAuth: jest.fn() }));
import { fetchJsonAuth } from '../../mobile/home/homeApi';
import { findIndicator, loadEvolutionSummary, volumeReadingId } from '../../mobile/home/evolutionReading';
import * as path from 'path';

// Evolução (14/11/2026, desenho de Elton): cada GRANDE ÁREA tem UM card com cinco botões (sem rolagem lateral) e cada GRÁFICO tem os cinco blocos embaixo; o app só apresenta o texto do servidor.
const home = (file: string) => fs.readFileSync(path.join(__dirname, '..', '..', 'mobile', 'home', file), 'utf8');
const app = () => fs.readFileSync(path.join(__dirname, '..', '..', 'mobile', 'App.tsx'), 'utf8');

describe('Card único da área', () => {
  it('sem rolagem lateral: o carrossel antigo foi removido e o card tem os cinco botões na ordem do desenho', () => {
    expect(fs.existsSync(path.join(__dirname, '..', '..', 'mobile', 'home', 'EvolutionReadingCards.tsx'))).toBe(false);
    const card = home('AreaGuideCard.tsx');
    expect(card).not.toContain('horizontal');
    expect(card).toContain('useEvolutionSummary');
    const titles = ['Quais são os seus números?', 'O que é?', 'Como interpretar?', 'Como você está?', 'Limitações'];
    let last = -1;
    for (const title of titles) { const at = card.indexOf(`title: '${title}'`); expect(at).toBeGreaterThan(last); last = at; }
    expect(card).toContain("defaultOpen: true"); // só o primeiro começa aberto
    expect((card.match(/defaultOpen/g) ?? []).length).toBe(1);
    expect(card).toContain('if (!data) return null;');
  });

  it('está nas áreas com leitura e NENHUM gráfico/seção existente foi removido do hub; o aviso solto do topo saiu', () => {
    const hub = home('EvolutionHub.tsx');
    expect((hub.match(/<AreaGuideCard/g) ?? []).length).toBe(3); // treino/aderência, carga/sono, bem-estar
    for (const kept of ['renderProgress(view)', '<AdherenceWeekly', '<LoadSection', '<WearableSleepSection', '<FeelingsDetailScreen', '<PainArea', 'Dados do seu relógio']) expect(hub).toContain(kept);
    expect(hub).not.toContain('TOP_NOTICE}');
    expect(hub).toContain('hideBack');
  });
});

describe('Botões grandes (acordeão)', () => {
  it('o primeiro começa aberto e os demais fechados; botões grandes e destacados; texto maior que o padrão', () => {
    const accordion = home('GuideAccordion.tsx');
    expect(accordion).toContain('section.defaultOpen');
    expect(accordion).toContain('minHeight: 40');
    expect(accordion).toContain('borderWidth: 1.5');
    expect(accordion).toContain("fontSize: 16, lineHeight: 25");
    expect(accordion).toContain('accessibilityState={{ expanded: isOpen }}');
  });
});


describe('Cinco blocos sob cada gráfico', () => {
  it('O que é? (aberto), Como interpretar?, Quais são os seus números?, Como você está? e Limitações desse dado, nessa ordem; sem leitura só "O que é?" e as limitações gerais', () => {
    const meaning = home('IndicatorMeaning.tsx');
    const titles = ['Quais são os seus números?', 'O que é?', 'Como interpretar?', 'Como você está?', 'Limitações desse dado'];
    let last = -1;
    for (const title of titles) { const at = meaning.indexOf(`title: '${title}'`); expect(at).toBeGreaterThan(last); last = at; }
    expect(meaning).toContain('useIndicatorReading');
    expect(meaning).toContain('GENERIC_LIMITATIONS');
    expect(meaning).not.toContain('defaultOpen'); // sob os gráficos todos os botões começam recolhidos (ordem de Elton, 15/11/2026)
  });

  it('os avisos soltos saíram das telas de Evolução (só as Limitações os têm)', () => {
    expect(home('FeelingsDetailScreen.tsx')).not.toContain('Descrição dos seus próprios registros, sem diagnóstico');
    expect(home('EvolutionObjective.tsx')).not.toContain('{caution ?');
    expect(home('IndicatorMeaning.tsx')).not.toContain('MEANING_FOOTER');
  });

  it('o gráfico interativo de volume ganhou "Comparar" e os cinco blocos seguem o que está marcado; o card duplicado não existe', () => {
    const source = app();
    expect(source).not.toContain('Volume: prescrito, realizado e comparação');
    expect(source).toContain('Comparar prescrito × realizado');
    expect(source).toContain("<IndicatorMeaning id={volumeReadingId(chartSeries) ?? 'training.volume'} />");
    expect(source).toContain("label: 'Total prescrito'");
  });

  it('o hub fornece o token por contexto a todas as áreas', () => {
    expect(home('EvolutionHub.tsx')).toContain('EvolutionReadingContext.Provider');
  });

  it('o texto sob o gráfico de volume muda conforme as séries marcadas', () => {
    expect(volumeReadingId(['percorrido'])).toBe('training.volumeCompletedTotalKm');
    expect(volumeReadingId(['prescrito'])).toBe('training.volumePrescribedKm');
    expect(volumeReadingId(['percorrido', 'prescrito'])).toBe('training.volumeRatioCompletedPrescribed');
    expect(volumeReadingId(['extras'])).toBe('training.volumeExtraKm');
    expect(volumeReadingId(['percorrido', 'extras'])).toBe('training.volumeCompletedTotalKm');
    expect(volumeReadingId([])).toBeNull();
  });

  it('acha o indicador pelo id de variável e pelo id do texto de volume; sem leitura, nada; uma chamada só ao servidor em um minuto', async () => {
    const indicator = { variableId: 'training.volumeCompletedTotalKm', name: 'volume', status: 'ok', bucket: 'tracked', texts: { whatItMeasures: '', habitual: 'h', trend: null, meaning: null } };
    const summary = { areas: [{ id: 'training', title: 'T', text: '', meaning: null, counts: { evaluated: 0 }, indicators: [indicator] }] } as never;
    expect(findIndicator(summary, 'training.volume')?.variableId).toBe('training.volumeCompletedTotalKm');
    expect(findIndicator(summary, 'training.volumeCompletedTotalKm')).toBeTruthy();
    expect(findIndicator(summary, 'outro')).toBeNull();
    expect(findIndicator(null, 'training.volume')).toBeNull();
    const fetchMock = fetchJsonAuth as jest.Mock;
    fetchMock.mockResolvedValue(summary);
    await Promise.all([loadEvolutionSummary('tok-1'), loadEvolutionSummary('tok-1'), loadEvolutionSummary('tok-1')]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fetchMock.mockClear();
    fetchMock.mockResolvedValue(null);
    await loadEvolutionSummary('tok-erro');
    await loadEvolutionSummary('tok-erro');
    expect(fetchMock).toHaveBeenCalledTimes(2); // erro nao fica guardado
  });
});

// Resposta à carga (15/11/2026): modalidade em destaque, corrida como padrão, blocos por modalidade, gráfico de aumento semanal e sem desacoplamento.
describe('Resposta à carga: modalidade e aumento semanal', () => {
  it('o seletor de modalidade tem destaque e cor; corrida abre selecionada; os blocos recebem a modalidade escolhida', () => {
    const picker = home('ModalityPicker.tsx');
    expect(picker).toContain('Escolha a modalidade');
    expect(picker).toContain('Você está vendo');
    expect(picker).toContain('modalityTint');
    for (const file of ['FeelingsDetailScreen.tsx', 'EvolutionObjective.tsx']) {
      const source = home(file);
      expect(source).toContain('<ModalityPicker');
      expect(source).toContain('defaultModality');
      expect(source).toContain('modality={modality}');
    }
    expect(home('LoadSection.tsx')).toContain('defaultModality="corrida"');
    expect(home('FeelingsDetailScreen.tsx')).toContain("domain === 'effort' ? 'corrida' : undefined");
    expect(home('IndicatorMeaning.tsx')).toContain('useIndicatorReadingState(id, modality)');
    expect(home('evolutionReading.ts')).toContain('/me/evolution/indicator?variableId=');
  });

  it('gráfico de aumento semanal do volume realizado entra na área; desacoplamento fora da tela da aluna', () => {
    const load = home('LoadSection.tsx');
    expect(load).toContain('<VolumeIncreaseChart accessToken={accessToken} />');
    expect(load).not.toContain('<HrDecouplingSection');
    const chart = home('VolumeIncreaseChart.tsx');
    expect(chart).toContain('/me/evolution/volume-increase');
    expect(chart).toContain('<IndicatorMeaning id="training.volumeIncreasePct" />');
    expect(chart).toContain('#B1F700'); // verde da logo (unico verde, ordem de Elton 14/12/2026)
    expect(chart).toContain('#DC2626'); // vermelho
  });
});

// Sono e Bem-estar e rotina (15/11/2026): sem seletor de modalidade, uma tela só de bem-estar, resposta pós-treino na carga, passos e calorias fora de "Minha recuperação".
describe('Sono e Bem-estar e rotina', () => {
  it('sono e bem-estar não têm seletor de modalidade; só a carga (esforço e resposta pós-treino) tem', () => {
    const feelings = home('FeelingsDetailScreen.tsx');
    expect(feelings).toContain("allowModality={domain === 'effort' || domain === 'response'}");
    expect(feelings).toContain('const modalities = allowModality ?');
    expect(home('WearableSleepSection.tsx')).toContain('allowModality={false}');
    expect(home('WearableRoutineSection.tsx')).toContain('allowModality={false}');
  });

  it('Bem-estar e rotina é uma tela só (prontidão, check-in da semana e rotina do relógio) e a resposta pós-treino foi para a carga', () => {
    const hub = home('EvolutionHub.tsx');
    expect(hub).not.toContain("'readiness' | 'response' | 'weekly'");
    const wellbeing = hub.slice(hub.indexOf("if (view === 'wellbeing')"), hub.indexOf("// 'pain'"));
    for (const part of ['domain="readiness"', 'domain="weekly"', '<WearableRoutineSection']) expect(wellbeing).toContain(part);
    expect(wellbeing).not.toContain('domain="response"');
    expect(hub).toContain('domain="response" onBack={() => setView(\'hub\')} hideBack hideTitle');
    expect(home('EvolutionAreaGrid.tsx')).toContain("title: 'Bem-estar e rotina'");
  });

  it('horário de dormir/acordar: relato (-3..+3) e relógio (minutos) no sono; passos, calorias e distância na rotina; saem de Minha recuperação', () => {
    const insights = fs.readFileSync(path.join(__dirname, '..', '..', 'mobile', 'home', 'insights.ts'), 'utf8');
    for (const id of ['workout.bedtimeShiftScore', 'workout.wakeTimeShiftScore', 'wearable.bedtimeDeviationMin', 'wearable.wakeDeviationMin', 'wearable.dailySteps', 'wearable.dailyActiveKcal', 'wearable.dailyDistanceKm']) expect(insights).toContain(id);
    const recovery = fs.readFileSync(path.join(__dirname, '..', '..', 'mobile', 'src', 'recovery', 'RecoveryScreen.tsx'), 'utf8');
    expect(recovery).toContain("new Set(['steps', 'activeKcal'])");
  });
});
