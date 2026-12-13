import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../src/PtText';
import { Ionicons } from '@expo/vector-icons';
import { HomeBorder, HomeColors, HomeRadius, HomeSpace, HomeTypography } from './homeTheme';
import { FEELING_DOMAINS, FeelingDomain } from './insights';
import { FeelingsDetailScreen } from './FeelingsDetailScreen';
import { PainArea } from './PainArea';
import { LoadSection } from './LoadSection';
import { IntensitySection } from './IntensitySection';
import { WearableSleepSection } from './WearableSleepSection';
import { AdherenceWeekly } from './AdherenceSection';
import { EvolutionAreaGrid, EvolutionAreaId } from './EvolutionAreaGrid';
import { BestMarksScreen } from './BestMarksScreen';
import { AreaGuideCard } from './AreaGuideCard';
import { WearableRoutineSection } from './WearableRoutineSection';
import { EvolutionReadingContext } from './evolutionReading';

// Esqueleto da nova "Evolução" (02/11/2026, ordem de Elton): seis áreas em vez de uma página longa. Neste lote NADA é calculado aqui: cada área só abre o conteúdo
// que já existe (mesma leitura do servidor e mesmos textos). Indicadores novos entram nas áreas nos próximos lotes. Sem diagnóstico: o aviso do topo diz isso.

export type ProgressFocus = 'training' | 'adherence';

type View_ = 'hub' | 'marks' | 'training' | 'load' | 'sleep' | 'wellbeing' | 'pain' | 'adherence';

// Texto do topo: melhorado a partir da proposta de Elton. Passa pela revisão do advogado junto com os demais textos de saúde.
const TOP_NOTICE = 'Os indicadores desta área descrevem padrões e mudanças nos seus próprios registros. Eles não são diagnóstico médico. O Panzeri Run analisa vários indicadores em conjunto para individualizar seus treinos e orientar sua evolução.';

function BackRow({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.back}>
      <Ionicons name="chevron-back" size={16} color={HomeColors.panzeriInteraction} />
      <Text style={styles.backText}>{label}</Text>
    </Pressable>
  );
}

function AreaCard({ title, subtitle, icon, onPress }: { title: string; subtitle: string; icon: keyof typeof Ionicons.glyphMap; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.card, HomeBorder.card]}>
      <View style={styles.cardIcon}><Ionicons name={icon} size={22} color={HomeColors.panzeriInteraction} /></View>
      <View style={{ flex: 1 }}>
        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={styles.cardSubtitle}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={HomeColors.textTertiary} />
    </Pressable>
  );
}

// O token vai por contexto para que a frase "O seu caso" sob cada gráfico (IndicatorMeaning) leia a mesma leitura do servidor do carrossel (14/11/2026).
export function EvolutionHub(props: React.ComponentProps<typeof EvolutionHubInner>) {
  return (
    <EvolutionReadingContext.Provider value={props.accessToken}>
      <EvolutionHubInner {...props} />
    </EvolutionReadingContext.Provider>
  );
}

function EvolutionHubInner({
  accessToken,
  initialArea,
  renderProgress,
  onOpenRecovery,
  onOpenPainReport,
  onOpenActivity,
  onOpenWeekOfDate,
}: {
  accessToken: string;
  /** Área aberta ao entrar (toque numa das seis áreas da tela principal). Sem ela, abre a grade. */
  initialArea?: EvolutionAreaId | 'marks';
  /** A tela "Evolução objetiva" atual (App.tsx), com o recorte pedido: so' treinamento ou so' aderencia. */
  renderProgress: (focus: ProgressFocus) => React.ReactNode;
  onOpenRecovery: () => void;
  onOpenPainReport: () => void;
  /** Melhores marcas: abre o "Treino completo" da atividade do relógio. */
  onOpenActivity: (activityLogId: string) => void;
  /** Melhores marcas: abre a semana do dia (registro manual e teste). */
  onOpenWeekOfDate: (localDate: string) => void;
}) {
  const [view, setView] = useState<View_>(initialArea ?? 'hub');

  if (view === 'hub') {
    return (
      <View style={styles.container}>
        <Text style={styles.kicker}>EVOLUÇÃO</Text>
        <Text style={styles.title}>Sua evolução</Text>
        <Text style={styles.subtitle}>Entenda como seu corpo e seu treinamento vêm respondendo ao longo do tempo.</Text>
        <EvolutionAreaGrid onOpenArea={setView} />
        <AreaCard title="Melhores marcas" subtitle="Seus melhores tempos por distância, de 1 km à ultra" icon="trophy-outline" onPress={() => setView('marks')} />
      </View>
    );
  }

  if (view === 'marks') {
    return (
      <View style={styles.container}>
        <BestMarksScreen accessToken={accessToken} onBack={() => setView('hub')} onOpenActivity={onOpenActivity} onOpenWeekOfDate={onOpenWeekOfDate} />
      </View>
    );
  }

  if (view === 'training' || view === 'adherence') {
    return (
      <View style={styles.container}>
        <BackRow label="Evolução" onPress={() => setView('hub')} />
        <AreaGuideCard accessToken={accessToken} area={view} />
        {renderProgress(view)}
        {view === 'training' ? <IntensitySection accessToken={accessToken} /> : null}
        {view === 'adherence' ? <AdherenceWeekly accessToken={accessToken} /> : null}
      </View>
    );
  }

  if (view === 'load' || view === 'sleep') {
    const domain: FeelingDomain = view === 'load' ? 'effort' : 'sleep';
    return (
      <View style={styles.container}>
        <BackRow label="Evolução" onPress={() => setView('hub')} />
        <AreaGuideCard accessToken={accessToken} area={view} />
        <FeelingsDetailScreen accessToken={accessToken} domain={domain} onBack={() => setView('hub')} backLabel="Evolução" hideBack />
        {view === 'load' ? <LoadSection accessToken={accessToken} /> : null}
        {view === 'load' ? <FeelingsDetailScreen accessToken={accessToken} domain="response" onBack={() => setView('hub')} hideBack hideTitle /> : null}
        {view === 'sleep' ? <WearableSleepSection accessToken={accessToken} /> : null}
        {view === 'sleep' ? (
          <Pressable onPress={onOpenRecovery} style={[styles.card, HomeBorder.card]}>
            <View style={styles.cardIcon}><Ionicons name="pulse-outline" size={22} color={HomeColors.panzeriInteraction} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Dados do seu relógio</Text>
              <Text style={styles.cardSubtitle}>Sono, variabilidade e frequência cardíaca de repouso, em "Minha recuperação"</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={HomeColors.textTertiary} />
          </Pressable>
        ) : null}
      </View>
    );
  }

  // Bem-estar e rotina (15/11/2026, ordem de Elton): uma tela só, sem subcategorias — prontidão pré-treino (inclui o cansaço físico), check-in da semana e o movimento do dia pelo relógio. A
  // resposta pós-treino foi para a Resposta à carga.
  if (view === 'wellbeing') {
    return (
      <View style={styles.container}>
        <BackRow label="Evolução" onPress={() => setView('hub')} />
        <AreaGuideCard accessToken={accessToken} area="wellbeing" />
        <Text style={styles.title}>Bem-estar e rotina</Text>
        <FeelingsDetailScreen accessToken={accessToken} domain="readiness" onBack={() => setView('hub')} hideBack hideTitle />
        <FeelingsDetailScreen accessToken={accessToken} domain="weekly" onBack={() => setView('hub')} hideBack hideTitle />
        <WearableRoutineSection accessToken={accessToken} />
      </View>
    );
  }

  // 'pain': grafico de dor por treino + relatos avulsos (02/11/2026; treino registrado sem relato de dor = zero, regra de Elton).
  return (
    <View style={styles.container}>
      <BackRow label="Evolução" onPress={() => setView('hub')} />
      <PainArea accessToken={accessToken} onOpenPainReport={onOpenPainReport} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: HomeSpace.related },
  kicker: { ...HomeTypography.label, color: HomeColors.panzeriInteraction, letterSpacing: 0.5 },
  title: { ...HomeTypography.greeting, color: HomeColors.textPrimary },
  subtitle: { ...HomeTypography.body, color: HomeColors.textSecondary, marginTop: -6 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingTop: HomeSpace.small },
  backText: { ...HomeTypography.bodyMedium, color: HomeColors.panzeriInteraction },
  notice: { backgroundColor: HomeColors.surfaceHighlight, borderRadius: HomeRadius.cardLarge, padding: HomeSpace.component, gap: 6 },
  noticeTitle: { ...HomeTypography.bodyMedium, color: HomeColors.textPrimary },
  noticeText: { ...HomeTypography.body, color: HomeColors.textSecondary, lineHeight: 21 },
  card: { flexDirection: 'row', alignItems: 'center', gap: HomeSpace.related, backgroundColor: HomeColors.surface, borderRadius: HomeRadius.cardLarge, padding: HomeSpace.component },
  cardIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: HomeColors.surfaceHighlight, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { ...HomeTypography.bodyMedium, color: HomeColors.textPrimary },
  cardSubtitle: { ...HomeTypography.tertiary, color: HomeColors.textSecondary, marginTop: 2, lineHeight: 16 },
  button: { backgroundColor: HomeColors.panzeriInteraction, borderRadius: HomeRadius.small, paddingVertical: 12, alignItems: 'center' },
  buttonText: { ...HomeTypography.bodyMedium, color: '#fff' },
});
