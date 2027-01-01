import { Ionicons } from '@expo/vector-icons';
import { formatNumberBr } from './src/formatBr';
import { STUDENT_SPORTS } from './src/studentSports';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { clearCompletionDraft, persistCompletionDraft, restoreCompletionDrafts } from './src/completionDraftsStorage';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { AppleHealthSyncCard } from './src/appleHealthSync/AppleHealthSyncCard';
import { accentPt, localizeQuestion } from './src/ptAccent';
import { InfoTip } from './src/InfoTip';
import { RecoveryScreen } from './src/recovery/RecoveryScreen';
import { PhysicalTestsScreen } from './src/physicalTests/PhysicalTestsScreen';
import { TestOfferModal, TestSessionBanner, TEST_COLOR, type TestOffer } from './src/physicalTests/testWeek';
import { PHYSICAL_TESTS_ENABLED } from './src/physicalTests/config';
import { IntegrationsHub, IntegrationScreens } from './src/integrations/IntegrationsHub';
import { FileImportCard } from './src/fileImport/FileImportCard';
import { ConnectionConsentChoices, grantPendingLegacyChoices, saveWantedLegacyChoices, useLegacyDocument } from './src/legacyConsent/ConnectionConsentChoices';
import { ZeppIntegration } from './src/zepp/ZeppIntegration';
import { CorosIntegration } from './src/coros/CorosIntegration';
import { GarminIntegration } from './src/garmin/GarminIntegration';
import { ZeppWatchPrompt } from './src/zepp/ZeppWatchPrompt';
import { StoreSubscriptionPaywall, type StorePlanView } from './src/subscription/StoreSubscriptionPaywall';
import { NEW_PLANS_OFFERING_ID, buildPlanViews, findPackageByProductId, type StorePackageLike } from './src/subscription/storePlanViews';
import { HealthConnectCard } from './src/healthConnect/HealthConnectCard';
import { ScientificSourcesScreen, SourcesLink } from './src/scientificSources/ScientificSourcesScreen';
import { volumeReadingId } from './home/evolutionReading';
import { registerSourcesOpener } from './src/scientificSources/sources';
import { DeleteAccountSection } from './src/accountDeletion/DeleteAccountSection';
import { ExportDataSection } from './src/dataExport/ExportDataSection';
import { CycleReportSection } from './src/cycleReport/CycleReportSection';
import { CYCLE_NOTES_MAX_CHARS, CYCLE_SYMPTOM_OPTIONS } from './src/cycleReport/cycleSymptoms';
import { describeTargetRaceError, validateTargetTime } from './src/targetRace/messages';
import { headerRaceLabel, pickHeaderRaces, HeaderRaceInput } from './src/targetRace/headerRaces';
import { useHealthConnectAutoSync } from './src/healthConnect/useHealthConnect';
import { isWeekInProgress } from './home/trendChannel';
import { AppleWatchWorkoutsCard } from './src/appleWatchDelivery/AppleWatchWorkoutsCard';
import { useAppleWatchAutoSend } from './src/appleWatchDelivery/useAppleWatchAutoSend';
import { sendWeekAfterGeneration } from './src/appleWatchDelivery/sendAfterGeneration';
import { AppleWatchPendingBanner } from './src/appleWatchDelivery/AppleWatchPendingBanner';
import { WearOsPairingCard } from './src/wearOs/WearOsPairingCard';
import { WearOsConsentCard } from './src/wearOs/WearOsConsentCard';
import { WearOsNotice } from './src/wearOs/WearOsNotice';
import { paceTextForView, paceViewLabel, paceViewOptionLabel } from './src/paceView/paceText';
import { setPaceView, usePaceView } from './src/paceView/usePaceView';
import { RACE_STAMP_TEXT, raceDayNoticeFor, raceOfSession } from './src/raceDay/raceDay';
import Purchases from 'react-native-purchases';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { parseJourneyFromSearch, resolveJourney } from './src/journey';
import { STRAVA_BUTTON_HEIGHT, STRAVA_BUTTON_WIDTH, STRAVA_COMPATIBLE_LOGO, STRAVA_CONNECT_BUTTON } from './src/stravaBrand';
import { planStartsInFuture, saoPauloDateString } from './src/weekWindow';
import { ActivityDetailBody, type ActivityDetail } from './src/activityDetail';
import { Avatar, ProfilePhotoCard, useProfilePhoto } from './src/profilePhoto/ProfilePhoto';
import { AppUpdateBanner } from './src/appUpdate/AppUpdateBanner';
import { EquipmentScreen } from './src/equipment/EquipmentScreen';
import { ProblemReportScreen } from './src/problemReport/ProblemReportScreen';
import { NotificationPreferencesScreen } from './src/notificationPreferences/NotificationPreferencesScreen';
import { RunAlertsScreen } from './src/run/RunAlertsPicker';
import { RunScreen, type RunSessionInput } from './src/run/RunScreen';
import { ExtraWorkoutBuilder } from './src/run/ExtraWorkoutBuilder';
import { ShareActivityScreen } from './src/run/ShareActivityScreen';
import type { RouteData } from './src/run/route';
import { manualRunRoute } from './src/manualShare';
import { StrengthShareScreen } from './src/run/StrengthShareScreen';
import { OwnActivitiesForm, TrainingTimesForm } from './src/ScheduleContextForm';
import { ScheduleData, ScheduleDraft, TrainingSlot, draftFromData, scheduleFromDraft } from './src/scheduleContext';
import { BodySexContext, bodySexOf } from './src/run/bodySex';
import { strengthShareData } from './src/run/strengthShare';
import { RecordingChoiceCard, type RecordingChoiceView } from './src/run/RecordingChoiceCard';
import type { StoredRunStructure } from './src/run/prescription';
import { formatCpfInput, formatPhoneInput, onlyDigits, shortSignupProblem } from './src/signup/shortSignup';
import { LegacyAtlasConsentCard } from './src/legacyConsent/LegacyAtlasConsentCard';
import { PolarHealthConsentCard } from './src/polarHealth/PolarHealthConsentCard';
import { disableBackgroundSync } from './src/healthConnect/backgroundTask';
import { useTabHistory } from './src/useTabHistory';
import { keysAnsweredInQuickIntake } from './src/interviewSkip';
import { TYPED_FIELDS, typedParts, typedValue, type TypedKind } from './src/typedAnswer';
import { NativeInviteCard } from './src/nativeInvite/NativeInviteCard';
import Svg, { G, Rect, Text as SvgText, Path, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { PRColors, PRFonts } from './theme/tokens';
import { HomeScreen } from './home/HomeScreen';
import { MedalsScreen } from './home/MedalsScreen';
import { FeelingsDetailScreen } from './home/FeelingsDetailScreen';
import { EvolutionObjectiveSections } from './home/EvolutionObjective';
import { EvolutionHub, ProgressFocus } from './home/EvolutionHub';
import { mondayOf } from './home/bestMarks';
import { registerAppScroll, reportAppScrollOffset, scrollAppToWindowY, subscribeAppScrollLocked } from './src/appScroll';
import { formatRaceWhere, formatTimeInputText, normalizeStartTime, validateRaceLocation } from './src/targetRace/raceLocation';
import { FEEDBACK_BADGE_TEXT, feedbackBadge, type FeedbackBadgeState } from './src/feedbackStatus';
import { availableSheetHeight } from './src/keyboardLayout';
import { useKeyboardHeight } from './src/useKeyboardHeight';
import { DraggableSessionCard } from './src/DraggableSessionCard';
import { canMoveTo } from './src/weekDrag';
import { ScrollViewWithBar } from './src/ScrollViewWithBar';
import { EvolutionAreaId } from './home/EvolutionAreaGrid';
import { IndicatorMeaning } from './home/IndicatorMeaning';
import type { FeelingDomain, SnapshotLite } from './home/insights';
import { fetchSnapshot } from './home/homeApi';
import { dayFromIso, referenceChannelPoints } from './home/chartData';
import { BottomNav, BottomNavTab } from './home/BottomNav';
import { PendingIdentitySection } from './home/PendingIdentity';
import { useFonts, BigShouldersDisplay_800ExtraBold } from '@expo-google-fonts/big-shoulders-display';
// Public Sans e JetBrains Mono (identidade-visual-panzeri-run) entram aqui quando alguma tela
// realmente passar a usar PRFonts.bodyRegular/bodyMedium/bodyBold/bodyExtraBold/data — ver
// comentario no useFonts() mais abaixo.
import { ActivityIndicator, Alert, Animated, Image, Modal, PanResponder, Platform, AppState, Pressable, Linking, ScrollView, StyleSheet, Switch, TextInput, View, useWindowDimensions } from 'react-native';
import { Text } from './src/PtText';
// 03/09: `SafeAreaView` do pacote `react-native` puro NUNCA aplicou de verdade a area segura no
// Android (so' funciona no iOS) — antes disso nao importava, porque o Android reservava sozinho o
// espaco da barra de status por baixo dos panos. Upgrade pro Expo SDK 54 (exigencia do Google de
// mirar Android 16) liga "edge-to-edge" obrigatorio no Android, e essa reserva automatica some — o
// cabecalho fixo do app passaria a renderizar por baixo da barra de status/navegacao sem esse
// import vir daqui (que funciona de verdade nos dois sistemas, via SafeAreaProvider abaixo).
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

// Sem isso, notificacao chegando com o app ABERTO fica muda (comportamento padrao do SDK) — a
// aluna so veria se o app estivesse em segundo plano/fechado. Queremos o alerta em qualquer caso.
// 03/09: upgrade Expo SDK 54 trocou `shouldShowAlert` por `shouldShowBanner`/`shouldShowList`
// (mesma ideia, banner = alerta na hora, list = aparece no centro de notificacoes) — mantido
// `shouldShowAlert` tambem por compatibilidade retroativa, o tipo novo so passou a exigir os dois
// novos campos junto.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

type Screen = 'login' | 'app';
// Melhorias pos-Bloco 3 (04/10/2026): 'anamnese' e 'meusDados' removidas — confirmado por busca
// focada que nenhum fluxo (setActiveTab, deep link, notificacao) ainda as referenciava; eram
// destinos orfaos desde que "Conta"/"Perfil" passaram a montar os mesmos componentes
// (MeusDados/Anamnese) diretamente. 'billing' permanece: ainda e' destino de redirects reais do
// funil de pagamento (quickIntake/billing_regularize).
type Tab = 'home' | 'feelings' | 'week' | 'interview' | 'quickIntake' | 'routine' | 'physicalTests' | 'progress' | 'strava' | 'billing' | 'profile' | 'conta' | 'reassessment' | 'targetRace' | 'painReport' | 'observations' | 'fixAnswers' | 'notifications' | 'history' | 'ciclo' | 'medals' | 'shoes' | 'privacy' | 'devices' | 'fontes' | 'recovery' | 'problemReport' | 'notificationPreferences' | 'run' | 'runAlerts';
// 08/11/2026: telas em que o voltar do sistema NAO tira a pessoa (etapas obrigatorias do cadastro).
const LOCKED_BACK_TABS: readonly Tab[] = ['interview', 'quickIntake'];
// Telas que ja tem o proprio botao Voltar (ou sao o inicio): a barra Voltar global nao aparece nelas.
const OWN_BACK_TABS: readonly Tab[] = ['home', 'interview', 'quickIntake', 'feelings', 'medals', 'physicalTests', 'routine', 'reassessment'];
type AuthMode = 'login' | 'register';

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack: string }) {
    console.error('Panzeri Run crashed:', error, info.componentStack);
    void reportCrashToCoach(error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.loadingState}>
            <Text style={styles.sectionLabel}>Panzeri Run</Text>
            <Text style={styles.statusMessage}>Algo deu errado ao abrir esta tela. Já avisamos seu treinador.</Text>
            <Text style={styles.statusMessage}>{this.state.error.message}</Text>
            <Pressable
              style={styles.primaryButton}
              onPress={() => {
                // Um reload completo (nao so limpar o estado local do boundary) tem muito mais
                // chance de destravar de verdade um erro causado por dado/estado ruim em memoria
                // — foi exatamente uma tela travada assim que fez a gente perder uma venda.
                if (typeof window !== 'undefined' && window.location?.reload) {
                  window.location.reload();
                } else {
                  this.setState({ error: null });
                }
              }}
            >
              <Text style={styles.primaryButtonText}>Tentar novamente</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      );
    }
    return this.props.children;
  }
}

// Sem isso, uma tela travada na entrevista (ex: aluna empolgada, prestes a assinar) simplesmente
// some sem ninguem saber — nem o treinador, nem o desenvolvedor, ficam sabendo que aconteceu, e
// muito menos em qual pergunta. O relato "ficou uma tela em branco" sem mais detalhes ja custou
// uma venda; isso aqui garante que da proxima vez chegue um aviso com dado real pra investigar.
async function reportCrashToCoach(error: Error, componentStack: string) {
  try {
    const raw = await AsyncStorage.getItem(AUTH_SESSION_KEY);
    const session = raw ? (JSON.parse(raw) as { email?: string }) : null;
    await fetch(`${API_URL}/client-errors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: error.message,
        componentStack: componentStack.slice(0, 1500),
        userEmail: session?.email,
      }),
    });
  } catch {
    // Se nem isso funcionar, nao ha mais nada a fazer por aqui — a tela de erro do usuario ja
    // foi mostrada de qualquer forma.
  }
}

function initialAuthMode(): AuthMode {
  // 28/08: mesmo bug de exchangeLoginLinkIfPresent (ver comentario la) — `window` existe no app
  // nativo mas `window.location` nao. Essa funcao roda logo cedo (inicializador de estado),
  // entao o crash acontecia ANTES de qualquer .catch() poder pegar — a tela de erro generica que
  // apareceu ("Cannot read property 'search' of undefined") era essa aqui, nao a que ja tinha
  // sido corrigida.
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return 'login';
  }

  const params = new URLSearchParams(window.location.search);
  return params.get('cadastro') === '1' ? 'register' : 'login';
}

interface RoutineDay {
  weekday: number;
  day: string;
  label: string;
  modalities: string[];
  minutesByModality: Record<string, string>;
  // Modalidades salvas que o editor nao oferece (ex.: "bike", legada): mantidas como estao ate o aluno marcar o dia como "Sem treinos". Nunca viram corrida.
  extras?: Record<string, number>;
}

interface AuthSession {
  email: string;
  name: string;
  accessToken: string;
  refreshToken: string;
}

interface AuthResponse {
  user?: {
    id?: string;
    email?: string;
    name?: string;
    role?: string;
  };
  tokens?: {
    accessToken?: string;
    refreshToken?: string;
  };
  registrationEventId?: string;
}

interface WeekPlanSession {
  id: string;
  day: string;
  date: string;
  isoDate?: string; // 'YYYY-MM-DD' para comparacoes de data; date e 'DD/MM' apenas para exibicao
  // 22/11/2026: dia em que a IA prescreveu, so' quando a data realizada moveu o treino (a data realizada prevalece)
  prescribedIsoDate?: string | null;
  // 14/12/2026: dia de origem, quando o treino mudou de dia depois de gerado
  movedFrom?: { fromIsoDate: string; by: string; at: string } | null;
  title: string;
  detail: string;
  modality: string;
  zone: string;
  durationMin?: number | null;
  distanceKm?: number | null;
  // 10/12/2026: tempo estimado do treino de forca montado (vem do servidor; null quando nao da' para contar)
  estimatedStrengthMin?: number | null;
  structure?: SessionStructure;
  notes?: string;
  routineMismatchNote?: string | null;
  completion?: WorkoutCompletionPayload | null;
  // Visualizacao Prescrito x Realizado (02/10/2026) — atividade objetiva (relogio/provedor) que o
  // Motor de Reconciliacao identificou como correspondente a esta prescricao. Null = ainda sem
  // correspondencia identificada; NUNCA interpretar como "nao realizou" (o aluno pode ter treinado
  // sem relogio, ou o relogio pode so sincronizar depois). Fonte separada de `completion`
  // (feedback subjetivo/manual) — as duas coexistem sem uma sobrescrever a outra.
  realized?: RealizedActivity | null;
  // Feedback de Atividade Alternativa (02/10/2026) — marca, so' no cliente, uma sessao SINTETICA
  // ('device_extra') sendo renderizada atraves do MESMO card/formulario de sessao normal (ver
  // groupedSessions). Nunca vem da API dentro de `sessions` (o backend ja' filtra device_extra de
  // la' — ver presentPlan) — so' existe quando o mobile monta esse objeto a partir de uma
  // AlternativeActivity ja' materializada, pra reusar 100% do SessionPrescription/CompletionForm.
  isAlternative?: boolean;
  // So' presente quando isAlternative — rotulo discreto da origem do dado (ver ProviderLabel).
  alternativeProvider?: string | null;
  alternativeActivityLogId?: string | null;
  // Atividade que o aluno declarou na rotina como feita por conta propria.
  ownActivity?: string | null;
}

// Shape de WorkoutCompletion devolvido pela API — reusado tanto por WeekPlanSession.completion
// (sessao prescrita normal) quanto por AlternativeActivity.completion (Feedback de Atividade
// Alternativa, 02/10/2026): e' literalmente o mesmo WorkoutCompletion, so' que a TrainingSession
// por tras pode ser sintetica.
interface WorkoutCompletionPayload {
  status: CompletionDraft['status'];
  feedbackSkippedAt?: string | null;
  completedAt?: string | null;
  durationMin?: number | null;
  distanceKm?: number | null;
  avgPaceSecondsKm?: number | null;
  perceivedEffort?: number | null;
  satisfaction?: string | null;
  satisfactionElaboracao?: string | null;
  satisfactionCapacidade?: string | null;
  satisfactionCarga?: string | null;
  painFlag?: string | null;
  painIntensity?: number | null;
  painTiming?: string | null;
  notes?: string | null;
  details?: { loadsText?: string; pacingMode?: string; missedReasons?: string[]; missedComment?: string; exerciseFeedback?: Array<{ name: string; loadKg: string; satisfaction: string }>; postWorkoutMood?: number } | null;
  // Feedback v1 — bug real 18/09: faltavam na resposta da API (training-plans.service.ts
  // presentPlan()), fazendo o formulario reabrir sempre em branco mesmo com dados salvos.
  preSleepQuality?: number | null;
  prePhysicalFatigue?: number | null;
  preStressLevel?: number | null;
  preMotivation?: number | null;
  postWorkoutFeeling?: number | null;
  // Feedback v2 (24/09/2026)
  sleepDurationCategory?: string | null;
  sleepScheduleIrregularity?: number | null;
  sleepInterruption?: number | null;
  sleepDifficulty?: number | null;
  preMentalFatigue?: number | null;
  executionVsPrescribed?: number | null;
  executionBehavior?: string | null;
  postPhysicalFatigue?: number | null;
  postMentalFatigue?: number | null;
  emotionalExperienceDuring?: number | null;
  mentalStateChangePrePost?: number | null;
  feedbackVersion?: number | null;
  avgHeartRate?: number | null;
  maxHeartRate?: number | null;
}

// Alvo de deep link vindo de notificacao de sincronizacao (03/10/2026).
interface WeekDeepLink {
  kind: 'session' | 'alternative' | 'pending';
  id: string;
}

interface RealizedActivity {
  activityLogId: string;
  provider: string;
  startedAt: string;
  distanceKm: number | null;
  durationMin: number | null;
  avgPaceSecondsKm: number | null;
  avgHeartRateBpm: number | null;
  maxHeartRateBpm: number | null;
  // Media de passos/minuto (ja transformada — ver ActivityTimeSeriesService), 03/10/2026. null
  // quando o provider/atividade nao tem cadencia normalizada ainda.
  cadenceAvg: number | null;
}

// Atividade 'alternative' — nao corresponde a nenhuma prescricao aplicavel (nunca "substituicao"
// nem "erro do aluno", so uma classificacao objetiva). modality pode ser null quando a atividade
// ainda nao foi materializada numa sessao sintetica (ver backend: ActivityLog.sport nao e exposto
// aqui como modality ainda, so quando ja materializada).
interface AlternativeActivity {
  activityLogId: string | null;
  provider: string | null;
  studentSport?: string | null;
  studentConfirmedAt?: string | null;
  bikeKind?: 'road' | 'indoor' | 'mountain' | null;
  beachTennis?: boolean;
  sport?: { label: string; icon: string; own: string | null } | null;
  modality: string | null;
  isoDate: string; // 'YYYY-MM-DD', dia local ja calculado pelo backend, usar pra agrupar com a sessao do dia
  startedAt: string;
  distanceKm: number | null;
  durationMin: number | null;
  avgPaceSecondsKm: number | null;
  avgHeartRateBpm: number | null;
  maxHeartRateBpm: number | null;
  cadenceAvg?: number | null;
  caloriesKcal?: number | null;
  // Feedback de Atividade Alternativa (02/10/2026). sessionId null = ainda nao materializada (o
  // mobile precisa chamar POST /me/activity-reconciliation/:activityLogId/materialize antes de
  // poder registrar feedback). hasFeedback distingue "so' existe o completion-stub da
  // materializacao" (perceivedEffort ainda null) de "aluno ja' respondeu de verdade" — controla se
  // o card mostra "Registrar feedback" ou "Feedback registrado". completion e' o MESMO formato de
  // WeekPlanSession.completion (reusa 100% do formulario V3 existente).
  sessionId: string | null;
  hasFeedback: boolean;
  completion: WorkoutCompletionPayload | null;
}

// Atividade 'ambiguous' — o motor identificou candidatos plausiveis mas nao tem evidencia
// suficiente pra escolher sozinho. "candidates" sao as prescricoes possiveis, fornecidas pelo
// backend (o mobile NUNCA decide quais sao os candidatos).
interface PendingActivity {
  activityLogId: string;
  provider: string;
  isoDate: string;
  startedAt: string;
  distanceKm: number | null;
  durationMin: number | null;
  candidates: Array<{ linkId: string; trainingSessionId: string; sessionTitle: string; sessionModality: string; sessionDate: string }>;
}

type SessionStructure =
  | {
      type: 'run';
      // 10/12/2026: treino que e' o teste de 3 km
      physicalTest?: '3km';
      distanceKm?: number;
      durationMin?: number;
      durationRange?: string;
      speedKmh?: number;
      speedRange?: string | null;
      zone?: string;
      paceRange?: string | null;
      blocks?: Array<{
        label: string;
        durationMin?: number;
        durationRange?: string;
        durationType?: string;
        distanceValue?: string | number;
        distanceUnit?: string;
        intensityMode?: string;
        zone?: string;
        rpe?: string;
        paceRange?: string | null;
        speedKmh?: number;
        speedRange?: string | null;
        guidance?: string;
        repeatCount?: number;
        steps?: Array<{
          label: string;
          distanceValue?: string | number;
          distanceUnit?: string;
          durationRange?: string;
          durationMin?: number;
          paceRange?: string | null;
          speedRange?: string | null;
          activityType?: 'corrida' | 'caminhada';
          pausaType?: 'ativa' | 'passiva';
          observacao?: string;
        }>;
      }>;
    }
  | {
      type: 'aerobic';
      modality?: string;
      durationMin?: number;
      zone?: string;
      guidance?: string;
      blocks?: Array<{ label: string; durationMin: number; zone?: string; guidance?: string }>;
    }
  | {
      type: 'extra';
      source?: string;
      modality?: string;
      reason?: string | null;
    }
  | {
      type: 'strength';
      category?: string;
      exercises?: Array<{
        id?: string;
        category?: string;
        name: string;
        description?: string;
        videoUrl?: string | null;
        sets: number;
        reps: string;
        intensity?: string;
        restSeconds: number;
        cadence?: string | null;
        loadField: boolean;
      }>;
    };

interface WeekPlan {
  id: string;
  weekNotice?: string;
  name: string;
  startDate?: string;
  endDate?: string;
  recommendation?: string;
  locked?: boolean;
  checkoutUrl?: string;
  priceLabel?: string;
  requiresOnboarding?: boolean;
  requiresTest?: boolean;
  hasSubscriptionAccess?: boolean;
  generatedAt?: string;
  sessions: WeekPlanSession[];
  // Visualizacao Prescrito x Realizado (02/10/2026) — ver RealizedActivity/AlternativeActivity/
  // PendingActivity. Default [] no backend quando vazio, nunca undefined.
  alternativeActivities?: AlternativeActivity[];
  pendingActivities?: PendingActivity[];
  // Etapa 2.1: relatorio da semana anterior (entregue com ESTE programa) e relatorio curto de cada treino registrado.
  weeklyExecutionReport?: { id: string; weekStartDate: string; lines: string[] } | null;
  sessionReports?: Record<string, { lines: string[]; status: string; scenario: string | null }>;
  // Treinos cujo relatorio esta em atualizacao depois de uma correcao de atividade (nao e definitivo ate terminar).
  sessionReportsUpdating?: string[];
  // "Qual gravacao vale?" (21/11/2026): por atividade realizada, quando o treino tem a gravacao do Panzeri Run e a de um relogio. Chave = activityLogId da atividade mostrada como realizada.
  recordingChoices?: Record<string, RecordingChoiceView>;
}

interface WeekByOffsetResponse extends Partial<WeekPlan> {
  notGenerated?: boolean;
  startDate?: string;
  endDate?: string;
  hasSubscriptionAccess?: boolean;
  hasEverHadPlan?: boolean;
  beforeFirstPlan?: boolean;
}

type InterviewAnswer = string | number | string[] | boolean;
type InterviewAnswers = Record<string, InterviewAnswer>;

interface InterviewState {
  answers: InterviewAnswers;
  currentStep: number;
  completedAt?: string | null;
  // 18/08 (Bloco 2 de onboarding): marco separado das 5 perguntas rapidas pre-pagamento — ver
  // GuidedInterview mode="quick_intake" e MeService.completeQuickIntake no backend.
  quickIntakeCompletedAt?: string | null;
  // Reavaliacao: objetivo principal atual (UserPreferences.mainGoal), mostrado na pergunta "continua o mesmo?".
  currentGoal?: string | null;
}

interface InterviewOption {
  label: string;
  value: string;
  // Reacao contextual mostrada depois que a pessoa responde (so usado hoje pelas 5 perguntas
  // rapidas — GuidedInterview mode="quick_intake"). "ack" e' pra pergunta de escolha unica (frase
  // completa); "ackFragment" e' pra pergunta de multipla escolha (fragmento curto, combinado com
  // os das outras opcoes marcadas numa frase so — ver computeQuickIntakeAck).
  ack?: string;
  ackFragment?: string;
}

interface InterviewQuestion {
  key: string;
  module: string;
  prompt: string;
  type: 'single' | 'multi' | 'scale' | 'text' | 'number' | 'number_or_unknown' | 'date' | 'cpf' | 'phone' | 'cep' | 'notice' | 'wheel_number' | 'wheel_pace' | 'wheel_duration_hms' | 'wheel_date' | 'dropdown_single' | 'dropdown_multi';
  options?: InterviewOption[];
  optional?: boolean;
  // skipDisabled: impede o botão "Prefiro não responder" mesmo para perguntas não-obrigatórias.
  // Usar em perguntas cuja ausência de resposta inviabiliza o sistema (ex: modalidade da rotina).
  skipDisabled?: boolean;
  help?: string;
  condition?: (answers: InterviewAnswers) => boolean;
  wheelDigits?: number;
  wheelMin?: number;
  wheelMax?: number;
  wheelUnit?: string;
  // "ack" aqui (nivel de pergunta, nao de opcao) e' pra tipos sem opcoes fixas (texto, data) —
  // mostrado depois de responder, igual o ack das opcoes. "ackIntro" e' o prefixo usado ao
  // combinar os ackFragment das opcoes marcadas numa pergunta de multipla escolha (ex: "Entendi.
  // Isso significa que").
  ack?: string;
  ackIntro?: string;
}

// 01/10/2026 — espelham GET /workout-completions/sleep-night e /stress-recent (ver
// NightlySleepLog/StressCheckin na API). null em qualquer campo e' ausencia real, nunca zero.
interface SleepNightRecord {
  id: string;
  sleepQuality: number | null;
  sleepDurationCategory: string | null;
  bedtimeShiftDirection: string | null;
  wakeTimeShiftDirection: string | null;
  sleepInterruption: number | null;
  sleepDifficulty: number | null;
}
interface StressCheckinRecord {
  id: string;
  stressLevel: number | null;
  stressEventFrequency: number | null;
}

interface CompletionDraft {
  status: 'done' | 'missed' | 'adjusted';
  completedDate: string;
  // A aluna mexeu em "Data realizada": o treino passa para esse dia.
  completedDateChosen?: boolean;
  // Feedback v1 — bloco 1: estado pre-treino (escala '1'..'5')
  preSleepQuality: string;
  prePhysicalFatigue: string;
  preStressLevel: string;
  preMotivation: string;
  // Feedback v1 — bloco 2: execucao
  perceivedEffort: string;
  satisfactionElaboracao: string;
  satisfactionCapacidade: string;
  postWorkoutFeeling: string;   // Corpo: como fisicamente ao terminar (1-5)
  postWorkoutMood: string;      // Humor: como emocionalmente ao terminar (1-5, em details, sem migration)
  // Feedback v1 — bloco 3: dor
  // Dor (28/11/2026): pergunta "sentiu dor?" Nao/Sim. painFlag guarda o estado da tela: '' | 'none' | 'yes'. Se 'yes', painIntensity (1-10) e' obrigatoria.
  painFlag: string;
  painIntensity: string; // '' ou '1'..'10' (1 = dor muito leve, 10 = dor extremamente forte)
  painTiming: string; // so preenchido quando painFlag != 'none' e != ''
  // Campos historicos (pre-v1) — lidos do banco ao abrir feedback anterior; nao mais coletados
  satisfaction: string;
  satisfactionCarga: string;
  // Feedback v2 (24/09/2026) — reestruturacao do questionario individual do treino (16 perguntas).
  // Bloco SONO (perguntas 2-5; pergunta 1 e' preSleepQuality, acima, mantida sem mudanca).
  sleepDurationCategory: string; // categorica, nao e' escala 1-5 (ver SLEEP_DURATION_OPTIONS)
  // 01/10/2026: substituem sleepScheduleIrregularity (perdia a direcao do desvio). Pertencem a
  // NOITE (nao a sessao) — ver autoload via GET /workout-completions/sleep-night.
  bedtimeShiftDirection: string;
  wakeTimeShiftDirection: string;
  sleepInterruption: string;
  sleepDifficulty: string;
  // Bloco ESTADO ANTES DO TREINO (pergunta 7; preStressLevel/preMotivation acima sao as perguntas
  // 8/9, mesma coluna, redacao adaptada — ver GLOSSARIO_METRICAS.md).
  preMentalFatigue: string;
  // 01/10/2026, NOVA — pertence a janela movel de 24h (nao a sessao) — ver autoload via
  // GET /workout-completions/stress-recent.
  stressEventFrequency: string;
  // Bloco RESPOSTA AO TREINO (perguntas 12-17). satisfactionCapacidade/postWorkoutFeeling/
  // postWorkoutMood (acima) deixam de ser coletados a partir da v2, mas continuam no tipo pra
  // exibir corretamente feedback antigo (feedbackVersion 1) quando reaberto.
  // executionVsPrescribed: CONGELADA (01/10/2026) — so' pra exibir feedback antigo (feedbackVersion
  // 2) ao reabrir; nunca mais enviada por este formulario. Substituida por executionBehavior.
  executionVsPrescribed: string; // 3 = fez como prescrito (referencia, nao "neutro")
  // 01/10/2026 — substitui executionVsPrescribed. Categorica/comportamental, NAO escala ordinal.
  executionBehavior: string;
  postPhysicalFatigue: string;
  postMentalFatigue: string;
  emotionalExperienceDuring: string;
  mentalStateChangePrePost: string;
  feedbackVersion: number; // 1 ou 2, determina quais perguntas foram respondidas nesta sessao
  // Metricas de execucao
  durationMin: string;
  distanceKm: string;
  avgPace: string;
  notes: string;
  loadsText: string;
  // So relevante pra treinos de corrida: "correu tudo" e diferente de "completou a distancia
  // caminhando/parando em trechos" — informacao que o Strava/pace medio sozinho nao revela.
  pacingMode: string;
  // Selecao multipla de motivos para caminhada/parada (multi-select, 14/09/2026).
  // Armazenado em details.walkingReasons[] — sem migration, campo JSON.
  walkingReasons: string[];
  // So relevante quando status === 'missed'. Selecao multipla de motivos pre-definidos +
  // comentario livre opcional — ver MISSED_REASON_OPTIONS.
  missedReasons: string[];
  missedComment: string;
  // So relevante quando status === 'adjusted' ("Fiz, mas mudei o treino", 25/09/2026). Selecao
  // multipla de motivos + observacao opcional — ver ADJUSTMENT_REASON_OPTIONS. adjustmentPreferredActivity
  // so' preenchido quando adjustmentReasons incluir 'preferred_different_workout'.
  adjustmentReasons: string[];
  adjustmentComment: string;
  adjustmentPreferredActivity: string;
  // Por exercicio, so para treinos de forca (musculacao e fortalecimento). Cada item guarda
  // o nome do exercicio, a carga usada (string vazia = nao informado) e a percepcao de
  // dificuldade/satisfacao. Guardado dentro de details{} no servidor — sem migration.
  exerciseFeedback: Array<{ name: string; loadKg: string; satisfaction: string }>;
  // Meus Tenis (04/10/2026) — so' relevante pra corrida/esteira (ver isRun). '' = nao informado.
  shoeId: string;
}

interface StravaReport {
  summary?: {
    prescribedSessions: number;
    eligibleSessions?: number;
    asPrescribedSessions?: number;
    sameModalityChangedSessions?: number;
    differentSessions?: number;
    missedSessions?: number;
    futureSessions?: number;
    executedSessions?: number;
    executionPercent?: number;
    adherencePercent: number;
    prescribedKm: number;
    actualKm: number;
    kmDiff: number;
    prescribedMinutes: number;
    actualMinutes: number;
    minutesDiff: number;
    coachAnalysis?: {
      title: string;
      text: string;
    };
  } | null;
  items: Array<{
    date: string;
    title: string;
    modality?: string | null;
    status: string;
    prescribedDistance?: number | null;
    actualDistance?: number | null;
    distanceDiff?: number | null;
    prescribedDuration?: number | null;
    actualDuration?: number | null;
    durationDiff?: number | null;
    pace?: string | null;
    activityName?: string | null;
    activityType?: string | null;
    actualModality?: string | null;
    source?: string | null;
    completionStatus?: string | null;
    perceivedEffort?: number | null;
  }>;
}

interface StravaConnectionStatus {
  connected: boolean;
  automaticSync: boolean;
  connectedAt?: string | null;
  lastCheckedAt?: string | null;
  lastActivityAt?: string | null;
  lastActivityName?: string | null;
}

interface PolarConnectionStatus {
  connected: boolean;
  connectedAt?: string | null;
}

interface SavedAvailabilityDay {
  weekday: number;
  noTraining: boolean;
  modalities: string[];
  availableMin?: number | null;
  modalityDurations?: Record<string, number> | null;
}

interface MeResponse {
  // Estado da rotina (26/10/2026): cadastrada? revisao? semana toda de pausa? Vem do servidor; "ter algum dia ativo" NAO e' sinonimo de rotina cadastrada.
  routine?: { configured: boolean; revision: number; allRest: boolean };
  email?: string;
  name?: string;
  sex?: string | null;
  subscriptionStatus?: string | null;
  birthDate?: string | null;
  heightCm?: number | null;
  weightKg?: number | null;
  address?: string | null;
  acceptedExerciseResponsibilityAt?: string | null;
  healthProfile?: {
    averageSleep?: string | null;
    stressLevel?: string | null;
    anxietyLevel?: string | null;
    previousInjuries?: string | null;
    healthProblems?: string | null;
    medications?: string | null;
  } | null;
  preferences?: {
    preferredModalities?: string[];
    otherModalities?: string[];
    trainingLocations?: string[];
    mainGoal?: string | null;
  } | null;
  availability?: SavedAvailabilityDay[];
  weeklyAvailability?: SavedAvailabilityDay[];
  lastRoutineChangeAt?: string | null;
  tests?: Array<{ id?: string; totalSeconds?: number | null; createdAt?: string | null }>;
  fitnessTests?: Array<{ id?: string; totalSeconds?: number | null; createdAt?: string | null }>;
}

interface WeeklyCheckInSummary {
  asPrescribedSessions: number;
  changedModalitySessions: number;
  differentSessions: number;
  missedSessions: number;
}

// 24/09/2026: scores do check-in v3 (9 perguntas em 4 blocos). O feedback individual de cada
// treino ja cobre sono/cansaco fisico/cansaco mental/estresse/vontade de treinar/RPE por sessao —
// este check-in nao repete isso, foca em percepcao AGREGADA da semana e expectativa pra proxima.
interface CheckInV3Scores {
  prescriptionLiking: number;
  prescriptionSuitability: number;
  executionSatisfaction: number;
  weekDemandVsNormal: number;
  bodyResponseVsNormal: number;
  postWeekMotivation: number;
  expectedRoutineInterference: number;
  preferredNextWeekTraining: string;
  freeTextObservation: string;
}

interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: string;
  read: boolean;
  // 05/09: ação semântica interna — define o que acontece ao tocar na notificação.
  // Usado para futura navegação contextual (ex: 'billing_regularize' abre tela de pagamento).
  action?: string | null;
}

// Na web, chamamos pelo mesmo dominio do app (repassado pelo nginx em /api) em vez do
// subdominio separado "-api.". Alguns bloqueadores de anuncio/DNS tratam qualquer host
// contendo "api" como rastreador e derrubam a chamada antes dela sair do aparelho, mesmo
// com internet normal — isso nunca aparecia nos logs do backend porque a chamada nunca
// chegava la. Numa build nativa futura (sem dominio proprio para repassar) mantemos a URL
// absoluta.
const API_URL = Platform.OS === 'web' ? '/api' : 'https://agenteselton-panzeri-run-api.hbljgk.easypanel.host';
// 18/08: paginas publicas (Termos de Uso / Politica de Privacidade) servidas direto pelo dominio
// da API (mesmo padrao ja usado no link de "esqueci minha senha") — sempre URL absoluta, mesmo na
// web, porque essas paginas nao passam pelo prefixo /api do proxy.
const LEGAL_TERMS_URL = 'https://agenteselton-panzeri-run-api.hbljgk.easypanel.host/termos-de-uso';
const LEGAL_PRIVACY_URL = 'https://agenteselton-panzeri-run-api.hbljgk.easypanel.host/politica-privacidade';
const AUTH_SESSION_KEY = 'panzeri-run-auth-session';
const DISMISSED_NOTIFICATIONS_KEY = 'panzeri-run-dismissed-notifications';
// Chave do UUID anonimo de rastreamento de funil — gerado na primeira abertura do app,
// salvo em AsyncStorage e reutilizado enquanto o app nao for reinstalado. Nunca contem
// dados pessoais: e' um ID aleatorio que o servidor vincula ao userId so' apos o cadastro.
const FUNNEL_SESSION_KEY = 'panzeri-run-funnel-session';
// Atribuição de aquisição capturada da URL na primeira abertura do PWA (first-touch).
// Nunca sobrescrita nas navegações seguintes dentro do PWA.
const FUNNEL_ATTRIBUTION_KEY = 'panzeri-run-funnel-attribution';

// Campos de atribuição normalizados para o domínio (utm_source → source, etc.).
// sessionId = funnelSessionId — vincula os FunnelEvents ao User.acquisitionAttribution
// via WHERE FunnelEvent.sessionId = acquisitionAttribution->>'sessionId'.
// Diferente de FunnelEvent.journeyId (conceito cross-device planejado, nunca implementado).
type AcquisitionAttribution = {
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
  term?: string;
  referrer?: string;
  fbclid?: string;
  gclid?: string;
  sessionId?: string;
  _fbp?: string;
  _fbc?: string;
};

// Captura UTMs e referrer da URL atual (apenas web/PWA). Persiste first-touch: se já
// existe atribuição válida armazenada, mantém a original sem sobrescrever.
// Se não houver nenhum parâmetro relevante (sem UTM e sem referrer externo), não grava nada
// — primeiro load sem dados não bloqueia captura posterior dentro da mesma jornada.
async function captureAndStoreAttribution(): Promise<AcquisitionAttribution | null> {
  try {
    const stored = await AsyncStorage.getItem(FUNNEL_ATTRIBUTION_KEY);
    if (stored) return JSON.parse(stored) as AcquisitionAttribution;

    if (Platform.OS !== 'web') return null;
    const browserWindow = globalThis as unknown as {
      location?: { search?: string; origin?: string };
      document?: { referrer?: string };
    };

    const search = browserWindow?.location?.search ?? '';
    const params = search ? new URLSearchParams(search) : new URLSearchParams();
    const attr: AcquisitionAttribution = {};
    const s = (k: string) => { const v = params.get(k); return v && v.trim() ? v.trim().slice(0, 300) : undefined; };
    attr.source   = s('utm_source');
    attr.medium   = s('utm_medium');
    attr.campaign = s('utm_campaign');
    attr.content  = s('utm_content');
    attr.term     = s('utm_term');
    attr.fbclid   = s('fbclid');
    attr.gclid    = s('gclid');
    // _fbp/_fbc: passados como query param da landing para o PWA no clique do CTA.
    // Domínios distintos (eltonpanzeripersonal.com.br vs panzerirun.*), então transporte
    // explícito via URL é necessário além do cookie.
    const rawFbp = params.get('_fbp');
    if (rawFbp && rawFbp.trim()) attr._fbp = rawFbp.trim().slice(0, 200);
    const rawFbc = params.get('_fbc');
    if (rawFbc && rawFbc.trim()) attr._fbc = rawFbc.trim().slice(0, 500);
    // Fallback: ler _fbp diretamente do cookie (disponível se o Pixel foi carregado no mesmo domínio).
    if (!attr._fbp) {
      try {
        const cookieMatch = (globalThis as Record<string, unknown>).document
          ? (document.cookie.match('(^|;)\\s*_fbp\\s*=\\s*([^;]*)') ?? null)
          : null;
        if (cookieMatch) attr._fbp = decodeURIComponent(cookieMatch[2]).slice(0, 200);
      } catch { /* sem cookie disponível */ }
    }

    // Referrer capturado independentemente de UTMs — exclui mesmo domínio (não é aquisição).
    const ref = browserWindow?.document?.referrer;
    if (ref && ref.trim()) {
      try {
        const refOrigin = new URL(ref.trim()).origin;
        const currentOrigin = browserWindow?.location?.origin ?? '';
        if (refOrigin && refOrigin !== currentOrigin) attr.referrer = ref.trim().slice(0, 1000);
      } catch { /* referrer malformado, ignora */ }
    }

    const hasAny = Object.values(attr).some(Boolean);
    if (!hasAny) return null;

    await AsyncStorage.setItem(FUNNEL_ATTRIBUTION_KEY, JSON.stringify(attr));
    return attr;
  } catch {
    return null;
  }
}

// Recupera atribuição já persistida sem tentar capturar novamente.
async function getStoredAttribution(): Promise<AcquisitionAttribution | null> {
  try {
    const stored = await AsyncStorage.getItem(FUNNEL_ATTRIBUTION_KEY);
    return stored ? (JSON.parse(stored) as AcquisitionAttribution) : null;
  } catch {
    return null;
  }
}

// Gera e persiste um UUID simples para rastreamento de funil (nao criptografico — uso analitico).
let funnelSessionIdCache: string | null = null;
async function getFunnelSessionId(): Promise<string> {
  if (funnelSessionIdCache) return funnelSessionIdCache;
  try {
    const stored = await AsyncStorage.getItem(FUNNEL_SESSION_KEY);
    if (stored) { funnelSessionIdCache = stored; return stored; }
    const generated = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
    await AsyncStorage.setItem(FUNNEL_SESSION_KEY, generated);
    funnelSessionIdCache = generated;
    return generated;
  } catch {
    return 'unknown';
  }
}

// ---------------------------------------------------------------------------------------------
// journeyId — identidade LONGITUDINAL anonima (19/09). Diferente do sessionId acima:
//  - sessionId (funnelSessionId) identifica esta instancia do app;
//  - journeyId acompanha a pessoa entre origem -> Landing -> PWA -> cadastro, e sobrevive entre
//    visitas enquanto o armazenamento do navegador existir.
// A regra de continuidade (deterministica, nunca probabilistica) vive em ./src/journey.ts (testada):
// journey_id da URL (clique na Landing) > jornada ja guardada > nova. Se a URL trouxer uma jornada
// DIFERENTE da guardada, adota a da URL e registra a anterior em metadata.linkedFromJourneyId do
// app_opened (o mesmo dispositivo viu as duas: elo comprovado).
const JOURNEY_KEY = 'panzeri-run-journey-id';
// journey_id vindo da URL e' lido E REMOVIDO da barra de enderecos de forma SINCRONA no carregamento do
// modulo — antes de qualquer script de terceiros (o Meta Pixel abaixo dispara PageView ao carregar e leria
// location.href, vazando nosso identificador interno para a Meta) e antes de um link copiado do PWA
// carregar a jornada desta pessoa para outra. As UTMs continuam intactas na URL.
let urlJourneyAtBoot: string | null = null;
if (Platform.OS === 'web') {
  try {
    const browser = globalThis as unknown as {
      location?: { search?: string; href?: string };
      history?: { replaceState?: (data: unknown, unused: string, url?: string) => void };
    };
    urlJourneyAtBoot = parseJourneyFromSearch(browser.location?.search);
    if (urlJourneyAtBoot && browser.location?.href && browser.history?.replaceState) {
      const clean = new URL(browser.location.href);
      clean.searchParams.delete('journey_id');
      browser.history.replaceState(null, '', clean.pathname + clean.search + clean.hash);
    }
  } catch { /* sem history/URL API, segue sem limpar */ }
}
let journeyPromise: Promise<string> | null = null;
let journeyAliasFrom: string | null = null;
// 'signup' so' quando a conta acabou de ser criada neste dispositivo; qualquer outra entrada = 'login'.
let journeyLinkVia: 'signup' | 'login' = 'login';

function newUuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}

async function resolveJourneyId(): Promise<string> {
  try {
    const resolution = await resolveJourney(AsyncStorage, JOURNEY_KEY, urlJourneyAtBoot, newUuid);
    journeyAliasFrom = resolution.aliasFrom;
    return resolution.journeyId;
  } catch {
    return newUuid();
  }
}

// Memoizado por promessa: chamadas concorrentes no boot recebem exatamente o mesmo id.
function getJourneyId(): Promise<string> {
  if (!journeyPromise) journeyPromise = resolveJourneyId();
  return journeyPromise;
}

// Associa a jornada deste dispositivo a pessoa autenticada. O servidor usa o userId do JWT (nao do
// corpo) e e' idempotente por (userId, journeyId): chamar em todo login/abertura e' seguro.
// Fire-and-forget; servidor antigo responde 404 e nada acontece.
async function linkJourneyToUser(accessToken: string, via: 'signup' | 'login') {
  try {
    const [journeyId, sessionId] = await Promise.all([getJourneyId(), getFunnelSessionId()]);
    await fetch(`${API_URL}/analytics/link-journey`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ journeyId, sessionId, via }),
    });
  } catch { /* analytics nunca quebra o fluxo */ }
}

// Fire-and-forget — nunca bloqueia o fluxo do usuario, nunca propaga erro.
function trackFunnel(event: string, extra?: { questionId?: string; userId?: string; metadata?: Record<string, unknown>; dedupeKey?: string }) {
  Promise.all([getFunnelSessionId(), getJourneyId()]).then(([sessionId, journeyId]) => {
    const metadata = event === 'app_opened' && journeyAliasFrom
      ? { ...(extra?.metadata ?? {}), linkedFromJourneyId: journeyAliasFrom }
      : extra?.metadata;
    fetch(`${API_URL}/analytics/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, journeyId, event, ...(extra ?? {}), ...(metadata ? { metadata } : {}) }),
    }).catch(() => undefined);
  }).catch(() => undefined);
}

// Dispara evento Meta Pixel no browser (PWA). Guard defensivo: nunca lança, nunca bloqueia.
function firePixel(name: string, params?: Record<string, unknown>, eventId?: string) {
  if (Platform.OS !== 'web') return;
  try {
    const fbq = (globalThis as Record<string, unknown>).fbq as ((...a: unknown[]) => void) | undefined;
    if (typeof fbq !== 'function') return;
    fbq('track', name, params ?? {}, eventId ? { eventID: eventId } : undefined);
  } catch { /* analytics nunca quebra o fluxo */ }
}

// Inicializa o Meta Pixel no PWA (carregamento único via JS, sem index.html customizado).
// Precisa ser chamado uma vez antes de qualquer firePixel. Idempotente — segundo call é no-op.
function initMetaPixel() {
  if (Platform.OS !== 'web') return;
  try {
    const w = globalThis as Record<string, unknown>;
    if (w['fbq']) return;
    const f = (...args: unknown[]) => {
      const fObj = f as unknown as Record<string, unknown>;
      const cm = fObj['callMethod'] as ((...a: unknown[]) => void) | undefined;
      if (cm) cm.apply(f, args);
      else (fObj['queue'] as unknown[]).push(args);
    };
    const fObj = f as unknown as Record<string, unknown>;
    fObj['push'] = f;
    fObj['loaded'] = true;
    fObj['version'] = '2.0';
    fObj['queue'] = [];
    w['fbq'] = f;
    w['_fbq'] = f;
    const t = document.createElement('script');
    t.async = true;
    t.src = 'https://connect.facebook.net/en_US/fbevents.js';
    const s = document.getElementsByTagName('script')[0];
    s?.parentNode?.insertBefore(t, s);
    (w['fbq'] as (...a: unknown[]) => void)('init', '1019622314418918');
    (w['fbq'] as (...a: unknown[]) => void)('track', 'PageView');
  } catch { /* analytics nunca quebra o fluxo */ }
}

// Inicializa o Pixel no carregamento do módulo (antes de qualquer componente montar).
if (Platform.OS === 'web') initMetaPixel();

// Popup de OAuth (window.open) e um padrao de desktop que nao funciona de forma confiavel em
// PWA instalada no celular — a maioria dos navegadores mobile bloqueia a popup silenciosamente,
// e quem usa o app instalado na tela inicial (a maioria das alunas) fica sem perceber que o
// botao "Conectar com Strava" nao fez nada. Por isso a autorizacao acontece na propria aba
// (navegacao normal), e a pagina de callback do Strava (strava.controller.ts) redireciona de
// volta pro endereco do app sozinha ao terminar.
function navigateTopLevel(url: string) {
  const browserWindow = (globalThis as unknown as { window?: { location?: { href: string } } }).window;
  if (browserWindow?.location) browserWindow.location.href = url;
  else Linking.openURL(url);
}

// Conexoes moveis tem quedas curtas e passageiras (troca de torre, wifi instavel). Sem isso,
// uma unica falha de rede de meio segundo em uma tela critica (pagamento, conclusao da
// entrevista) obriga o aluno a repetir a acao manualmente. Uma tentativa extra silenciosa
// resolve a maioria dos casos sem o aluno perceber que algo falhou.
async function fetchWithRetry(url: string, options: RequestInit, retries = 1, retryDelayMs = 1200): Promise<Response> {
  try {
    return await fetch(url, options);
  } catch (error) {
    if (retries <= 0) throw error;
    await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    return fetchWithRetry(url, options, retries - 1, retryDelayMs);
  }
}

async function extractErrorMessage(response: Response): Promise<string | null> {
  try {
    const data = (await response.json()) as { message?: string | string[] };
    if (Array.isArray(data.message)) return data.message[0] ?? null;
    return data.message ?? null;
  } catch {
    return null;
  }
}

const modalityOptions = [
  'Musculacao',
  'Fortalecimento para corredores',
  'CrossFit',
  'Natacao',
  'Corrida',
  'Bike',
  'Beach Tenis',
  'Futebol',
  'Pilates',
  'Outra',
];
const locationOptions = ['Academia de musculacao', 'Academia de funcional', 'Treino em casa', 'Corrida na rua'];
const dayTrainingOptions = [
  'Sem treinos',
  'Musculacao',
  'Fortalecimento para corredores',
  'Treino de forca em casa',
  'Corrida na rua',
];
const timeOptions = ['30', '45', '60', '75', '90', '120'];
const goalOptions = [
  'Comecar a correr',
  'Completar 5 km',
  'Melhorar meu tempo nos 5 km',
  'Completar 10 km',
  'Melhorar meu tempo nos 10 km',
  'Completar 21 km',
  'Melhorar meu tempo nos 21 km',
  'Completar 42 km',
  'Melhorar meu tempo nos 42 km',
  'Correr ultramaratona',
];

const defaultRoutineDays: RoutineDay[] = [
  { weekday: 1, day: 'Seg', label: 'Segunda-feira', modalities: ['Musculacao'], minutesByModality: { Musculacao: '60' } },
  { weekday: 2, day: 'Ter', label: 'Terça-feira', modalities: ['Corrida na rua'], minutesByModality: { 'Corrida na rua': '45' } },
  { weekday: 3, day: 'Qua', label: 'Quarta-feira', modalities: ['Sem treinos'], minutesByModality: {} },
  { weekday: 4, day: 'Qui', label: 'Quinta-feira', modalities: ['Corrida na rua'], minutesByModality: { 'Corrida na rua': '60' } },
  { weekday: 5, day: 'Sex', label: 'Sexta-feira', modalities: ['Sem treinos'], minutesByModality: {} },
  { weekday: 6, day: 'Sab', label: 'Sábado', modalities: ['Corrida na rua'], minutesByModality: { 'Corrida na rua': '75' } },
  { weekday: 0, day: 'Dom', label: 'Domingo', modalities: ['Sem treinos'], minutesByModality: {} },
];

const option = (label: string, value = label) => ({ label, value });
// Variante de option() pra perguntas com reacao contextual (18/08, perguntas rapidas
// pre-pagamento) — ack pra escolha unica, ackFragment pra multipla escolha combinavel.
const ackOption = (label: string, value: string, ack?: string, ackFragment?: string) => ({ label, value, ack, ackFragment });

// Junta os fragmentos das opcoes marcadas numa pergunta de multipla escolha numa frase so, ou usa
// o "ack" fixo de uma pergunta de escolha unica/texto/data — usado nas 5 perguntas rapidas
// (GuidedInterview mode="quick_intake") pra mostrar a reacao da pergunta ANTERIOR, no topo da
// pergunta atual (ver render de previousAck em GuidedInterview).
function computeQuickIntakeAck(question: InterviewQuestion | undefined, value: InterviewAnswer | undefined): string | null {
  if (!question) return null;
  if (question.type === 'single') {
    const chosen = question.options?.find((item) => item.value === value);
    return chosen?.ack ?? null;
  }
  if (question.type === 'multi' && Array.isArray(value) && value.length) {
    const fragments = value
      .map((entry) => question.options?.find((item) => item.value === entry)?.ackFragment)
      .filter((fragment): fragment is string => Boolean(fragment));
    if (!fragments.length) return null;
    const intro = question.ackIntro ?? 'Entendi.';
    if (fragments.length === 1) return `${intro} ${fragments[0]}.`;
    return `${intro} ${fragments.slice(0, -1).join(', ')} e tambem que ${fragments[fragments.length - 1]}.`;
  }
  return question.ack ?? null;
}
const activityOptions = ['Corrida', 'Caminhada', 'Musculacao', 'Ciclismo', 'Natacao', 'Funcional', 'CrossFit', 'Lutas', 'Pilates', 'Yoga', 'Spinning', 'Beach Tenis', 'Esportes coletivos', 'Outra'];
const interviewTimeOptions = [
  option('Não posso treinar', 'none'), option('Até 30 minutos', 'up_to_30'), option('30 a 45 minutos', 'from_30_to_45'),
  option('45 a 60 minutos', 'from_45_to_60'), option('60 a 90 minutos', 'from_60_to_90'),
  option('90 a 150 minutos', 'from_90_to_150'), option('150 a 240 minutos', 'from_150_to_240'), option('Mais de 240 minutos', 'over_240'),
];
const interviewAvailableTimeOptions = ['Antes das 6h', 'Entre 6h e 9h', 'Entre 9h e 12h', 'Entre 12h e 15h', 'Entre 15h e 18h', 'Apos 18h'].map((v) => option(v));
const dailyStepsOptions = [
  option('0 a 3 mil passos', 'ate_3000'),
  option('3 mil a 5 mil passos', '3000_a_5000'),
  option('5 mil a 8 mil passos', '5000_a_8000'),
  option('8 mil a 10 mil passos', '8000_a_10000'),
  option('10 mil a 15 mil passos', '10000_a_15000'),
  option('15 mil a 20 mil passos', '15000_a_20000'),
  option('Acima de 20 mil passos', 'acima_20000'),
];
const CURRENTLY_RUNNING_VALUES = new Set(['currently_lt_3m', 'currently_lt_6m', 'currently_lt_1y', 'currently_gt_1y']);
function isCurrentlyRunning(answers: InterviewAnswers) {
  return CURRENTLY_RUNNING_VALUES.has(String(answers.running_experience ?? ''));
}
function numberAnswerRank(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}
function padWheelNumber(value: number, digits: number) {
  return String(Math.max(0, value)).padStart(digits, '0');
}
function wheelNumberValues(min: number, max: number, digits: number, step = 1) {
  const values: string[] = [];
  for (let i = min; i <= max; i += step) values.push(padWheelNumber(i, digits));
  return values;
}
// durationMin no registro de treino guarda minutos decimais (ex: 35.5 = 35min30s) para o segundo
// contar de verdade, mas a roda mostra h/min/seg — essas funcoes convertem entre os dois formatos.
function durationMinToHms(durationMinValue: string): { h: number; m: number; s: number } {
  const totalSeconds = Math.max(0, Math.round((Number(durationMinValue) || 0) * 60));
  return { h: Math.floor(totalSeconds / 3600), m: Math.floor((totalSeconds % 3600) / 60), s: totalSeconds % 60 };
}
function hmsToDurationMin(h: number, m: number, s: number): string {
  const totalSeconds = h * 3600 + m * 60 + s;
  return totalSeconds > 0 ? String(totalSeconds / 60) : '';
}
function parseHmsToSeconds(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const match = value.match(/^(\d{1,2}):(\d{1,2}):(\d{1,2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  if (minutes >= 60 || seconds >= 60) return null;
  const total = hours * 3600 + minutes * 60 + seconds;
  return total > 0 ? total : null;
}
function formatPaceMinSec(secondsPerKm: number) {
  const minutes = Math.floor(secondsPerKm / 60);
  const seconds = Math.round(secondsPerKm % 60);
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
// Bug real reportado 18/08: "Pace medio" era so texto livre, o aluno tinha que calcular e digitar
// o pace na mao depois de preencher tempo e distancia. Agora calcula sozinho, na hora, toda vez
// que uma das duas rodas muda (ver uso em CompletionForm) — ainda fica editavel manualmente
// depois, se o aluno quiser ajustar.
function computePaceFromInputs(durationMinValue: string, distanceKmValue: string): string {
  const durationMinutes = Number(durationMinValue);
  const distanceKm = Number(distanceKmValue);
  if (!durationMinutes || !distanceKm) return '';
  const secondsPerKm = (durationMinutes * 60) / distanceKm;
  return Number.isFinite(secondsPerKm) && secondsPerKm > 0 ? formatPaceMinSec(secondsPerKm) : '';
}
// Treino extra (23/10/2026): sessao criada pela propria aluna ou materializada de uma atividade do relogio. Nao e' "como planejado": tem cartao e resposta proprios.
function isExtraSession(session: { structure?: { type?: string } | null }): boolean {
  return session.structure?.type === 'extra';
}
const RUNNING_CONDITIONS_TRACKED = [
  ['itb', 'Sindrome da banda iliotibial (joelho do corredor)'], ['patelofemoral', 'Sindrome da dor patelofemoral'],
  ['condromalacia', 'Condromalacia patelar'], ['tendinopatia_patelar', 'Tendinopatia patelar (joelho do saltador)'],
  ['tendinopatia_quadriceps', 'Tendinopatia do quadriceps'], ['pata_ganso', 'Sindrome da pata de ganso (bursite pes anserino)'],
  ['bursite_prepatelar', 'Bursite pre-patelar'], ['fascite_plantar', 'Fascite plantar'], ['esporao_calcaneo', 'Esporao de calcaneo'],
  ['tendinopatia_aquiles', 'Tendinopatia de Aquiles'], ['tendinopatia_tibial_posterior', 'Tendinopatia do tibial posterior'],
  ['canelite', 'Canelite (sindrome do estresse tibial medial)'], ['compartimento_tibial', 'Sindrome do compartimento tibial anterior'],
  ['fratura_estresse', 'Fratura por estresse'], ['neuroma_morton', 'Neuroma de Morton'], ['metatarsalgia', 'Metatarsalgia'],
  ['entorse_tornozelo', 'Entorse de tornozelo (ligamentos)'], ['instabilidade_tornozelo', 'Instabilidade cronica de tornozelo'],
  ['tunel_tarso', 'Sindrome do tunel do tarso'], ['bursite_trocanterica', 'Bursite trocanterica'], ['piriforme', 'Sindrome do piriforme'],
  ['tendinopatia_isquiotibiais', 'Tendinopatia dos isquiotibiais'], ['distensao_muscular', 'Distensao muscular (estiramento)'],
  ['lesao_menisco', 'Ruptura ou lesao de menisco'], ['ligamento_joelho', 'Ruptura de ligamento do joelho (LCA/LCM/LCL)'],
  ['artrose_joelho', 'Artrose de joelho'], ['artrose_quadril', 'Artrose de quadril'], ['bursite_isquiatica', 'Bursite isquiatica'],
  ['distensao_adutor', 'Distensao do adutor (virilha)'], ['lombalgia', 'Lombalgia mecanica'], ['hernia_disco_corredor', 'Hernia de disco'],
  ['protrusao_discal', 'Protrusao discal'], ['dor_ciatica', 'Dor ciatica (ciatalgia)'],
];
const HEALTH_CONDITIONS_TRACKED = [
  ['hipertensao', 'Hipertensao'], ['diabetes', 'Diabetes'], ['colesterol', 'Colesterol elevado'], ['obesidade', 'Obesidade'],
  ['asma', 'Asma'], ['cardiaco', 'Problemas cardiacos'], ['artrose', 'Artrose'], ['artrite', 'Artrite'], ['hernia_disco', 'Hernia de disco'],
];
const ratingPrompts = [
  ['rating_energy', 'Energia no dia a dia'], ['rating_training_readiness', 'Disposicao para treinar'], ['rating_fitness', 'Condicionamento fisico'],
  ['rating_strength', 'Forca fisica'], ['rating_sleep', 'Qualidade do sono'], ['rating_recovery', 'Recuperacao apos os treinos'],
  ['rating_stress', 'Nivel de estresse'], ['rating_anxiety', 'Nivel de ansiedade'], ['rating_motivation', 'Motivacao para treinar'],
  ['rating_nutrition', 'Qualidade da alimentacao'], ['rating_hydration', 'Hidratacao'], ['rating_health', 'Saude geral'],
  ['rating_pain_free', 'Quanto seu corpo esta livre de dores'], ['rating_body_satisfaction', 'Satisfacao com seu corpo'],
  ['rating_quality_of_life', 'Qualidade de vida'], ['rating_goal_confidence', 'Confianca de que conseguira atingir seu objetivo'],
  ['rating_routine_support', 'Quanto sua rotina atual favorece seu objetivo'],
];
const weekInterviewDays = [
  ['monday', 'Segunda-feira'], ['tuesday', 'Terca-feira'], ['wednesday', 'Quarta-feira'], ['thursday', 'Quinta-feira'],
  ['friday', 'Sexta-feira'], ['saturday', 'Sabado'], ['sunday', 'Domingo'],
];

// 13/11/2026 (Frente 5, decisao de Elton): estas duas perguntas, antes nas 5 perguntas rapidas pre-pagamento, passam a fazer parte da ENTREVISTA COMPLETA (pos-pagamento). Mesmas chaves e textos;
// o fluxo antigo (aplicativos ja publicados) continua usando as mesmas definicoes em quickIntakeQuestions.
const QUICK_BARRIER_QUESTION: InterviewQuestion = { key: 'quick_main_barrier', module: 'Dificuldades', prompt: 'O que mais pode dificultar sua evolução na corrida hoje? Pode marcar mais de uma.', type: 'multi', ackIntro: 'Entendi. Isso significa que', options: [
    ackOption('Falta de tempo', 'falta_tempo', undefined, 'o treino precisa se encaixar na sua rotina real, nao o contrario'),
    ackOption('Dificuldade para manter constância', 'constancia', undefined, 'o planejamento precisa ser algo que voce consiga sustentar semana apos semana'),
    ackOption('Medo de me machucar', 'medo_lesao', undefined, 'controlar a progressao dos treinos vai ser especialmente importante'),
    ackOption('Não sei como treinar', 'nao_sei_treinar', undefined, 'voce nao vai precisar decidir sozinho o que fazer a cada dia'),
    ackOption('Já tentei antes e não consegui manter', 'ja_tentei', undefined, 'vamos ajustar o processo, isso nao e questao de esforco'),
    ackOption('Tenho dificuldade para conciliar corrida e musculação', 'conciliar_musculacao', undefined, 'vamos equilibrar as duas coisas de um jeito que caiba na sua rotina'),
  ] };

const QUICK_EXPECTATIONS_QUESTION: InterviewQuestion = { key: 'quick_expectations', module: 'Expectativa', prompt: 'Pra terminar, o que você mais espera da gente durante sua preparação? Pode escolher mais de uma.', type: 'multi', ackIntro: 'Combinado. Isso significa que', options: [
    ackOption('Que me ajudem a manter o foco e não abandonar o processo', 'foco', undefined, 'o processo vai te ajudar a manter o foco, nao so entregar treino solto'),
    ackOption('Que saibam me desafiar quando eu puder ir além', 'desafio', undefined, 'os treinos vao te desafiar quando fizer sentido'),
    ackOption('Que percebam quando for melhor diminuir o ritmo', 'diminuir_ritmo', undefined, 'vamos saber reconhecer a hora certa de segurar o ritmo'),
    ackOption('Que me deem segurança de que estou treinando no caminho certo', 'seguranca', undefined, 'voce vai ter clareza de que esta no caminho certo'),
    ackOption('Que me ajudem a ajustar o caminho quando algo não sair como planejado', 'ajustar_caminho', undefined, 'o plano se ajusta quando algo sair diferente do esperado'),
    ackOption('Que entendam minha rotina e não esperem que minha vida gire em torno dos treinos', 'entender_rotina', undefined, 'o treino se encaixa na sua vida, nao o contrario'),
    ackOption('Que me ajudem a entender melhor o que esta acontecendo com meu treinamento', 'entender_treinamento', undefined, 'voce vai entender o porque de cada decisao do seu treinamento'),
    ackOption('Que estejam atentos a minha evolução, não só me entreguem uma sequência de treinos', 'atentos_evolucao', undefined, 'vamos acompanhar sua evolucao de perto, nao so empilhar treinos'),
  ] };

const interviewQuestions: InterviewQuestion[] = [
  // 21/12/2026: primeira pergunta da entrevista — de onde a pessoa veio. So' marketing (o treinador ve no aviso e no painel); NAO entra no contexto da IA
  // de prescricao (ver stripRoutineKeysFromAnswers). Os codigos estao em apps/api/src/me/student-intake-info.ts.
  { key: 'acquisition_source', module: 'Origem', prompt: 'Como você conheceu o Panzeri Run?', type: 'dropdown_single', help: 'Isso nos ajuda a saber onde estamos sendo encontrados. Não muda em nada o seu programa de treino.', options: [
    option('Indicação de alguém (amigo, aluno ou treinador)', 'indicacao'),
    option('Busca na App Store ou Google Play', 'busca_loja'),
    option('Pesquisa no Google', 'busca_google'),
    option('Instagram (conteúdo orgânico)', 'instagram_organico'),
    option('TikTok (conteúdo orgânico)', 'tiktok_organico'),
    option('YouTube (conteúdo orgânico)', 'youtube_organico'),
    option('Outra rede social (conteúdo orgânico)', 'outras_redes_organico'),
    option('Anúncio no Instagram ou Facebook', 'anuncio_instagram_facebook'),
    option('Anúncio no TikTok', 'anuncio_tiktok'),
    option('Anúncio no Google ou YouTube', 'anuncio_google_youtube'),
    option('Outro anúncio patrocinado', 'anuncio_outro'),
    option('Evento, prova ou assessoria esportiva', 'evento_assessoria'),
    option('Outro', 'outro'),
  ] },
  // Quem ja respondeu nas antigas 5 perguntas rapidas nao ve de novo (ver src/interviewSkip.ts). Sao as 5 perguntas
  // rapidas pre-pagamento (mesma chave 'objective', mesmo JSON de respostas — ver
  // quickIntakeQuestions). Quem veio do fluxo classico (legado, sem ter passado pelas perguntas
  // rapidas) continua vendo essa pergunta normalmente.
  { key: 'objective', module: 'Objetivo', prompt: 'Qual é seu principal objetivo?', type: 'dropdown_single', options: [
    option('Começar a correr', 'Comecar a correr'), option('Completar 5 km'), option('Melhorar meu tempo nos 5 km'), option('Completar 10 km'),
    option('Melhorar meu tempo nos 10 km'), option('Completar 21 km'), option('Melhorar meu tempo nos 21 km'),
    option('Completar 42 km'), option('Melhorar meu tempo nos 42 km'), option('Correr ultramaratona'),
  ] },
  { key: 'ultra_distance_km', module: 'Objetivo', prompt: 'Qual a distância da ultramaratona, em quilômetros?', type: 'wheel_number', wheelDigits: 3, wheelMin: 43, wheelMax: 999, wheelUnit: 'km', help: 'Escolha a distância da prova ou do desafio que você quer correr. Pode ser acima de 100 km.', condition: (a) => a.objective === 'Correr ultramaratona' },
  QUICK_BARRIER_QUESTION,
  QUICK_EXPECTATIONS_QUESTION,
  { key: 'running_experience', module: 'Experiencia com corrida', prompt: 'Qual opção melhor descreve sua experiência com corrida?', type: 'single', help: 'Preste atenção no tempo verbal: "corria" = você parou; "corro" = você ainda esta correndo hoje.', options: [
    option('Nunca tentei correr.'), option('Já tentei correr, mas nunca consegui manter uma rotina.', 'Ja tentei correr, mas nunca consegui manter uma rotina.'),
    option('Corria regularmente, mas parei há mais de 2 anos.', 'Corria regularmente, mas parei ha mais de 2 anos.'), option('Corria regularmente, mas parei entre 1 e 2 anos atras.'),
    option('Corria regularmente, mas parei entre 6 meses e 1 ano atras.'), option('Corria regularmente, mas parei há menos de 6 meses.', 'Corria regularmente, mas parei ha menos de 6 meses.'),
    option('Corro atualmente, comecei há menos de 3 meses.', 'currently_lt_3m'),
    option('Corro atualmente, comecei há menos de 6 meses.', 'currently_lt_6m'),
    option('Corro atualmente, comecei há menos de 1 ano.', 'currently_lt_1y'),
    option('Corro atualmente, comecei há mais de 1 ano.', 'currently_gt_1y'),
  ] },
  { key: 'longest_distance', module: 'Experiencia com corrida', prompt: 'Qual a maior distância que você corre atualmente sem precisar parar ou caminhar, somente correndo, nos últimos 6 meses?', type: 'wheel_number', wheelDigits: 3, wheelMin: 0, wheelMax: 300, wheelUnit: 'km', help: 'Não vale treino com corrida alternada com caminhada. Se você corre menos de 1km sem parar, escolha 0.', condition: (a) => isCurrentlyRunning(a) },
  { key: 'longest_distance_recent_count', module: 'Experiencia com corrida', prompt: 'Quantas vezes você correu essa distância nos últimos 6 meses?', type: 'wheel_number', wheelDigits: 3, wheelMin: 0, wheelMax: 200, wheelUnit: 'vezes', condition: (a) => isCurrentlyRunning(a) },
  { key: 'longest_distance_recent_time', module: 'Experiencia com corrida', prompt: 'Qual foi o seu tempo nessa distância?', type: 'wheel_duration_hms', help: 'Vamos calcular seu pace medio automaticamente com esse tempo, para ajudar (não definir sozinho) a escolher seus ritmos de treino.', condition: (a) => isCurrentlyRunning(a) },
  { key: 'second_longest_distance_recent', module: 'Experiencia com corrida', prompt: 'Qual a segunda maior distância que você corre atualmente sem precisar parar ou caminhar, somente correndo, nos últimos 6 meses?', type: 'wheel_number', optional: true, wheelDigits: 3, wheelMin: 0, wheelMax: 300, wheelUnit: 'km', help: 'Não vale treino com corrida alternada com caminhada. Se você corre menos de 1km sem parar, escolha 0.', condition: (a) => isCurrentlyRunning(a) },
  { key: 'second_longest_distance_recent_count', module: 'Experiencia com corrida', prompt: 'Quantas vezes você correu essa distância nos últimos 6 meses?', type: 'wheel_number', optional: true, wheelDigits: 3, wheelMin: 0, wheelMax: 200, wheelUnit: 'vezes', condition: (a) => isCurrentlyRunning(a) },
  { key: 'third_longest_distance_recent', module: 'Experiencia com corrida', prompt: 'Qual a terceira maior distância que você corre atualmente sem precisar parar ou caminhar, somente correndo, nos últimos 6 meses?', type: 'wheel_number', optional: true, wheelDigits: 3, wheelMin: 0, wheelMax: 300, wheelUnit: 'km', help: 'Não vale treino com corrida alternada com caminhada. Se você corre menos de 1km sem parar, escolha 0.', condition: (a) => isCurrentlyRunning(a) },
  { key: 'third_longest_distance_recent_count', module: 'Experiencia com corrida', prompt: 'Quantas vezes você correu essa distância nos últimos 6 meses?', type: 'wheel_number', optional: true, wheelDigits: 3, wheelMin: 0, wheelMax: 200, wheelUnit: 'vezes', condition: (a) => isCurrentlyRunning(a) },
  { key: 'weekly_running_km', module: 'Experiencia com corrida', prompt: 'Em média, somando todos os treinos de corrida da semana, quantos quilômetros você corre por semana atualmente?', type: 'wheel_number', wheelDigits: 3, wheelMin: 0, wheelMax: 300, wheelUnit: 'km', help: 'Soma aproximada de uma semana normal recente. Isso ajuda o treinador a calibrar o volume dos seus treinos. Se for menos de 1km, escolha 0.', condition: (a) => isCurrentlyRunning(a) },
  { key: 'best_comfortable_pace', module: 'Experiencia com corrida', prompt: 'Qual seu pace confortável atualmente?', type: 'wheel_pace', help: 'O ritmo que você consegue manter com folga, numa corrida leve.', condition: (a) => isCurrentlyRunning(a) },
  { key: 'recent_running_feeling', module: 'Experiencia com corrida', prompt: 'Como você se sentiu nessas corridas?', type: 'single', options: [option('Tranquila, consegui manter o ritmo com folga', 'tranquila'), option('Moderada, exigiu esforço mas terminei bem', 'moderada'), option('Difícil, precisei desacelerar ou parar algumas vezes', 'dificil'), option('Muito difícil, quase não consegui terminar', 'muito_dificil')], condition: (a) => isCurrentlyRunning(a) },
  { key: 'fitness_self_rating', module: 'Experiencia com corrida', prompt: 'Como você classificaria seu condicionamento para corrida hoje?', type: 'single', options: [option('Muito leve', 'muito_leve'), option('Leve', 'leve'), option('Moderado', 'moderado'), option('Forte', 'forte'), option('Muito forte', 'muito_forte')], condition: (a) => !isCurrentlyRunning(a) },
  { key: 'races_last_12_months', module: 'Experiencia com corrida', prompt: 'Nos últimos 6 meses, quantas provas você participou?', type: 'wheel_number', wheelDigits: 2, wheelMin: 0, wheelMax: 99, wheelUnit: 'provas', condition: (a) => isCurrentlyRunning(a) },
  { key: 'current_activities', module: 'Experiencia com corrida', prompt: 'Quais atividades físicas você pratica atualmente?', type: 'dropdown_multi', options: [...activityOptions, 'Nenhuma'].map((v) => option(v)) },
  { key: 'favorite_activities', module: 'Experiencia com corrida', prompt: 'Quais atividades físicas você mais gosta de praticar?', type: 'dropdown_multi', options: activityOptions.map((v) => option(v)) },
  { key: 'training_consistency', module: 'Experiencia com corrida', prompt: 'De modo geral (não só corrida), como costuma ser sua frequência nos treinos?', type: 'dropdown_single', options: ['Sempre comeco e abandono.', 'Costumo faltar bastante.', 'Oscilo durante o ano.', 'Sou relativamente consistente.', 'Raramente deixo de treinar.'].map((v) => option(v)) },
  { key: 'strength_experience', module: 'Treinamento de forca', prompt: 'Qual sua experiência com musculação?', type: 'dropdown_single', options: ['Nunca fiz.', 'Ja fiz poucas vezes.', 'Ja treinei no passado, mas parei.', 'Estou voltando agora.', 'Treino ha menos de 1 ano.', 'Treino entre 1 e 3 anos.', 'Treino ha mais de 3 anos.'].map((v) => option(v)) },
  { key: 'pushups', module: 'Treinamento de forca', prompt: 'Quantas flexoes de braco você consegue fazer continuamente?', type: 'wheel_number', wheelDigits: 3, wheelMin: 0, wheelMax: 500, wheelUnit: 'flexoes' },
  { key: 'squat_experience', module: 'Treinamento de forca', prompt: 'Em relação ao agachamento, qual opção melhor descreve você?', type: 'dropdown_single', options: ['Nunca fiz agachamento.', 'Faco apenas com o peso do corpo.', 'Faco com halteres leves.', 'Faco com barra e carga moderada.', 'Faco com cargas elevadas.', 'Nao sei responder.'].map((v) => option(v)) },
  { key: 'perceived_strength', module: 'Treinamento de forca', prompt: 'Como você considera sua força atualmente?', type: 'dropdown_single', options: ['Muito abaixo da media.', 'Abaixo da media.', 'Na media.', 'Acima da media.', 'Muito acima da media.', 'Nao sei responder.'].map((v) => option(v)) },
  { key: 'rating_intro', module: 'Autoavaliacao', prompt: 'Nas próximas perguntas, de uma nota de 1 a 10.\n\n1 representa uma condição muito ruim.\n10 representa uma condição excelente.', type: 'notice' },
  ...ratingPrompts.map(([key, prompt]) => ({ key, module: 'Autoavaliacao', prompt, type: 'scale' as const })),
  { key: 'current_pain', module: 'Saude', prompt: 'Você sente alguma dor atualmente?', type: 'dropdown_single', options: [option('Não', 'no'), option('Sim', 'yes')] },
  { key: 'pain_regions', module: 'Saude', prompt: 'Em quais regiões você sente dor? Pode marcar mais de uma.', type: 'multi', condition: (a) => a.current_pain === 'yes', options: [
    'Joelho direito', 'Joelho esquerdo', 'Tornozelo direito', 'Tornozelo esquerdo', 'Pe direito', 'Pe esquerdo',
    'Canela direita', 'Canela esquerda', 'Panturrilha direita', 'Panturrilha esquerda', 'Coxa direita', 'Coxa esquerda',
    'Quadril direito', 'Quadril esquerdo', 'Gluteo direito', 'Gluteo esquerdo', 'Lombar/coluna', 'Nao sei responder',
  ].map((v) => option(v)) },
  { key: 'pain_detail_knee', module: 'Saude', prompt: 'Sobre a dor no joelho: em qual parte especificamente?', type: 'multi', optional: true, condition: (a) => Array.isArray(a.pain_regions) && (a.pain_regions.includes('Joelho direito') || a.pain_regions.includes('Joelho esquerdo')), options: ['Lado externo', 'Lado interno', 'Abaixo da patela (tendao patelar)', 'Na frente da patela', 'Atras do joelho', 'Nao sei especificar'].map((v) => option(v)) },
  { key: 'pain_detail_ankle', module: 'Saude', prompt: 'Sobre a dor no tornozelo: em qual parte especificamente?', type: 'multi', optional: true, condition: (a) => Array.isArray(a.pain_regions) && (a.pain_regions.includes('Tornozelo direito') || a.pain_regions.includes('Tornozelo esquerdo')), options: ['Lado externo', 'Lado interno', 'Atras (tendao de Aquiles)', 'Na frente', 'Nao sei especificar'].map((v) => option(v)) },
  { key: 'pain_detail_foot', module: 'Saude', prompt: 'Sobre a dor no pe: em qual parte especificamente?', type: 'multi', optional: true, condition: (a) => Array.isArray(a.pain_regions) && (a.pain_regions.includes('Pe direito') || a.pain_regions.includes('Pe esquerdo')), options: ['Sola - meio do pe (arco)', 'Sola - perto do calcanhar', 'Lado externo do pe', 'Lado interno do pe', 'Dedos', 'Parte de cima do pe', 'Nao sei especificar'].map((v) => option(v)) },
  { key: 'pain_detail_shin', module: 'Saude', prompt: 'Sobre a dor na canela: em qual parte especificamente?', type: 'multi', optional: true, condition: (a) => Array.isArray(a.pain_regions) && (a.pain_regions.includes('Canela direita') || a.pain_regions.includes('Canela esquerda')), options: ['Parte interna da canela', 'Parte da frente da canela', 'Ao longo de toda a canela', 'Nao sei especificar'].map((v) => option(v)) },
  { key: 'pain_detail_calf', module: 'Saude', prompt: 'Sobre a dor na panturrilha: em qual parte especificamente?', type: 'multi', optional: true, condition: (a) => Array.isArray(a.pain_regions) && (a.pain_regions.includes('Panturrilha direita') || a.pain_regions.includes('Panturrilha esquerda')), options: ['Parte de cima', 'Parte de baixo (perto do tendao)', 'Lado interno', 'Lado externo', 'Nao sei especificar'].map((v) => option(v)) },
  { key: 'pain_detail_thigh', module: 'Saude', prompt: 'Sobre a dor na coxa: em qual parte especificamente?', type: 'multi', optional: true, condition: (a) => Array.isArray(a.pain_regions) && (a.pain_regions.includes('Coxa direita') || a.pain_regions.includes('Coxa esquerda')), options: ['Frente da coxa (quadriceps)', 'Atras da coxa (posterior)', 'Lado externo (banda iliotibial)', 'Lado interno (adutores)', 'Nao sei especificar'].map((v) => option(v)) },
  { key: 'pain_detail_hip', module: 'Saude', prompt: 'Sobre a dor no quadril: em qual parte especificamente?', type: 'multi', optional: true, condition: (a) => Array.isArray(a.pain_regions) && (a.pain_regions.includes('Quadril direito') || a.pain_regions.includes('Quadril esquerdo')), options: ['Lado externo do quadril', 'Virilha', 'Na frente do quadril', 'Nao sei especificar'].map((v) => option(v)) },
  { key: 'pain_detail_glute', module: 'Saude', prompt: 'Sobre a dor no gluteo: em qual parte especificamente?', type: 'multi', optional: true, condition: (a) => Array.isArray(a.pain_regions) && (a.pain_regions.includes('Gluteo direito') || a.pain_regions.includes('Gluteo esquerdo')), options: ['Fundo do gluteo', 'Lateral do gluteo', 'Perto do osso do quadril', 'Nao sei especificar'].map((v) => option(v)) },
  { key: 'pain_detail_lower_back', module: 'Saude', prompt: 'Sobre a dor lombar: em qual parte especificamente?', type: 'multi', optional: true, condition: (a) => Array.isArray(a.pain_regions) && a.pain_regions.includes('Lombar/coluna'), options: ['Lado direito', 'Lado esquerdo', 'Centro', 'Irradia para a perna', 'Nao sei especificar'].map((v) => option(v)) },
  { key: 'pain_other_location', module: 'Saude', prompt: 'Sente dor em algum outro local que não esta na lista acima?', type: 'text', optional: true, condition: (a) => a.current_pain === 'yes' },
  { key: 'diagnosed_running_conditions', module: 'Saude', prompt: 'Você já recebeu diagnóstico de alguma dessas condições comuns em corredores? Pode marcar mais de uma.', type: 'dropdown_multi', optional: true, options: [
    ...RUNNING_CONDITIONS_TRACKED.map(([, label]) => label),
    'Nenhuma', 'Nao sei responder',
  ].map((v) => option(v)) },
  ...RUNNING_CONDITIONS_TRACKED.map(([slug, label]) => ({
    key: `running_condition_status_${slug}`,
    module: 'Saude',
    prompt: `Sobre ${label.toLowerCase()}: voce esta com isso atualmente ou foi diagnosticado no passado e nao tem mais?`,
    type: 'dropdown_single' as const,
    options: [option('Tenho atualmente', 'current'), option('Tive no passado, não tenho mais', 'past')],
    condition: (a: InterviewAnswers) => Array.isArray(a.diagnosed_running_conditions) && a.diagnosed_running_conditions.includes(label),
  })),
  { key: 'diagnosed_running_conditions_other', module: 'Saude', prompt: 'Algum outro diagnóstico que não esta na lista acima?', type: 'text', optional: true },
  { key: 'important_injury', module: 'Saude', prompt: 'Você já teve alguma lesão importante?', type: 'dropdown_single', options: ['Nunca.', 'Sim, totalmente recuperado.', 'Sim, ainda tenho limitacoes.'].map((v) => option(v)) },
  { key: 'injury_time_since', module: 'Saude', prompt: 'Há quanto tempo foi essa lesão (ou desde quando você convive com essas limitações)?', type: 'dropdown_single', help: 'Isso ajuda o treinador a saber se a lesão ainda deve pesar na progressão dos treinos.', options: ['Menos de 3 meses.', 'De 3 a 6 meses.', 'De 6 meses a 1 ano.', 'Mais de 1 ano.'].map((v) => option(v)), condition: (a) => a.important_injury !== 'Nunca.' },
  { key: 'injury_description', module: 'Saude', prompt: 'Descreva brevemente a lesão e suas limitações (comentário opcional).', type: 'text', optional: true, condition: (a) => a.important_injury !== 'Nunca.' },
  { key: 'health_conditions', module: 'Saude', prompt: 'Você possui alguma destas condições?', type: 'multi', help: 'Você pode marcar mais de uma opção.', options: ['Hipertensao', 'Diabetes', 'Colesterol elevado', 'Obesidade', 'Asma', 'Problemas cardiacos', 'Artrose', 'Artrite', 'Hernia de disco', 'Nenhuma', 'Outra'].map((v) => option(v)) },
  { key: 'health_conditions_other', module: 'Saude', prompt: 'Qual outra condição?', type: 'text', optional: true, condition: (a) => Array.isArray(a.health_conditions) && a.health_conditions.includes('Outra') },
  ...HEALTH_CONDITIONS_TRACKED.map(([slug, label]) => ({
    key: `health_condition_status_${slug}`,
    module: 'Saude',
    prompt: `Sobre ${label.toLowerCase()}: voce esta com isso atualmente ou foi diagnosticado no passado e nao tem mais?`,
    type: 'dropdown_single' as const,
    options: [option('Tenho atualmente', 'current'), option('Tive no passado, não tenho mais', 'past')],
    condition: (a: InterviewAnswers) => Array.isArray(a.health_conditions) && a.health_conditions.includes(label),
  })),
  { key: 'continuous_medications', module: 'Saude', prompt: 'Faz uso continuo de medicamentos?', type: 'text', optional: true },
  { key: 'medical_recommendation', module: 'Saude', prompt: 'Existe alguma recomendação médica para seus treinos?', type: 'text', optional: true },
  { key: 'personal_height', module: 'Avaliacao fisica recente', prompt: 'Qual é sua altura em centímetros?', help: 'Digite sua altura em centímetros. Exemplo: 1,70 m é 170.', type: 'wheel_number', wheelDigits: 3, wheelMin: 90, wheelMax: 250, wheelUnit: 'cm' },
  { key: 'personal_weight', module: 'Avaliacao fisica recente', prompt: 'Qual é seu peso atual em quilogramas? Use virgula para decimais. Exemplo: 82,5.', type: 'number' },
  { key: 'body_fat_percentage', module: 'Avaliacao fisica recente', prompt: 'Percentual de gordura corporal (se souber)', type: 'number_or_unknown', optional: true },
  ...[
    // 12/12/2026: faixa propria por medida (antes todas exigiam no minimo 30 cm, e um braco fino nao passava).
    ['waist_circumference', 'Circunferencia da cintura', 40, 250], ['abdomen_circumference', 'Circunferencia do abdomen', 40, 250], ['hip_circumference', 'Circunferencia do quadril', 50, 250],
    ['arm_circumference', 'Circunferencia do braco', 10, 80], ['thigh_circumference', 'Circunferencia da coxa', 20, 130], ['calf_circumference', 'Circunferencia da panturrilha', 15, 80],
  ].map(([key, prompt, min, max]) => ({
    key: key as string,
    module: 'Avaliacao fisica recente',
    prompt: prompt as string,
    type: 'wheel_number' as const,
    wheelDigits: 3,
    wheelMin: min as number,
    wheelMax: max as number,
    wheelUnit: 'cm',
    optional: true,
    help: 'Use uma fita metrica, sem apertar a pele, mantendo-a paralela ao chao e sem prender a respiração. Registre em centímetros. Se preferir não medir agora, pode deixar em branco e continuar.',
  })),
  { key: 'sleep_hours', module: 'Habitos', prompt: 'Em média, quantas horas você dorme?', type: 'single', options: ['Menos de 5 horas', 'Entre 5 e 6 horas', 'Entre 6 e 7 horas', 'Entre 7 e 8 horas', 'Mais de 8 horas'].map((v) => option(v)) },
  { key: 'smoking', module: 'Habitos', prompt: 'Você fuma?', type: 'dropdown_single', options: [option('Não', 'Nao'), option('Sim')] },
  { key: 'alcohol_frequency', module: 'Habitos', prompt: 'Com que frequência você consome bebida alcoolica?', type: 'dropdown_single', options: ['Nunca', 'Raramente', 'Semanalmente', 'Algumas vezes por semana', 'Quase todos os dias'].map((v) => option(v)) },
  { key: 'work_routine', module: 'Habitos', prompt: 'Como é sua rotina de trabalho?', type: 'dropdown_single', options: ['Predominantemente sentado', 'Predominantemente em pe', 'Trabalho fisico moderado', 'Trabalho fisico intenso', 'Aposentado', 'Outro'].map((v) => option(v)) },
  { key: 'daily_steps', module: 'Habitos', prompt: 'Em média, quantos passos você da por dia?', type: 'dropdown_single', options: dailyStepsOptions },
  { key: 'personal_name', module: 'Dados pessoais', prompt: 'Qual é seu nome completo?', type: 'text' },
  { key: 'personal_nickname', module: 'Dados pessoais', prompt: 'Como você gostaria de ser chamado?', type: 'text', optional: true },
  { key: 'personal_phone', module: 'Dados pessoais', prompt: 'Qual é o seu WhatsApp (com DDD)?', type: 'phone', help: 'Usamos para avisos importantes sobre pagamento, treino e acompanhamento.' },
  { key: 'personal_birth_date', module: 'Dados pessoais', prompt: 'Qual é sua data de nascimento?', type: 'wheel_date' },
  { key: 'personal_sex', module: 'Dados pessoais', prompt: 'Como você prefere informar seu sexo?', type: 'single', options: [option('Feminino'), option('Masculino'), option('Prefiro não informar', 'Prefiro nao informar')] },
  // Ciclo menstrual (11/09) — condicional: so aparece para sexo=Feminino. Dados usados para
  // correlacao de aderencia/dor por fase no futuro. Nao fazem parte de nenhuma decisao de prescricao
  // direta; sao passados como contexto geral para o agente de treino.
  { key: 'menstrual_has_active_cycle', module: 'Ciclo menstrual', prompt: 'Você tem ciclo menstrual ativo?', type: 'single', optional: true,
    options: [option('Sim'), option('Não / menopausa', 'Nao / menopausa'), option('Prefiro não informar', 'Prefiro nao informar')],
    condition: (a: InterviewAnswers) => a.personal_sex === 'Feminino' },
  { key: 'menstrual_uses_contraceptive', module: 'Ciclo menstrual', prompt: 'Você usa anticoncepcional hormonal?', type: 'single', optional: true,
    options: [option('Sim'), option('Não', 'Nao'), option('Prefiro não informar', 'Prefiro nao informar')],
    condition: (a: InterviewAnswers) => a.personal_sex === 'Feminino' && a.menstrual_has_active_cycle === 'Sim' },
  { key: 'menstrual_contraceptive_type', module: 'Ciclo menstrual', prompt: 'Qual tipo de anticoncepcional você usa?', type: 'dropdown_single', optional: true,
    options: ['Pilula combinada', 'Pilula so de progestageno', 'DIU hormonal (Mirena/Kyleena)', 'DIU de cobre (nao hormonal)', 'Anel vaginal', 'Adesivo transdermico', 'Injecao mensal', 'Injecao trimestral', 'Implante subcutaneo', 'Outro'].map((v) => option(v)),
    condition: (a: InterviewAnswers) => a.personal_sex === 'Feminino' && a.menstrual_uses_contraceptive === 'Sim' },
  { key: 'menstrual_cycle_length', module: 'Ciclo menstrual', prompt: 'Quantos dias dura seu ciclo em média? (do 1o dia da menstruação até o próximo)', type: 'wheel_number', optional: true,
    wheelDigits: 2, wheelMin: 15, wheelMax: 90, wheelUnit: 'dias',
    condition: (a: InterviewAnswers) => a.personal_sex === 'Feminino' && a.menstrual_has_active_cycle === 'Sim' && a.menstrual_uses_contraceptive === 'Nao' },
  { key: 'menstrual_period_length', module: 'Ciclo menstrual', prompt: 'Quantos dias costuma durar sua menstruação?', type: 'wheel_number', optional: true,
    wheelDigits: 2, wheelMin: 1, wheelMax: 15, wheelUnit: 'dias',
    condition: (a: InterviewAnswers) => a.personal_sex === 'Feminino' && a.menstrual_has_active_cycle === 'Sim' && a.menstrual_uses_contraceptive === 'Nao' },
  { key: 'personal_cpf', module: 'Dados pessoais', prompt: 'Qual é o seu CPF?', type: 'cpf', help: 'Usamos para gerar a cobrança da assinatura com segurança.' },
  { key: 'personal_education', module: 'Dados pessoais', prompt: 'Qual é a sua escolaridade?', type: 'dropdown_single', options: ['Fundamental incompleto', 'Fundamental completo', 'Medio incompleto', 'Medio completo', 'Superior incompleto', 'Superior completo', 'Pos-graduacao', 'Mestrado', 'Doutorado', 'PhD'].map((v) => option(v)) },
  { key: 'personal_cep', module: 'Dados pessoais', prompt: 'Qual é o seu CEP?', type: 'cep', help: 'Vamos buscar automaticamente rua, bairro, cidade e estado a partir do seu CEP.' },
  { key: 'personal_address_number', module: 'Dados pessoais', prompt: 'Qual é o número da sua residência?', type: 'text', condition: (a) => Boolean(a.personal_address_city) },
  { key: 'personal_address_complement', module: 'Dados pessoais', prompt: 'Complemento (apartamento, bloco, casa, etc)', type: 'text', optional: true, condition: (a) => Boolean(a.personal_address_city) },
  { key: 'additional_info', module: 'Informacoes adicionais', prompt: 'Escreva no campo abaixo todas as informações sobre você que acredite ser relevante sabermos e que ainda não perguntamos nessa entrevista.', type: 'text', optional: true },
];

// (26/10/2026) A rotina NAO faz mais parte da entrevista: tem formulario, API e persistencia proprios (menu "Rotina de treinos", PUT /me/availability). A entrevista
// coleta so' informacoes sobre o aluno e termina sem depender de nenhuma resposta de rotina.
const mainInterviewQuestions: InterviewQuestion[] = interviewQuestions;

// 18/08 (Bloco 2 da reformulacao de onboarding) — as "5 perguntas rapidas" que agora rodam ANTES
// do pagamento, no lugar da entrevista completa (que passou a rodar so depois de pagar). Chave
// 'objective' e' DE PROPOSITO a mesma da entrevista completa (mainInterviewQuestions) — quando a
// entrevista completa rodar depois, ela pula essa pergunta porque a resposta ja esta no mesmo
// JSON de respostas (ver condition abaixo em mainInterviewQuestions... na pratica isso e' feito
// filtrando visibleQuestions por answers[key] === undefined, ver GuidedInterview).
const quickIntakeQuestions: InterviewQuestion[] = [
  { key: 'objective', module: 'Objetivo', prompt: 'Qual é seu principal objetivo?', type: 'single', options: [
    ackOption('Começar a correr', 'Comecar a correr', 'Otimo. Vamos fazer seu corpo se adaptar a corrida aos poucos, comecando exatamente de onde voce esta hoje.'),
    ackOption('Completar 5 km', 'Completar 5 km', 'Bom objetivo pra comecar com uma meta clara. Vamos construir sua base ate voce completar os 5 km com seguranca.'),
    ackOption('Melhorar meu tempo nos 5 km', 'Melhorar meu tempo nos 5 km', 'Entao ja temos uma referencia pra trabalhar em cima. Quero entender melhor seu momento atual pra sabermos quanto da pra evoluir.'),
    ackOption('Completar 10 km', 'Completar 10 km', '10 km pede uma base de resistencia bem construida. Vamos organizar isso em etapas.'),
    ackOption('Melhorar meu tempo nos 10 km', 'Melhorar meu tempo nos 10 km', 'Ja com experiencia na distancia, da pra trabalhar ritmo com mais precisao. Vamos ver de onde voce parte.'),
    ackOption('Completar 21 km', 'Completar 21 km', 'A meia maratona e um projeto que exige planejamento de verdade. Vamos construir esse caminho com organizacao.'),
    ackOption('Melhorar meu tempo nos 21 km', 'Melhorar meu tempo nos 21 km', 'Boa, ja tem historico na meia. Isso ajuda bastante a calibrar o treino certo pra melhorar seu tempo.'),
    ackOption('Completar 42 km', 'Completar 42 km', 'A maratona e um projeto marcante. Pra chegar bem aos 42 km, vamos construir isso com bastante cuidado e organizacao.'),
    ackOption('Melhorar meu tempo nos 42 km', 'Melhorar meu tempo nos 42 km', 'Ja correu uma maratona, isso e uma baita referencia. Vamos usar essa experiencia pra buscar seu proximo tempo.'),
    ackOption('Correr ultramaratona', 'Correr ultramaratona', 'Uma ultramaratona pede paciencia e muita construcao de base. Vamos planejar cada etapa com cuidado.'),
  ] },
  { key: 'ultra_distance_km', module: 'Objetivo', prompt: 'Qual a distância da ultramaratona, em quilômetros?', type: 'wheel_number', wheelDigits: 3, wheelMin: 43, wheelMax: 999, wheelUnit: 'km', help: 'Escolha a distância da prova ou do desafio que você quer correr. Pode ser acima de 100 km.', condition: (a) => a.objective === 'Correr ultramaratona' },
  { key: 'quick_current_stage', module: 'Estagio atual', prompt: 'E hoje, como esta sua relação com a corrida?', type: 'single', options: [
    ackOption('Ainda não consigo correr continuamente', 'nao_continuo', 'Entendi. Vamos trabalhar a adaptacao aos poucos, misturando caminhada e corrida ate seu corpo aguentar mais tempo seguido.'),
    ackOption('Estou comecando e alterno corrida e caminhada', 'comecando_alterno', 'Boa, esse e o processo certo pra quem esta comecando. Vamos aumentar o tempo de corrida continua de forma segura.'),
    ackOption('Já consigo correr alguns quilômetros', 'alguns_km', 'Otimo, ja tem uma base pra trabalhar em cima. Vamos ver como evoluir isso com consistencia.'),
    ackOption('Corro com frequência', 'frequencia', 'Legal, entao ja tem rotina formada. Isso ajuda bastante a calibrar o volume certo de treino.'),
    ackOption('Já treino para provas e busco performance', 'performance', 'Perfeito, entao ja sabe o que e treinar com proposito. Vamos afinar os detalhes pra voce chegar mais forte.'),
  ] },
  { key: 'quick_has_target_race', module: 'Prova alvo', prompt: 'Você já tem alguma prova como objetivo?', type: 'single', options: [
    ackOption('Sim', 'sim'),
    ackOption('Ainda não', 'nao', 'Sem problema. Nao precisamos de uma prova pra comecar. Podemos construir sua evolucao agora e escolher um desafio quando fizer sentido.'),
  ] },
  { key: 'quick_target_race_name', module: 'Prova alvo', prompt: 'Qual o nome da prova? (opcional)', type: 'text', optional: true, condition: (a) => a.quick_has_target_race === 'sim' },
  { key: 'quick_target_race_date', module: 'Prova alvo', prompt: 'Qual a data da prova?', type: 'date', optional: true, ack: 'Anotado. Agora ja temos um prazo concreto pra organizar sua preparacao.', condition: (a) => a.quick_has_target_race === 'sim' },
  QUICK_BARRIER_QUESTION,
  QUICK_EXPECTATIONS_QUESTION,
];

// 25/09/2026 (Passo 3 — correcao de comparabilidade longitudinal): a reavaliacao passou a
// REAPLICAR, com as MESMAS chaves/textos/escalas/opcoes da entrevista inicial, os construtos que a
// auditoria classificou como INVARIANTES ou ja comparaveis (17 ratings 1-10, objetivo, dor
// atual/regioes, km semanal, peso). Isso produz series longitudinais de verdade
// (INITIAL -> R1 -> R2 -> R3...) em vez de perguntas parecidas mas incomparaveis. As perguntas
// exclusivas da reavaliacao (percepcao de evolucao, satisfacao, mudanca de rotina, observacao
// livre) NAO medem o mesmo construto que os ratings — continuam existindo em paralelo, nunca no
// lugar deles (ver reassessment-trajectory.ts no backend).
//
// 'reassessment_goal_change'/'reassessment_goal_new'/'reassessment_new_pain'/
// 'reassessment_new_pain_detail'/'reassessment_weekly_km_now' (number livre) eram o instrumento
// ANTERIOR (v1, ate 25/09/2026) — removidos desta lista ativa, mas as respostas antigas continuam
// intactas no banco (legado, nunca reescrito nem migrado automaticamente).
const reassessmentQuestions: InterviewQuestion[] = [
  { key: 'objective_still_current', module: 'Objetivo', prompt: 'Seu objetivo principal continua sendo: {{objective}}?', type: 'single', options: [option('Sim, continuar com esse objetivo.', 'yes'), option('Não, quero alterar meu objetivo.', 'no')] },
  { key: 'objective', module: 'Objetivo', prompt: 'Qual é o seu novo objetivo principal?', type: 'dropdown_single', condition: (a) => a.objective_still_current === 'no', options: [
    option('Começar a correr', 'Comecar a correr'), option('Completar 5 km'), option('Melhorar meu tempo nos 5 km'), option('Completar 10 km'),
    option('Melhorar meu tempo nos 10 km'), option('Completar 21 km'), option('Melhorar meu tempo nos 21 km'),
    option('Completar 42 km'), option('Melhorar meu tempo nos 42 km'), option('Correr ultramaratona'),
  ] },
  { key: 'ultra_distance_km', module: 'Objetivo', prompt: 'Qual a distância da ultramaratona, em quilômetros?', type: 'wheel_number', wheelDigits: 3, wheelMin: 43, wheelMax: 999, wheelUnit: 'km', help: 'Escolha a distância da prova ou do desafio que você quer correr. Pode ser acima de 100 km.', condition: (a) => a.objective_still_current === 'no' && a.objective === 'Correr ultramaratona' },
  { key: 'weekly_running_km', module: 'Rotina', prompt: 'Em média, somando todos os treinos de corrida da semana, quantos quilômetros você corre por semana atualmente?', type: 'wheel_number', wheelDigits: 3, wheelMin: 0, wheelMax: 300, wheelUnit: 'km', help: 'Soma aproximada de uma semana normal recente. Se for menos de 1km, escolha 0.' },
  { key: 'reassessment_routine_change', module: 'Rotina', prompt: 'Sua rotina (trabalho, tempo disponível, dias livres) mudou desde a última avaliação?', type: 'single', options: [option('Não mudou', 'no'), option('Mudou um pouco', 'a_little'), option('Mudou bastante', 'a_lot')] },
  { key: 'rating_intro', module: 'Autoavaliacao', prompt: 'Nas próximas perguntas, de uma nota de 1 a 10.\n\n1 representa uma condição muito ruim.\n10 representa uma condição excelente.', type: 'notice' },
  ...ratingPrompts.map(([key, prompt]) => ({ key, module: 'Autoavaliacao', prompt, type: 'scale' as const })),
  { key: 'current_pain', module: 'Saude', prompt: 'Você sente alguma dor atualmente?', type: 'dropdown_single', options: [option('Não', 'no'), option('Sim', 'yes')] },
  { key: 'pain_regions', module: 'Saude', prompt: 'Em quais regiões você sente dor? Pode marcar mais de uma.', type: 'multi', condition: (a) => a.current_pain === 'yes', options: [
    'Joelho direito', 'Joelho esquerdo', 'Tornozelo direito', 'Tornozelo esquerdo', 'Pe direito', 'Pe esquerdo',
    'Canela direita', 'Canela esquerda', 'Panturrilha direita', 'Panturrilha esquerda', 'Coxa direita', 'Coxa esquerda',
    'Quadril direito', 'Quadril esquerdo', 'Gluteo direito', 'Gluteo esquerdo', 'Lombar/coluna', 'Nao sei responder',
  ].map((v) => option(v)) },
  { key: 'pain_detail_knee', module: 'Saude', prompt: 'Sobre a dor no joelho: em qual parte especificamente?', type: 'multi', optional: true, condition: (a) => Array.isArray(a.pain_regions) && (a.pain_regions.includes('Joelho direito') || a.pain_regions.includes('Joelho esquerdo')), options: ['Lado externo', 'Lado interno', 'Abaixo da patela (tendao patelar)', 'Na frente da patela', 'Atras do joelho', 'Nao sei especificar'].map((v) => option(v)) },
  { key: 'pain_detail_ankle', module: 'Saude', prompt: 'Sobre a dor no tornozelo: em qual parte especificamente?', type: 'multi', optional: true, condition: (a) => Array.isArray(a.pain_regions) && (a.pain_regions.includes('Tornozelo direito') || a.pain_regions.includes('Tornozelo esquerdo')), options: ['Lado externo', 'Lado interno', 'Atras (tendao de Aquiles)', 'Na frente', 'Nao sei especificar'].map((v) => option(v)) },
  { key: 'pain_detail_foot', module: 'Saude', prompt: 'Sobre a dor no pe: em qual parte especificamente?', type: 'multi', optional: true, condition: (a) => Array.isArray(a.pain_regions) && (a.pain_regions.includes('Pe direito') || a.pain_regions.includes('Pe esquerdo')), options: ['Sola - meio do pe (arco)', 'Sola - perto do calcanhar', 'Lado externo do pe', 'Lado interno do pe', 'Dedos', 'Parte de cima do pe', 'Nao sei especificar'].map((v) => option(v)) },
  { key: 'pain_detail_shin', module: 'Saude', prompt: 'Sobre a dor na canela: em qual parte especificamente?', type: 'multi', optional: true, condition: (a) => Array.isArray(a.pain_regions) && (a.pain_regions.includes('Canela direita') || a.pain_regions.includes('Canela esquerda')), options: ['Parte interna da canela', 'Parte da frente da canela', 'Ao longo de toda a canela', 'Nao sei especificar'].map((v) => option(v)) },
  { key: 'pain_detail_calf', module: 'Saude', prompt: 'Sobre a dor na panturrilha: em qual parte especificamente?', type: 'multi', optional: true, condition: (a) => Array.isArray(a.pain_regions) && (a.pain_regions.includes('Panturrilha direita') || a.pain_regions.includes('Panturrilha esquerda')), options: ['Parte de cima', 'Parte de baixo (perto do tendao)', 'Lado interno', 'Lado externo', 'Nao sei especificar'].map((v) => option(v)) },
  { key: 'pain_detail_thigh', module: 'Saude', prompt: 'Sobre a dor na coxa: em qual parte especificamente?', type: 'multi', optional: true, condition: (a) => Array.isArray(a.pain_regions) && (a.pain_regions.includes('Coxa direita') || a.pain_regions.includes('Coxa esquerda')), options: ['Frente da coxa (quadriceps)', 'Atras da coxa (posterior)', 'Lado externo (banda iliotibial)', 'Lado interno (adutores)', 'Nao sei especificar'].map((v) => option(v)) },
  { key: 'pain_detail_hip', module: 'Saude', prompt: 'Sobre a dor no quadril: em qual parte especificamente?', type: 'multi', optional: true, condition: (a) => Array.isArray(a.pain_regions) && (a.pain_regions.includes('Quadril direito') || a.pain_regions.includes('Quadril esquerdo')), options: ['Lado externo do quadril', 'Virilha', 'Na frente do quadril', 'Nao sei especificar'].map((v) => option(v)) },
  { key: 'pain_detail_glute', module: 'Saude', prompt: 'Sobre a dor no gluteo: em qual parte especificamente?', type: 'multi', optional: true, condition: (a) => Array.isArray(a.pain_regions) && (a.pain_regions.includes('Gluteo direito') || a.pain_regions.includes('Gluteo esquerdo')), options: ['Fundo do gluteo', 'Lateral do gluteo', 'Perto do osso do quadril', 'Nao sei especificar'].map((v) => option(v)) },
  { key: 'pain_detail_lower_back', module: 'Saude', prompt: 'Sobre a dor lombar: em qual parte especificamente?', type: 'multi', optional: true, condition: (a) => Array.isArray(a.pain_regions) && a.pain_regions.includes('Lombar/coluna'), options: ['Lado direito', 'Lado esquerdo', 'Centro', 'Irradia para a perna', 'Nao sei especificar'].map((v) => option(v)) },
  { key: 'pain_other_location', module: 'Saude', prompt: 'Sente dor em algum outro local que não esta na lista acima?', type: 'text', optional: true, condition: (a) => a.current_pain === 'yes' },
  { key: 'reassessment_weight', module: 'Avaliacao fisica', prompt: 'Qual é o seu peso atual em quilogramas? Use virgula para decimais. Exemplo: 82,5.', type: 'number', optional: true },
  { key: 'reassessment_perceived_evolution', module: 'Reavaliacao', prompt: 'Comparando com a última avaliação, como você sente sua evolução na corrida?', type: 'single', options: [option('Piorou', 'piorou'), option('Continua igual', 'igual'), option('Melhorou um pouco', 'melhorou_pouco'), option('Melhorou bastante', 'melhorou_muito')] },
  { key: 'reassessment_satisfaction', module: 'Reavaliacao', prompt: 'Como você avalia sua satisfação com os treinos neste período?', type: 'single', options: [option('Muito insatisfeito', 'muito_insatisfeito'), option('Insatisfeito', 'insatisfeito'), option('Neutro', 'neutro'), option('Satisfeito', 'satisfeito'), option('Muito satisfeito', 'muito_satisfeito')] },
  { key: 'reassessment_notes', module: 'Reavaliacao', prompt: 'Quer contar mais alguma coisa para o seu treinador?', type: 'text', optional: true },
];

function AppInner() {
  const [appScrollLocked, setAppScrollLockedState] = useState(false);
  useEffect(() => subscribeAppScrollLocked(setAppScrollLockedState), []);
  const [screen, setScreen] = useState<Screen>('login');
  const [isRestoringSession, setIsRestoringSession] = useState(true);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedExerciseResponsibility, setAcceptedExerciseResponsibility] = useState(false);
  const [exerciseResponsibilityRequired, setExerciseResponsibilityRequired] = useState(false);
  // 08/11/2026: navegacao com historico (voltar do Android, voltar do navegador/PWA e botao Voltar na tela). Ver src/useTabHistory.ts.
  const menuOpenRef = useRef(false);
  const closeMenuRef = useRef<() => void>(() => {});
  const { tab: activeTab, setTab: setActiveTab, goBack: goBackTab, canGoBack } = useTabHistory<Tab>('home', {
    root: 'home',
    locked: LOCKED_BACK_TABS,
    enabled: screen === 'app',
    beforeBack: () => { if (menuOpenRef.current) { closeMenuRef.current(); return true; } return false; },
  });
  // 04/11/2026: quando o relato de dor e' aberto de dentro do feedback do treino, a tela oferece "Voltar ao feedback" e volta sozinha ao enviar.
  const [painReportFromFeedback, setPainReportFromFeedback] = useState(false);
  // Fabricante que o hub de Dispositivos abre de cara (ex.: o convite da Zepp na tela de Treinos); undefined = lista normal.
  const [devicesProvider, setDevicesProvider] = useState<string | undefined>(undefined);
  useEffect(() => { if (activeTab !== 'devices') setDevicesProvider(undefined); }, [activeTab]); // sair do hub zera o atalho
  // 17/10/2026 (Apple 1.4.1): temas que a tela de fontes cientificas deve destacar ao abrir por link contextual (vazio = todos).
  const [sourcesThemeIds, setSourcesThemeIds] = useState<string[]>([]);
  useEffect(() => {
    registerSourcesOpener((themeIds) => { setSourcesThemeIds(themeIds); setActiveTab('fontes'); });
    return () => registerSourcesOpener(null);
  }, []);
  // 03/10/2026 — deep link de notificacao pra um objeto especifico da aba Treinos (sessao ou atividade).
  const [weekDeepLink, setWeekDeepLink] = useState<WeekDeepLink | null>(null);
  // Iniciar treino (21/11/2026): treino da semana a gravar (null = treino livre). A tela cuida do GPS, das etapas e do envio.
  const [runSession, setRunSession] = useState<RunSessionInput>(null);
  const safeAreaInsets = useSafeAreaInsets();
  // weekTabOffset: quando o calendario historico navega para uma semana especifica,
  // este valor e' passado como initialWeekOffset para o componente Week ao montar.
  const [weekTabOffset, setWeekTabOffset] = useState(0);
  // Melhores marcas: atividade do relogio aberta no "Treino completo" (09/11/2026).
  const [marksActivityId, setMarksActivityId] = useState<string | null>(null);
  const [feelingDomain, setFeelingDomain] = useState<FeelingDomain>('sleep');
  const [evolutionArea, setEvolutionArea] = useState<EvolutionAreaId | 'marks' | undefined>(undefined);
  // Sair da Evolução apaga a área escolhida: voltar pelo menu abre a grade, não a última área.
  useEffect(() => { if (activeTab !== 'progress') setEvolutionArea(undefined); }, [activeTab]);
  const [menuOpen, setMenuOpen] = useState(false);
  // Atalho "Suas zonas de treino" da tela inicial: abre os testes fisicos direto nas zonas.
  const [openZones, setOpenZones] = useState(false);
  menuOpenRef.current = menuOpen;
  closeMenuRef.current = () => setMenuOpen(false);
  const [restartInterviewFromStart, setRestartInterviewFromStart] = useState(false);
  // 09/09: modulo selecionado para correcao granular — quando nao-nulo, a aba fixAnswers mostra
  // o GuidedInterview filtrado para esse modulo em vez do menu de modulos.
  const [fixAnswersModule, setFixAnswersModule] = useState<string | null>(null);
  const [completedToday, setCompletedToday] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [userName, setUserName] = useState('');
  const [accessToken, setAccessToken] = useState('');
  // Foto de perfil (21/10/2026): uma so', do servidor; cabecalho e Perfil leem este mesmo estado.
  const { uri: profilePhotoUri, setUri: setProfilePhotoUri } = useProfilePhoto(API_URL, accessToken);
  const [refreshToken, setRefreshToken] = useState('');
  const [anamneseRoutine, setAnamneseRoutine] = useState<RoutineDay[]>(cloneRoutine(defaultRoutineDays));
  const [savedMe, setSavedMe] = useState<MeResponse | null>(null);
  // Provas alvo do cartao do topo (18/12/2026): recarrega ao trocar de aba, para refletir o que o aluno acabou de cadastrar.
  const [headerRaces, setHeaderRaces] = useState<HeaderRaceInput[]>([]);
  useEffect(() => {
    if (screen !== 'app' || !accessToken) return;
    let cancelled = false;
    fetch(`${API_URL}/me/target-races`, { headers: { Authorization: `Bearer ${accessToken}` } })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => { if (!cancelled && Array.isArray(data)) setHeaderRaces(data as HeaderRaceInput[]); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [screen, accessToken, activeTab]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  // 09/09: controla se a aba 'routine' mostra a visão geral (false) ou a entrevista de configuração (true)
  const [routineSetupMode, setRoutineSetupMode] = useState(false);

  // Rotina cadastrada = o servidor diz que sim (uma semana inteira de pausa TAMBEM e' uma rotina cadastrada). So' cai no formato antigo se a API ainda nao devolve o estado.
  const routineConfigured = savedMe?.routine ? savedMe.routine.configured : (savedMe?.availability ?? savedMe?.weeklyAvailability ?? []).length > 0;

  // A tela Semana usa anamneseRoutine (carregado uma vez por sessao) como estado inicial da
  // rotina. Se a entrevista/reavaliacao for concluida no meio da sessao e essa copia local nao
  // for atualizada, a proxima vez que a aba Semana ou Perfil salvar a rotina, ela reenvia os
  // dados antigos e apaga silenciosamente a disponibilidade recem-informada na entrevista.
  async function refreshRoutineFromServer() {
    const me = await loadSavedMe(accessToken);
    if (!me) return;
    setSavedMe(me);
    const savedRoutine = routineFromSavedAvailability(me.availability ?? me.weeklyAvailability ?? []);
    if (savedRoutine.length) setAnamneseRoutine(savedRoutine);
  }

  useEffect(() => {
    registerWebApp();
    // Adota a jornada que veio da Landing (journey_id na URL) ja no boot — antes de qualquer evento.
    void getJourneyId();
    // Captura UTMs/referrer da URL a cada carregamento — idempotente via AsyncStorage first-touch.
    // Chamada FORA do guard de sessao: se o mesmo tab receber UTMs numa navegacao subsequente
    // antes do cadastro, a captura ainda acontece (desde que AsyncStorage nao tenha valor anterior).
    captureAndStoreAttribution().catch(() => undefined);
    // Rastreamento de funil: registra abertura do app uma unica vez por sessao de navegador.
    // sessionStorage garante que recargas na mesma aba nao geram duplicatas.
    const alreadyTracked = typeof sessionStorage !== 'undefined' && sessionStorage.getItem('funnel_app_opened');
    if (!alreadyTracked) {
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem('funnel_app_opened', '1');
      // Inclui atribuicao capturada na metadata do app_opened — sessionId vincula o FunnelEvent
      // ao User.acquisitionAttribution que sera gravado no cadastro.
      getStoredAttribution().then((attr) => {
        if (attr) {
          getFunnelSessionId().then((sid) => {
            trackFunnel('app_opened', { metadata: { ...attr, sessionId: sid } });
          }).catch(() => trackFunnel('app_opened'));
        } else {
          trackFunnel('app_opened');
        }
      }).catch(() => trackFunnel('app_opened'));
    }
  }, []);

  useEffect(() => {
    if (accessToken) void registerPushTokenIfNeeded(accessToken);
  }, [accessToken]);

  // 25/09/2026 (evolução do acompanhamento menstrual, seções 24-26) — gap real encontrado: o
  // campo `action` de uma notificação sempre existiu, mas nada escutava o toque na notificação
  // pra navegar. Arquitetura reutilizável (mapa action -> aba), não uma solução só pro ciclo —
  // qualquer notificação futura com `action` reconhecido aqui passa a navegar direto, sem passar
  // pela home. `data.action` vem no payload do Expo Push (ver NotificationsService.notifyUser).
  // 26/12/2026 (ordem de Elton): toda notificacao leva a algum lugar. Acao conhecida abre a tela dela; acao ausente ou desconhecida abre a aba Avisos (onde o texto esta). A mesma funcao
  // atende o toque com o app aberto/em segundo plano (listener) e o toque que ABRE o app fechado (ultima resposta lida na inicializacao). Cada toque so' e' tratado uma vez.
  useEffect(() => {
    if (Platform.OS === 'web') return; // web usa o sino in-app, nao push nativo
    const handled = new Set<string>();
    const handle = (response: Notifications.NotificationResponse | null) => {
      if (!response) return;
      const key = `${response.notification.request.identifier}|${response.actionIdentifier}`;
      if (handled.has(key)) return;
      handled.add(key);
      const action = response.notification.request.content.data?.action;
      if (action === 'open_ciclo') setActiveTab('ciclo');
      else if (action === 'billing_regularize' || action === 'billing_view' || action === 'billing_reactivate') setActiveTab('billing');
      else if (action === 'reassessment_open') setActiveTab('reassessment');
      // 03/10/2026 — sincronizacao automatica: cada acao carrega a identidade do objeto (sessao ou
      // atividade) e a aba Treinos o abre/destaca. Sem id (training_view) so' troca de aba.
      else if (typeof action === 'string' && (action.startsWith('training_') || /^(alternative_feedback|activity_resolve):/.test(action))) {
        const match = /^(training_feedback|alternative_feedback|activity_resolve):(.+)$/.exec(action);
        if (match) {
          const kind = match[1] === 'training_feedback' ? 'session' : match[1] === 'alternative_feedback' ? 'alternative' : 'pending';
          setWeekDeepLink({ kind, id: match[2] });
        }
        setActiveTab('week');
      } else setActiveTab('notifications');
    };
    const subscription = Notifications.addNotificationResponseReceivedListener(handle);
    void Notifications.getLastNotificationResponseAsync().then((last) => { handle(last); if (last) Notifications.clearLastNotificationResponse(); }).catch(() => undefined);
    return () => subscription.remove();
  }, []);

  // Vincula a jornada anonima deste dispositivo a pessoa autenticada (cadastro, login ou sessao
  // restaurada). O servidor e' idempotente por (userId, journeyId) — a 1a associacao preserva o
  // instante real e nada do historico anonimo anterior e' reescrito.
  useEffect(() => {
    if (!accessToken) return;
    const via = journeyLinkVia;
    journeyLinkVia = 'login';
    void linkJourneyToUser(accessToken, via);
  }, [accessToken]);
  // Health Connect (Android): sincroniza ao abrir o app, so' se o aluno ja' autorizou e respeitando o intervalo minimo. No-op fora do Android.
  useHealthConnectAutoSync(accessToken, API_URL);

  // 09/09: reseta o modulo de correcao sempre que o usuario navegar para fora de fixAnswers
  useEffect(() => {
    if (activeTab !== 'fixAnswers') setFixAnswersModule(null);
  }, [activeTab]);

  // 09/09: reseta routineSetupMode ao sair da aba routine — evita que o usuario fique
  // preso na entrevista ao trocar de aba e voltar depois.
  useEffect(() => {
    if (activeTab !== 'routine') setRoutineSetupMode(false);
  }, [activeTab]);

  useEffect(() => {
    // 28/08: rede de seguranca — sem esse .catch(), um erro nao previsto em qualquer ponto dessa
    // cadeia (aconteceu de verdade com window.location no app nativo) prendia o app pra sempre na
    // tela de carregamento, porque setIsRestoringSession(false) nunca era chamado. Agora, mesmo
    // que algo inesperado quebre aqui, o app sempre chega na tela de login em vez de travar.
    exchangeLoginLinkIfPresent()
      .then((linkSession) => {
        if (linkSession) {
          applyAuthSession(linkSession);
          setIsRestoringSession(false);
          return;
        }
        return restoreAuthSession()
          .then((session) => {
            if (session) {
              applyAuthSession(session);
            }
            setIsRestoringSession(false);
          })
          .catch(() => setIsRestoringSession(false));
      })
      .catch(() => setIsRestoringSession(false));
  }, []);

  useEffect(() => {
    if (!refreshToken) {
      return;
    }

    const timer = setInterval(() => {
      // 28/08: mesma trava de restoreAuthSession — so' gasta o unico refresh token valido se o
      // accessToken atual realmente estiver perto de vencer. Sem isso, esse timer sozinho ja
      // rotacionava o refresh token a cada 12 minutos com o app so' aberto, mesmo o access token
      // (valido por 12h) nem perto de precisar.
      if (accessToken && isAccessTokenStillValid(accessToken)) return;
      refreshAuthSession(refreshToken, { email: userEmail, name: userName, accessToken, refreshToken }).then((session) => {
        if (session) {
          applyAuthSession(session);
        }
      });
    }, 12 * 60 * 1000);

    return () => clearInterval(timer);
  }, [refreshToken, userEmail, userName]);

  // 22/10/2026: a tarefa em segundo plano do Health Connect pode renovar a sessao (e grava a nova em AsyncStorage). Ao voltar para o primeiro plano o app
  // RELE a sessao gravada: sem isso ele manteria o refresh token antigo ja' trocado e acabaria deslogado.
  useEffect(() => {
    if (!refreshToken) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      AsyncStorage.getItem(AUTH_SESSION_KEY).then((raw) => {
        if (!raw) return;
        const stored = JSON.parse(raw) as Partial<AuthSession>;
        if (stored.refreshToken && stored.accessToken && stored.refreshToken !== refreshToken) {
          setAccessToken(stored.accessToken);
          setRefreshToken(stored.refreshToken);
        }
      }).catch(() => undefined);
    });
    return () => subscription.remove();
  }, [refreshToken]);

  function applyAuthSession(session: AuthSession) {
    setUserEmail(session.email);
    setUserName(session.name);
    setAccessToken(session.accessToken);
    setRefreshToken(session.refreshToken);
    setActiveTab('home');
    setScreen('app');
    void AsyncStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
    void configureRevenueCatIfNeeded(getUserIdFromAccessToken(session.accessToken));
  }

  function logout() {
    setAccessToken('');
    setRefreshToken('');
    setUserEmail('');
    setUserName('');
    setExerciseResponsibilityRequired(false);
    setMenuOpen(false);
    setScreen('login');
    void AsyncStorage.removeItem(AUTH_SESSION_KEY);
    void disableBackgroundSync(); // sair da conta encerra a leitura em segundo plano deste aparelho
    void logOutRevenueCatIfNeeded();
  }

  // 18/10/2026: assinatura da loja reconciliada com o servidor ao abrir o app e ao voltar ao primeiro plano (o webhook sozinho pode falhar/atrasar e deixar
  // uma assinatura vencida como ativa). Controle de frequencia: no maximo 1 consulta a cada 5 minutos por sessao; falha de rede nao altera nada.
  const lastStoreSyncAtRef = useRef(0);
  useEffect(() => {
    if (!accessToken || !isNativeStorePurchaseAvailable()) return;
    const syncIfDue = () => {
      const now = Date.now();
      if (now - lastStoreSyncAtRef.current < 5 * 60 * 1000) return;
      lastStoreSyncAtRef.current = now;
      void syncStoreAccess(accessToken, true);
    };
    syncIfDue();
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') syncIfDue(); });
    return () => subscription.remove();
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken) {
      return;
    }

    Promise.all([loadSavedMe(accessToken), loadInterviewState(`${API_URL}/me/onboarding`, accessToken)]).then(([me, interview]) => {
      if (me) {
        setSavedMe(me);
        setExerciseResponsibilityRequired(!me.acceptedExerciseResponsibilityAt);
        if (me.name) {
          setUserName(me.name);
        }
        if (me.email) {
          setUserEmail(me.email);
        }
        const savedRoutine = routineFromSavedAvailability(me.availability ?? me.weeklyAvailability ?? []);
        if (savedRoutine.length) {
          setAnamneseRoutine(savedRoutine);
        }
      }

      // 18/08 (Bloco 2 de onboarding): quem ja pagou continua no fluxo classico (falta so a
      // entrevista completa, se ainda nao fez). Quem ainda nao pagou passa pelas 5 perguntas
      // rapidas primeiro, depois vai pra tela de pagamento — a entrevista completa so aparece
      // depois de pagar. "paid" cobre tambem quem esta em atraso/grace (ja foi aluna de verdade
      // alguma vez); so quem nunca pagou (subscriptionStatus 'pending') e' tratado como novo.
      //
      // 21/08, incidente real (aluna Lucelane): conta antiga, com rotina e plano ativo de verdade
      // rodando ha tempos, mas com `completedAt` vazio no banco (provavelmente criada antes desse
      // campo existir, ou direto pelo painel). O redirecionamento forcado pra tela de entrevista
      // bloqueou o app dela sem motivo real. Correcao: so forca a entrevista se, ALEM de
      // completedAt vazio, a aluna tambem nunca configurou rotina nenhuma (`availability` vazio) —
      // ja ter rotina real e' sinal forte de que essa aluna ja foi onboarded de verdade, mesmo que
      // aquele campo administrativo nunca tenha sido marcado.
      // (26/10/2026) "Rotina cadastrada" vem do SERVIDOR (uma semana toda de pausa tambem conta). So' cai no formato antigo se a API ainda nao devolve o estado.
      const hasRoutineConfigured = me?.routine ? me.routine.configured : Boolean((me?.availability?.length ?? 0) > 0 || (me?.weeklyAvailability?.length ?? 0) > 0);
      const paid = me?.subscriptionStatus !== undefined && me.subscriptionStatus !== 'pending';
      if (paid) {
        if (interview && !interview.completedAt && !hasRoutineConfigured) setActiveTab('interview');
        // Entrevista concluida e rotina ainda nao cadastrada: o aluno e levado ao formulario proprio da rotina (nunca se recupera nada da entrevista).
        else if (interview?.completedAt && !hasRoutineConfigured) setActiveTab('routine');
      } else if (interview && !interview.quickIntakeCompletedAt) {
        setActiveTab('quickIntake');
      } else if (interview?.quickIntakeCompletedAt) {
        // 01/09: faltava esse terceiro caso — quem ja terminou as 5 perguntas rapidas mas nunca
        // pagou (prospecto "quente" dos e-mails de aquecimento, ver ProspectNurtureService) caia
        // na aba padrao "Semana" (sem plano nenhum pra mostrar) em vez de ir direto pra tela de
        // pagamento, mesmo o e-mail dizendo "falta so confirmar o pagamento". Agora manda direto
        // pra aba de assinatura nesse caso, igual o proprio fluxo de quickIntake ja faz ao terminar
        // (onComplete/onLater de QuickIntake tambem levam pra 'billing'). So' quando quickIntake
        // ja foi de fato concluido — se `interview` ainda nem existir (conta genuinamente nova sem
        // nenhuma resposta salva), fica no padrao 'week', que ja redireciona por outro caminho.
        setActiveTab('billing');
      }
    });
    Promise.all([loadNotifications(accessToken), loadDismissedNotifications()]).then(([items, dismissed]) => {
      // 30/08: tambem filtra por `read` (nao so' pelo cache local de dispensados, que reseta todo
      // dia) — achado por auto-revisao ao mover os avisos pra tela/badge propria: sem isso, um
      // aviso dispensado ontem (ja marcado como lido no servidor) reaparecia hoje e inflava o
      // numero do menu com coisa que o aluno ja tinha visto e resolvido.
      setNotifications(items.filter((item) => !item.read && !dismissed.includes(item.id)));
    });
  }, [accessToken]);

  async function dismissNotification(id: string) {
    setNotifications((items) => items.filter((item) => item.id !== id));
    const dismissed = await loadDismissedNotifications();
    await AsyncStorage.setItem(DISMISSED_NOTIFICATIONS_KEY, JSON.stringify({ date: localDateKey(), ids: Array.from(new Set([...dismissed, id])) }));
  }

  // Excluir varios avisos de uma vez (caixinhas, "Excluir todos"). Mesmo efeito de arrastar um por um:
  // some da lista na hora, fica escondido pelo cache do dia e e' marcado como lido no servidor.
  async function dismissNotifications(ids: string[]) {
    if (!ids.length) return;
    const idSet = new Set(ids);
    setNotifications((items) => items.filter((item) => !idSet.has(item.id)));
    const dismissed = await loadDismissedNotifications();
    await AsyncStorage.setItem(DISMISSED_NOTIFICATIONS_KEY, JSON.stringify({ date: localDateKey(), ids: Array.from(new Set([...dismissed, ...ids])) }));
    await Promise.allSettled(ids.map((id) => fetch(`${API_URL}/notifications/${id}/read`, { method: 'PATCH', headers: { Authorization: `Bearer ${accessToken}` } })));
  }

  if (isRestoringSession) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingState}>
          <Text style={styles.sectionLabel}>Panzeri Run</Text>
          <Text style={styles.statusMessage}>Abrindo aplicativo...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <BodySexContext.Provider value={bodySexOf(savedMe?.sex)}>
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      {screen === 'login' && (
        <Login
          acceptedTerms={acceptedTerms}
          onTermsChange={setAcceptedTerms}
          acceptedExerciseResponsibility={acceptedExerciseResponsibility}
          onExerciseResponsibilityChange={setAcceptedExerciseResponsibility}
          onEnter={applyAuthSession}
        />
      )}
      {screen === 'app' && (
        <View style={styles.appShell}>
          <AppHeader userEmail={userEmail} userName={userName} photoUri={profilePhotoUri} objective={savedMe?.preferences?.mainGoal} races={headerRaces} onOpenObjective={() => { setMenuOpen(false); setFixAnswersModule(null); setActiveTab('fixAnswers'); }} onOpenRaces={() => { setMenuOpen(false); setActiveTab('targetRace'); }} onOpenMenu={() => setMenuOpen((open) => !open)} notificationsCount={notifications.length} onOpenNotifications={() => { setMenuOpen(false); setOpenZones(false); setActiveTab('notifications'); }} onHome={() => { setMenuOpen(false); setOpenZones(false); setActiveTab('home'); }} />
          <AppMenu
            visible={menuOpen}
            activeTab={activeTab}
            notificationsCount={notifications.length}
            onLogout={logout}
            onClose={() => setMenuOpen(false)}
            isFeminino={isFemaleSex(savedMe?.sex)}
            onChange={(tab) => {
              setActiveTab(tab);
              setMenuOpen(false);
              setOpenZones(false);
            }}
          />
          <ScrollView ref={registerAppScroll} scrollEnabled={!appScrollLocked} onScroll={(event) => reportAppScrollOffset(event.nativeEvent.contentOffset.y)} scrollEventThrottle={32} contentContainerStyle={[styles.appContent, { paddingBottom: 96 + safeAreaInsets.bottom }]}>
            {exerciseResponsibilityRequired ? (
              <ExerciseResponsibility
                accessToken={accessToken}
                onAccepted={() => setExerciseResponsibilityRequired(false)}
              />
            ) : (
              <>
            {canGoBack && !OWN_BACK_TABS.includes(activeTab) && !(activeTab === 'painReport' && painReportFromFeedback) && !(activeTab === 'fixAnswers' && fixAnswersModule) && (
              <Pressable accessibilityRole="button" accessibilityLabel="Voltar" style={styles.globalBackButton} onPress={goBackTab}>
                <Ionicons name="arrow-back" size={18} color={PRColors.ocean} />
                <Text style={styles.globalBackButtonText}>Voltar</Text>
              </Pressable>
            )}
            {activeTab === 'home' && Platform.OS === 'web' && <NativeInviteCard apiUrl={API_URL} />}
            {activeTab === 'home' && (
              <HomeScreen
                accessToken={accessToken}
                userName={userName}
                onOpenWeek={() => setActiveTab('week')}
                onOpenWeekTarget={(target) => { setWeekTabOffset(0); setWeekDeepLink(target); setActiveTab('week'); }}
                onOpenHistory={() => setActiveTab('history')}
                onOpenProgress={() => { setEvolutionArea(undefined); setActiveTab('progress'); }}
                onOpenArea={(area) => { setEvolutionArea(area); setActiveTab('progress'); }}
                onOpenMedalsAll={() => setActiveTab('medals')}
                onOpenTargetRace={() => setActiveTab('targetRace')}
                onOpenBestMarks={() => { setEvolutionArea('marks'); setActiveTab('progress'); }}
                onOpenZones={PHYSICAL_TESTS_ENABLED ? () => { setOpenZones(true); setActiveTab('physicalTests'); } : undefined}
              />
            )}
            {activeTab === 'feelings' && (
              <FeelingsDetailScreen accessToken={accessToken} domain={feelingDomain} onBack={() => setActiveTab('home')} />
            )}
            {activeTab === 'medals' && (
              <MedalsScreen accessToken={accessToken} onBack={() => setActiveTab('home')} />
            )}
            {activeTab === 'interview' && (
              <GuidedInterview
                accessToken={accessToken}
                userName={userName}
                onLater={() => setActiveTab('week')}
                // 16/08: ao terminar a entrevista principal, manda pra aba Rotina (proximo passo
                // real do fluxo), pois a rotina ainda nao existe neste ponto.
                // 09/09: se o aluno JA tem rotina configurada (voltou ao menu "Entrevista inicial"
                // depois de ter concluido tudo), vai direto pra semana — evita o labirinto de duas
                // telas de conclusao em sequencia (entrevista concluida → rotina registrada → semana).
                onComplete={() => {
                  setRestartInterviewFromStart(false);
                  // (26/10/2026) Entrevista e rotina sao processos independentes: ao terminar a entrevista, se o SERVIDOR diz que ainda nao ha rotina cadastrada, o aluno vai ao
                  // formulario proprio da rotina (o mesmo do menu "Rotina de treinos"); caso contrario, segue para o treino.
                  void (async () => {
                    const me = await loadSavedMe(accessToken);
                    if (me) setSavedMe(me);
                    const configured = me?.routine ? me.routine.configured : (me?.availability?.length ?? 0) > 0;
                    setActiveTab(configured ? 'week' : 'routine');
                  })();
                }}
                questions={mainInterviewQuestions}
                restartFromStart={restartInterviewFromStart}
              />
            )}
            {activeTab === 'quickIntake' && (
              <GuidedInterview
                accessToken={accessToken}
                userName={userName}
                onLater={() => setActiveTab('billing')}
                onComplete={() => setActiveTab('billing')}
                questions={quickIntakeQuestions}
                mode="quickIntake"
              />
            )}
            {activeTab === 'routine' && routineConfigured && !routineSetupMode && (
              <RoutineOverviewScreen
                accessToken={accessToken}
                availability={savedMe?.availability ?? savedMe?.weeklyAvailability ?? []}
                onSetup={() => setRoutineSetupMode(true)}
                onBack={() => setActiveTab('week')}
              />
            )}
            {/* (26/10/2026) UM unico formulario de rotina: primeiro cadastro e edicao. Le a rotina direto da API (nunca de uma copia local ou da entrevista), confere a revisao ao salvar e atualiza a tela com o que foi gravado. */}
            {activeTab === 'routine' && (routineConfigured ? routineSetupMode : true) && (
              <RoutineEditScreen
                accessToken={accessToken}
                firstTime={!routineConfigured}
                // Primeiro cadastro: depois de gravar, o aluno segue para o treino da semana (onde o primeiro programa aparece sendo preparado). Edicao: continua no formulario com o que foi gravado.
                onSaved={(wasFirstTime) => { void refreshRoutineFromServer(); if (wasFirstTime) { setRoutineSetupMode(false); setActiveTab('week'); } }}
                onBack={() => { setRoutineSetupMode(false); if (!routineConfigured) setActiveTab('week'); }}
                onGoToWeek={() => setActiveTab('week')}
              />
            )}
            {activeTab === 'reassessment' && (
              <GuidedInterview
                accessToken={accessToken}
                userName={userName}
                onLater={() => setActiveTab('week')}
                onComplete={() => { setRestartInterviewFromStart(false); void refreshRoutineFromServer(); setActiveTab('week'); }}
                questions={reassessmentQuestions}
                mode="reassessment"
                restartFromStart={restartInterviewFromStart}
              />
            )}
            {activeTab === 'fixAnswers' && !fixAnswersModule && (
              <FixAnswersMenu
                accessToken={accessToken}
                onOpenOnboarding={() => { setRestartInterviewFromStart(true); setActiveTab('interview'); }}
                onOpenReassessment={() => { setRestartInterviewFromStart(true); setActiveTab('reassessment'); }}
                onOpenModule={(mod) => setFixAnswersModule(mod)}
              />
            )}
            {/* 09/09: correcao por modulo — GuidedInterview filtrado, sem reabrir a entrevista
                (completedAt permanece intacto). Salva via PUT /me/onboarding/answer igual ao
                fluxo normal; ao concluir volta para o menu de modulos sem afetar o treino ativo. */}
            {activeTab === 'fixAnswers' && fixAnswersModule && (
              <GuidedInterview
                accessToken={accessToken}
                userName={userName}
                onLater={() => setFixAnswersModule(null)}
                onComplete={() => setFixAnswersModule(null)}
                questions={mainInterviewQuestions.filter((q) => q.module === fixAnswersModule)}
                mode="fixModule"
              />
            )}
            {activeTab === 'physicalTests' && PHYSICAL_TESTS_ENABLED && <PhysicalTestsScreen accessToken={accessToken} apiUrl={API_URL} initialView={openZones ? 'results' : undefined} onBack={() => { setOpenZones(false); setActiveTab(openZones ? 'home' : 'week'); }} />}
            {activeTab === 'week' && (
              <Week
                deepLink={weekDeepLink}
                onDeepLinkHandled={() => setWeekDeepLink(null)}
                accessToken={accessToken}
                initialWeekOffset={weekTabOffset}
                onOpenInterview={() => setActiveTab('interview')}
                onOpenTest={() => setActiveTab(PHYSICAL_TESTS_ENABLED ? 'physicalTests' : 'week')}
                onOpenPainReport={() => { setPainReportFromFeedback(true); setActiveTab('painReport'); }}
                onOpenZepp={() => { setDevicesProvider('zepp'); setActiveTab('devices'); }}
                onOpenRoutine={() => setActiveTab('routine')}
                // so' nos aplicativos das lojas: o GPS com a tela bloqueada nao existe no navegador (PWA)
                onStartRun={Platform.OS === 'web' ? undefined : (session) => { setRunSession(session); setActiveTab('run'); }}
              />
            )}
            {activeTab === 'run' && <RunScreen apiUrl={API_URL} accessToken={accessToken} session={runSession} onClose={() => setActiveTab('week')} />}
            {activeTab === 'notifications' && (
              <View style={styles.screen}>
                <Text style={styles.formSectionTitle}>Avisos</Text>
                {notifications.length ? (
                  <>
                    <Text style={styles.formHint}>Marque as caixinhas, toque no X ou arraste um aviso para o lado para excluir.</Text>
                    <NotificationList notifications={notifications} accessToken={accessToken} onDismiss={dismissNotification} onDismissMany={dismissNotifications} />
                  </>
                ) : (
                  <Text style={styles.statusMessage}>Nenhum aviso no momento.</Text>
                )}
              </View>
            )}
            {activeTab === 'progress' && (
              <EvolutionHub
                key={evolutionArea ?? 'hub'}
                accessToken={accessToken}
                initialArea={evolutionArea}
                renderProgress={(focus) => <Progress accessToken={accessToken} focus={focus} />}
                onOpenRecovery={() => setActiveTab('recovery')}
                onOpenPainReport={() => { setPainReportFromFeedback(true); setActiveTab('painReport'); }}
                onOpenActivity={(activityLogId) => setMarksActivityId(activityLogId)}
                onOpenWeekOfDate={(localDate) => { setWeekTabOffset(computeWeekOffsetMobile(mondayOf(localDate))); setActiveTab('week'); }}
              />
            )}
            {marksActivityId ? <ActivityDetailModal activityLogId={marksActivityId} accessToken={accessToken} visible onClose={() => setMarksActivityId(null)} /> : null}
            {activeTab === 'recovery' && <RecoveryScreen accessToken={accessToken} apiUrl={API_URL} onOpenIntegrations={() => setActiveTab('devices')} />}
            {activeTab === 'history' && (
              <HistoryCalendar
                accessToken={accessToken}
                onNavigateToWeek={(offset) => {
                  setWeekTabOffset(offset);
                  setActiveTab('week');
                }}
              />
            )}
            {activeTab === 'targetRace' && <TargetRaceScreen accessToken={accessToken} />}
            {activeTab === 'painReport' && <PainReportScreen accessToken={accessToken} onBack={painReportFromFeedback ? () => { setPainReportFromFeedback(false); setActiveTab('week'); } : undefined} />}
            {activeTab === 'shoes' && <EquipmentScreen apiUrl={API_URL} accessToken={accessToken} />}
            {activeTab === 'fontes' && <ScientificSourcesScreen focusThemeIds={sourcesThemeIds} />}
            {activeTab === 'problemReport' && <ProblemReportScreen apiUrl={API_URL} accessToken={accessToken} />}
            {activeTab === 'notificationPreferences' && <NotificationPreferencesScreen apiUrl={API_URL} accessToken={accessToken} />}
            {activeTab === 'runAlerts' && <RunAlertsScreen />}
            {activeTab === 'observations' && <ObservationsScreen accessToken={accessToken} />}
            {activeTab === 'ciclo' && <MenstrualCycleScreen accessToken={accessToken} />}
            {/* Etapa 2 (08/10/2026): 'strava' e rota antiga; abre o hub ja na tela do Strava (Privacidade ainda usa setActiveTab('strava')). */}
            {(activeTab === 'devices' || activeTab === 'strava') && (
              <DevicesIntegrationsScreen key={`${activeTab}-${devicesProvider ?? ''}`} accessToken={accessToken} initialProviderId={activeTab === 'strava' ? 'strava' : devicesProvider} onOpenProblemReport={() => setActiveTab('problemReport')} />
            )}
            {activeTab === 'billing' && <Billing accessToken={accessToken} />}
            {activeTab === 'privacy' && <PrivacyDataScreen accessToken={accessToken} onOpenStrava={() => setActiveTab('strava')} onOpenBilling={() => setActiveTab('billing')} onAccountDeleted={logout} />}
            {activeTab === 'profile' && (
              <>
                <ProfilePhotoCard apiUrl={API_URL} accessToken={accessToken} name={userName} uri={profilePhotoUri} onChange={setProfilePhotoUri} />
                {/* 10/2026: a conexao Polar vive so' em 'Dispositivos e integrações' (e a gestao/exclusao em 'Privacidade e dados'). */}
                <Anamnese
                  accessToken={accessToken}
                  userEmail={userEmail}
                  userName={userName}
                  savedMe={savedMe}
                  onSavedMeChange={setSavedMe}
                  onNameChange={setUserName}
                  onOpenRoutine={() => setActiveTab('routine')}
                />
                {/* BLOCO 3 (04/10/2026): Perfil concentra o contexto esportivo atual — ciclo
                    menstrual incluido quando aplicavel. Mesma tela/endpoint de sempre ('ciclo'),
                    so um atalho a mais pra chegar la (continua tambem no menu). */}
                {isFemaleSex(savedMe?.sex) && (
                  <Pressable style={[styles.secondaryButton, { marginTop: 8 }]} onPress={() => setActiveTab('ciclo')}>
                    <Ionicons name="medical-outline" size={18} color={PRColors.mineral} />
                    <Text style={styles.secondaryButtonText}>Registrar ciclo menstrual</Text>
                  </Pressable>
                )}
              </>
            )}
            {activeTab === 'conta' && (
              <ContaScreen
                accessToken={accessToken}
                userEmail={userEmail}
                userName={userName}
                savedMe={savedMe}
                onSavedMeChange={setSavedMe}
                onNameChange={setUserName}
                onEditContactInfo={() => { setFixAnswersModule('Dados pessoais'); setActiveTab('fixAnswers'); }}
                onOpenBilling={() => setActiveTab('billing')}
                onLogout={logout}
              />
            )}
              </>
            )}
          </ScrollView>
          {!exerciseResponsibilityRequired &&
            !['interview', 'quickIntake', 'test', 'reassessment'].includes(activeTab) &&
            !(activeTab === 'routine' && routineSetupMode) &&
            !(activeTab === 'fixAnswers' && fixAnswersModule) && (
              <BottomNav
                activeTab={activeTab as BottomNavTab}
                bottomInset={safeAreaInsets.bottom}
                onChange={(tab) => setActiveTab(tab)}
              />
            )}
        </View>
      )}
    </SafeAreaView>
    </BodySexContext.Provider>
  );
}

void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  // 29/08: carrega as fontes da identidade visual (identidade-visual-panzeri-run) ANTES de
  // renderizar qualquer tela — sem isso, o texto pisca com a fonte do sistema por um instante e
  // depois troca pra fonte de marca assim que o carregamento termina (checklist explicito pede
  // "sem flash ou travamento"). Enquanto carrega, mostra a mesma tela em branco que ja existia
  // (isRestoringSession, dentro de AppInner) usaria de qualquer forma no início.
  //
  // `fontError` tambem e' checado (nao so' `fontsLoaded`): sem isso, achado por auto-revisao, uma
  // falha real de carregamento (asset corrompido, pouca memoria num Android fraco) deixava
  // `fontsLoaded` para sempre `false` e o app preso numa tela em branco pra sempre, sem nenhum
  // jeito de sair dali — pior que simplesmente cair pra fonte do sistema.
  // 29/08: carrega so' o peso que alguma tela ja' usa de verdade (Big Shoulders no wordmark/
  // titulo do onboarding-login). Os outros pesos do pacote de marca (Public Sans, JetBrains Mono)
  // entram no useFonts quando telas futuras (Fase 3+ da migracao, ver CLAUDE_CODE_HANDOFF.md)
  // realmente passarem a usa-los — carregar peso que nada renderiza ainda so' estende esse gate
  // de carregamento sem ganho nenhum, achado por auto-revisao.
  const [fontsLoaded, fontError] = useFonts({
    BigShouldersDisplay_800ExtraBold,
  });
  // 29/08: na web, nunca bloqueia o primeiro render por causa da fonte — achado por auto-revisao,
  // `expo-splash-screen` nao tem tela nativa nenhuma no navegador (preventAutoHideAsync/hideAsync
  // sao no-op), entao esperar `fontsReady` ali so' trocava a splash nativa (que so existe no app
  // instalado) por uma pagina em branco de verdade na PWA — exatamente o oposto do que "sem flash"
  // deveria significar pra quem usa o app hoje pelo navegador. Nativo continua esperando (a fonte
  // ja vem empacotada no app, carrega rapido, e ali sim existe uma splash nativa pra segurar).
  const fontsReady = Platform.OS === 'web' ? true : fontsLoaded || !!fontError;

  useEffect(() => {
    if (fontsReady) void SplashScreen.hideAsync().catch(() => {});
  }, [fontsReady]);

  if (!fontsReady) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <AppUpdateBanner />
      <ErrorBoundary>
        <AppInner />
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

// Push notification (pedido do treinador 16/08, "primeiro passo" da lista de comunicacao com o
// aluno) — so faz sentido em build nativo (iOS/Android), o app tambem roda como PWA na web
// (registerWebApp acima usa service worker, mecanismo totalmente diferente de push). Falha de
// qualquer tipo aqui (usuario negou permissao, emulador sem Google Play Services, etc.) nunca
// deve quebrar o login — por isso tudo engolido em try/catch, sem re-lancar.
async function registerPushTokenIfNeeded(accessToken: string) {
  if (Platform.OS === 'web' || !accessToken) return;
  try {
    if (!Device.isDevice) return; // emulador/simulador nao recebe push de verdade

    const existing = await Notifications.getPermissionsAsync();
    let finalStatus = existing.status;
    if (finalStatus !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      finalStatus = requested.status;
    }
    if (finalStatus !== 'granted') return;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }

    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    if (!token) return;

    await fetch(`${API_URL}/notifications/push-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ token }),
    });
  } catch {
    // silencioso de proposito — notificacao push e um extra, nunca pode travar o app pro aluno
  }
}

function registerWebApp() {
  const browser = globalThis as unknown as {
    document?: {
      head?: { appendChild: (element: unknown) => void };
      querySelector: (selector: string) => unknown;
      createElement: (tag: string) => {
        rel?: string;
        href?: string;
        sizes?: string;
        name?: string;
        content?: string;
      };
    };
    navigator?: {
      serviceWorker?: {
        register: (path: string, options?: { updateViaCache?: 'none' }) => Promise<{ update?: () => Promise<void> }>;
      };
    };
  };

  if (browser.document && !browser.document.querySelector('link[rel="manifest"]')) {
    const manifest = browser.document.createElement('link');
    manifest.rel = 'manifest';
    manifest.href = '/manifest.json';
    browser.document.head?.appendChild(manifest);

    const theme = browser.document.createElement('meta');
    theme.name = 'theme-color';
    theme.content = PRColors.mineral;
    browser.document.head?.appendChild(theme);

    const iosCapable = browser.document.createElement('meta');
    iosCapable.name = 'apple-mobile-web-app-capable';
    iosCapable.content = 'yes';
    browser.document.head?.appendChild(iosCapable);

    const iosStatusBar = browser.document.createElement('meta');
    iosStatusBar.name = 'apple-mobile-web-app-status-bar-style';
    iosStatusBar.content = 'default';
    browser.document.head?.appendChild(iosStatusBar);

    const iosTitle = browser.document.createElement('meta');
    iosTitle.name = 'apple-mobile-web-app-title';
    iosTitle.content = 'Panzeri Run';
    browser.document.head?.appendChild(iosTitle);

    const iosIcon = browser.document.createElement('link');
    iosIcon.rel = 'apple-touch-icon';
    iosIcon.href = '/apple-touch-icon.png';
    iosIcon.sizes = '180x180';
    browser.document.head?.appendChild(iosIcon);
  }

  browser.navigator?.serviceWorker
    ?.register('/sw.js', { updateViaCache: 'none' })
    .then((registration) => registration.update?.())
    .catch(() => undefined);
}

function Onboarding({ onStart }: { onStart: () => void }) {
  return (
    <View style={[styles.screen, styles.onboardingScreen]}>
      <View style={styles.brandRow}>
        <Image source={require('./assets/brand/oficial/logo-horizontal.png')} style={styles.brandLogo} resizeMode="contain" accessibilityLabel="Panzeri Run" />
      </View>

      <View style={styles.heroBlock}>
        <Text style={styles.heroEyebrow}>Corrida, força e evolução</Text>
        <Text style={styles.title}>Seu treino da semana, ajustado ao seu momento.</Text>
        <Text style={styles.heroCopy}>Entre, registre seus dados e acompanhe um programa simples de executar.</Text>
      </View>

      <View style={styles.startGrid}>
        <View style={styles.startItem}>
          <Ionicons name="calendar" size={22} color={PRColors.ocean} />
          <Text style={styles.startTitle}>Semana pronta</Text>
          <Text style={styles.startText}>Treinos claros para cada dia disponível.</Text>
        </View>
        <View style={styles.startItem}>
          <Ionicons name="stopwatch" size={22} color={PRColors.ocean} />
          <Text style={styles.startTitle}>Ritmos personalizados</Text>
          <Text style={styles.startText}>Calculados a partir da sua entrevista e do seu histórico de corrida.</Text>
        </View>
        <View style={styles.startItem}>
          <Ionicons name="stats-chart" size={22} color={PRColors.ocean} />
          <Text style={styles.startTitle}>Evolução visível</Text>
          <Text style={styles.startText}>Acompanhe consistência, treinos e marcas.</Text>
        </View>
      </View>

      <Pressable style={styles.heroButton} onPress={onStart}>
        <Text style={styles.primaryButtonText}>Entrar no app</Text>
        <Ionicons name="arrow-forward" size={18} color={PRColors.mineral} />
      </Pressable>

    </View>
  );
}

// Campo de senha. Com "Ver" ativado o campo deixa de ser protegido e o teclado (iPhone e PWA) passa a CAPITALIZAR a primeira letra, corrigir palavras e acrescentar espaco apos sugestao: a senha digitada
// ficava diferente da cadastrada e o login dava "credenciais invalidas" (30/10/2026). Por isso o campo NUNCA capitaliza, corrige nem sugere, e informa ao gerenciador de senhas se e' senha atual ou nova.
function SecureTextInput({ placeholder, value, onChangeText, kind = 'current' }: { placeholder: string; value: string; onChangeText: (value: string) => void; kind?: 'current' | 'new' }) {
  const [visible, setVisible] = useState(false);
  return (
    <View style={styles.secureInputWrap}>
      <TextInput style={[styles.input, styles.secureInput]} placeholder={placeholder} value={value} onChangeText={onChangeText} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} spellCheck={false} autoComplete={kind === 'new' ? 'new-password' : 'current-password'} textContentType={kind === 'new' ? 'newPassword' : 'password'} />
      <Pressable style={styles.showPasswordButton} onPress={() => setVisible((current) => !current)}>
        <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={18} color={PRColors.ocean} />
        <Text style={styles.showPasswordText}>{visible ? 'Ocultar' : 'Ver'}</Text>
      </Pressable>
    </View>
  );
}
function Login({
  acceptedTerms,
  onTermsChange,
  acceptedExerciseResponsibility,
  onExerciseResponsibilityChange,
  onEnter,
}: {
  acceptedTerms: boolean;
  onTermsChange: (value: boolean) => void;
  acceptedExerciseResponsibility: boolean;
  onExerciseResponsibilityChange: (value: boolean) => void;
  onEnter: (session: AuthSession) => void;
}) {
  const [mode, setMode] = useState<AuthMode>(initialAuthMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  // 13/11/2026: cadastro curto (nome, e-mail, telefone, CPF) e a aluna ja vai para o pagamento.
  const [phone, setPhone] = useState('');
  const [cpf, setCpf] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [status, setStatus] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  // 27/09/2026: recuperacao de senha 100% dentro do app — antes disso a mensagem de sucesso so
  // mandava a aluna pedir um link pro treinador pelo WhatsApp (Resend/e-mail ainda sem dominio
  // configurado em producao, entao nenhum e-mail de fato saia). O token devolvido por
  // /auth/forgot-password agora e usado na hora, no proprio app, sem depender de e-mail nem do
  // treinador gerar/mandar link manualmente.
  // 30/10/2026: a recuperacao passou a ser por CODIGO de 6 digitos enviado por e-mail (a API nao devolve mais token: qualquer pessoa que soubesse o e-mail trocava a senha do aluno).
  // resetEmail != null = etapa de digitar o codigo e a nova senha.
  const [resetEmail, setResetEmail] = useState<string | null>(null);
  const [resetCode, setResetCode] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [resetPasswordConfirm, setResetPasswordConfirm] = useState('');
  const [isResetting, setIsResetting] = useState(false);

  async function forgotPassword() {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setStatus('Informe seu e-mail primeiro.');
      return;
    }

    setStatus('Solicitando recuperação...');
    try {
      const response = await fetch(`${API_URL}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
      });

      if (!response.ok) {
        setStatus(response.status === 429 ? 'Muitas tentativas seguidas. Aguarde 1 minuto e toque de novo.' : 'Não consegui solicitar recuperação.');
        return;
      }

      // A resposta e' igual exista ou nao o e-mail (de proposito, para nao revelar quais e-mails existem): sempre abre a etapa do codigo.
      setResetEmail(cleanEmail);
      setResetCode('');
      setStatus('Se este e-mail estiver cadastrado, enviamos um código de 6 dígitos. Ele vale por 15 minutos (veja também o spam).');
    } catch {
      setStatus('Não consegui conectar agora. Verifique sua internet e tente novamente.');
    }
  }

  async function submitResetPassword() {
    if (!resetEmail || isResetting) return;
    if (!/^\d{6}$/.test(resetCode.trim())) {
      setStatus('Digite o código de 6 dígitos que chegou no seu e-mail.');
      return;
    }
    if (resetPassword.length < 8 || resetPassword !== resetPasswordConfirm) {
      setStatus('Confira a nova senha e a confirmação (mínimo 8 caracteres).');
      return;
    }
    setIsResetting(true);
    try {
      const response = await fetch(`${API_URL}/auth/reset-password-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail, code: resetCode.trim(), password: resetPassword }),
      });
      if (!response.ok) {
        // Erro de codigo NAO apaga o que a pessoa digitou: ela corrige o codigo (ou pede outro) sem refazer a senha.
        setStatus(response.status === 429 ? 'Muitas tentativas seguidas. Aguarde 1 minuto e toque de novo.' : 'Código inválido ou expirado. Confira o código ou toque em "Pedir novo código".');
        return;
      }
      setResetEmail(null);
      setResetCode('');
      setResetPassword('');
      setResetPasswordConfirm('');
      setPassword('');
      setStatus('Senha criada. Entre com sua nova senha.');
    } catch {
      setStatus('Não consegui conectar agora. Verifique sua internet e tente novamente.');
    } finally {
      setIsResetting(false);
    }
  }

  async function submit(mode: AuthMode) {
    const cleanEmail = email.trim().toLowerCase();
    setStatus('');

    if (!cleanEmail || password.length < 8) {
      setStatus('Preencha e-mail e uma senha com pelo menos 8 caracteres.');
      return;
    }

    if (mode === 'register' && !name.trim()) {
      setStatus('Preencha seu nome para criar a conta.');
      return;
    }

    if (mode === 'register') {
      const problem = shortSignupProblem({ name, phone, cpf });
      if (problem) { setStatus(problem); return; }
    }

    if (mode === 'register' && password !== passwordConfirm) {
      setStatus('A confirmação de senha precisa ser igual a senha.');
      return;
    }

    if (mode === 'register' && !acceptedTerms) {
      setStatus('Aceite os termos para criar a conta.');
      return;
    }

    if (mode === 'register' && !acceptedExerciseResponsibility) {
      setStatus('Confirme a declaração de aptidao e responsabilidade.');
      return;
    }

    if (mode === 'register') trackFunnel('signup_started');
    setIsSubmitting(true);
    try {
      if (mode === 'login') {
        const loginResponse = await fetch(`${API_URL}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: cleanEmail,
            password,
          }),
        });

        if (!loginResponse.ok) {
          setStatus((await extractErrorMessage(loginResponse)) ?? 'Nao consegui entrar. Confira e-mail e senha.');
          return;
        }

        const data = (await loginResponse.json()) as AuthResponse;
        if (data.user?.role && data.user.role !== 'student') {
          setStatus('Este acesso e do treinador. Use o painel web.');
          return;
        }

        const accessToken = data.tokens?.accessToken;
        if (!accessToken) {
          setStatus('Login feito, mas não recebi a liberação de acesso.');
          return;
        }

        setStatus('Login realizado.');
        const refreshToken = data.tokens?.refreshToken;
        if (!refreshToken) {
          setStatus('Login feito, mas não recebi a renovação de acesso.');
          return;
        }
        onEnter({ email: data.user?.email ?? cleanEmail, name: data.user?.name ?? '', accessToken, refreshToken });
        return;
      }

      // Inclui atribuição de aquisição se capturada na chegada — vincula cadastro à jornada.
      // sessionId = funnelSessionId: permite cruzar User.acquisitionAttribution com FunnelEvents
      // via WHERE FunnelEvent.sessionId = acquisitionAttribution->>'sessionId'.
      const [storedAttribution, funnelSessionId] = await Promise.all([getStoredAttribution(), getFunnelSessionId()]);
      // Lê _fbp fresco do cookie no momento do cadastro (pode ter sido atualizado pelo Pixel no PWA).
      let freshFbp: string | undefined;
      try {
        if (Platform.OS === 'web') {
          const m = document.cookie.match('(^|;)\\s*_fbp\\s*=\\s*([^;]*)');
          if (m) freshFbp = decodeURIComponent(m[2]).slice(0, 200);
        }
      } catch { /* sem cookie */ }
      const attribution = storedAttribution
        ? { ...storedAttribution, sessionId: funnelSessionId, ...(freshFbp ? { _fbp: freshFbp } : {}) }
        : (freshFbp ? { _fbp: freshFbp, sessionId: funnelSessionId } : undefined);

      const registerResponse = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(Platform.OS === 'ios' ? { 'X-Client-Platform': 'ios-app' } : {}) },
        body: JSON.stringify({
          name: name.trim(),
          email: cleanEmail,
          password,
          cpf: onlyDigits(cpf),
          phone: onlyDigits(phone),
          acceptedTerms,
          acceptedExerciseResponsibility,
          ...(attribution ? { attribution } : {}),
        }),
      });

      if (!registerResponse.ok) {
        const message = await extractErrorMessage(registerResponse);
        trackFunnel('signup_error', { metadata: { errorMessage: message ?? 'unknown' } });
        setStatus(
          message === 'E-mail ja cadastrado.'
            ? 'Este e-mail ja tem uma conta. Toque em "Entrar" e use sua senha, ou em "Esqueci minha senha" se nao lembrar.'
            : message ?? 'Nao consegui criar a conta.',
        );
        return;
      }

      const data = (await registerResponse.json()) as AuthResponse;
      if (data.user?.role && data.user.role !== 'student') {
        setStatus('Este acesso e do treinador. Use o painel web.');
        return;
      }

      const accessToken = data.tokens?.accessToken;
      if (!accessToken) {
        setStatus('Conta criada, mas não recebi a liberação de acesso.');
        return;
      }

      setStatus('Conta criada com sucesso.');
      // Vincula a sessao anonima ao userId recem-criado — a partir daqui o funil tem identidade.
      // dedupeKey: 1 signup_completed por usuario (retry/duplo envio nao duplica o marco).
      trackFunnel('signup_completed', { userId: data.user?.id, dedupeKey: `signup_completed:${data.user?.id ?? 'unknown'}` });
      // O vinculo autoritativo journeyId<->userId (userId vindo do JWT) e' feito pelo efeito de
      // accessToken; aqui so' marca que esta entrada e' um CADASTRO novo (via='signup').
      journeyLinkVia = 'signup';
      // Browser Pixel CompleteRegistration — deduplicado com CAPI via registrationEventId.
      firePixel('CompleteRegistration', { value: 0, currency: 'BRL' }, data.registrationEventId);
      const refreshToken = data.tokens?.refreshToken;
      if (!refreshToken) {
        setStatus('Conta criada, mas não recebi a renovação de acesso.');
        return;
      }
      onEnter({ email: data.user?.email ?? cleanEmail, name: data.user?.name ?? name.trim(), accessToken, refreshToken });
    } catch {
      trackFunnel('signup_error', { metadata: { errorMessage: 'network_error' } });
      setStatus('Não consegui conectar agora. Verifique sua internet e tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <View style={styles.brandRow}>
        <Image source={require('./assets/brand/oficial/logo-horizontal.png')} style={styles.brandLogo} resizeMode="contain" accessibilityLabel="Panzeri Run" />
      </View>

      <Text style={styles.sectionLabel}>Conta</Text>
      <Text style={styles.titleSmall}>{mode === 'login' ? 'Entrar' : 'Criar conta'}</Text>

      {mode === 'register' && (
        <View style={styles.earlyStudentNotice}>
          <Text style={styles.earlyStudentNoticeTitle}>Bem-vindo ao Panzeri Run</Text>
          <Text style={styles.earlyStudentNoticeText}>
            Parabéns por entrar para o Panzeri Run. Caso tenha algum problema de acesso, pode chamar diretamente pelo WhatsApp do Elton (31) 99253-8375. Ele responderá o mais breve possível.
          </Text>
          <Pressable style={styles.whatsAppButton} onPress={() => Linking.openURL('https://wa.me/5531992538375')}>
            <Ionicons name="logo-whatsapp" size={18} color={PRColors.ocean} />
            <Text style={styles.whatsAppButtonText}>Falar com Elton pelo WhatsApp</Text>
          </Pressable>
        </View>
      )}

      {mode === 'register' && (
        <TextInput style={styles.input} placeholder="Nome completo" value={name} onChangeText={setName} />
      )}
      {mode === 'register' && (
        <>
          <TextInput style={styles.input} placeholder="WhatsApp com DDD" value={phone} onChangeText={(value) => setPhone(formatPhoneInput(value))} keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" maxLength={15} />
          <TextInput style={styles.input} placeholder="CPF" value={cpf} onChangeText={(value) => setCpf(formatCpfInput(value))} keyboardType="number-pad" maxLength={14} />
        </>
      )}
      <TextInput
        style={styles.input}
        placeholder="E-mail"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        autoComplete="email"
        textContentType="emailAddress"
        keyboardType="email-address"
      />
      <SecureTextInput placeholder="Senha" value={password} onChangeText={setPassword} kind={mode === 'register' ? 'new' : 'current'} />

      {mode === 'register' && (
        <>
          <SecureTextInput placeholder="Confirmação de senha" value={passwordConfirm} onChangeText={setPasswordConfirm} kind="new" />

          <View style={styles.termsRow}>
            <Switch value={acceptedTerms} onValueChange={onTermsChange} />
            <Text style={styles.termsText}>
              Aceito os{' '}
              <Text style={styles.termsLink} onPress={() => Linking.openURL(LEGAL_TERMS_URL)}>termos de uso</Text>
              {', a '}
              <Text style={styles.termsLink} onPress={() => Linking.openURL(LEGAL_PRIVACY_URL)}>politica de privacidade</Text>
              {' e autorizo o uso dos meus dados de saude e treino para prescricao e acompanhamento.'}
            </Text>
          </View>
          <View style={styles.termsRow}>
            <Switch value={acceptedExerciseResponsibility} onValueChange={onExerciseResponsibilityChange} />
            <Text style={styles.termsText}>
              Declaro que as informacoes fornecidas sao verdadeiras, que estou apto a praticar exercicios fisicos sem comprometer minha saude, que este e um acompanhamento a distancia (sem supervisao presencial ou em tempo real) e que devo interromper o treino imediatamente e procurar atendimento medico (192/SAMU ou pronto-socorro) diante de dor, mal-estar, tontura ou qualquer sinal de risco, nao sendo possivel ao Panzeri Run intervir nesses momentos.
            </Text>
          </View>
        </>
      )}

      <View style={styles.authActions}>
        <Pressable
          style={[styles.primaryButton, styles.authButton, isSubmitting && styles.disabledButton]}
          disabled={isSubmitting}
          onPress={() => submit(mode)}
        >
          <Text style={styles.primaryButtonText}>{isSubmitting ? 'Conectando...' : mode === 'login' ? 'Entrar' : 'Criar conta'}</Text>
          <Ionicons name={mode === 'login' ? 'log-in-outline' : 'person-add'} size={18} color={PRColors.mineral} />
        </Pressable>

        <Pressable
          style={[styles.secondaryOutlineButton, styles.authButton, isSubmitting && styles.disabledButton]}
          disabled={isSubmitting}
          onPress={() => setMode(mode === 'login' ? 'register' : 'login')}
        >
          <Text style={styles.secondaryOutlineButtonText}>{mode === 'login' ? 'Criar conta' : 'Ja tenho conta'}</Text>
          <Ionicons name={mode === 'login' ? 'person-add' : 'log-in-outline'} size={18} color={PRColors.ocean} />
        </Pressable>
      </View>

      {status ? <Text style={styles.statusMessage}>{status}</Text> : null}

      {resetEmail ? (
        <View style={styles.earlyStudentNotice}>
          <Text style={styles.earlyStudentNoticeTitle}>Criar nova senha</Text>
          <TextInput
            style={styles.input}
            placeholder="Código de 6 dígitos"
            value={resetCode}
            onChangeText={(value) => setResetCode(value.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            maxLength={6}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
          />
          <SecureTextInput placeholder="Nova senha" value={resetPassword} onChangeText={setResetPassword} kind="new" />
          <SecureTextInput placeholder="Confirmar nova senha" value={resetPasswordConfirm} onChangeText={setResetPasswordConfirm} kind="new" />
          <Pressable
            style={[styles.primaryButton, styles.authButton, isResetting && styles.disabledButton]}
            disabled={isResetting}
            onPress={submitResetPassword}
          >
            <Text style={styles.primaryButtonText}>{isResetting ? 'Salvando...' : 'Salvar nova senha'}</Text>
          </Pressable>
          <Pressable style={styles.secondaryButton} onPress={forgotPassword}>
            <Text style={styles.secondaryButtonText}>Pedir novo código</Text>
          </Pressable>
          <Pressable style={styles.secondaryButton} onPress={() => { setResetEmail(null); setResetCode(''); setStatus(''); }}>
            <Text style={styles.secondaryButtonText}>Cancelar</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable style={styles.secondaryButton} onPress={forgotPassword}>
          <Text style={styles.secondaryButtonText}>Esqueci minha senha</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

function ExerciseResponsibility({ accessToken, onAccepted }: { accessToken: string; onAccepted: () => void }) {
  const [confirmed, setConfirmed] = useState(false);
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);

  async function accept() {
    if (!confirmed) {
      setStatus('Marque a declaração para continuar.');
      return;
    }
    setSaving(true);
    setStatus('');
    try {
      const response = await fetch(`${API_URL}/me/exercise-responsibility`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) {
        setStatus(`Nao consegui registrar o aceite: ${await readApiError(response)}`);
        return;
      }
      setStatus('Aceite registrado. Você já pode ver seu treino da semana.');
      setTimeout(onAccepted, 900);
    } catch {
      setStatus('Sem conexão. Tente novamente.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>Saúde e segurança</Text>
      <Text style={styles.titleSmall}>Termo de responsabilidade</Text>
      <View style={styles.coachBox}>
        <Text style={styles.coachTitle}>Antes de iniciar seus treinos</Text>
        <Text style={styles.coachText}>O Panzeri Run e um servico de acompanhamento remoto: nao ha supervisao presencial nem monitoramento em tempo real durante a pratica dos exercicios. Os treinos sao preparados com base nas informacoes fornecidas por voce e responsabilidade sua avaliar suas condicoes a cada sessao. Diante de dor, tontura, falta de ar anormal, desconforto no peito ou qualquer sinal de risco, interrompa a atividade imediatamente e procure atendimento medico de emergencia (192/SAMU ou pronto-socorro), nao e possivel ao Panzeri Run identificar ou intervir numa emergencia ocorrida durante o treino.</Text>
      </View>
      <View style={styles.termsRow}>
        <Switch value={confirmed} onValueChange={setConfirmed} />
        <Text style={styles.termsText}>Declaro estar ciente dessas condições e apto a praticar exercícios físicos sem comprometer minha saúde.</Text>
      </View>
      <Pressable style={[styles.primaryButton, (!confirmed || saving) && styles.disabledButton]} disabled={!confirmed || saving} onPress={accept}>
        <Text style={styles.primaryButtonText}>{saving ? 'Registrando...' : 'Confirmar e continuar'}</Text>
        <Ionicons name="shield-checkmark" size={18} color={PRColors.mineral} />
      </Pressable>
      {status ? <Text style={styles.statusMessage}>{status}</Text> : null}
    </View>
  );
}

function AppHeader({ userEmail, userName, photoUri, objective, races, onOpenObjective, onOpenRaces, onOpenMenu, notificationsCount, onOpenNotifications, onHome }: { userEmail: string; userName: string; photoUri: string | null; objective?: string | null; races?: HeaderRaceInput[]; onOpenObjective?: () => void; onOpenRaces?: () => void; onOpenMenu: () => void; notificationsCount: number; onOpenNotifications: () => void; onHome: () => void }) {
  return (
    // 14/12/2026 (Elton): tocar no cartao do topo leva a pagina inicial (o botao do menu continua abrindo o menu). Sem papel de botao no cartao para nao aninhar botoes na web.
    <View style={styles.appHeader}>
      {/* Faixas verde-limao do visual novo (so' decoracao) */}
      <View pointerEvents="none" style={styles.headerStripe} />
      <View pointerEvents="none" style={styles.headerStripeSoft} />
      {/* O toque para o inicio fica ao lado do botao do menu, nao em volta dele (leitor de tela alcanca os dois). */}
      <Pressable style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }} onPress={onHome} accessibilityLabel="Ir para a página inicial">
      <View style={{ marginRight: 12 }}><Avatar uri={photoUri} name={userName} size={48} /></View>
      <View style={{ flex: 1 }}>
        <View style={styles.headerBrandRow}>
          <Image source={require('./assets/brand/oficial/logo-horizontal.png')} style={styles.headerLogo} resizeMode="contain" accessibilityLabel="Panzeri Run" />
        </View>
        <Text style={styles.headerTitle}>{userName || 'Programa inicial 10 km'}</Text>
        {userEmail ? <Text style={styles.headerEmail}>{userEmail}</Text> : null}
        {/* 18/12/2026 (Elton): tocar no objetivo leva direto para onde o aluno o altera; embaixo, a prova alvo principal e a proxima (tocar leva as provas alvo). */}
        <Pressable onPress={onOpenObjective} disabled={!onOpenObjective} accessibilityLabel="Alterar meu objetivo" hitSlop={6}>
          <Text style={styles.headerObjective}>Objetivo: {objective ? accentPt(shortGoalLabel(objective)) : 'ainda não foi assinalado'}{onOpenObjective ? '  ✎' : ''}</Text>
        </Pressable>
        {(() => {
          const { principal, next } = pickHeaderRaces(races ?? [], saoPauloDateString(new Date()));
          if (!principal && !next) return null;
          return (
            <Pressable onPress={onOpenRaces} disabled={!onOpenRaces} accessibilityLabel="Ver minhas provas alvo" hitSlop={6}>
              {principal ? <Text style={styles.headerRaceLine} numberOfLines={1}>Prova alvo principal: <Text style={styles.headerRaceValue}>{headerRaceLabel(principal)}</Text></Text> : null}
              {next ? <Text style={styles.headerRaceLine} numberOfLines={1}>Próxima prova: <Text style={styles.headerRaceValue}>{headerRaceLabel(next)}</Text></Text> : null}
            </Pressable>
          );
        })()}
      </View>
      </Pressable>
      {/* 22/12/2026 (Elton): sininho no cartao do topo, com o numero de avisos ainda nao lidos, para o aluno querer ler. */}
      <View style={styles.headerActions}>
        <Pressable
          style={styles.menuButton}
          onPress={onOpenNotifications}
          accessibilityRole="button"
          accessibilityLabel={notificationsCount > 0 ? `Avisos: ${notificationsCount} não ${notificationsCount === 1 ? 'lido' : 'lidos'}` : 'Avisos: nenhum não lido'}
        >
          <Ionicons name={notificationsCount > 0 ? 'notifications' : 'notifications-outline'} size={22} color={PRColors.mineral} />
          {notificationsCount > 0 ? (
            <View style={styles.bellBadge} pointerEvents="none">
              <Text style={styles.bellBadgeText}>{notificationsCount > 99 ? '99+' : notificationsCount}</Text>
            </View>
          ) : null}
        </Pressable>
        <Pressable style={styles.menuButton} onPress={onOpenMenu} accessibilityRole="button" accessibilityLabel="Abrir menu">
          <Ionicons name="menu" size={24} color={PRColors.mineral} />
        </Pressable>
      </View>
    </View>
  );
}

function NotificationList({ notifications, accessToken, onDismiss, onDismissMany }: { notifications: AppNotification[]; accessToken: string; onDismiss: (id: string) => void; onDismissMany: (ids: string[]) => void }) {
  // 30/08: sem limite de 3 (tela inteira de "Avisos"). 28/12: caixinhas para selecionar um por um ou
  // todos, "Excluir selecionados" e "Excluir todos" (com confirmacao na propria tela, sem Alert, que
  // nao funciona no navegador), alem do X em cada aviso e do arrastar para o lado.
  const [selected, setSelected] = useState<string[]>([]);
  const [confirming, setConfirming] = useState<'selected' | 'all' | null>(null);

  useEffect(() => {
    // tira da selecao o que ja saiu da lista
    setSelected((current) => {
      const next = current.filter((id) => notifications.some((item) => item.id === id));
      return next.length === current.length ? current : next;
    });
  }, [notifications]);

  if (!notifications.length) {
    return null;
  }

  const allSelected = selected.length === notifications.length;
  const noticeWord = (count: number) => (count === 1 ? 'aviso' : 'avisos');
  const toggleOne = (id: string) => {
    setConfirming(null);
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };
  const toggleAll = () => {
    setConfirming(null);
    setSelected(allSelected ? [] : notifications.map((item) => item.id));
  };
  const runConfirmed = () => {
    const ids = confirming === 'all' ? notifications.map((item) => item.id) : selected;
    setConfirming(null);
    setSelected([]);
    onDismissMany(ids);
  };
  const confirmCount = confirming === 'all' ? notifications.length : selected.length;
  const dangerButton = { minHeight: 44, paddingHorizontal: 14, borderRadius: 10, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: '#B42318' };
  const lightButton = { minHeight: 44, paddingHorizontal: 14, borderRadius: 10, alignItems: 'center' as const, justifyContent: 'center' as const, borderWidth: 1, borderColor: PRColors.ocean, backgroundColor: '#FFFFFF' };

  return (
    <View style={styles.alertBox}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: allSelected }} onPress={toggleAll} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}>
          <Ionicons name={allSelected ? 'checkbox' : 'square-outline'} size={24} color={PRColors.ocean} />
          <Text style={styles.alertTitle}>Selecionar todos</Text>
        </Pressable>
        <Text style={styles.formHint}>{selected.length ? `${selected.length} ${noticeWord(selected.length)} selecionado${selected.length === 1 ? '' : 's'}` : `${notifications.length} ${noticeWord(notifications.length)}`}</Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {confirming ? (
          <>
            <Pressable accessibilityRole="button" onPress={runConfirmed} style={dangerButton}>
              <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 14 }}>Confirmar: excluir {confirmCount} {noticeWord(confirmCount)}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setConfirming(null)} style={lightButton}>
              <Text style={{ color: PRColors.ocean, fontWeight: '700', fontSize: 14 }}>Cancelar</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Pressable accessibilityRole="button" disabled={!selected.length} onPress={() => setConfirming('selected')} style={[lightButton, !selected.length && { opacity: 0.4 }]}>
              <Text style={{ color: PRColors.ocean, fontWeight: '700', fontSize: 14 }}>Excluir selecionados</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setConfirming('all')} style={lightButton}>
              <Text style={{ color: PRColors.ocean, fontWeight: '700', fontSize: 14 }}>Excluir todos</Text>
            </Pressable>
          </>
        )}
      </View>
      {notifications.map((notification) => (
        <DismissibleNotification
          notification={notification}
          accessToken={accessToken}
          onDismiss={onDismiss}
          selected={selected.includes(notification.id)}
          onToggle={() => toggleOne(notification.id)}
          key={notification.id}
        />
      ))}
    </View>
  );
}

function DismissibleNotification({ notification, accessToken, onDismiss, selected, onToggle }: { notification: AppNotification; accessToken: string; onDismiss: (id: string) => void; selected: boolean; onToggle: () => void }) {
  const translateX = useRef(new Animated.Value(0)).current;
  const dismiss = (direction: number = 1) => {
    Animated.timing(translateX, { toValue: direction * 500, duration: 180, useNativeDriver: true }).start(() => onDismiss(notification.id));
    void fetch(`${API_URL}/notifications/${notification.id}/read`, { method: 'PATCH', headers: { Authorization: `Bearer ${accessToken}` } });
  };
  const panResponder = useMemo(() => PanResponder.create({
    // So captura se for claramente horizontal, para nao brigar com o scroll vertical da lista.
    // 28/12: limiar menor (antes 20 e razao 1.5) e o gesto nao e' mais roubado pelo scroll no meio
    // do arrasto; solta com 60 pixels ou com um gesto rapido (antes so' passava de 80 pixels).
    onMoveShouldSetPanResponder: (_, gesture) =>
      Math.abs(gesture.dx) > 10 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.2,
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, gesture) => translateX.setValue(gesture.dx),
    onPanResponderRelease: (_, gesture) => {
      if (Math.abs(gesture.dx) > 60 || Math.abs(gesture.vx) > 0.6) dismiss(gesture.dx < 0 ? -1 : 1);
      else Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
    },
    onPanResponderTerminate: () => {
      Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
    },
  }), [notification.id]);
  return (
    <Animated.View style={[styles.alertItem, selected && { borderColor: PRColors.ocean, backgroundColor: '#E8EEFB' }, { transform: [{ translateX }] }]} {...panResponder.panHandlers}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: selected }} accessibilityLabel="Selecionar aviso" onPress={onToggle} hitSlop={8} style={{ minWidth: 32, minHeight: 32, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={selected ? 'checkbox' : 'square-outline'} size={24} color={PRColors.ocean} />
        </Pressable>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.alertTitle}>{notification.title}</Text>
          <Text style={styles.alertText}>{notification.message}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Excluir aviso" onPress={() => dismiss(1)} hitSlop={8} style={{ minWidth: 32, minHeight: 32, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="close" size={22} color={PRColors.ocean} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

function Today({
  completedToday,
  onComplete,
}: {
  completedToday: boolean;
  onComplete: () => void;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.headerLine}>
        <View>
          <Text style={styles.sectionLabel}>Hoje</Text>
          <Text style={styles.titleSmall}>Treino do dia</Text>
        </View>
        <View style={[styles.statusPill, completedToday && styles.donePill]}>
          <Text style={[styles.statusText, completedToday && styles.doneText]}>
            {completedToday ? 'Feito' : 'Pendente'}
          </Text>
        </View>
      </View>

      <SessionCard
        icon="walk"
        title="Corrida leve com caminhada"
        detail="35 min - Z2 - conforto respiratorio"
        note="Bloco principal de 22 min. Se precisar, alternar 3 min correndo e 1 min caminhando."
      />
      <SessionCard
        icon="barbell"
        title="Força geral"
        detail="3 series - RPE 7 - pausa 90s"
        note="Agachamento livre, ponte de gluteo, remada, prancha e panturrilha. Priorizar tecnica limpa."
      />

      <View style={styles.coachBox}>
        <Text style={styles.coachTitle}>Recomendação do motor</Text>
        <Text style={styles.coachText}>
          Semana de adaptacao. Manter conforto respiratorio e registrar sensacao apos o treino.
        </Text>
      </View>

      <Pressable style={[styles.primaryButton, completedToday && styles.disabledButton]} onPress={onComplete}>
        <Text style={styles.primaryButtonText}>{completedToday ? 'Treino registrado' : 'Marcar como feito'}</Text>
        <Ionicons name="checkmark-circle" size={18} color={PRColors.mineral} />
      </Pressable>
    </View>
  );
}

const WHEEL_ITEM_HEIGHT = 44;
const WHEEL_TYPES = ['wheel_number', 'wheel_pace', 'wheel_duration_hms', 'wheel_date'];

// Campos de digitar das respostas numericas da entrevista (ver src/typedAnswer.ts).
function TypedAnswer({ kind, initial, min, max, unit, onValue }: { kind: TypedKind; initial: unknown; min?: number; max?: number; unit?: string; onValue: (value: string | null) => void }) {
  const [parts, setParts] = useState(() => typedParts(kind, initial));
  const isDate = kind === 'wheel_date';
  const incomplete = parts.some((part) => part) && typedValue(kind, parts, min, max) === null;
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {TYPED_FIELDS[kind].map((label, index) => (
          <View key={label} style={{ flex: 1, gap: 4 }}>
            {label && !isDate ? <Text style={styles.formHint}>{label}</Text> : null}
            <TextInput
              style={styles.input}
              value={parts[index]}
              keyboardType="number-pad"
              placeholder={isDate ? label : kind === 'wheel_number' ? `Digite o número${unit ? ` (${unit})` : ''}` : '0'}
              maxLength={isDate ? 10 : kind === 'wheel_number' ? String(max).length : 2}
              onChangeText={(text) => {
                const next = [...parts];
                next[index] = isDate ? formatDateInputText(text) : text.replace(/\D/g, '');
                setParts(next);
                onValue(typedValue(kind, next, min, max));
              }}
            />
          </View>
        ))}
      </View>
      {incomplete ? <Text style={styles.formHint}>{kind === 'wheel_number' ? `Digite um número de ${min} a ${max}.` : isDate ? 'Digite a data completa, com dia, mês e ano.' : 'Confira os valores digitados.'}</Text> : null}
    </View>
  );
}
const WHEEL_VISIBLE_ITEMS = 5;

function WheelColumn({ values, selectedIndex, onChangeIndex, width }: { values: string[]; selectedIndex: number; onChangeIndex: (index: number) => void; width?: number }) {
  const scrollRef = useRef<ScrollView>(null);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 10/12/2026 (relato Android: a roda travava): quando a selecao veio da propria rolagem, nao reposiciona (o reposicionamento brigava com o dedo).
  const fromScroll = useRef<number | null>(null);
  const selectedRef = useRef(selectedIndex);
  selectedRef.current = selectedIndex;
  const paddingVertical = WHEEL_ITEM_HEIGHT * Math.floor(WHEEL_VISIBLE_ITEMS / 2);

  useEffect(() => {
    const own = fromScroll.current === selectedIndex;
    fromScroll.current = null;
    if (own) return;
    scrollRef.current?.scrollTo({ y: selectedIndex * WHEEL_ITEM_HEIGHT, animated: false });
  }, [selectedIndex, values.length]);

  useEffect(() => () => {
    if (settleTimer.current) clearTimeout(settleTimer.current);
  }, []);

  // Mesmo com tres eventos de rolagem redundantes, isso ainda falhou pra outra aluna (Duane) —
  // ou seja, depender so de deteccao de gesto de rolagem nao e confiavel o suficiente num
  // navegador/PWA. Por isso o toque direto (no item da lista, ou nos botoes -/+) continua sendo o
  // caminho PRINCIPAL e garantido: um "onPress" e um evento simples e sincrono, sem ambiguidade
  // de timing nenhuma — nao tem como ele "nao disparar" do jeito que um gesto de rolagem pode.
  //
  // 08/09: bug real reportado pela Thais — os tres eventos de rolagem (onScroll, onScrollEndDrag,
  // onMomentumScrollEnd) disparavam onChangeIndex DIRETO, cada um podendo reportar um indice
  // diferente do mesmo gesto de arrastar (onScrollEndDrag pega o offset no momento em que o dedo
  // solta, ainda em movimento por inercia; onMomentumScrollEnd pega o offset final de verdade).
  // Isso virava dois ou tres PUTs concorrentes pro mesmo campo na entrevista (ver `persist` em
  // GuidedInterview) — a resposta de um chegando fora de ordem podia mostrar "Nao consegui salvar"
  // mesmo com o valor certo ja salvo por outro, ou pior, um valor antigo sobrescrevendo o novo e
  // fazendo o useEffect acima puxar a roda de volta — o que a aluna via como "a roda parou de
  // responder ao arrasto". onScroll e onScrollEndDrag passam por um timer de espera de 150ms (so'
  // o ultimo indice reportado depois de 150ms sem novo evento e' enviado) porque o valor deles
  // ainda pode ser substituido por um evento seguinte do MESMO gesto.
  //
  // 08/09 (segunda rodada, mesmo caso — "quando aumento muito as medidas ele nao vai pra proxima"):
  // onMomentumScrollEnd e' diferente — ele so dispara quando a inercia da rolagem JA acabou de
  // verdade, entao o indice dele e' sempre o final, nada depois vai substituir. Antes ele passava
  // pelo MESMO timer de 150ms dos outros dois, o que somava uma espera extra desnecessaria DEPOIS
  // da roda ja ter parado visualmente — e quanto maior a distancia rolada (medidas indo de 30 a
  // 200, por exemplo), mais longa a inercia e mais essa espera extra se destacava, dando a
  // impressao de tela travada ("tem que dar um tempo pra ele"). Agora onMomentumScrollEnd confirma
  // na hora, sem esperar mais nada — so cancela um timer pendente dos outros dois eventos, caso
  // exista, pra nao mandar um indice antigo por cima do final.
  function reportIndexFromOffset(offsetY: number) {
    if (settleTimer.current) clearTimeout(settleTimer.current);
    const index = Math.max(0, Math.min(values.length - 1, Math.round(offsetY / WHEEL_ITEM_HEIGHT)));
    if (index === selectedRef.current) return; // inclui o aviso do posicionamento automatico, que nao e' resposta da pessoa
    settleTimer.current = setTimeout(() => { fromScroll.current = index; onChangeIndex(index); }, 150);
  }
  function reportIndexImmediately(offsetY: number) {
    if (settleTimer.current) clearTimeout(settleTimer.current);
    const index = Math.max(0, Math.min(values.length - 1, Math.round(offsetY / WHEEL_ITEM_HEIGHT)));
    if (index === selectedRef.current) return;
    fromScroll.current = index;
    onChangeIndex(index);
  }
  function step(delta: number) {
    onChangeIndex(Math.max(0, Math.min(values.length - 1, selectedIndex + delta)));
  }

  return (
    <View style={styles.wheelColumn}>
      <Pressable style={[styles.wheelStepButton, width ? { width } : null]} onPress={() => step(1)} disabled={selectedIndex >= values.length - 1}>
        <Ionicons name="chevron-up" size={20} color={selectedIndex >= values.length - 1 ? '#cbd5e1' : PRColors.ocean} />
      </Pressable>
      <View style={[styles.wheelScrollBox, width ? { width } : null]}>
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          snapToInterval={WHEEL_ITEM_HEIGHT}
          decelerationRate="fast"
          nestedScrollEnabled
          contentContainerStyle={{ paddingVertical }}
          scrollEventThrottle={16}
          onScroll={(event) => reportIndexFromOffset(event.nativeEvent.contentOffset.y)}
          onScrollEndDrag={(event) => reportIndexFromOffset(event.nativeEvent.contentOffset.y)}
          onMomentumScrollEnd={(event) => reportIndexImmediately(event.nativeEvent.contentOffset.y)}
        >
          {values.map((label, index) => (
            <Pressable key={`${label}-${index}`} style={styles.wheelItem} onPress={() => onChangeIndex(index)}>
              <Text style={index === selectedIndex ? styles.wheelValueActive : styles.wheelValue}>{label}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <View pointerEvents="none" style={[styles.wheelHighlight, { top: paddingVertical }]} />
      </View>
      <Pressable style={styles.wheelStepButton} onPress={() => step(-1)} disabled={selectedIndex <= 0}>
        <Ionicons name="chevron-down" size={20} color={selectedIndex <= 0 ? '#cbd5e1' : PRColors.ocean} />
      </Pressable>
    </View>
  );
}

function WheelPicker({ columns }: { columns: Array<{ label?: string; values: string[]; selectedIndex: number; onChangeIndex: (index: number) => void; width?: number }> }) {
  return (
    <View style={styles.wheelPickerRow}>
      {columns.map((column, index) => (
        <View key={index} style={styles.wheelColumnWrap}>
          <WheelColumn values={column.values} selectedIndex={column.selectedIndex} onChangeIndex={column.onChangeIndex} width={column.width} />
          {column.label ? <Text style={styles.wheelColumnLabel}>{column.label}</Text> : null}
        </View>
      ))}
    </View>
  );
}

function Dropdown({ options, value, onChange, placeholder = 'Selecione uma opção' }: { options: InterviewOption[]; value: unknown; onChange: (value: string) => void; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const selected = options.find((item) => item.value === value);
  return (
    <View>
      <Pressable style={styles.dropdownField} onPress={() => setOpen(true)}>
        <Text style={selected ? styles.dropdownFieldText : styles.dropdownFieldPlaceholder}>{selected ? selected.label : placeholder}</Text>
        <Ionicons name="chevron-down" size={18} color="#6b7280" />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.dropdownOverlay} onPress={() => setOpen(false)}>
          <View style={styles.dropdownSheet}>
            <ScrollView>
              {options.map((item) => (
                <Pressable key={item.value} style={styles.interviewDropdownOption} onPress={() => { onChange(item.value); setOpen(false); }}>
                  <Text style={item.value === value ? styles.interviewDropdownOptionTextActive : styles.interviewDropdownOptionText}>{item.label}</Text>
                  {item.value === value ? <Ionicons name="checkmark" size={18} color={PRColors.ocean} /> : null}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

function MultiDropdown({ options, value, onChange, placeholder = 'Selecione uma ou mais opções' }: { options: InterviewOption[]; value: unknown; onChange: (value: string[]) => void; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const selectedValues = Array.isArray(value) ? value : [];
  const selectedLabels = options.filter((item) => selectedValues.includes(item.value)).map((item) => item.label);
  function toggle(optionValue: string) {
    onChange(selectedValues.includes(optionValue) ? selectedValues.filter((entry) => entry !== optionValue) : [...selectedValues, optionValue]);
  }
  return (
    <View>
      <Pressable style={styles.dropdownField} onPress={() => setOpen(true)}>
        <Text style={selectedLabels.length ? styles.dropdownFieldText : styles.dropdownFieldPlaceholder} numberOfLines={2}>{selectedLabels.length ? selectedLabels.join(', ') : placeholder}</Text>
        <Ionicons name="chevron-down" size={18} color="#6b7280" />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.dropdownOverlay} onPress={() => setOpen(false)}>
          <View style={styles.dropdownSheet}>
            <ScrollView>
              {options.map((item) => {
                const checked = selectedValues.includes(item.value);
                return (
                  <Pressable key={item.value} style={styles.interviewDropdownOption} onPress={() => toggle(item.value)}>
                    <Text style={checked ? styles.interviewDropdownOptionTextActive : styles.interviewDropdownOptionText}>{item.label}</Text>
                    <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={18} color={checked ? PRColors.ocean : '#9ca3af'} />
                  </Pressable>
                );
              })}
            </ScrollView>
            <Pressable style={styles.dropdownDoneButton} onPress={() => setOpen(false)}><Text style={styles.dropdownDoneButtonText}>Pronto</Text></Pressable>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

function GuidedInterview({ accessToken, userName, onLater, onComplete, questions = interviewQuestions, mode = 'onboarding', restartFromStart = false }: { accessToken: string; userName: string; onLater: () => void; onComplete: () => void; questions?: InterviewQuestion[]; mode?: 'onboarding' | 'reassessment' | 'quickIntake' | 'fixModule'; restartFromStart?: boolean }) {
  const [answers, setAnswers] = useState<InterviewAnswers>({});
  const [step, setStep] = useState(0);
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [helpOpen, setHelpOpen] = useState(false);
  const [cepStatus, setCepStatus] = useState('');
  // 04/09: bug real reportado por uma aluna — sem isso, a pergunta de CEP EXIGIA que a busca
  // automatica (ViaCEP) desse certo pra liberar "Continuar", sem nenhum jeito de digitar o
  // endereco na mao. Se o CEP nao existe no ViaCEP (comum em condominios/loteamentos novos) ou a
  // API falha, a pessoa ficava travada pra sempre no meio da entrevista, perto do fim. Agora tem
  // uma saida manual.
  const [cepManualEntry, setCepManualEntry] = useState(false);
  // "quickIntake" (18/08, Bloco 2) reaproveita o MESMO registro/load/save da entrevista principal (mesma tabela, mesmas answers) — so o endpoint de conclusao muda, pra gravar
  // quickIntakeCompletedAt em vez de completedAt. (26/10/2026: nao existe mais o modo "routine": a rotina tem formulario, API e persistencia proprios.)
  const loadUrl = mode === 'reassessment' ? `${API_URL}/me/reassessment` : `${API_URL}/me/onboarding`;
  const answerUrl = mode === 'reassessment' ? `${API_URL}/me/reassessment/answer` : `${API_URL}/me/onboarding/answer`;
  const completeUrl = mode === 'reassessment'
    ? `${API_URL}/me/reassessment/complete`
    : mode === 'quickIntake'
      ? `${API_URL}/me/onboarding/complete-quick-intake`
      : `${API_URL}/me/onboarding/complete`;

  // 12/12/2026: o que fica escondido e' decidido ao abrir a entrevista, nunca pela resposta dada agora (ver src/interviewSkip.ts).
  const [hiddenKeys, setHiddenKeys] = useState<string[]>([]);
  const visibleQuestions = useMemo(() => questions.filter((question) => {
    if (hiddenKeys.includes(question.key)) return false;
    if (!question.condition) return true;
    if (question.condition(answers)) return true;
    // 10/09: em fixModule, uma pergunta que ja foi respondida mas cuja condition a ocultaria
    // (ex: objective tem `condition: a => a.objective === undefined` para pular se veio do
    // quickIntake) deve aparecer mesmo assim — o aluno quer poder alterar respostas ja salvas.
    // Condições de relevância (ex: isCurrentlyRunning) continuam sendo respeitadas: se a
    // pergunta nunca foi respondida e a condition é false, fica oculta normalmente.
    if (mode === 'fixModule' && answers[question.key] !== undefined) return true;
    return false;
  }), [answers, questions, mode, hiddenKeys]);
  const rawQuestion = visibleQuestions[Math.min(step, Math.max(visibleQuestions.length - 1, 0))];
  // Só a apresentação é acentuada; chave, valores das opções e módulo (usados em comparações e dados guardados) continuam os originais.
  const question = rawQuestion ? localizeQuestion(rawQuestion) : undefined;
  const value = question ? answers[question.key] : undefined;

  useEffect(() => {
    const maxStep = Math.max(visibleQuestions.length - 1, 0);
    if (step > maxStep) setStep(maxStep);
  }, [visibleQuestions.length, step]);

  // IMPORTANTE: nao fixamos mais um valor de resposta so porque a roda de selecao precisa
  // mostrar ALGUMA posicao destacada visualmente. Isso ja causou um bug real: duas alunas
  // tiveram valores de fabrica (1 km, 6:00/km, 30 min) salvos como se fossem respostas reais,
  // porque o "Continuar" considerava a pergunta respondida so por existir um valor de exibicao,
  // mesmo sem a pessoa ter tocado na roda. Cada renderizacao de roda (mais abaixo) ja calcula seu
  // proprio valor padrao de EXIBICAO quando a resposta ainda esta vazia — isso nao grava nada em
  // `answers`. So gravamos de verdade quando `onChangeIndex` dispara (ou seja, a pessoa realmente
  // interagiu), e `hasAnswer()` exige `value !== undefined`, entao "Continuar" fica bloqueado ate
  // a interacao real acontecer.
  const assessedWeight = interviewDecimal(answers.personal_weight);
  const assessedBodyFat = interviewDecimal(answers.body_fat_percentage);
  const calculatedFatMass = assessedWeight !== null && assessedBodyFat !== null ? Math.round(assessedWeight * assessedBodyFat) / 100 : null;
  const calculatedLeanMass = assessedWeight !== null && calculatedFatMass !== null ? Math.round((assessedWeight - calculatedFatMass) * 10) / 10 : null;

  useEffect(() => {
    loadInterviewState(loadUrl, accessToken).then((state) => {
      const loadedAnswers = state?.answers ?? {};
      if (mode === 'onboarding' && !loadedAnswers.personal_name && userName) loadedAnswers.personal_name = userName;
      // Valor so' de exibicao (nunca enviado ao servidor: as respostas sao salvas uma a uma pela chave respondida).
      if (mode === 'reassessment') loadedAnswers.__objective_current = state?.currentGoal ?? '';
      const answeredInQuickIntake = mode === 'onboarding' ? keysAnsweredInQuickIntake(loadedAnswers) : [];
      setHiddenKeys(answeredInQuickIntake);
      setAnswers(loadedAnswers);
      // "routine" reaproveita o MESMO registro de entrevista (mesmas answers) so pra reusar o
      // load/save — completedAt e currentStep ali sao da entrevista inteira (ja concluida antes
      // do pagamento), nao tem nada a ver com a rotina em si. Por isso sempre comeca do zero,
      // nunca herda "ja concluido" nem retoma um passo no meio de outra pergunta.
      if (mode === 'fixModule') {
        // 09/09: correcao por modulo — sempre comeca do zero (passo 0), nunca herda o completedAt
        // da entrevista original (que estaria true pra alunos ativos) e ja pula a intro screen
        // (started=true), pois o aluno ja conhece o fluxo e sabe o que quer corrigir.
        setFinished(false);
        setStep(0);
        setStarted(true);
      } else if (mode === 'quickIntake') {
        // "concluido" aqui e' quickIntakeCompletedAt, nao completedAt (que so existe depois da
        // entrevista completa, pos-pagamento — nunca preenchido nessa etapa).
        setFinished(Boolean(state?.quickIntakeCompletedAt));
        if ((state?.currentStep ?? 0) > 0 && !state?.quickIntakeCompletedAt) {
          setStep(state?.currentStep ?? 0);
          setStarted(true);
        }
      } else {
        setFinished(Boolean(state?.completedAt));
        if (restartFromStart) {
          setStep(0);
          setStarted(true);
        } else if ((state?.currentStep ?? 0) > 0 && !state?.completedAt) {
          // 10/09: BUG CRITICO — quando o aluno vem do quickIntake (quickIntakeCompletedAt
          // existe mas completedAt nao), o currentStep gravado no banco e' o ultimo passo
          // do quickIntake. Mas as visibleQuestions da entrevista completa (mainInterviewQuestions)
          // tem indices completamente diferentes: passo 7 do quickIntake cai em "Experiencia com
          // agachamento" na entrevista completa, pulando running_experience, longest_distance,
          // weekly_running_km, best_comfortable_pace, etc. Resultado: entrevista marcada como
          // concluida sem dados de corrida. Correcao: quando vem do quickIntake, sempre comecar
          // do passo 0 — o aluno ja conhece o fluxo e as respostas anteriores ficam pre-preenchidas.
          // 12/12/2026: contas novas ganham quickIntakeCompletedAt no cadastro sem ter respondido as 5 perguntas, e voltavam
          // sempre ao comeco. So' conta como vindo das perguntas rapidas quem tem respostas delas.
          const fromQuickIntake = answeredInQuickIntake.length > 0;
          // 12/12/2026: a tela 'welcome_intro' saiu da lista; quem ja passou por ela guardou um passo a mais.
          const savedStep = Math.max(0, (state?.currentStep ?? 0) - (loadedAnswers.welcome_intro !== undefined ? 1 : 0));
          setStep(fromQuickIntake ? 0 : savedStep);
          setStarted(true);
        }
      }
      setLoading(false);
    });
  }, [accessToken, userName, loadUrl, mode, restartFromStart]);

  async function persist(key: string, nextValue: InterviewAnswer, nextStep = step) {
    setSaving(true);
    setStatus('');
    // Primeira pergunta respondida == inicio da entrevista para fins de rastreamento.
    if (nextStep === 0 && mode === 'onboarding') trackFunnel('interview_started');
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 20000);
    try {
      const response = await fetch(answerUrl, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, value: nextValue, currentStep: nextStep }),
        signal: abort.signal,
      });
      if (!response.ok) throw new Error('save');
      if (mode === 'onboarding') trackFunnel('question_answered', { questionId: key });
      return true;
    } catch {
      if (mode === 'onboarding') trackFunnel('question_error', { questionId: key, metadata: { step: nextStep } });
      setStatus('Não consegui salvar esta resposta. Tente novamente.');
      return false;
    } finally {
      clearTimeout(timer);
      setSaving(false);
    }
  }

  // 06/09: logica de conclusao extraida de next() — chamada por next() e skip() apos salvar.
  async function finishOrAdvance(nextStep: number) {
    if (nextStep < visibleQuestions.length) {
      setStep(nextStep);
      setHelpOpen(false);
      setStatus('');
      return;
    }
    // 09/09: fixModule nao tem endpoint de conclusao formal — as respostas ja foram salvas
    // pergunta a pergunta via PUT /me/onboarding/answer. Apenas notifica o treinador e exibe
    // a tela de confirmacao. Chamada nao bloqueante: se falhar, o aluno ainda ve o "Tudo certo".
    // 10/09: adicionado POST fix-completed para avisar o treinador via Telegram.
    if (mode === 'fixModule') {
      void fetch(`${API_URL}/me/onboarding/fix-completed`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      }).catch(() => undefined);
      setFinished(true);
      return;
    }
    setSaving(true);
    let response: Response;
    try {
      response = await fetchWithRetry(completeUrl, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
    } catch {
      setStatus('Não consegui conectar. Verifique sua internet e tente novamente.');
      setSaving(false);
      return;
    }
    try {
      if (!response.ok) {
        const data = await response.json().catch(() => ({} as { message?: string }));
        const message = typeof data.message === 'string' ? data.message : 'Não consegui concluir. Revise as respostas e tente novamente.';
        const missingKeys = message
          .replace('Faltam respostas obrigatorias: ', '')
          .replace(/\.$/, '')
          .split(',')
          .map((key: string) => key.trim());
        const targetIndex = visibleQuestions.findIndex((q) => missingKeys.includes(q.key));
        if (targetIndex >= 0) {
          setStep(targetIndex);
          setHelpOpen(false);
          setStatus('Faltou responder a pergunta abaixo, te levamos direto pra ela.');
        } else {
          setStatus(message);
        }
        return;
      }
      if (mode === 'onboarding') trackFunnel('interview_completed');
      setFinished(true);
    } catch {
      setStatus('Não consegui concluir. Revise as respostas e tente novamente.');
    } finally {
      setSaving(false);
    }
  }

  // 06/09: pula a pergunta atual salvando null explicitamente (o aluno escolheu nao responder).
  // Nao disponivel para CPF e telefone (obrigatorios para cobranca e contato).
  async function skip() {
    if (!question) return;
    setSaving(true);
    setStatus('');
    try {
      const response = await fetch(answerUrl, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: question.key, value: null, currentStep: step + 1 }),
      });
      if (!response.ok) throw new Error('save');
      const nextAnswers = { ...answers };
      delete (nextAnswers as Record<string, unknown>)[question.key];
      setAnswers(nextAnswers);
      await finishOrAdvance(step + 1);
    } catch {
      setStatus('Não consegui salvar. Verifique sua internet e tente novamente.');
    } finally {
      setSaving(false);
    }
  }

  async function choose(nextValue: InterviewAnswer) {
    if (!question) return;
    // 04/09: achado real (pedido do Elton, caso Silvia) — antes, `setAnswers` rodava ANTES do
    // `persist` confirmar sucesso. Isso significa que o "Continuar" liberava na hora que a pessoa
    // tocava numa opcao, mesmo que o salvamento no servidor falhasse silenciosamente logo em
    // seguida (rede instavel, por exemplo) — ela podia avancar achando que respondeu, sem a
    // resposta nunca ter chegado no banco. Agora so' marca como respondido depois que o servidor
    // confirma — se falhar, a pergunta continua sem resposta de verdade e o "Continuar" continua
    // bloqueado, com uma mensagem clara em vez de deixar passar batido.
    const saved = await persist(question.key, nextValue, step);
    if (!saved) return;
    const nextAnswers = { ...answers, [question.key]: nextValue };
    setAnswers(nextAnswers);
  }

  async function lookupCep(rawDigits: string) {
    setCepStatus('Buscando endereço...');
    try {
      const response = await fetch(`https://viacep.com.br/ws/${rawDigits}/json/`);
      const data = await response.json();
      if (!response.ok || data.erro) {
        setCepStatus('CEP não encontrado. Confira os números e tente novamente.');
        setAnswers((current) => {
          const next = { ...current };
          delete next.personal_address_street;
          delete next.personal_address_neighborhood;
          delete next.personal_address_city;
          delete next.personal_address_state;
          return next;
        });
        return;
      }
      const street = String(data.logradouro ?? '');
      const neighborhood = String(data.bairro ?? '');
      const city = String(data.localidade ?? '');
      const state = String(data.uf ?? '');
      setAnswers((current) => ({
        ...current,
        personal_address_street: street,
        personal_address_neighborhood: neighborhood,
        personal_address_city: city,
        personal_address_state: state,
      }));
      setCepStatus(`Endereco encontrado: ${[street, neighborhood].filter(Boolean).join(', ')}${street || neighborhood ? ' - ' : ''}${city}/${state}`);
      await Promise.all([
        persist('personal_address_street', street, step),
        persist('personal_address_neighborhood', neighborhood, step),
        persist('personal_address_city', city, step),
        persist('personal_address_state', state, step),
      ]);
    } catch {
      setCepStatus('Não consegui buscar o CEP agora. Verifique sua internet e tente novamente.');
    }
  }

  function hasAnswer() {
    if (!question || question.optional || question.type === 'notice') return true;
    if (question.type === 'wheel_number' || question.type === 'wheel_pace' || question.type === 'wheel_duration_hms') return value !== undefined;
    if (Array.isArray(value)) return value.length > 0;
    if (question.type === 'date' || question.type === 'wheel_date') return dateInputValueToIso(String(value ?? '')) !== null;
    if (question.type === 'cpf') return isValidCpf(String(value ?? ''));
    if (question.type === 'phone') return String(value ?? '').replace(/\D/g, '').length === 11;
    // No modo manual, so exigimos cidade e estado preenchidos a mao (rua/bairro continuam
    // opcionais) — nao trava mais esperando o ViaCEP encontrar algo que pode nao existir la.
    // 13/11/2026 (pedido de Elton): o endereco completo e' importante. Agora rua e bairro tambem sao exigidos; quando o ViaCEP devolve o CEP sem rua/bairro (CEP geral de cidade pequena) os campos aparecem para preencher.
    if (question.type === 'cep') {
      const filledAddress = (key: string) => Boolean(String(answers[key] ?? '').trim());
      return cepManualEntry
        ? filledAddress('personal_address_city') && filledAddress('personal_address_state') && filledAddress('personal_address_street') && filledAddress('personal_address_neighborhood')
        : String(value ?? '').replace(/\D/g, '').length === 8 && filledAddress('personal_address_city') && filledAddress('personal_address_street') && filledAddress('personal_address_neighborhood');
    }
    return value !== undefined && value !== null && String(value).trim() !== '';
  }

  async function next() {
    if (!question || !hasAnswer()) {
      setStatus(question?.type === 'wheel_date' ? 'Digite a data completa para continuar.' : question?.type === 'date' ? 'Selecione uma data valida.' : question?.type === 'wheel_number' || question?.type === 'wheel_pace' || question?.type === 'wheel_duration_hms' ? 'Digite sua resposta para continuar.' : question?.type === 'cpf' ? 'Digite um CPF valido. Confira se os numeros estao corretos.' : question?.type === 'phone' ? 'Digite um numero de WhatsApp valido, com DDD (11 numeros).' : question?.type === 'cep' ? 'Digite um CEP valido e aguarde o endereco ser encontrado.' : 'Responda para continuar.');
      return;
    }
    // A segunda e a terceira maior distancia tem que ser menores ou iguais a distancia anterior
    // (maior <= maior, segunda <= primeira, terceira <= segunda) — sem isso, respostas fora de
    // ordem confundem o treinador ao ler a entrevista.
    if (question.key === 'second_longest_distance_recent' || question.key === 'third_longest_distance_recent') {
      const baselineKey = question.key === 'second_longest_distance_recent' ? 'longest_distance' : 'second_longest_distance_recent';
      const baselineRank = numberAnswerRank(answers[baselineKey]);
      const currentRank = numberAnswerRank(value);
      if (baselineRank !== null && currentRank !== null && currentRank > baselineRank) {
        setStatus('Essa distância não pode ser maior que a anterior. Revise sua resposta.');
        return;
      }
    }
    // 06/09: campo opcional — nao bloqueia o avanco se o save falhar (rede instavel).
    // O erro ja apareceu em persist(); limpa a mensagem e continua sem travar o aluno.
    const saved = await persist(question.key, question.type === 'notice' ? true : value ?? '', step + 1);
    if (!saved && (!question.optional || WHEEL_TYPES.includes(question.type))) return;
    if (!saved) setStatus('');
    await finishOrAdvance(step + 1);
  }

  async function reviewInterview() {
    setSaving(true);
    setStatus('');
    try {
      const response = await fetch(`${API_URL}/me/onboarding/reopen`, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` } });
      if (!response.ok) throw new Error('reopen');
      setFinished(false);
      setStarted(true);
      setStep(0);
    } catch {
      setStatus('Não consegui abrir a entrevista para revisao.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <View style={styles.section}><Text style={styles.statusMessage}>{mode === 'reassessment' ? 'Abrindo sua reavaliacao...' : 'Abrindo sua entrevista...'}</Text></View>;
  if (finished && mode === 'quickIntake') return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>Perguntas concluídas</Text>
      <Text style={styles.titleSmall}>Próximo passo: confirmar sua assinatura</Text>
      <Text style={styles.copyTight}>Falta só isso para começar. Depois da assinatura você completa uma entrevista rápida e cadastra sua rotina e a IA monta o seu programa de treino. R$19,90 por mês, cancele quando quiser, sem multa.</Text>
      <Pressable style={styles.primaryButton} onPress={onComplete}><Text style={styles.primaryButtonText}>{answers.objective === 'Comecar a correr' ? 'Quero comecar meus treinos' : 'Quero comecar minha preparacao'}</Text><Ionicons name="arrow-forward" size={18} color={PRColors.mineral} /></Pressable>
      {status ? <Text style={styles.statusMessage}>{status}</Text> : null}
    </View>
  );
  if (finished) return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>{mode === 'reassessment' ? 'Reavaliacao concluida' : mode === 'fixModule' ? 'Respostas atualizadas' : 'Entrevista concluida'}</Text>
      <Text style={styles.titleSmall}>{mode === 'reassessment' ? 'Obrigado por atualizar seus dados' : mode === 'fixModule' ? 'Tudo certo' : 'Proximo passo: sua rotina de treinos'}</Text>
      <Text style={styles.copyTight}>
        {mode === 'reassessment'
          ? 'Suas respostas foram salvas. Seu treinador vai revisar sua evolucao e ajustar seu treino conforme necessario.'
            : mode === 'fixModule'
              ? 'Suas respostas foram salvas. Essas informacoes serao usadas na proxima geracao de treino.'
              : 'Parabens por completar sua entrevista! Seus dados foram salvos. O proximo passo e cadastrar a sua rotina de treinos (os dias e o tempo que voce tem disponivel): o seu programa e montado com base nela.'}
      </Text>
      <Pressable style={styles.primaryButton} onPress={onComplete}><Text style={styles.primaryButtonText}>{mode === 'reassessment' ? 'Voltar ao treino' : mode === 'fixModule' ? 'Voltar' : 'Continuar'}</Text><Ionicons name="arrow-forward" size={18} color={PRColors.mineral} /></Pressable>
      {mode === 'onboarding' ? <Pressable style={styles.secondaryButton} onPress={reviewInterview} disabled={saving}><Text style={styles.secondaryButtonText}>Revisar minhas respostas</Text></Pressable> : null}
      {status ? <Text style={styles.statusMessage}>{status}</Text> : null}
    </View>
  );
  if (!started && mode === 'quickIntake') return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>Primeiro acesso</Text>
      <Text style={styles.titleSmall}>Quero conhecer um pouco de você primeiro</Text>
      <Text style={styles.copyTight}>São só 5 perguntas rapidas, leva menos de 2 minutos. Não e um formulário qualquer: a cada resposta sua, a gente já ajusta o que vem a seguir, porque seu treino também não vai ser um modelo pronto igual pro resto da turma. E o primeiro passo pra entender de onde você parte e pra onde quer chegar.</Text>
      <Pressable style={styles.primaryButton} onPress={() => setStarted(true)}><Text style={styles.primaryButtonText}>Começar</Text><Ionicons name="chatbubbles" size={18} color={PRColors.mineral} /></Pressable>
    </View>
  );
  if (!started) return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>{mode === 'reassessment' ? 'Reavaliacao periodica' : 'Primeiro acesso'}</Text>
      <Text style={styles.titleSmall}>{mode === 'reassessment' ? 'Vamos atualizar seus dados' : 'Vamos conhecer você'}</Text>
      <Text style={styles.copyTight}>
        {mode === 'reassessment'
          ? 'De tempos em tempos pedimos para voce responder algumas perguntas rapidas, para atualizarmos seu treino e acompanharmos sua evolucao ao longo do tempo.'
          : 'Este é um dos momentos mais importantes da sua jornada no Panzeri Run. Antes de criar o seu programa de treinos, precisamos conhecer você: seus objetivos, suas dificuldades e suas possibilidades.\n\nReserve de 10 a 15 minutos para responder com calma. Não tenha pressa: queremos entregar um treino realmente personalizado e com qualidade, que reflita o seu momento atual. Suas respostas ficam salvas e você pode parar e continuar depois.\n\nSeja sincero nas respostas, pois elas serão o nosso ponto de partida. E não se preocupe: a partir de agora vamos avaliar seu desenvolvimento e ajustar seu programa de acordo com o que você conseguir realmente realizar e evoluir.'}
      </Text>
      <Pressable style={styles.primaryButton} onPress={() => setStarted(true)}><Text style={styles.primaryButtonText}>Sim, começar agora</Text><Ionicons name="chatbubbles" size={18} color={PRColors.mineral} /></Pressable>
      <Pressable style={styles.secondaryButton} onPress={onLater}><Text style={styles.secondaryButtonText}>Fazer depois</Text></Pressable>
    </View>
  );

  // 10/09: guard — se visibleQuestions estiver vazio (answers ainda carregando + condicoes
  // bloqueando todas as perguntas ao mesmo tempo), nao renderiza pergunta em branco.
  if (!question) return <View style={styles.section}><Text style={styles.statusMessage}>Carregando perguntas...</Text></View>;

  // Numeramos a pergunta atual de proposito, mas NUNCA mostramos quanto falta (nada de "8 de 22")
  // — o numero de perguntas visiveis muda dinamicamente conforme as respostas (condicionais de
  // saude/corrida), entao um total "fixo" seria ate enganoso. Mostrar so o quanto ja foi
  // respondido (sem revelar o que falta) usa o vies de perda a favor da conclusao: quem ja
  // investiu varias respostas tende a nao querer abandonar. A barra cresce a cada pergunta mas
  // nunca chega visualmente ao fim, pelo mesmo motivo.
  const progress = Math.min(92, (step + 1) * 5);
  // Reacao contextual da pergunta ANTERIOR (nao da atual) — mostrada acima da pergunta atual, so
  // pras 5 perguntas rapidas (unico modo que define ack/ackFragment nas opcoes hoje).
  const previousQuestion = mode === 'quickIntake' && step > 0 ? visibleQuestions[step - 1] : null;
  const previousAck = previousQuestion ? computeQuickIntakeAck(previousQuestion, answers[previousQuestion.key]) : null;
  return (
    <View style={styles.section}>
      <View style={styles.interviewTop}><Text style={styles.sectionLabel}>{question ? accentPt(question.module) : ''}</Text><Text style={styles.interviewCounter}>Pergunta {step + 1}</Text></View>
      <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${progress}%` }]} /></View>
      {previousAck ? <View style={styles.quickIntakeAckBox}><Text style={styles.quickIntakeAckText}>{previousAck}</Text></View> : null}
      <Text style={styles.interviewQuestion}>{question?.prompt.replace('{{objective}}', String(answers.__objective_current || 'o objetivo que voce informou antes'))}{question && !question.optional && question.type !== 'notice' ? <Text style={styles.requiredMark}> *</Text> : null}</Text>
      {question?.help ? <Pressable style={styles.helpButton} onPress={() => setHelpOpen(!helpOpen)}><Ionicons name="information-circle-outline" size={18} color={PRColors.ocean} /><Text style={styles.helpButtonText}>Entenda</Text></Pressable> : null}
      {helpOpen ? <Text style={styles.formHint}>{question?.help}</Text> : null}

      {(question?.type === 'single' || question?.type === 'scale') ? <View style={question.type === 'scale' ? styles.scaleGrid : styles.answerList}>{(question.type === 'scale' ? Array.from({ length: 10 }, (_, i) => option(String(i + 1))) : question.options ?? []).map((item) => { const selected = value === item.value || (question.type === 'scale' && value === Number(item.value)); return <Pressable key={item.value} style={[styles.answerButton, selected && styles.answerButtonActive, question.type === 'scale' && styles.scaleButton]} onPress={() => choose(question.type === 'scale' ? Number(item.value) : item.value)}><Text style={[styles.answerButtonText, selected && styles.answerButtonTextActive]}>{item.label}</Text></Pressable>; })}</View> : null}
      {question?.type === 'dropdown_single' ? <Dropdown options={question.options ?? []} value={value} onChange={(nextValue) => choose(nextValue)} /> : null}
      {question?.type === 'dropdown_multi' ? <MultiDropdown options={question.options ?? []} value={value} onChange={(nextValue) => choose(nextValue)} /> : null}
      {question?.type === 'multi' ? <View style={styles.answerList}>{question.options?.map((item) => { const selected = Array.isArray(value) && value.includes(item.value); return <Pressable key={item.value} style={[styles.answerButton, selected && styles.answerButtonActive]} onPress={() => choose(selected ? (value as string[]).filter((entry) => entry !== item.value) : [...(Array.isArray(value) ? value : []), item.value])}><Text style={[styles.answerButtonText, selected && styles.answerButtonTextActive]}>{item.label}</Text></Pressable>; })}</View> : null}
      {(question?.type === 'text' || question?.type === 'number' || question?.type === 'number_or_unknown') ? <TextInput style={styles.input} value={value === 'unknown' || value === 'automatic' ? '' : String(value ?? '')} keyboardType={question.type === 'text' ? 'default' : 'decimal-pad'} placeholder={question.optional ? 'Opcional' : 'Digite sua resposta'} onChangeText={(text) => setAnswers({ ...answers, [question.key]: text })} /> : null}
      {question?.type === 'date' ? <TextInput style={styles.input} value={String(value ?? '')} keyboardType="number-pad" maxLength={10} placeholder="dd/mm/aaaa" onChangeText={(text) => setAnswers({ ...answers, [question.key]: formatDateInputText(text) })} /> : null}
      {question?.type === 'cpf' ? <TextInput style={styles.input} value={String(value ?? '')} keyboardType="number-pad" maxLength={14} placeholder="Somente números" onChangeText={(text) => setAnswers({ ...answers, [question.key]: formatCpfInputText(text) })} /> : null}
      {question?.type === 'phone' ? <TextInput style={styles.input} value={String(value ?? '')} keyboardType="number-pad" maxLength={15} placeholder="(11) 98765-4321" onChangeText={(text) => setAnswers({ ...answers, [question.key]: formatPhoneInputText(text) })} /> : null}
      {question?.type === 'cep' ? (() => {
        const questionKey = question.key;
        if (cepManualEntry) {
          return (
            <View>
              <Text style={styles.formHint}>Digite seu endereço manualmente:</Text>
              <TextInput style={styles.input} value={String(answers.personal_address_street ?? '')} placeholder="Rua/Av." onChangeText={(text) => { setAnswers((current) => ({ ...current, personal_address_street: text })); void persist('personal_address_street', text, step); }} />
              <TextInput style={styles.input} value={String(answers.personal_address_neighborhood ?? '')} placeholder="Bairro" onChangeText={(text) => { setAnswers((current) => ({ ...current, personal_address_neighborhood: text })); void persist('personal_address_neighborhood', text, step); }} />
              <TextInput style={styles.input} value={String(answers.personal_address_city ?? '')} placeholder="Cidade" onChangeText={(text) => { setAnswers((current) => ({ ...current, personal_address_city: text })); void persist('personal_address_city', text, step); }} />
              <TextInput style={styles.input} value={String(answers.personal_address_state ?? '')} placeholder="Estado (UF)" maxLength={2} autoCapitalize="characters" onChangeText={(text) => { const upper = text.toUpperCase(); setAnswers((current) => ({ ...current, personal_address_state: upper })); void persist('personal_address_state', upper, step); }} />
              <Pressable style={styles.decimalButton} onPress={() => { setCepManualEntry(false); setCepStatus(''); }}><Text style={styles.decimalButtonText}>Tentar buscar pelo CEP de novo</Text></Pressable>
            </View>
          );
        }
        return (
          <View>
            <TextInput
              style={styles.input}
              value={String(value ?? '')}
              keyboardType="number-pad"
              maxLength={9}
              placeholder="00000-000"
              onChangeText={(text) => {
                const formatted = formatCepInputText(text);
                setAnswers((current) => ({ ...current, [questionKey]: formatted }));
                const digits = formatted.replace(/\D/g, '');
                if (digits.length === 8) void lookupCep(digits);
                else setCepStatus('');
              }}
            />
            {cepStatus ? <Text style={styles.formHint}>{cepStatus}</Text> : null}
            {answers.personal_address_city && (!String(answers.personal_address_street ?? '').trim() || !String(answers.personal_address_neighborhood ?? '').trim()) ? (
              <View>
                <Text style={styles.formHint}>Este CEP não trouxe a rua ou o bairro. Complete para seguir:</Text>
                <TextInput style={styles.input} value={String(answers.personal_address_street ?? '')} placeholder="Rua/Av." onChangeText={(text) => { setAnswers((current) => ({ ...current, personal_address_street: text })); void persist('personal_address_street', text, step); }} />
                <TextInput style={styles.input} value={String(answers.personal_address_neighborhood ?? '')} placeholder="Bairro" onChangeText={(text) => { setAnswers((current) => ({ ...current, personal_address_neighborhood: text })); void persist('personal_address_neighborhood', text, step); }} />
              </View>
            ) : null}
            {/* 04/09: saida pra quem o ViaCEP nao encontra ou a busca falha — sem isso a pessoa
                ficava travada sem conseguir avancar na entrevista, ver comentario no hasAnswer(). */}
            <Pressable style={styles.decimalButton} onPress={() => setCepManualEntry(true)}><Text style={styles.decimalButtonText}>Não encontrei meu CEP, digitar endereço manualmente</Text></Pressable>
          </View>
        );
      })() : null}
      {question?.key === 'personal_address_number' && answers.personal_address_city ? <Text style={styles.formHint}>{[answers.personal_address_street, answers.personal_address_neighborhood].filter(Boolean).join(', ')} - {answers.personal_address_city}/{answers.personal_address_state}</Text> : null}
      {(question?.type === 'number' || question?.type === 'number_or_unknown') ? <Pressable style={styles.decimalButton} onPress={() => { const current = String(value === 'unknown' || value === 'automatic' ? '' : value ?? ''); if (!current.includes(',') && !current.includes('.')) setAnswers({ ...answers, [question.key]: `${current},` }); }}><Text style={styles.decimalButtonText}>Inserir virgula</Text></Pressable> : null}
      {/* 12/12/2026: digitar em vez de girar a roda. A resposta so' existe quando o que foi digitado e' valido. */}
      {question && WHEEL_TYPES.includes(question.type) ? (
        <TypedAnswer
          key={question.key}
          kind={question.type as TypedKind}
          initial={value}
          min={question.type === 'wheel_date' ? 10 : question.wheelMin ?? 0}
          max={question.type === 'wheel_date' ? 110 : question.wheelMax ?? 10 ** (question.wheelDigits ?? 2) - 1}
          unit={question.wheelUnit}
          onValue={(typed) => {
            setStatus('');
            setAnswers((current) => {
              const next = { ...current };
              if (typed === null) delete next[question.key];
              else next[question.key] = typed;
              return next;
            });
          }}
        />
      ) : null}
      {question?.key === 'longest_distance_recent_time' ? (() => {
        const km = numberAnswerRank(answers.longest_distance);
        const totalSeconds = parseHmsToSeconds(value);
        if (!km || !totalSeconds) return null;
        return <View style={styles.calculationBox}><Text style={styles.calculationTitle}>Pace medio calculado</Text><Text style={styles.calculationText}>{formatPaceMinSec(totalSeconds / km)} min/km</Text></View>;
      })() : null}
      {question?.key === 'body_fat_percentage' && calculatedLeanMass !== null && calculatedFatMass !== null ? <View style={styles.calculationBox}><Text style={styles.calculationTitle}>Composição calculada</Text><Text style={styles.calculationText}>Massa magra: {calculatedLeanMass.toFixed(1).replace('.', ',')} kg</Text><Text style={styles.calculationText}>Massa de gordura: {calculatedFatMass.toFixed(1).replace('.', ',')} kg</Text></View> : null}
      {question?.type === 'number_or_unknown' ? <Pressable style={[styles.answerButton, value === 'unknown' && styles.answerButtonActive]} onPress={() => choose('unknown')}><Text style={[styles.answerButtonText, value === 'unknown' && styles.answerButtonTextActive]}>Não sei</Text></Pressable> : null}
      {question?.key === 'basal_metabolism' ? <Pressable style={[styles.answerButton, value === 'automatic' && styles.answerButtonActive]} onPress={() => choose('automatic')}><Text style={[styles.answerButtonText, value === 'automatic' && styles.answerButtonTextActive]}>Calcular automaticamente</Text></Pressable> : null}
      {question && ['wheel_number', 'wheel_pace', 'wheel_duration_hms', 'wheel_date'].includes(question.type) && value !== undefined ? (
        <Text style={styles.confirmationText}>Sua resposta: {formatWheelAnswerDisplay(question, value)}</Text>
      ) : null}

      {/* 06/09: toda pergunta (exceto CPF e telefone) tem saida — o aluno nunca fica travado.
          Para perguntas obrigatorias (CPF, telefone), nao ha botao de pular.
          Para todas as demais, inclusive as que eram "obrigatorias" antes, o aluno pode escolher
          nao responder, a IA recebe o campo como ausente e o treinador ve no painel. */}
      {question && !['cpf', 'phone'].includes(question.type) && question.type !== 'notice' && !question.skipDisabled ? (
        <Pressable style={styles.skipButton} onPress={skip} disabled={saving}>
          <Text style={styles.skipButtonText}>Prefiro não responder · Pular esta pergunta</Text>
        </Pressable>
      ) : null}

      {status ? <Text style={styles.statusMessage}>{status}</Text> : null}
      {/* 10/09: em fixModule no passo 0, "Voltar" vai para a lista de categorias (onLater),
          nao fica desabilitado, o aluno precisa conseguir sair sem ter que concluir. */}
      <View style={styles.interviewActions}><Pressable style={[styles.secondaryButton, (step === 0 && mode !== 'fixModule') && styles.disabledButton]} disabled={step === 0 && mode !== 'fixModule'} onPress={() => { if (step === 0 && mode === 'fixModule') { onLater(); return; } if (question && WHEEL_TYPES.includes(question.type) && value !== undefined) void persist(question.key, value, step - 1); setStep(Math.max(0, step - 1)); setStatus(''); }}><Text style={styles.secondaryButtonText}>Voltar</Text></Pressable><Pressable style={[styles.primaryButton, saving && styles.disabledButton]} disabled={saving} onPress={next}><Text style={styles.primaryButtonText}>{saving ? 'Salvando...' : step === visibleQuestions.length - 1 ? 'Concluir' : 'Continuar'}</Text></Pressable></View>
    </View>
  );
}

function formatWheelAnswerDisplay(question: InterviewQuestion, value: InterviewAnswer | undefined): string {
  if (value === undefined || Array.isArray(value) || typeof value === 'boolean') return '';
  if (question.type === 'wheel_number') return `${value} ${question.wheelUnit ?? ''}`.trim();
  if (question.type === 'wheel_pace') return `${value} min/km`;
  if (question.type === 'wheel_duration_hms') {
    const [h, m, s] = String(value).split(':').map((part) => Number(part) || 0);
    const parts = [h ? `${h}h` : '', m ? `${m}min` : '', (s || (!h && !m)) ? `${s}s` : ''].filter(Boolean);
    return parts.join(' ');
  }
  if (question.type === 'wheel_date') return String(value);
  return '';
}

function interviewDecimal(value: InterviewAnswer | undefined) {
  if (value === undefined || value === 'unknown' || value === 'automatic' || Array.isArray(value) || typeof value === 'boolean') return null;
  const number = Number(String(value).replace(',', '.'));
  return Number.isFinite(number) ? number : null;
}

async function loadInterviewState(url: string, accessToken: string): Promise<InterviewState | null> {
  try {
    const response = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
    return response.ok ? await response.json() as InterviewState : null;
  } catch { return null; }
}

// Cores de gradiente para a escala 1-5: vermelho -> laranja -> amarelo -> verde claro -> verde.
// Cada botao tem cor propria — 1 = pior, 5 = melhor — independente de estar ativo ou nao.
// Ativo: cor cheia com texto branco. Inativo: fundo neutro claro, texto grafite.
const SCALE_GRADIENT = ['#E03E2D', '#F5893A', '#F5C800', '#B1F700', '#132A54'];

// 31/08: seletor de escala 1-5 reutilizado nas 3 perguntas do check-in semanal — mesmo numero por
// baixo das avaliacoes por sessao que ja existem no app (nao redesenha o conceito, so' aplica na
// semana toda em vez de uma sessao so). 07/09: redesenhado com cores de gradiente emocional.
// 18/09: prop "locked" — quando o feedback ja foi enviado (visualizacao, nao edicao), as opcoes
// nao escolhidas ficam com fundo/borda acinzentados (em vez da cor de gradiente normal) e so a
// resposta real mantem a cor cheia — como uma camada opaca por cima, mas deixando ver por baixo
// exatamente o que foi respondido. Pedido do treinador com mockup de referencia.
function ScalePicker({ value, onChange, lowLabel, highLabel, locked }: { value: number | null; onChange: (value: number) => void; lowLabel: string; highLabel: string; locked?: boolean }) {
  return (
    <View>
      <View style={styles.scalePickerRow}>
        {[1, 2, 3, 4, 5].map((option) => {
          const isActive = value === option;
          const scaleColor = SCALE_GRADIENT[option - 1];
          return (
            <Pressable
              key={option}
              disabled={locked}
              style={[styles.scalePickerOption, {
                borderColor: isActive ? scaleColor : locked ? '#B0B5BD' : scaleColor,
                backgroundColor: isActive ? scaleColor : locked ? '#D9DCE1' : '#EDE9E0',
              }]}
              onPress={() => onChange(option)}
            >
              <Text style={[styles.scalePickerOptionText, { color: isActive ? '#FFFFFF' : locked ? '#9CA3AF' : PRColors.graphite }]}>{option}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.scalePickerLabels}>
        <Text style={styles.formHint}>{lowLabel}</Text>
        <Text style={styles.formHint}>{highLabel}</Text>
      </View>
    </View>
  );
}

function OptionChips({ options, selected, onSelect }: { options: { label: string; value: string }[]; selected: string; onSelect: (v: string) => void }) {
  return (
    <View style={styles.completionStatusRow}>
      {options.map((opt) => (
        <Pressable key={opt.value} style={[styles.completionChip, selected === opt.value && styles.completionChipActive]} onPress={() => onSelect(opt.value)}>
          <Text style={[styles.completionChipText, selected === opt.value && styles.completionChipTextActive]}>{opt.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function ScaleStr({ value, onChange: onChangeFn, lowLabel, highLabel, locked }: { value: string; onChange: (v: string) => void; lowLabel: string; highLabel: string; locked?: boolean }) {
  return (
    <ScalePicker
      value={value ? Number(value) : null}
      onChange={(n) => onChangeFn(String(n))}
      lowLabel={lowLabel}
      highLabel={highLabel}
      locked={locked}
    />
  );
}

// 24/09: numeracao visivel de pergunta no feedback individual do treino ("Pergunta N de 16") —
// pedido explicito. Formulario continua em rolagem unica (nao paginado), so cada pergunta ganha
// esse rotulo acima dela.
function QuestionLabel({ n, total }: { n: number; total: number }) {
  return <Text style={[styles.formHint, { fontWeight: '700', color: PRColors.ocean, marginBottom: 2 }]}>Pergunta {n} de {total}</Text>;
}

// 24/09: escala de intensidade com TODAS as opcoes rotuladas (numero + texto), nao so os extremos —
// pedido explicito ("1 · Muito baixo, 2 · Baixo..."). Usada nas perguntas novas/adaptadas do
// feedback individual do treino (v2). O check-in semanal continua usando ScalePicker (fora do
// escopo desta mudanca).
function LabeledScale({ value, onChange: onChangeFn, options, locked }: { value: string; onChange: (v: string) => void; options: string[]; locked?: boolean }) {
  return (
    <View style={{ marginBottom: 12 }}>
      {options.map((label, index) => {
        const n = index + 1;
        const isActive = value === String(n);
        return (
          <Pressable
            key={n}
            disabled={locked}
            onPress={() => onChangeFn(String(n))}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingVertical: 9,
              paddingHorizontal: 12,
              borderRadius: 8,
              borderWidth: 1.5,
              marginBottom: 6,
              borderColor: isActive ? PRColors.ocean : locked ? '#D9DCE1' : '#E2DDD5',
              backgroundColor: isActive ? PRColors.ocean : locked ? '#F2F0EC' : '#FFFFFF',
            }}
          >
            <Text style={{ fontWeight: '700', marginRight: 8, minWidth: 16, color: isActive ? '#FFFFFF' : locked ? '#9CA3AF' : PRColors.graphite }}>{n}</Text>
            <Text style={{ flex: 1, color: isActive ? '#FFFFFF' : locked ? '#9CA3AF' : PRColors.graphite }}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// 01/10/2026 — mesmo padrao visual de LabeledScale (largura, altura, borda, espacamento,
// tipografia, estado selecionado), mas para alternativas CATEGORICAS sem ordem/intensidade entre
// si (nao e' escala 1-5): usado nas perguntas de horario de dormir/acordar e na pergunta de
// execucao comportamental. Deliberadamente SEM o numero de posicao que LabeledScale mostra — aqui
// o numero sugeriria "mais/menos", o que seria falso pra estas variaveis.
function OptionRows({ value, onChange: onChangeFn, options, locked }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; locked?: boolean }) {
  return (
    <View style={{ marginBottom: 12 }}>
      {options.map((opt) => {
        const isActive = value === opt.value;
        return (
          <Pressable
            key={opt.value}
            disabled={locked}
            onPress={() => onChangeFn(opt.value)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingVertical: 9,
              paddingHorizontal: 12,
              borderRadius: 8,
              borderWidth: 1.5,
              marginBottom: 6,
              borderColor: isActive ? PRColors.ocean : locked ? '#D9DCE1' : '#E2DDD5',
              backgroundColor: isActive ? PRColors.ocean : locked ? '#F2F0EC' : '#FFFFFF',
            }}
          >
            <Text style={{ flex: 1, color: isActive ? '#FFFFFF' : locked ? '#9CA3AF' : PRColors.graphite }}>{opt.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// Rotulos das perguntas de escala v2 (24/09/2026). REGRA CANONICA: 5 = maior intensidade/quantidade
// da variavel perguntada — nunca inverter pra "5 = sempre bom" (ver GLOSSARIO_METRICAS.md).
const SLEEP_QUALITY_OPTIONS = ['Muito ruim', 'Ruim', 'Razoável', 'Boa', 'Excelente'];
const SLEEP_DURATION_OPTIONS: { value: string; label: string }[] = [
  { value: 'menos_5h', label: 'Menos de 5 horas' },
  { value: '5_a_6h', label: 'Entre 5 e 6 horas' },
  { value: '6_a_7h', label: 'Entre 6 e 7 horas' },
  { value: '7_a_8h', label: 'Entre 7 e 8 horas' },
  { value: '8_a_9h', label: 'Entre 8 e 9 horas' },
  { value: 'mais_9h', label: 'Mais de 9 horas' },
];
// Mantida so para o formulario de treino extra (addStudentExtraSession, endpoint/DTO proprio e
// separado, nao alterado nesta tarefa). No feedback normal foi substituida por SLEEP_SHIFT_OPTIONS.
const SLEEP_IRREGULARITY_OPTIONS = ['Nada diferente', 'Pouco diferente', 'Moderadamente diferente', 'Muito diferente', 'Extremamente diferente'];
// 01/10/2026: substituem a antiga escala 1-5 de "irregularidade" no feedback normal — direcao +
// magnitude, nao intensidade. Mesmas 7 categorias/valores do backend (ver SLEEP_SHIFT_DIRECTIONS em
// upsert-workout-completion.dto.ts) para dormir E acordar.
const SLEEP_SHIFT_OPTIONS: { value: string; label: string }[] = [
  { value: 'much_earlier', label: 'Mais de 1h mais cedo' },
  { value: 'moderately_earlier', label: '30-60min mais cedo' },
  { value: 'slightly_earlier', label: 'Até 30min mais cedo' },
  { value: 'on_time', label: 'Próximo do horário habitual' },
  { value: 'slightly_later', label: 'Até 30min mais tarde' },
  { value: 'moderately_later', label: '30-60min mais tarde' },
  { value: 'much_later', label: 'Mais de 1h mais tarde' },
];
const SLEEP_INTERRUPTION_OPTIONS = ['Nada ou quase nada', 'Pouco', 'Moderadamente', 'Muito', 'Extremamente'];
// 01/10/2026, NOVA — "com que frequencia voce passou por momentos que aumentaram claramente seu estresse?"
const STRESS_FREQUENCY_OPTIONS = ['Nenhuma vez', 'Uma vez', 'Algumas vezes', 'Muitas vezes', 'Quase continuamente'];
const SLEEP_DIFFICULTY_OPTIONS = ['Nenhuma dificuldade', 'Pouca dificuldade', 'Dificuldade moderada', 'Muita dificuldade', 'Extrema dificuldade'];
const INTENSITY_LOW_HIGH_OPTIONS = ['Muito baixo', 'Baixo', 'Moderado', 'Alto', 'Muito alto'];
const MOTIVATION_INTENSITY_OPTIONS = ['Muito baixa', 'Baixa', 'Moderada', 'Alta', 'Muito alta'];
const ELABORATION_OPTIONS = ['Péssima', 'Ruim', 'Razoável', 'Boa', 'Excelente'];
// Mantida so para o formulario de treino extra (endpoint/DTO proprio, nao alterado nesta tarefa).
const EXECUTION_VS_PRESCRIBED_OPTIONS = [
  'Fiz bem menos que o prescrito',
  'Fiz um pouco menos que o prescrito',
  'Fiz como prescrito',
  'Fiz um pouco mais que o prescrito',
  'Fiz bem mais que o prescrito',
];
// 01/10/2026 — substitui EXECUTION_VS_PRESCRIBED_OPTIONS no feedback normal. Categorias
// COMPORTAMENTAIS, sem ordem/intensidade entre si — nao e' escala 1-5 (ver OptionRows, usado
// abaixo em vez de LabeledScale, e executionBehavior em upsert-workout-completion.dto.ts).
const EXECUTION_BEHAVIOR_OPTIONS: { value: string; label: string }[] = [
  { value: 'as_planned', label: 'Segui o treino como estava planejado' },
  { value: 'minor_adaptations', label: 'Fiz algumas adaptações durante o treino' },
  { value: 'major_changes', label: 'Mudei bastante o treino durante a execução' },
  { value: 'different_workout', label: 'Decidi fazer um treino diferente' },
  { value: 'stopped_early', label: 'Interrompi o treino antes de terminar' },
];
const FATIGUE_AMOUNT_OPTIONS = ['Muito pouco', 'Pouco', 'Moderadamente', 'Muito', 'Extremamente'];
const EMOTIONAL_EXPERIENCE_OPTIONS = ['Muito mal', 'Mal', 'Neutro', 'Bem', 'Muito bem'];
const MENTAL_STATE_CHANGE_OPTIONS = ['Muito pior', 'Pior', 'Igual', 'Melhor', 'Muito melhor'];

// 24/09/2026: check-in v3 — 9 perguntas em 4 blocos, com indicador de progresso (1 de 4 .. 4 de 4).
// A tela de confirmacao de registros (step='confirm') permanece igual. Ao confirmar ("Sim, ja
// registrei"), entra no fluxo de 4 paginas internas ao modal.
// Opcoes da pergunta 8 (preferencia/expectativa pra proxima semana) — 5 opcoes, ids NOVOS e
// disjuntos dos 10 antigos da v2 (PREFERRED_TRAINING_OPTIONS foi retirada). E' preferencia
// DECLARADA pelo aluno, nunca comando de prescricao — o agente confronta com estado real,
// historico e objetivo antes de decidir qualquer coisa.
const PREFERRED_TRAINING_OPTIONS_V3: { id: string; label: string }[] = [
  { id: 'seguir_planejamento', label: 'Não tenho nenhuma preferência, pode seguir o planejamento' },
  { id: 'preferir_semana_leve', label: 'Gostaria de uma semana um pouco mais leve' },
  { id: 'sentindo_bem_avancar', label: 'Estou me sentindo bem e gostaria de avançar' },
  { id: 'preciso_recuperar', label: 'Sinto que preciso de mais recuperação' },
  { id: 'evento_proximo_considerar', label: 'Tenho uma prova ou evento se aproximando e gostaria que isso fosse considerado' },
];

// 25/09/2026 (Passo 4 — contexto longitudinal): questionário de retorno após lacuna de treino. Ids
// idênticos aos do backend (context-event-types.ts) — TRAINING_DURING_GAP_OPTIONS e
// RETURN_REASON_OPTIONS. Nunca reformular sem atualizar os dois lugares.
const TRAINING_DURING_GAP_OPTIONS: { id: string; label: string }[] = [
  { id: 'none', label: 'Não treinei.' },
  { id: 'very_little', label: 'Treinei muito pouco.' },
  { id: 'some_outside', label: 'Fiz alguns treinos fora do Panzeri Run.' },
  { id: 'normal_outside', label: 'Continuei treinando normalmente fora do Panzeri Run.' },
];
const RETURN_REASON_OPTIONS: { id: string; label: string }[] = [
  { id: 'travel', label: 'Viagem.' },
  { id: 'routine_or_work_change', label: 'Mudança de rotina ou trabalho.' },
  { id: 'health_illness', label: 'Saúde/doença.' },
  { id: 'pain_injury', label: 'Dor ou lesão.' },
  { id: 'family_personal', label: 'Questões familiares ou pessoais.' },
  { id: 'demotivation', label: 'Desmotivação.' },
  { id: 'trained_but_not_registered', label: 'Eu treinei, mas não registrei.' },
  { id: 'other', label: 'Outro.' },
];
const PHYSICAL_STATE_VS_BEFORE_OPTIONS = ['Muito pior', 'Pior', 'Parecida', 'Melhor', 'Muito melhor'];
const MENTAL_READINESS_VS_BEFORE_OPTIONS = ['Muito menor', 'Menor', 'Parecida', 'Maior', 'Muito maior'];

function ReturnAfterGapModal({
  visible,
  daysSinceLastObserved,
  submitting,
  onSubmit,
  onDismiss,
}: {
  visible: boolean;
  daysSinceLastObserved: number | null;
  submitting: boolean;
  onSubmit: (answers: {
    trainingDuringGap: string;
    reason: string;
    reasonOtherDescription?: string;
    physicalStateComparedToBefore: number;
    mentalReadinessComparedToBefore: number;
    note?: string;
  }) => void;
  onDismiss: () => void;
}) {
  const [trainingDuringGap, setTrainingDuringGap] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [reasonOtherDescription, setReasonOtherDescription] = useState('');
  const [physicalState, setPhysicalState] = useState<number | null>(null);
  const [mentalReadiness, setMentalReadiness] = useState<number | null>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!visible) {
      setTrainingDuringGap(null); setReason(null); setReasonOtherDescription('');
      setPhysicalState(null); setMentalReadiness(null); setNote('');
    }
  }, [visible]);

  const canSubmit = trainingDuringGap !== null && reason !== null && physicalState !== null && mentalReadiness !== null;

  function handleSubmit() {
    if (!canSubmit) return;
    onSubmit({
      trainingDuringGap: trainingDuringGap!,
      reason: reason!,
      reasonOtherDescription: reason === 'other' ? reasonOtherDescription.trim() : undefined,
      physicalStateComparedToBefore: physicalState!,
      mentalReadinessComparedToBefore: mentalReadiness!,
      note: note.trim() || undefined,
    });
  }

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.appMenuOverlay}>
        <View style={styles.appMenuSheet}>
          <ScrollView contentContainerStyle={styles.appMenuContent}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={[styles.formSectionTitle, { flex: 1 }]}>Que bom te ver de volta! 👋</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Fechar e responder mais tarde"
                onPress={onDismiss}
                disabled={submitting}
                hitSlop={12}
                style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
              >
                <Ionicons name="close" size={26} color="#06122B" />
              </Pressable>
            </View>
            <Text style={styles.copyTight}>
              {daysSinceLastObserved != null
                ? `Faz ${daysSinceLastObserved} dias que não recebemos nenhum registro seu. Antes de continuar, conte rapidamente o que aconteceu, isso ajuda a calibrar seus próximos treinos.`
                : 'Antes de continuar, conte rapidamente o que aconteceu nesse período, isso ajuda a calibrar seus próximos treinos.'}
            </Text>

            <Text style={styles.formSectionTitle}>Durante esse período, você treinou?</Text>
            {TRAINING_DURING_GAP_OPTIONS.map((opt) => (
              <Pressable
                key={opt.id}
                style={[styles.completionChip, trainingDuringGap === opt.id && styles.completionChipActive]}
                onPress={() => setTrainingDuringGap(opt.id)}
              >
                <Text style={[styles.completionChipText, trainingDuringGap === opt.id && styles.completionChipTextActive]}>{opt.label}</Text>
              </Pressable>
            ))}

            <Text style={styles.formSectionTitle}>Qual foi o principal motivo desse período sem registros?</Text>
            {RETURN_REASON_OPTIONS.map((opt) => (
              <Pressable
                key={opt.id}
                style={[styles.completionChip, reason === opt.id && styles.completionChipActive]}
                onPress={() => setReason(opt.id)}
              >
                <Text style={[styles.completionChipText, reason === opt.id && styles.completionChipTextActive]}>{opt.label}</Text>
              </Pressable>
            ))}
            {reason === 'other' ? (
              <TextInput
                style={styles.input}
                placeholder="Conte em poucas palavras (opcional)"
                value={reasonOtherDescription}
                onChangeText={setReasonOtherDescription}
              />
            ) : null}

            <Text style={styles.formSectionTitle}>Comparado a antes desse período, como você sente sua condição física agora?</Text>
            <LabeledScale value={physicalState != null ? String(physicalState) : ''} onChange={(v) => setPhysicalState(Number(v))} options={PHYSICAL_STATE_VS_BEFORE_OPTIONS} />

            <Text style={styles.formSectionTitle}>Comparado a antes desse período, como está sua disposição mental para voltar a treinar?</Text>
            <LabeledScale value={mentalReadiness != null ? String(mentalReadiness) : ''} onChange={(v) => setMentalReadiness(Number(v))} options={MENTAL_READINESS_VS_BEFORE_OPTIONS} />

            <Text style={styles.formSectionTitle}>Aconteceu algo importante nesse período que você acha que devemos considerar nos próximos treinos? (opcional)</Text>
            <TextInput
              style={[styles.input, { minHeight: 60 }]}
              placeholder="Se quiser, conte mais aqui"
              value={note}
              onChangeText={setNote}
              multiline
            />

            <Pressable
              style={[styles.primaryButton, (!canSubmit || submitting) && styles.disabledButton]}
              disabled={!canSubmit || submitting}
              onPress={handleSubmit}
            >
              <Text style={styles.primaryButtonText}>{submitting ? 'Enviando...' : 'Continuar'}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              style={[styles.checkInSkipButton, { borderWidth: 1, borderColor: '#06122B', borderRadius: 14, minHeight: 48 }]}
              onPress={onDismiss}
              disabled={submitting}
            >
              <Text style={[styles.checkInSkipButtonText, { color: '#06122B', fontSize: 15, fontWeight: '700', textDecorationLine: 'none' }]}>Responder mais tarde</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// (01/11/2026, caso Duane, erro persistente #0012) Confirmacao da ROTINA antes de gerar o programa da semana: mostra a tabela que a aluna ja' conhece e so' segue se ela confirmar. O programa e'
// montado com a rotina gravada no momento da geracao; mudar a rotina depois nao altera um programa ja' gerado (regra de 10/10). Por isso a conferencia acontece ANTES, sempre.
function RoutineConfirmModal({
  visible,
  availability,
  onConfirm,
  onChangeRoutine,
  onCancel,
}: {
  visible: boolean;
  availability: SavedAvailabilityDay[];
  onConfirm: () => void;
  onChangeRoutine: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.appMenuOverlay}>
        <View style={styles.appMenuSheet}>
          <ScrollView contentContainerStyle={styles.appMenuContent}>
            <Text style={styles.formSectionTitle}>Confira sua rotina antes de gerar</Text>
            <Text style={styles.copyTight}>
              O programa da semana será montado com a rotina abaixo. Se ela mudou, altere agora: depois que o programa é gerado, mudar a rotina não altera os treinos já criados.
            </Text>
            <RoutineTable availability={availability} />
            <View style={styles.checkInOptionsColumn}>
              <Pressable style={styles.primaryButton} onPress={onConfirm} accessibilityRole="button">
                <Text style={styles.primaryButtonText}>Está correta, gerar meu treino</Text>
              </Pressable>
              <Pressable style={styles.secondaryOutlineButton} onPress={onChangeRoutine} accessibilityRole="button">
                <Text style={styles.secondaryOutlineButtonText}>Alterar minha rotina</Text>
              </Pressable>
              <Pressable style={styles.checkInSkipButton} onPress={onCancel} accessibilityRole="button">
                <Text style={styles.checkInSkipButtonText}>Voltar</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function WeeklyCheckInModal({
  visible,
  step,
  summary,
  showExplanation,
  submitting,
  onConfirmYes,
  onConfirmNo,
  onSkip,
  onSubmit,
}: {
  visible: boolean;
  step: 'confirm' | 'questions';
  summary: WeeklyCheckInSummary | null;
  showExplanation: boolean;
  submitting: boolean;
  onConfirmYes: () => void;
  onConfirmNo: () => void;
  onSkip: () => void;
  onSubmit: (scores: CheckInV3Scores) => void;
}) {
  const [page, setPage] = useState<1 | 2 | 3 | 4>(1);
  // Bloco 1 · Como foi sua semana de treinos?
  const [prescriptionLiking, setPrescriptionLiking] = useState<number | null>(null);
  const [prescriptionSuitability, setPrescriptionSuitability] = useState<number | null>(null);
  const [executionSatisfaction, setExecutionSatisfaction] = useState<number | null>(null);
  const [weekDemandVsNormal, setWeekDemandVsNormal] = useState<number | null>(null);
  // Bloco 2 · Como você está terminando a semana?
  const [bodyResponseVsNormal, setBodyResponseVsNormal] = useState<number | null>(null);
  const [postWeekMotivation, setPostWeekMotivation] = useState<number | null>(null);
  // Bloco 3 · Pensando na próxima semana
  const [expectedRoutineInterference, setExpectedRoutineInterference] = useState<number | null>(null);
  // Bloco 4 · Expectativa do aluno para a próxima semana
  const [preferredNextWeekTraining, setPreferredNextWeekTraining] = useState<string | null>(null);
  const [freeTextObservation, setFreeTextObservation] = useState('');

  useEffect(() => {
    if (!visible) {
      setPage(1);
      setPrescriptionLiking(null); setPrescriptionSuitability(null);
      setExecutionSatisfaction(null); setWeekDemandVsNormal(null);
      setBodyResponseVsNormal(null); setPostWeekMotivation(null);
      setExpectedRoutineInterference(null);
      setPreferredNextWeekTraining(null); setFreeTextObservation('');
    }
  }, [visible]);

  // Reset para pagina 1 quando entra no step de perguntas
  useEffect(() => {
    if (step === 'questions') setPage(1);
  }, [step]);

  const canAdvancePage1 = prescriptionLiking !== null && prescriptionSuitability !== null &&
    executionSatisfaction !== null && weekDemandVsNormal !== null;
  const canAdvancePage2 = bodyResponseVsNormal !== null && postWeekMotivation !== null;
  const canAdvancePage3 = expectedRoutineInterference !== null;
  const canSubmitPage4 = preferredNextWeekTraining !== null;

  function handleSubmit() {
    if (!canSubmitPage4) return;
    onSubmit({
      prescriptionLiking: prescriptionLiking!,
      prescriptionSuitability: prescriptionSuitability!,
      executionSatisfaction: executionSatisfaction!,
      weekDemandVsNormal: weekDemandVsNormal!,
      bodyResponseVsNormal: bodyResponseVsNormal!,
      postWeekMotivation: postWeekMotivation!,
      expectedRoutineInterference: expectedRoutineInterference!,
      preferredNextWeekTraining: preferredNextWeekTraining!,
      freeTextObservation: freeTextObservation.trim(),
    });
  }

  // 09/11/2026 (Elton): com o teclado aberto a folha encolhe para caber ACIMA dele e rola ate' o campo, que antes ficava escondido atras do teclado.
  const keyboardHeight = useKeyboardHeight();
  const { height: windowHeight } = useWindowDimensions();
  const checkInScrollRef = useRef<ScrollView>(null);

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.appMenuOverlay}>
        <View style={[styles.appMenuSheet, keyboardHeight > 0 && { maxHeight: availableSheetHeight(windowHeight, keyboardHeight, Platform.OS === 'ios' ? 100 : 76) }]}>
          <ScrollView ref={checkInScrollRef} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.appMenuContent}>
            {step === 'confirm' && summary ? (
              <>
                <Text style={styles.formSectionTitle}>Antes de gerar sua nova semana</Text>
                <Text style={styles.copyTight}>
                  Segundo nossos registros dessa semana: {summary.asPrescribedSessions} {summary.asPrescribedSessions === 1 ? 'treino feito como previsto' : 'treinos feitos como previsto'}
                  {summary.changedModalitySessions > 0 ? `, ${summary.changedModalitySessions} ${summary.changedModalitySessions === 1 ? 'feito com ajuste' : 'feitos com ajuste'}` : ''}
                  {summary.differentSessions > 0 ? `, ${summary.differentSessions} ${summary.differentSessions === 1 ? 'feito de forma diferente' : 'feitos de forma diferente'} (via Strava)` : ''}
                  {summary.missedSessions > 0 ? `, ${summary.missedSessions} sem nenhum registro` : ''}.
                </Text>
                {showExplanation ? (
                  <Text style={styles.formHint}>Registrar ajuda a próxima semana a ser montada com base no que realmente aconteceu, não só no que estava previsto.</Text>
                ) : null}
                <Text style={styles.copyTight}>Você já registrou tudo, inclusive os treinos que não conseguiu fazer?</Text>
                <View style={styles.checkInOptionsColumn}>
                  <Pressable style={styles.primaryButton} onPress={onConfirmYes}>
                    <Text style={styles.primaryButtonText}>Sim, já registrei, pode gerar novos treinos</Text>
                  </Pressable>
                  <Pressable style={styles.secondaryOutlineButton} onPress={onConfirmNo}>
                    <Text style={styles.secondaryOutlineButtonText}>Não, preciso registrar ainda</Text>
                  </Pressable>
                  <Pressable style={styles.checkInSkipButton} onPress={onSkip}>
                    <Text style={styles.checkInSkipButtonText}>Não quero registrar, pode gerar assim mesmo</Text>
                  </Pressable>
                </View>
              </>
            ) : null}

            {step === 'questions' ? (
              <>
                {/* Indicador de progresso — 24/09/2026: check-in reduzido a 9 perguntas em 4 blocos */}
                <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: 16, gap: 8 }}>
                  {([1, 2, 3, 4] as const).map((p) => (
                    <View key={p} style={{ width: p === page ? 24 : 8, height: 8, borderRadius: 4, backgroundColor: p === page ? PRColors.ocean : PRColors.stone }} />
                  ))}
                  <Text style={[styles.formHint, { marginBottom: 0, marginLeft: 4 }]}>{page} de 4</Text>
                </View>

                {/* Bloco 1: Como foi sua semana de treinos? (perguntas 1-4) */}
                {page === 1 ? (
                  <>
                    <Text style={styles.formSectionTitle}>Como foi sua semana de treinos? 🏃</Text>
                    <QuestionLabel n={1} total={9} />
                    <Text style={styles.formSectionTitle}>Levando em conta seu histórico, sua evolução e os feedbacks que você vem dando, como você avalia os treinos que foram propostos para você nesta semana?</Text>
                    <LabeledScale value={prescriptionLiking != null ? String(prescriptionLiking) : ''} onChange={(v) => setPrescriptionLiking(Number(v))} options={['Péssimos', 'Ruins', 'Razoáveis', 'Bons', 'Ótimos']} />
                    <QuestionLabel n={2} total={9} />
                    <Text style={styles.formSectionTitle}>Quanto você sentiu que os treinos desta semana estavam adequados ao que você precisava neste momento?</Text>
                    <LabeledScale value={prescriptionSuitability != null ? String(prescriptionSuitability) : ''} onChange={(v) => setPrescriptionSuitability(Number(v))} options={['Nada adequados', 'Pouco adequados', 'Razoavelmente adequados', 'Muito adequados', 'Totalmente adequados']} />
                    <QuestionLabel n={3} total={9} />
                    <Text style={styles.formSectionTitle}>Quão satisfeito você ficou com a forma como executou sua semana de treinos?</Text>
                    <LabeledScale value={executionSatisfaction != null ? String(executionSatisfaction) : ''} onChange={(v) => setExecutionSatisfaction(Number(v))} options={['Muito insatisfeito', 'Insatisfeito', 'Neutro', 'Satisfeito', 'Muito satisfeito']} />
                    <QuestionLabel n={4} total={9} />
                    <Text style={styles.formSectionTitle}>Comparando com uma semana normal sua, quão exigente esta semana de treinos pareceu?</Text>
                    <LabeledScale value={weekDemandVsNormal != null ? String(weekDemandVsNormal) : ''} onChange={(v) => setWeekDemandVsNormal(Number(v))} options={['Muito menos exigente', 'Menos exigente', 'Dentro do normal', 'Mais exigente', 'Muito mais exigente']} />
                    <Pressable
                      style={[styles.primaryButton, !canAdvancePage1 && styles.disabledButton]}
                      disabled={!canAdvancePage1}
                      onPress={() => setPage(2)}
                    >
                      <Text style={styles.primaryButtonText}>Próximo →</Text>
                    </Pressable>
                  </>
                ) : null}

                {/* Bloco 2: Como você está terminando a semana? (perguntas 5-6) */}
                {page === 2 ? (
                  <>
                    <Text style={styles.formSectionTitle}>Como você está terminando a semana? 💙</Text>
                    <QuestionLabel n={5} total={9} />
                    <Text style={styles.formSectionTitle}>Comparando com seu normal, como você sente que seu corpo está respondendo aos treinos neste momento?</Text>
                    <LabeledScale value={bodyResponseVsNormal != null ? String(bodyResponseVsNormal) : ''} onChange={(v) => setBodyResponseVsNormal(Number(v))} options={['Muito pior', 'Pior', 'Dentro do normal', 'Melhor', 'Muito melhor']} />
                    <QuestionLabel n={6} total={9} />
                    <Text style={styles.formSectionTitle}>Como está sua vontade de continuar treinando neste momento?</Text>
                    <LabeledScale value={postWeekMotivation != null ? String(postWeekMotivation) : ''} onChange={(v) => setPostWeekMotivation(Number(v))} options={['Muito baixa', 'Baixa', 'Moderada', 'Alta', 'Muito alta']} />
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <Pressable style={[styles.secondaryOutlineButton, { flex: 1 }]} onPress={() => setPage(1)}>
                        <Text style={styles.secondaryOutlineButtonText}>← Voltar</Text>
                      </Pressable>
                      <Pressable
                        style={[styles.primaryButton, { flex: 2 }, !canAdvancePage2 && styles.disabledButton]}
                        disabled={!canAdvancePage2}
                        onPress={() => setPage(3)}
                      >
                        <Text style={styles.primaryButtonText}>Próximo →</Text>
                      </Pressable>
                    </View>
                  </>
                ) : null}

                {/* Bloco 3: Pensando na próxima semana (pergunta 7) */}
                {page === 3 ? (
                  <>
                    <Text style={styles.formSectionTitle}>Pensando na próxima semana 🎯</Text>
                    <QuestionLabel n={7} total={9} />
                    <Text style={styles.formSectionTitle}>Pensando nos seus compromissos e na sua rotina da próxima semana, quanto eles podem atrapalhar a execução dos seus treinos?</Text>
                    <LabeledScale value={expectedRoutineInterference != null ? String(expectedRoutineInterference) : ''} onChange={(v) => setExpectedRoutineInterference(Number(v))} options={['Não devem atrapalhar', 'Devem atrapalhar muito pouco', 'Devem atrapalhar um pouco', 'Devem atrapalhar bastante', 'Devem atrapalhar muito']} />
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <Pressable style={[styles.secondaryOutlineButton, { flex: 1 }]} onPress={() => setPage(2)}>
                        <Text style={styles.secondaryOutlineButtonText}>← Voltar</Text>
                      </Pressable>
                      <Pressable
                        style={[styles.primaryButton, { flex: 2 }, !canAdvancePage3 && styles.disabledButton]}
                        disabled={!canAdvancePage3}
                        onPress={() => setPage(4)}
                      >
                        <Text style={styles.primaryButtonText}>Próximo →</Text>
                      </Pressable>
                    </View>
                  </>
                ) : null}

                {/* Bloco 4: Expectativa do aluno para a próxima semana (perguntas 8-9) */}
                {page === 4 ? (
                  <>
                    <Text style={styles.formSectionTitle}>Expectativa para a próxima semana</Text>
                    <QuestionLabel n={8} total={9} />
                    <Text style={styles.formSectionTitle}>Pensando na próxima semana, o que você gostaria que fosse considerado na elaboração dos seus treinos?</Text>
                    {PREFERRED_TRAINING_OPTIONS_V3.map((opt) => (
                      <Pressable
                        key={opt.id}
                        style={[
                          styles.secondaryOutlineButton,
                          preferredNextWeekTraining === opt.id && { backgroundColor: PRColors.ocean, borderColor: PRColors.ocean },
                          { marginBottom: 6 },
                        ]}
                        onPress={() => setPreferredNextWeekTraining(opt.id)}
                      >
                        <Text style={[
                          styles.secondaryOutlineButtonText,
                          preferredNextWeekTraining === opt.id && { color: PRColors.mineral },
                        ]}>{opt.label}</Text>
                      </Pressable>
                    ))}
                    <QuestionLabel n={9} total={9} />
                    <Text style={styles.formSectionTitle}>Tem alguma coisa importante sobre sua semana ou sobre a próxima que não perguntamos? (opcional)</Text>
                    <TextInput
                      style={[styles.compactInput, styles.multilineInput]}
                      value={freeTextObservation}
                      onChangeText={setFreeTextObservation}
                      onFocus={() => { setTimeout(() => checkInScrollRef.current?.scrollToEnd({ animated: true }), 300); }}
                      multiline
                      placeholder="Conte com suas palavras, se quiser (opcional)"
                    />
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                      <Pressable style={[styles.secondaryOutlineButton, { flex: 1 }]} onPress={() => setPage(3)}>
                        <Text style={styles.secondaryOutlineButtonText}>← Voltar</Text>
                      </Pressable>
                      <Pressable
                        style={[styles.primaryButton, { flex: 2 }, (!canSubmitPage4 || submitting) && styles.disabledButton]}
                        disabled={!canSubmitPage4 || submitting}
                        onPress={handleSubmit}
                      >
                        {submitting ? <ActivityIndicator size="small" color={PRColors.mineral} /> : null}
                        <Text style={styles.primaryButtonText}>{submitting ? 'Enviando...' : 'Confirmar e gerar treino'}</Text>
                      </Pressable>
                    </View>
                  </>
                ) : null}
              </>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// Aviso de feedback no cartao do treino (09/11/2026): pendente chama a atencao; enviado confirma.
function FeedbackBadgeView({ state }: { state: FeedbackBadgeState }) {
  if (!state) return null;
  if (state === 'done') return <Text style={{ fontSize: 12, color: '#132A54', fontWeight: '600', marginTop: 2 }}>{FEEDBACK_BADGE_TEXT.done}</Text>;
  return (
    <View style={{ alignSelf: 'flex-start', marginTop: 6, backgroundColor: '#fef3c7', borderColor: '#f59e0b', borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
      <Text style={{ fontSize: 12, color: '#92400e', fontWeight: '700' }}>{FEEDBACK_BADGE_TEXT.pending}</Text>
    </View>
  );
}

function Week({ accessToken, initialWeekOffset, onOpenInterview, onOpenTest, onOpenPainReport, onOpenZepp, onOpenRoutine, onStartRun, deepLink, onDeepLinkHandled }: { accessToken: string; onStartRun?: (session: RunSessionInput) => void; initialWeekOffset?: number; onOpenInterview: () => void; onOpenTest: () => void; onOpenPainReport?: () => void; onOpenZepp?: () => void; onOpenRoutine?: () => void; deepLink?: WeekDeepLink | null; onDeepLinkHandled?: () => void }) {
  const [plan, setPlan] = useState<WeekPlan | null>(null);
  // Alvo destacado (atividade alternativa ou pendente) vindo de deep link de notificacao.
  const [highlightActivityId, setHighlightActivityId] = useState<string | null>(null);

  // Abre o objeto certo quando o plano da semana ja' carregou. Se o alvo ainda nao estiver nesta
  // semana, nada acontece e o alvo e' descartado (a notificacao vale pra semana da atividade).
  useEffect(() => {
    if (!deepLink || !plan) return;
    if (deepLink.kind === 'session') {
      setExpandedDays((current) => ({ ...current, [deepLink.id]: true }));
    } else {
      const materialized = plan.sessions.find(
        (s) => (s.structure as { activityLogId?: string } | null)?.activityLogId === deepLink.id,
      );
      if (deepLink.kind === 'alternative' && materialized) {
        setExpandedDays((current) => ({ ...current, [materialized.id]: true }));
      } else {
        setHighlightActivityId(deepLink.id);
      }
    }
    onDeepLinkHandled?.();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deepLink, plan]);
  const [billingMessage, setBillingMessage] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [cpf, setCpf] = useState('');
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  // weeklyRoutine removido 09/09 junto com "Ajuste de rotina da semana atual" (funcionalidade
  // quebrada: a opcao temporaria nunca enviava a rotina modificada pra API; a opcao permanente
  // duplicava o fluxo ja existente no menu "Rotina de treinos"). Ver diagnostico 09/09.
  const [completionDrafts, setCompletionDrafts] = useState<Record<string, CompletionDraft>>({});
  // 04/11/2026: o feedback ainda nao enviado sobrevive a troca de aba (ex.: "Relatar dor em detalhes") e a fechar o app. So' sessoes sem feedback enviado; o servidor continua mandando no que ja foi salvo.
  const dirtyDraftIds = useRef<Set<string>>(new Set());
  useEffect(() => {
    const pending = (plan?.sessions ?? []).filter((item) => !item.completion).map((item) => item.id);
    if (pending.length === 0) return;
    let cancelled = false;
    void restoreCompletionDrafts<CompletionDraft>(pending).then((rawRestored) => {
      if (cancelled || Object.keys(rawRestored).length === 0) return;
      const restored = migratePainInDrafts(rawRestored);
      setCompletionDrafts((current) => ({ ...restored, ...current }));
    });
    return () => { cancelled = true; };
  }, [plan]);
  useEffect(() => {
    dirtyDraftIds.current.forEach((id) => {
      const draft = completionDrafts[id];
      if (draft) void persistCompletionDraft(id, draft);
    });
  }, [completionDrafts]);
  // 06/11/2026: envio automatico dos treinos da semana ao Apple Watch ao abrir o Panzeri Run (so' iPhone nativo, so' depois do primeiro envio manual).
  useAppleWatchAutoSend(plan?.sessions, accessToken, API_URL);
  const [completionMessages, setCompletionMessages] = useState<Record<string, string>>({});
  // Feedbacks pendentes devolvidos pelo servidor na ultima consulta do check-in (mais antigo primeiro) e os cartoes de treino, para o "Completar antes" levar a aluna ate' um deles (09/11/2026).
  const pendingFeedbackItemsRef = useRef<Array<{ sessionId: string | null; activityLogId?: string }>>([]);
  const sessionCardRefs = useRef<Record<string, View | null>>({});
  const [status, setStatus] = useState('');
  // Bug real corrigido 12/09 (Juliana, Lucelane): isLoading começa true para que a primeira
  // renderização não caia no bloco de pagamento (plan=null, notGeneratedRange=null, isLoading=false
  // era a condição perfeita para mostrar "Seu acesso está quase pronto" antes mesmo da API responder).
  const [isLoading, setIsLoading] = useState(true);
  // planLoadError: true quando a chamada de API falhou (rede ou erro de servidor). Separa o estado
  // "não sei se tem acesso" (erro) do estado "sei que não tem acesso" (sem assinatura). Sem isso,
  // qualquer falha de rede mostrava a tela de pagamento mesmo pra alunos com cortesia (manual_active).
  const [planLoadError, setPlanLoadError] = useState(false);
  // 31/08: check-in obrigatorio antes de gerar (pedido do treinador) — null = tela nao aberta;
  // 'confirm' = mostrando o resumo previsto/diferente/sem-registro + Sim/Nao; 'questions' = as 3
  // perguntas em escala, so' depois do "Sim".
  const [checkInGate, setCheckInGate] = useState<{ step: 'confirm' | 'questions'; summary: WeeklyCheckInSummary; showExplanation: boolean } | null>(null);
  const [checkInSubmitting, setCheckInSubmitting] = useState(false);
  // 30/08: comeca fechado (era aberto por padrao) — pedido do treinador: antes do treino de
  // verdade aparecer na tela, o aluno tinha que passar por texto demais (avisos, essa orientacao
  // inteira). Fica só um resumo/titulo por padrão, com opção de expandir pra quem quiser ler.
  const [recommendationOpen, setRecommendationOpen] = useState(false);
  const [expandedDays, setExpandedDays] = useState<Record<string, boolean>>({});
  const [weekOffset, setWeekOffset] = useState(initialWeekOffset ?? 0);
  // 01/10/2026 — autoload de sono (por noite/dia) e estresse (janela movel de 24h). Cache por
  // data evita reconsultar a mesma noite ao expandir uma segunda sessao do mesmo dia; `undefined`
  // = ainda nao buscado, `null` = buscado e nao existe registro ainda.
  const [sleepNightByDate, setSleepNightByDate] = useState<Record<string, SleepNightRecord | null>>({});
  const [recentStressCheckin, setRecentStressCheckin] = useState<StressCheckinRecord | null | undefined>(undefined);

  async function loadSleepNightForDate(isoDate: string) {
    if (!isoDate || sleepNightByDate[isoDate] !== undefined) return;
    try {
      const response = await fetch(`${API_URL}/workout-completions/sleep-night?date=${isoDate}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = response.ok ? ((await response.json()) as SleepNightRecord | null) : null;
      setSleepNightByDate((current) => ({ ...current, [isoDate]: data }));
    } catch {
      // Autoload e' so conveniencia — falha aqui nunca impede o aluno de responder manualmente.
    }
  }

  async function loadRecentStressCheckin() {
    if (recentStressCheckin !== undefined) return;
    try {
      const response = await fetch(`${API_URL}/workout-completions/stress-recent`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = response.ok ? ((await response.json()) as StressCheckinRecord | null) : null;
      setRecentStressCheckin(data);
    } catch {
      // Autoload e' so conveniencia — falha aqui nunca impede o aluno de responder manualmente.
    }
  }

  // Mescla o autoload (quando existir) num draft recem-criado, SO nos campos que ainda estao
  // vazios — nunca sobrescreve uma resposta que esta propria sessao ja tem (feedback ja enviado
  // antes desta migration, ou edicao em andamento). Isso e' o que faz "segundo treino do mesmo
  // dia -> sono ja preenchido" funcionar sem duplicar nem forcar nova resposta.
  function applyAutoload(draft: CompletionDraft, isoDate: string): CompletionDraft {
    const night = sleepNightByDate[isoDate];
    const stress = recentStressCheckin;
    if (!night && !stress) return draft;
    return {
      ...draft,
      preSleepQuality: draft.preSleepQuality || (night?.sleepQuality != null ? String(night.sleepQuality) : draft.preSleepQuality),
      sleepDurationCategory: draft.sleepDurationCategory || night?.sleepDurationCategory || draft.sleepDurationCategory,
      bedtimeShiftDirection: draft.bedtimeShiftDirection || night?.bedtimeShiftDirection || draft.bedtimeShiftDirection,
      wakeTimeShiftDirection: draft.wakeTimeShiftDirection || night?.wakeTimeShiftDirection || draft.wakeTimeShiftDirection,
      sleepInterruption: draft.sleepInterruption || (night?.sleepInterruption != null ? String(night.sleepInterruption) : draft.sleepInterruption),
      sleepDifficulty: draft.sleepDifficulty || (night?.sleepDifficulty != null ? String(night.sleepDifficulty) : draft.sleepDifficulty),
      preStressLevel: draft.preStressLevel || (stress?.stressLevel != null ? String(stress.stressLevel) : draft.preStressLevel),
      stressEventFrequency: draft.stressEventFrequency || (stress?.stressEventFrequency != null ? String(stress.stressEventFrequency) : draft.stressEventFrequency),
    };
  }

  function getSessionDraft(session: WeekPlanSession): CompletionDraft {
    const existing = completionDrafts[session.id];
    const base = existing ?? completionDraftFromSession(session);
    return applyAutoload(base, session.isoDate ?? '');
  }
  // Estado do modal de treino extra
  const [showExtraModal, setShowExtraModal] = useState(false);
  const [showExtraBuilder, setShowExtraBuilder] = useState(false);
  const EXTRA_FORM_DEFAULTS = {
    modality: 'corrida', date: '', reason: '', distanceKm: '', durationMin: '', notes: '', perceivedEffort: '',
    // Nota (01/10/2026): o formulario de treino extra usa um endpoint/DTO proprio e SEPARADO
    // (addStudentExtraSession, training-plans.controller.ts) que nao foi alterado nesta tarefa —
    // continua aceitando sleepScheduleIrregularity/preStressLevel no formato antigo de proposito,
    // sem bedtimeShiftDirection/wakeTimeShiftDirection/stressEventFrequency.
    preSleepQuality: '', sleepDurationCategory: '', sleepScheduleIrregularity: '', sleepInterruption: '', sleepDifficulty: '',
    prePhysicalFatigue: '', preMentalFatigue: '', preStressLevel: '', preMotivation: '',
    satisfactionElaboracao: '', executionVsPrescribed: '', postPhysicalFatigue: '', postMentalFatigue: '',
    emotionalExperienceDuring: '', mentalStateChangePrePost: '',
    painFlag: '', painIntensity: '', painTiming: '',
    // Meus Tenis (04/10/2026) — mesma regra do CompletionForm: so' relevante pra corrida/esteira.
    shoeId: '',
  };
  const [extraForm, setExtraForm] = useState(EXTRA_FORM_DEFAULTS);
  const [extraSaving, setExtraSaving] = useState(false);
  const [extraMessage, setExtraMessage] = useState('');
  const [notGeneratedRange, setNotGeneratedRange] = useState<{ startDate: string; endDate: string; hasSubscriptionAccess: boolean; hasEverHadPlan: boolean; beforeFirstPlan?: boolean; sessions: WeekPlanSession[]; alternativeActivities: AlternativeActivity[]; pendingActivities: PendingActivity[] } | null>(null);
  // 07/09: true enquanto a geracao da semana esta em andamento — exibe um banner bem visivel
  // para que o aluno saiba que o treino esta sendo montado e vai demorar alguns minutos.
  const [isGeneratingWeek, setIsGeneratingWeek] = useState(false);
  // 14/12/2026 (Elton): depois de uma tentativa, o botao de gerar so' volta 10 min e 1 s depois (quem conta e' o servidor).
  const [retryAt, setRetryAt] = useState<number | null>(null);
  useEffect(() => {
    if (isGeneratingWeek) return;
    let alive = true;
    void fetch(`${API_URL}/training-plans/generation-retry`, { headers: { Authorization: `Bearer ${accessToken}` } })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { retryInSeconds?: number } | null) => { if (alive) setRetryAt(data?.retryInSeconds ? Date.now() + data.retryInSeconds * 1000 : null); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [accessToken, isGeneratingWeek]);
  useEffect(() => {
    if (!retryAt) return;
    const timer = setTimeout(() => { setRetryAt(null); setStatus(''); }, Math.max(0, retryAt - Date.now()));
    return () => clearTimeout(timer);
  }, [retryAt]);
  // true quando o backend confirmou que hoje tem treino na rotina do aluno — guia o dialogo
  // "Incluir treino de hoje?" (so exibido de segunda a sabado; nunca no domingo).
  const [generationTodayHasRoutine, setGenerationTodayHasRoutine] = useState(false);
  // (01/11/2026, erro #0012) Confirmacao da rotina antes de gerar e botao "Gerar de novo com a minha rotina nova".
  const [routineGate, setRoutineGate] = useState<SavedAvailabilityDay[] | null>(null);
  const [routineAlignment, setRoutineAlignment] = useState<{ stale: boolean; canRegenerate: boolean } | null>(null);
  useEffect(() => {
    // So' na semana atual (a que a aluna ve ao abrir Treinos) e so' com programa existente. Falha de rede = sem botao (nada muda).
    if (!plan || weekOffset !== 0) { setRoutineAlignment(null); return; }
    let cancelled = false;
    void fetch(`${API_URL}/training-plans/routine-alignment`, { headers: { Authorization: `Bearer ${accessToken}` } })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { stale?: boolean; canRegenerate?: boolean } | null) => { if (!cancelled) setRoutineAlignment(data ? { stale: Boolean(data.stale), canRegenerate: Boolean(data.canRegenerate) } : null); })
      .catch(() => { if (!cancelled) setRoutineAlignment(null); });
    return () => { cancelled = true; };
  }, [accessToken, plan?.id, weekOffset]);
  // 25/09/2026 (Passo 4): questionário de retorno após lacuna — checado uma vez por sessão do app
  // (não a cada render/troca de semana). Não bloqueia nenhum outro fluxo; "responder mais tarde"
  // só esconde o modal até a próxima abertura do app (returnGapDismissed não persiste).
  const [returnGapState, setReturnGapState] = useState<{ pending: boolean; daysSinceLastObserved: number | null } | null>(null);
  const [returnGapDismissed, setReturnGapDismissed] = useState(false);
  const [returnGapSubmitting, setReturnGapSubmitting] = useState(false);

  useEffect(() => {
    if (accessToken) {
      if (weekOffset === 0) loadPlan();
      else loadWeekForOffset(weekOffset);
    }
  }, [accessToken, weekOffset]);

  useEffect(() => {
    if (!accessToken) return;
    (async () => {
      try {
        const response = await fetch(`${API_URL}/me/context-events/return-check`, { headers: { Authorization: `Bearer ${accessToken}` } });
        if (!response.ok) return;
        const data = (await response.json()) as { pending: boolean; gap: { daysSinceLastObserved: number | null } };
        if (data.pending) setReturnGapState({ pending: true, daysSinceLastObserved: data.gap.daysSinceLastObserved });
      } catch {
        // Falha de rede aqui nunca deve travar o app — so' nao mostra o questionario nesta sessao.
      }
    })();
  }, [accessToken]);

  async function submitReturnGapQuestionnaire(answers: {
    trainingDuringGap: string;
    reason: string;
    reasonOtherDescription?: string;
    physicalStateComparedToBefore: number;
    mentalReadinessComparedToBefore: number;
    note?: string;
  }) {
    setReturnGapSubmitting(true);
    try {
      const response = await fetch(`${API_URL}/me/context-events/return`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(answers),
      });
      if (response.ok) {
        setReturnGapState(null);
      } else {
        setReturnGapDismissed(true);
      }
    } catch {
      setReturnGapDismissed(true);
    } finally {
      setReturnGapSubmitting(false);
    }
  }


  async function loadWeekForOffset(offset: number) {
    setIsLoading(true);
    setStatus('');
    setPlanLoadError(false);
    setNotGeneratedRange(null);
    try {
      // Bug real corrigido 16/08 (aluna Vanessa): esse +1 deslocava TODO offset (inclusive
      // negativos) achando que offset real 0 sempre levava pra "semana que contem o domingo" via
      // current() — so que current() ja rola sozinho pra semana seguinte nesse mesmo horario (ver
      // training-plans.service.ts), e getWeekByOffset agora faz a mesma rolagem pra offsets
      // negativos tambem. Com os dois deslocando ao mesmo tempo, "Anterior" (offset -1) virava
      // offset real 0 e sempre caia em current() de novo — nunca alcancava a semana arquivada que
      // tinha acabado de terminar. Agora o offset e enviado literal, sem ajuste nenhum aqui.
      const apiOffset = offset;
      const response = await fetch(`${API_URL}/training-plans/week-by-offset?offset=${apiOffset}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!response.ok) {
        setStatus('Não consegui carregar essa semana.');
        setPlanLoadError(true);
        return;
      }

      const data = (await response.json()) as WeekByOffsetResponse;
      if (data.notGenerated) {
        setPlan(null);
        setNotGeneratedRange({ startDate: data.startDate ?? '', endDate: data.endDate ?? '', hasSubscriptionAccess: Boolean(data.hasSubscriptionAccess), hasEverHadPlan: Boolean(data.hasEverHadPlan), beforeFirstPlan: Boolean(data.beforeFirstPlan), sessions: data.sessions ?? [], alternativeActivities: data.alternativeActivities ?? [], pendingActivities: data.pendingActivities ?? [] });
        return;
      }

      const fullPlan = data as WeekPlan;
      setPlan(fullPlan);
      setCompletionDrafts(
        Object.fromEntries(fullPlan.sessions.filter((session) => session.completion).map((session) => [session.id, completionDraftFromSession(session)])),
      );
    } catch {
      setStatus('Não consegui conectar agora. Verifique sua internet e tente novamente.');
      setPlanLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }

  function todayBRString() {
    const d = new Date(Date.now() - 3 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  }

  async function saveExtraSession() {
    if (!extraForm.reason) {
      setExtraMessage('Selecione o motivo do treino extra antes de registrar.');
      return;
    }
    const dateRaw = extraForm.date || todayBRString();
    // Converter DD/MM/AAAA → YYYY-MM-DD se necessario
    let dateISO = dateRaw;
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(dateRaw)) {
      const [dd, mm, yyyy] = dateRaw.split('/');
      dateISO = `${yyyy}-${mm}-${dd}`;
    }
    setExtraSaving(true);
    setExtraMessage('');
    try {
      const body: Record<string, unknown> = { date: dateISO, modality: extraForm.modality, reason: extraForm.reason };
      if (extraForm.distanceKm) body.distanceKm = parseFloat(extraForm.distanceKm.replace(',', '.'));
      if (extraForm.durationMin) body.durationMin = parseFloat(extraForm.durationMin);
      if (extraForm.notes.trim()) body.notes = extraForm.notes.trim();
      if (extraForm.perceivedEffort) body.perceivedEffort = parseInt(extraForm.perceivedEffort, 10);
      if (extraForm.preSleepQuality) body.preSleepQuality = parseInt(extraForm.preSleepQuality, 10);
      if (extraForm.sleepDurationCategory) body.sleepDurationCategory = extraForm.sleepDurationCategory;
      if (extraForm.sleepScheduleIrregularity) body.sleepScheduleIrregularity = parseInt(extraForm.sleepScheduleIrregularity, 10);
      if (extraForm.sleepInterruption) body.sleepInterruption = parseInt(extraForm.sleepInterruption, 10);
      if (extraForm.sleepDifficulty) body.sleepDifficulty = parseInt(extraForm.sleepDifficulty, 10);
      if (extraForm.prePhysicalFatigue) body.prePhysicalFatigue = parseInt(extraForm.prePhysicalFatigue, 10);
      if (extraForm.preMentalFatigue) body.preMentalFatigue = parseInt(extraForm.preMentalFatigue, 10);
      if (extraForm.preStressLevel) body.preStressLevel = parseInt(extraForm.preStressLevel, 10);
      if (extraForm.preMotivation) body.preMotivation = parseInt(extraForm.preMotivation, 10);
      if (extraForm.satisfactionElaboracao) body.satisfactionElaboracao = extraForm.satisfactionElaboracao;
      if (extraForm.executionVsPrescribed) body.executionVsPrescribed = parseInt(extraForm.executionVsPrescribed, 10);
      if (extraForm.postPhysicalFatigue) body.postPhysicalFatigue = parseInt(extraForm.postPhysicalFatigue, 10);
      if (extraForm.postMentalFatigue) body.postMentalFatigue = parseInt(extraForm.postMentalFatigue, 10);
      if (extraForm.emotionalExperienceDuring) body.emotionalExperienceDuring = parseInt(extraForm.emotionalExperienceDuring, 10);
      if (extraForm.mentalStateChangePrePost) body.mentalStateChangePrePost = parseInt(extraForm.mentalStateChangePrePost, 10);
      if (extraForm.painFlag === 'none') body.painFlag = 'none';
      else if (extraForm.painFlag === 'yes' && extraForm.painIntensity) body.painIntensity = parseInt(extraForm.painIntensity, 10);
      if (extraForm.painTiming) body.painTiming = extraForm.painTiming;
      if (extraForm.shoeId) body.shoeId = extraForm.shoeId;

      const resp = await fetch(`${API_URL}/training-plans/extra-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify(body),
      });
      const data = (await resp.json()) as { sessionId?: string; weekOffset?: number; message?: string };
      if (!resp.ok) {
        setExtraMessage(data.message ?? 'Erro ao registrar treino extra.');
        return;
      }
      setExtraMessage('Treino extra registrado!');
      setShowExtraModal(false);
      setExtraForm({ ...EXTRA_FORM_DEFAULTS, date: todayDateInputValue() });
      // Recarrega a semana correta (pode ser a semana atual ou uma passada)
      const targetOffset = data.weekOffset ?? 0;
      if (targetOffset === weekOffset) {
        await loadPlan();
      } else {
        setWeekOffset(targetOffset);
      }
    } catch {
      setExtraMessage('Não foi possível conectar agora. Verifique sua internet e tente novamente.');
    } finally {
      setExtraSaving(false);
    }
  }

  // 16/12/2026 (relato de Elton): depois de identificar ou registrar uma atividade, fica na MESMA semana (antes pulava para a atual).
  async function reloadOpenWeek() {
    if (weekOffset === 0) await loadPlan(); else await loadWeekForOffset(weekOffset);
  }

  async function loadPlan() {
    setIsLoading(true);
    setStatus('');
    setPlanLoadError(false);
    setNotGeneratedRange(null);
    try {
      const response = await fetch(`${API_URL}/training-plans/current`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (!response.ok) {
        setStatus('Não consegui carregar a semana.');
        setPlanLoadError(true);
        return;
      }

      const data = (await response.json()) as WeekByOffsetResponse | null;
      if (data?.notGenerated) {
        // current() e so leitura — nunca gera nada sozinho so por abrir a tela. A geracao da
        // semana agora e sempre sob demanda, via o botao explicito "Gerar treino da semana"
        // (ver generateCurrentWeekNow) — nunca automatica so por abrir o app.
        setPlan(null);
        setNotGeneratedRange({ startDate: data.startDate ?? '', endDate: data.endDate ?? '', hasSubscriptionAccess: Boolean(data.hasSubscriptionAccess), hasEverHadPlan: Boolean(data.hasEverHadPlan), beforeFirstPlan: Boolean(data.beforeFirstPlan), sessions: data.sessions ?? [], alternativeActivities: data.alternativeActivities ?? [], pendingActivities: data.pendingActivities ?? [] });
        setStatus('');
        return;
      }
      // 13/09: isDetailedPlan removido daqui. O check foi adicionado em 12/09 para detectar
      // "planos em formato antigo", mas causou regressao grave: retornava false para planos
      // validos (ex: Lucelane), impedindo o aluno de ver os treinos da semana. O comportamento
      // correto e simples: se a API devolveu um plano, exibe o plano. A protecao de tela de
      // pagamento ja existe no bloco abaixo (!plan && !notGeneratedRange) e so dispara quando
      // a API confirma explicitamente que o acesso nao foi liberado (notGenerated + sem acesso).
      // Sessoes com estrutura desconhecida ja degradam graciosamente no SessionDetail (null check).
      setPlan(data as WeekPlan | null);
      if (!data) {
        setStatus('Gerando sua semana de treino...');
        await generatePlan();
        return;
      }
      setCompletionDrafts(
        Object.fromEntries((data.sessions ?? []).filter((session) => session.completion).map((session) => [session.id, completionDraftFromSession(session)])),
      );
    } catch {
      setStatus('Não consegui conectar agora. Verifique sua internet e tente novamente.');
      setPlanLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }

  async function generatePlan() {
    setIsLoading(true);
    setStatus('');
    try {
      // 09/09: weeklyRoutine removido junto com "Ajuste de rotina da semana atual" — a geracao
      // agora usa sempre a WeeklyAvailability salva no banco, sem override local.
      const response = await fetch(`${API_URL}/training-plans/week`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });

      if (!response.ok) {
        setStatus('Não consegui gerar a semana.');
        return;
      }

      const data = (await response.json()) as WeekPlan;
      // 13/09: isDetailedPlan removido — ver comentario equivalente em loadPlan().
      setPlan(data);
      setStatus('Programa detalhado da semana gerado.');
    } catch {
      setStatus('Não consegui conectar agora. Verifique sua internet e tente novamente.');
    } finally {
      setIsLoading(false);
    }
  }

  // So chamado pelo toque explicito no botao "Gerar treino da semana" — nunca automaticamente so
  // por abrir a tela (ver POST /training-plans/generate-current-week, generateCurrentWeekOnDemand
  // em training-plans.service.ts). Substitui a geracao em massa que rodava sozinha todo domingo.
  //
  // BUG REAL CORRIGIDO (16/08 — aluno esperou 2+ min, o treino apareceu certinho no painel do
  // treinador, mas nunca chegou resposta nenhuma no celular ate ele sair e voltar da aba
  // manualmente): a geracao real passa facil de 100s, e uma conexao parada esse tempo todo pode
  // ser derrubada no meio do caminho por um proxy (o servidor termina certinho por tras, mas o
  // celular nunca recebe a resposta daquele pedido especifico). Agora, alem de esperar a resposta
  // direta do POST, o app tambem fica perguntando periodicamente (a cada 10s, por ate ~3min) se o
  // treino ja apareceu — o que responder primeiro decide. Isso funciona mesmo se a resposta do
  // POST se perder no caminho.
  // 31/08: antes de gerar de verdade, consulta se falta o check-in semanal (pedido do treinador).
  // Se faltar, abre a tela de confirmacao/perguntas em vez de gerar direto — runGenerateCurrentWeek
  // (a logica que ja existia) so' e' chamada depois, seja direto (check-in ja feito) ou apos o
  // aluno responder (ver submitCheckInAndGenerate).
  async function generateCurrentWeekNow() {
    // (01/11/2026, erro #0012) ANTES de tudo: mostra a rotina atual e pede a confirmacao. Se a rotina nao puder ser lida (rede), segue sem travar: a conferencia e' um passo a mais, nao a acao principal.
    setIsLoading(true);
    const routine = await loadRoutineSnapshot(accessToken);
    setIsLoading(false);
    if (routine && routine.configured && !routine.allRest) {
      setRoutineGate(routine.availability);
      return;
    }
    await runGenerateCurrentWeekFlow(false);
  }

  // Botao "Gerar de novo com a minha rotina nova": so' aparece quando o servidor confirma que a rotina mudou depois do programa e que nada foi executado (GET /training-plans/routine-alignment).
  // O servidor confere tudo de novo ao receber o pedido; nenhum treino feito e' substituido.
  function askRegenerateWithNewRoutine() {
    const title = 'Gerar de novo com a rotina nova?';
    const message = 'Isto substitui o programa desta semana por um novo, montado com a sua rotina atual. Nenhum treino seu foi registrado nele, então nada se perde.';
    if (Platform.OS === 'web') {
      if (window.confirm(`${title}\n\n${message}`)) void runGenerateCurrentWeek(undefined, { useNewRoutine: true });
      return;
    }
    Alert.alert(title, message, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Gerar de novo', onPress: () => { void runGenerateCurrentWeek(undefined, { useNewRoutine: true }); } },
    ]);
  }

  // Divisao da musculacao pendente (16/11/2026): antes de gerar, quem tem musculacao na rotina atual e ainda nao respondeu para ela responde agora. Falha de rede nunca trava a geracao.
  // 10/12/2026: pergunta do teste de 3 km pendente antes de gerar a semana
  const [testGate, setTestGate] = useState<{ offer: TestOffer; includeToday?: boolean; useNewRoutine?: boolean } | null>(null);
  const [splitGate, setSplitGate] = useState<{ strengthDays: Array<{ weekday: number; label: string }>; value: StrengthSplitValue; revision: number; skipFeedbackReminder: boolean } | null>(null);
  const [splitSaving, setSplitSaving] = useState(false);
  const [splitError, setSplitError] = useState('');
  const splitCheckedRef = useRef(false);

  async function confirmSplitGate() {
    if (!splitGate) return;
    const payload = strengthSplitPayload(splitGate.value, splitGate.strengthDays.map((entry) => entry.weekday));
    if (!payload) { setSplitError('Responda se você tem preferência de divisão.'); return; }
    setSplitSaving(true);
    setSplitError('');
    try {
      const response = await fetch(`${API_URL}/me/strength-split`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ expectedRevision: splitGate.revision, ...payload }),
      });
      if (!response.ok) { setSplitError(response.status === 409 ? 'Sua rotina mudou. Feche e toque em "Gerar treino da semana" de novo.' : `Não consegui salvar agora: ${await readApiError(response)}`); setSplitSaving(false); return; }
    } catch {
      setSplitError('Não consegui conectar agora. Verifique a internet e tente de novo.');
      setSplitSaving(false);
      return;
    }
    const skip = splitGate.skipFeedbackReminder;
    setSplitSaving(false);
    setSplitGate(null);
    splitCheckedRef.current = true;
    void runGenerateCurrentWeekFlow(skip);
  }

  async function runGenerateCurrentWeekFlow(skipFeedbackReminder: boolean) {
    setIsLoading(true);
    if (!splitCheckedRef.current) {
      const splitStatus = await loadStrengthSplitStatus(accessToken);
      if (splitStatus?.applies && splitStatus.pending) {
        const labels: Record<number, string> = { 0: 'Domingo', 1: 'Segunda-feira', 2: 'Terça-feira', 3: 'Quarta-feira', 4: 'Quinta-feira', 5: 'Sexta-feira', 6: 'Sábado' };
        setIsLoading(false);
        setSplitError('');
        setSplitGate({ strengthDays: splitStatus.strengthDays.map((weekday) => ({ weekday, label: labels[weekday] ?? String(weekday) })), value: initialStrengthSplit(splitStatus), revision: splitStatus.revision, skipFeedbackReminder });
        return;
      }
    }
    splitCheckedRef.current = false;
    try {
      const response = await fetch(`${API_URL}/training-plans/weekly-checkin/status`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (response.ok) {
        const data = (await response.json()) as { needsCheckIn: boolean; summary: WeeklyCheckInSummary; showExplanation: boolean; todayHasRoutine: boolean; pendingFeedbacks?: Array<{ sessionId: string | null; activityLogId?: string }> };
        // Guarda agora: se o aluno precisar do check-in e so' voltar aqui depois de concluir, o
        // estado ja esta pronto — skipCheckInAndGenerate/submitCheckInAndGenerate consultam esse flag.
        setGenerationTodayHasRoutine(data.todayHasRoutine ?? false);
        // 03/10/2026 — cobranca de feedbacks das atividades realizadas da semana antes de gerar a
        // proxima. Nunca impossibilita: "Gerar mesmo assim" segue o fluxo normal.
        const pendingCount = data.pendingFeedbacks?.length ?? 0;
        pendingFeedbackItemsRef.current = data.pendingFeedbacks ?? [];
        if (!skipFeedbackReminder && pendingCount > 0) {
          setIsLoading(false);
          askCompletePendingFeedbacks(pendingCount);
          return;
        }
        if (data.needsCheckIn) {
          setIsLoading(false);
          setCheckInGate({ step: 'confirm', summary: data.summary, showExplanation: data.showExplanation });
          return;
        }
      }
    } catch {
      // Se a checagem falhar (rede instavel), segue pra geracao normal — nao trava o aluno por
      // causa de uma consulta que e' so' um passo extra, nao a acao principal.
    }
    // De segunda a sabado E com treino na rotina do aluno: pergunta se inclui hoje ou so' amanha.
    // No domingo (apos 12h a geracao ja foi liberada) nao ha ambiguidade — sempre a partir de segunda.
    const todayWeekday = new Date().getDay(); // 0=dom, 1=seg…6=sab
    if (todayWeekday >= 1 && todayWeekday <= 6 && generationTodayHasRoutine) {
      setIsLoading(false);
      askIncludeTodayAndGenerate();
      return;
    }
    await runGenerateCurrentWeek();
  }

  // 09/11/2026 (Elton): "Completar antes" LEVA a aluna a um dos treinos sem feedback: abre o cartao do mais antigo e rola ate' ele. Atividade do relogio ainda sem treino criado fica destacada.
  function goToPendingFeedback() {
    const item = pendingFeedbackItemsRef.current[0];
    if (!item) return;
    if (item.sessionId) {
      const sessionId = item.sessionId;
      setExpandedDays((current) => ({ ...current, [sessionId]: true }));
      setTimeout(() => {
        const node = sessionCardRefs.current[sessionId] as unknown as { measureInWindow?: (cb: (x: number, y: number) => void) => void } | null | undefined;
        node?.measureInWindow?.((_x, y) => { scrollAppToWindowY(y); });
      }, 450);
      return;
    }
    if (item.activityLogId) {
      const materialized = plan?.sessions.find((s) => (s.structure as { activityLogId?: string } | null)?.activityLogId === item.activityLogId);
      if (materialized) setExpandedDays((current) => ({ ...current, [materialized.id]: true }));
      else setHighlightActivityId(item.activityLogId);
    }
  }

  // 03/10/2026 — lembrete de feedbacks pendentes antes da geracao. "Gerar mesmo assim" segue o fluxo normal; "Completar antes" (09/11/2026) leva ao treino pendente.
  function askCompletePendingFeedbacks(count: number) {
    const title = 'Feedbacks pendentes';
    const message = `Você tem ${count} treino(s) realizado(s) nesta semana sem feedback. Quer completar antes de gerar a próxima semana?`;
    if (Platform.OS === 'web') {
      const generateAnyway = window.confirm(`${title}\n\n${message}\n\nOK → Gerar mesmo assim\nCancelar → Completar antes`);
      if (generateAnyway) void runGenerateCurrentWeekFlow(true);
      else goToPendingFeedback();
      return;
    }
    Alert.alert(title, message, [
      { text: 'Completar antes', style: 'cancel', onPress: () => goToPendingFeedback() },
      { text: 'Gerar mesmo assim', onPress: () => { void runGenerateCurrentWeekFlow(true); } },
    ]);
  }

  // Dialogo "Incluir treino de hoje?" — aparece de segunda a sabado quando o aluno tem treino
  // na rotina do dia da geracao. Depois da escolha, passa includeToday ao endpoint de geracao
  // para o servidor calcular o generateFrom com o fuso correto (America/Sao_Paulo).
  function askIncludeTodayAndGenerate() {
    const title = 'Incluir o treino de hoje?';
    const message =
      'Você deseja incluir o dia de hoje na geração de treinos dessa semana ou já posso gerar a partir de amanhã, seguindo a rotina que você assinalou?';
    if (Platform.OS === 'web') {
      // window.confirm: OK = incluir hoje, Cancelar = a partir de amanha.
      const includesToday = window.confirm(`${title}\n\n${message}\n\nOK → Sim, inclua o dia de hoje\nCancelar → Não, a partir de amanhã`);
      void runGenerateCurrentWeek(includesToday);
    } else {
      Alert.alert(
        title,
        message,
        [
          { text: 'Sim, inclua o dia de hoje', onPress: () => { void runGenerateCurrentWeek(true); } },
          { text: 'Não, a partir de amanhã', style: 'cancel', onPress: () => { void runGenerateCurrentWeek(false); } },
        ],
        { cancelable: false },
      );
    }
  }

  // includeToday: undefined = domingo (sem dialogo, gera normalmente);
  //              true  = aluno escolheu "Sim, inclua o dia de hoje";
  //              false = aluno escolheu "Nao, a partir de amanha" — servidor calcula generateFrom.
  // options.useNewRoutine (01/11/2026): refaz o programa JA' existente com a rotina nova. Como o programa antigo continua sendo o "current" durante a geracao, a espera so' termina quando o
  // programa MUDA (id diferente) — senao a confirmacao chegaria em 10 s mostrando o programa antigo.
  async function runGenerateCurrentWeek(includeToday?: boolean, options?: { useNewRoutine?: boolean; includeTest?: boolean }) {
    // 10/12/2026: antes de gerar, pergunta se o aluno quer o teste de 3 km (sem teste ou com mais de 6 meses). Se a consulta falhar, gera normalmente.
    if (PHYSICAL_TESTS_ENABLED && options?.includeTest === undefined) {
      try {
        const response = await fetch(`${API_URL}/training-plans/test-offer`, { headers: { Authorization: `Bearer ${accessToken}` } });
        const offer = response.ok ? ((await response.json()) as TestOffer) : null;
        if (offer?.ask) { setTestGate({ offer, includeToday, useNewRoutine: options?.useNewRoutine }); return; }
      } catch {
        // segue sem a pergunta
      }
    }
    const previousPlanId = options?.useNewRoutine ? plan?.id ?? null : null;
    setIsLoading(true);
    setIsGeneratingWeek(true);
    // Incidente real 09/08: sem essa mensagem, uma geracao mais demorada (a IA as vezes precisa
    // de chamadas extras pra completar a semana direito) parecia travada pra aluna, que fechava o
    // app achando que tinha dado erro. Preparando o aluno pra demora evita esse abandono.
    // 07/09: mensagem mantida para compatibilidade; o banner proeminente isGeneratingWeek substitui
    // a visibilidade do status — veja a renderizacao abaixo.
    setStatus('Gerando seu treino da semana...');

    let settled = false;
    // 18/11/2026 (caso Volnei): a aluna so' gera o treino com o Panzeri Run aberto, entao o envio ao Apple Watch sai assim que a geracao termina (e o resultado aparece na tela).
    const announceWatchSend = async () => {
      const message = await sendWeekAfterGeneration(API_URL, accessToken);
      if (message) setStatus(message);
    };

    const directAttempt = (async () => {
      try {
        const response = await fetch(`${API_URL}/training-plans/generate-current-week`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ includeToday, ...(options?.useNewRoutine ? { useNewRoutine: true } : {}), ...(options?.includeTest ? { includeTest: true } : {}) }),
        });
        if (settled) return;
        if (!response.ok) return; // deixa o polling abaixo decidir, sem mostrar erro ainda
        const data = (await response.json()) as { generated: boolean; reason: string; testIncluded?: boolean };
        if (settled) return;
        // Mensagens especificas por motivo (pedido explicito do treinador 16/08 — ver limite de
        // tentativas em TrainingPlansService.doGenerateCurrentWeekOnDemand). De proposito, a
        // mensagem de tentativas esgotadas NAO menciona numero de tentativas nem "limite" —
        // so pede pra falar com o treinador, sem parecer burocratico.
        if (!data.generated) {
          settled = true;
          if (data.reason === 'ja_gerado') {
            setStatus('Seu treino desta semana já foi gerado.');
            await loadPlan();
          } else if (data.reason === 'nao_pode_refazer') {
            // 01/11/2026: a rotina mudou depois do programa, mas ja' ha treino registrado ou a semana comecou: o programa existente fica como esta'.
            setStatus('Não dá para refazer este programa sozinha: a semana já começou ou há treino registrado nela. A rotina nova vale na próxima geração. Se precisar, fale com seu treinador.');
            await loadPlan();
          } else if (data.reason === 'sem_acesso_pagamento') {
            setStatus('Já temos os dados para montar seu treino. Falta só a confirmação do pagamento; assim que ela chegar, o seu programa de treino é gerado.');
          } else if (data.reason === 'aguardar_intervalo') {
            setStatus('Espera só um instante, sua última tentativa ainda pode estar em andamento. Tente novamente após 10 minutos.');
          } else if (data.reason === 'falha_pode_tentar_de_novo') {
            setStatus('Não conseguimos montar seu treino dessa vez. Aguarde 10 minutos e tente novamente.');
          } else if (data.reason === 'tentativas_esgotadas') {
            setStatus('Estamos com dificuldades para gerar seu treino. Fale com seu treinador.');
          } else if (data.reason === 'antes_do_horario_de_liberacao') {
            setStatus('A semana seguinte libera a partir de domingo ao meio-dia.');
          } else if (data.reason === 'reavaliacao_necessaria') {
            setStatus('Chegou a hora da sua reavaliação periodica. Conclua-a para que seus próximos treinos considerem sua evolução.');
          } else if (data.reason === 'checkin_pendente') {
            // 31/08: so' acontece se a consulta de status (generateCurrentWeekNow) falhou por rede
            // e seguiu direto pra geracao sem mostrar a tela de check-in — o servidor recusa aqui
            // do mesmo jeito. Nao tenta de novo sozinho (achado por auto-revisao: se o endpoint de
            // status estiver com problema, isso viraria um loop sem fim) — so' pede pro aluno tocar
            // no botao de novo, o que já refaz a consulta de status do zero.
            setStatus('Toque em "Gerar treino da semana" de novo pra continuar.');
          } else {
            setStatus('Ainda não deu pra gerar sua semana, tente novamente em instantes.');
          }
          return;
        }
        settled = true;
        await loadPlan();
        if (data.testIncluded === false) setStatus('Seu treino foi gerado, mas não havia um dia de corrida disponível para o teste. Vou perguntar de novo na próxima semana.');
        void announceWatchSend();
      } catch {
        // Conexao pode ter caido no meio do caminho — nao mostra erro aqui, o polling abaixo
        // ainda pode confirmar que deu certo do outro lado.
      }
    })();

    const pollForCompletion = (async () => {
      const POLL_INTERVAL_MS = 10000;
      // Aumentado de 18 (~3min) pra 40 (~6min40s) em 18/08, depois pra 80 (~13min20s) em 20/08,
      // junto com o teto de espera da IA subindo de 300s pra 600s (10min) — sem isso, o polling
      // desistia ANTES da geracao legitimamente terminar, mesmo quando ela ia dar certo.
      const MAX_POLLS = 80; // ~13min20s, folga sobre os 600s (10min) do teto da IA
      for (let attempt = 0; attempt < MAX_POLLS; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
        if (settled) return;
        try {
          const response = await fetch(`${API_URL}/training-plans/current`, {
            headers: { Authorization: `Bearer ${accessToken}` },
          });
          if (!response.ok) continue;
          const data = (await response.json()) as WeekByOffsetResponse | null;
          if (settled) return;
          // Refazendo com a rotina nova: o programa antigo ainda responde ate' o novo ficar pronto; so' vale quando o id muda.
          if (data && !data.notGenerated && (previousPlanId === null || (data as { id?: string }).id !== previousPlanId)) {
            settled = true;
            setStatus('Seu treino da semana já esta pronto.');
            await loadPlan();
            void announceWatchSend();
            return;
          }
        } catch {
          // tenta de novo no proximo ciclo
        }
      }
      if (!settled) {
        settled = true;
        setStatus('Ainda não conseguimos confirmar se seu treino foi gerado. Volte aqui em alguns minutos ou fale com seu treinador.');
      }
    })();

    // Promise.all (nao race): o banner de "gerando" permanece ate o polling confirmar o resultado,
    // mesmo que a conexao HTTP caia antes da resposta chegar. Com race, a queda de conexao resolvia
    // o directAttempt antecipadamente (catch vazio) e zeraria isGeneratingWeek enquanto o servidor
    // ainda estava gerando — o aluno via o botao "Gerar treino" de novo sem entender o que aconteceu.
    await Promise.all([directAttempt, pollForCompletion]).catch(() => undefined);
    setIsLoading(false);
    setIsGeneratingWeek(false);
  }

  // "Nao, preciso registrar algo ainda" — fecha o modal E navega pra semana anterior, que e' onde
  // os treinos sem registro ficam. Bug real (07/09 — Lucelena): a mensagem anterior dizia "registre
  // os treinos desta semana" mas a tela atual mostrava a semana NOVA (nao gerada), sem os treinos
  // da semana passada visiveis. O aluno ficava sem caminho pra registrar nada e sem treino novo.
  // Com setWeekOffset(-1), o app carrega a semana passada automaticamente; o aluno registra
  // (feito, ajustado ou nao feito), volta pra "Proxima" e toca "Gerar treino da semana" de novo.
  function declineCheckInRegistration() {
    setCheckInGate(null);
    setWeekOffset(-1);
    setStatus('Registre os treinos que faltam (feito, ajustado ou não feito). Depois toque em "Próxima" → "Gerar treino da semana".');
  }

  // 07/09: opcao 3 — aluno escolheu nao registrar. Cria um check-in sentinela no servidor
  // (elaborationSatisfaction=0) que desbloqueia a geracao sem dados de autoavaliacao. A IA recebe
  // contexto "sem dados, nao presuma execucao" em vez dos scores normais.
  async function skipCheckInAndGenerate() {
    setCheckInSubmitting(true);
    try {
      const response = await fetchWithRetry(`${API_URL}/training-plans/weekly-checkin/skip`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) {
        setStatus('Não conseguimos processar agora. Tente novamente em instantes.');
        setCheckInSubmitting(false);
        return;
      }
    } catch {
      setStatus('Sem conexão. Tente novamente em instantes.');
      setCheckInSubmitting(false);
      return;
    }
    setCheckInSubmitting(false);
    setCheckInGate(null);
    const todayWeekday = new Date().getDay();
    if (todayWeekday >= 1 && todayWeekday <= 6 && generationTodayHasRoutine) {
      askIncludeTodayAndGenerate();
      return;
    }
    await runGenerateCurrentWeek();
  }

  async function submitCheckInAndGenerate(scores: CheckInV3Scores) {
    if (!checkInGate?.summary) return; // nao deveria acontecer (o botao so aparece com summary carregado)
    setCheckInSubmitting(true);
    try {
      const response = await fetchWithRetry(`${API_URL}/training-plans/weekly-checkin`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        // Manda de volta os mesmos numeros que a tela de confirmacao mostrou (nao deixa o servidor
        // recalcular) — ver comentario em WeeklyCheckInService.submit sobre por que isso evita
        // divergencia entre o que o aluno confirmou e o que fica registrado.
        // So' os quatro numeros que a API grava (o status tambem devolve campos informativos, ex.: additionalActivities, que nao devem voltar).
        body: JSON.stringify({
          asPrescribedSessions: checkInGate.summary.asPrescribedSessions,
          changedModalitySessions: checkInGate.summary.changedModalitySessions,
          differentSessions: checkInGate.summary.differentSessions,
          missedSessions: checkInGate.summary.missedSessions,
          ...scores,
          checkinVersion: 3,
        }),
      });
      if (!response.ok) {
        setStatus('Não conseguimos registrar suas respostas agora. Tente de novo em instantes.');
        setCheckInSubmitting(false);
        return;
      }
    } catch {
      setStatus('Sem conexão pra registrar suas respostas. Tente de novo em instantes.');
      setCheckInSubmitting(false);
      return;
    }
    setCheckInSubmitting(false);
    setCheckInGate(null);
    const todayWeekday = new Date().getDay();
    if (todayWeekday >= 1 && todayWeekday <= 6 && generationTodayHasRoutine) {
      askIncludeTodayAndGenerate();
      return;
    }
    await runGenerateCurrentWeek();
  }

  // Move um treino ja gerado pra outro dia da MESMA semana, de verdade (persistido no servidor,
  // zero custo de IA) — pedido antigo do treinador pra dar independencia real a aluna. Substitui
  // o "moveSession" antigo, que so mudava visualmente no celular e nunca salvava nada.
  const dayRowRefs = useRef<Record<string, unknown>>({});
  const [drag, setDrag] = useState<{ fromIso: string; overIso: string | null } | null>(null);

  async function cancelTestSession(sessionId: string) {
    setStatus('Cancelando o teste...');
    try {
      const response = await fetch(`${API_URL}/training-plans/sessions/${sessionId}/cancel-test`, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` } });
      if (!response.ok) throw new Error('cancel');
      await loadPlan();
      setStatus('Teste cancelado.');
    } catch {
      setStatus('Não consegui cancelar o teste. Tente novamente.');
    }
  }

  // 14/12/2026 (caso Lorena): nenhum treino muda de dia sem confirmacao (arrastar, Reagendar ou Voltar).
  const [pendingMove, setPendingMove] = useState<{ sessionId: string; targetWeekday: number; fromIso: string; toIso: string } | null>(null);
  function requestMove(sessionId: string, targetWeekday: number) {
    const session = plan?.sessions.find((item) => item.id === sessionId);
    if (!session?.isoDate || !plan?.startDate) return;
    const target = new Date(`${plan.startDate.slice(0, 10)}T12:00:00Z`);
    target.setUTCDate(target.getUTCDate() + (targetWeekday === 0 ? 6 : targetWeekday - 1));
    const toIso = target.toISOString().slice(0, 10);
    if (toIso !== session.isoDate) setPendingMove({ sessionId, targetWeekday, fromIso: session.isoDate, toIso });
  }
  const moveConfirm = pendingMove ? (
    <Modal visible transparent animationType="fade" onRequestClose={() => setPendingMove(null)}>
      <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <View style={{ backgroundColor: '#ffffff', borderRadius: 16, padding: 20, width: '100%', maxWidth: 360, gap: 12 }}>
          <Text style={{ fontSize: 16, fontWeight: '800', color: '#06122B' }}>Mover este treino?</Text>
          <Text style={{ fontSize: 14, color: '#334155' }}>De {moveDayLabel(pendingMove.fromIso)} para {moveDayLabel(pendingMove.toIso)}.</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 24 }}>
            <Pressable accessibilityRole="button" style={{ paddingVertical: 10 }} onPress={() => setPendingMove(null)}>
              <Text style={{ color: '#64748b', fontWeight: '700' }}>Cancelar</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={{ paddingVertical: 10 }} onPress={() => { const move = pendingMove; setPendingMove(null); void rescheduleSession(move.sessionId, move.targetWeekday); }}>
              <Text style={{ color: PRColors.ocean, fontWeight: '800' }}>Mover</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  ) : null;

  async function rescheduleSession(sessionId: string, targetWeekday: number) {
    setStatus('Reagendando...');
    try {
      const response = await fetch(`${API_URL}/training-plans/sessions/${sessionId}/reschedule`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetWeekday }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setStatus(typeof data?.message === 'string' ? data.message : 'Não consegui reagendar esse treino.');
        return;
      }
      setStatus('Treino reagendado.');
      if (weekOffset === 0) await loadPlan();
      else await loadWeekForOffset(weekOffset);
    } catch {
      setStatus('Não consegui conectar agora. Verifique sua internet e tente novamente.');
    }
  }

  function updateCompletionDraft(session: WeekPlanSession, patch: Partial<CompletionDraft>) {
    dirtyDraftIds.current.add(session.id);
    setCompletionDrafts((current) => ({
      ...current,
      // Base com autoload (sono/estresse) aplicado quando ainda nao ha edicao local propria —
      // primeira vez que o aluno toca em QUALQUER campo desta sessao ja parte do sono/estresse
      // ja carregados, em vez de um formulario vazio por cima do que foi autoload.
      [session.id]: {
        ...getSessionDraft(session),
        ...current[session.id],
        ...patch,
      },
    }));
  }

  async function saveCompletion(session: WeekPlanSession, opts?: { skip?: boolean }) {
    const draft = getSessionDraft(session);
    const body = {
      sessionId: session.id,
      status: draft.status,
      completedAt: dateInputValueToIso(draft.completedDate) ?? undefined,
      completedDateChosen: draft.completedDateChosen || undefined,
      // Feedback v2 (24/09/2026) — bloco Sono. preSleepQuality mantida (pergunta 1).
      preSleepQuality: Number(draft.preSleepQuality) || undefined,
      sleepDurationCategory: draft.sleepDurationCategory || undefined,
      bedtimeShiftDirection: draft.bedtimeShiftDirection || undefined,
      wakeTimeShiftDirection: draft.wakeTimeShiftDirection || undefined,
      sleepInterruption: Number(draft.sleepInterruption) || undefined,
      sleepDifficulty: Number(draft.sleepDifficulty) || undefined,
      // Bloco Estado antes do treino. preStressLevel/preMotivation mantidas (mesma coluna,
      // redacao adaptada — perguntas 8/9).
      prePhysicalFatigue: Number(draft.prePhysicalFatigue) || undefined,
      preMentalFatigue: Number(draft.preMentalFatigue) || undefined,
      preStressLevel: Number(draft.preStressLevel) || undefined,
      stressEventFrequency: Number(draft.stressEventFrequency) || undefined,
      preMotivation: Number(draft.preMotivation) || undefined,
      // Bloco Resposta ao treino
      perceivedEffort: Number(draft.perceivedEffort) || undefined,
      satisfactionElaboracao: draft.satisfactionElaboracao || undefined,
      // executionVsPrescribed nao e mais enviada por este formulario (substituida por
      // executionBehavior, 01/10/2026) — mantida no tipo so' pra exibir feedback antigo reaberto.
      executionBehavior: draft.executionBehavior || undefined,
      postPhysicalFatigue: Number(draft.postPhysicalFatigue) || undefined,
      postMentalFatigue: Number(draft.postMentalFatigue) || undefined,
      emotionalExperienceDuring: Number(draft.emotionalExperienceDuring) || undefined,
      mentalStateChangePrePost: Number(draft.mentalStateChangePrePost) || undefined,
      // Dor (mantida integralmente)
      painFlag: draft.painFlag === 'none' ? 'none' : undefined,
      painIntensity: draft.painFlag === 'yes' && draft.painIntensity ? parseInt(draft.painIntensity, 10) : undefined,
      painTiming: draft.painTiming || undefined,
      // Campos historicos (pre-v1) — enviados quando presentes no draft (edicao de feedbacks antigos)
      satisfaction: draft.satisfaction || undefined,
      satisfactionCarga: draft.satisfactionCarga || undefined,
      durationMin: Number(draft.durationMin) || undefined,
      distanceKm: Number(draft.distanceKm.replace(',', '.')) || undefined,
      avgPaceSecondsKm: paceInputToSeconds(draft.avgPace) ?? undefined,
      notes: draft.notes || undefined,
      // "Fiz, mas mudei o treino" (25/09/2026) — colunas dedicadas (nao details), so' enviadas
      // quando status==='adjusted'. Prescricao original (TrainingSession) nunca e' alterada aqui.
      adjustmentReasons: draft.status === 'adjusted' && draft.adjustmentReasons.length ? draft.adjustmentReasons : undefined,
      adjustmentComment: draft.status === 'adjusted' && draft.adjustmentComment.trim() ? draft.adjustmentComment.trim() : undefined,
      adjustmentPreferredActivity: draft.status === 'adjusted' && draft.adjustmentReasons.includes('preferred_different_workout') && draft.adjustmentPreferredActivity.trim()
        ? draft.adjustmentPreferredActivity.trim()
        : undefined,
      details: {
        loadsText: draft.loadsText,
        pacingMode: draft.pacingMode || undefined,
        walkingReasons: draft.walkingReasons.length ? draft.walkingReasons : undefined,
        missedReasons: draft.status === 'missed' && draft.missedReasons.length ? draft.missedReasons : undefined,
        missedComment: draft.status === 'missed' && draft.missedComment.trim() ? draft.missedComment.trim() : undefined,
        exerciseFeedback: draft.exerciseFeedback.length ? draft.exerciseFeedback : undefined,
      },
      // Meus Tenis — so' enviado pra corrida/esteira (isRun, mesma regra do CompletionForm). Nunca
      // 'undefined' quando a pergunta se aplica: precisa poder LIMPAR uma selecao anterior ao
      // reabrir o feedback e escolher "nao informar" (null explicito), nao so' adicionar uma nova.
      shoeId: (session.structure?.type === 'run' || session.modality === 'corrida' || session.modality === 'esteira')
        ? (draft.shoeId || null)
        : undefined,
    };

    // "Confirmar treino e pular feedback" (31/12/2026): manda so' a confirmacao e o que a aluna ja informou de execucao. Nenhuma resposta de sono, estresse, esforco ou dor
    // e' enviada (o servidor deixa vazio, nunca zero). Mandar so' parte das respostas faria o servidor exigir o resto.
    const skipping = opts?.skip === true;
    const payload = skipping
      ? {
        sessionId: session.id, status: 'done' as const, completedAt: body.completedAt, completedDateChosen: body.completedDateChosen,
        durationMin: body.durationMin, distanceKm: body.distanceKm, avgPaceSecondsKm: body.avgPaceSecondsKm, skipFeedback: true,
      }
      : body;
    setStatus('');
    setCompletionMessages((current) => ({ ...current, [session.id]: 'Salvando...' }));
    try {
      const response = await fetch(`${API_URL}/workout-completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        const message = Array.isArray(data.message) ? data.message[0] : data.message;
        setCompletionMessages((current) => ({ ...current, [session.id]: message ?? 'Nao consegui salvar. Confira os dados e tente novamente.' }));
        return false;
      }

      setCompletionMessages((current) => ({ ...current, [session.id]: skipping ? 'Treino confirmado! Quando quiser, você pode responder o feedback.' : 'Treino registrado com sucesso! Seu treinador ja pode acompanhar seu progresso.' }));
      const savedCompletion: WorkoutCompletionPayload = skipping
        ? { status: 'done', completedAt: body.completedAt ?? null, durationMin: body.durationMin ?? null, distanceKm: body.distanceKm ?? null, avgPaceSecondsKm: body.avgPaceSecondsKm ?? null, feedbackSkippedAt: new Date().toISOString() }
        : body;
      setPlan((current) => current ? {
        ...current,
        sessions: current.sessions.map((item) => item.id === session.id ? { ...item, completion: savedCompletion } : item),
      } : current);
      dirtyDraftIds.current.delete(session.id);
      void clearCompletionDraft(session.id);
      return true;
    } catch {
      setCompletionMessages((current) => ({ ...current, [session.id]: 'Sem conexao. Tente salvar novamente.' }));
      return false;
    }
  }

  // "Cancelar feedback" (22/11/2026): desfaz o registro do treino (volta a "sem registro"); o texto fica guardado no servidor. Confirmacao antes (um toque nao apaga).
  async function runCancelCompletion(session: WeekPlanSession): Promise<boolean> {
    setCompletionMessages((current) => ({ ...current, [session.id]: 'Cancelando o feedback...' }));
    try {
      const response = await fetch(`${API_URL}/workout-completions/${session.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        const message = Array.isArray(data.message) ? data.message[0] : data.message;
        setCompletionMessages((current) => ({ ...current, [session.id]: message ?? 'Não consegui cancelar agora. Tente de novo.' }));
        return false;
      }
      setPlan((current) => current ? { ...current, sessions: current.sessions.map((item) => item.id === session.id ? { ...item, completion: undefined } : item) } : current);
      dirtyDraftIds.current.delete(session.id);
      void clearCompletionDraft(session.id);
      setCompletionMessages((current) => ({ ...current, [session.id]: 'Feedback cancelado. O treino voltou a ficar sem registro.' }));
      void loadPlan();
      return true;
    } catch {
      setCompletionMessages((current) => ({ ...current, [session.id]: 'Sem conexão. Tente cancelar novamente.' }));
      return false;
    }
  }

  function cancelCompletion(session: WeekPlanSession) {
    const title = 'Cancelar o feedback?';
    const message = 'O treino volta a ficar sem registro. O que você escreveu fica guardado no seu histórico. Se o relógio gravou este treino, ele continua vinculado.';
    if (Platform.OS === 'web') {
      if (window.confirm(`${title}

${message}`)) void runCancelCompletion(session);
      return;
    }
    Alert.alert(title, message, [
      { text: 'Voltar', style: 'cancel' },
      { text: 'Cancelar feedback', style: 'destructive', onPress: () => { void runCancelCompletion(session); } },
    ]);
  }

  async function openSubscriptionCheckout(planId?: string) {
    const chosenPlan = typeof planId === 'string' ? planId : undefined; // evento de toque nunca vira plano
    // Mesma trava contra cliques repetidos do Billing (ver comentario la): sem isso, cada toque
    // gerava uma cobranca nova no Asaas e um aviso novo no Telegram, mesmo com a tentativa
    // anterior ainda em andamento.
    if (isCheckingOut) return;
    // 28/08: no app nativo (loja), a compra e' feita direto pela Google Play via RevenueCat — sem
    // CPF, sem link do Asaas. So cai no fluxo antigo (Asaas) na web ou enquanto o RevenueCat nao
    // estiver configurado (ver isNativeStorePurchaseAvailable).
    if (isNativeStorePurchaseAvailable()) {
      setIsCheckingOut(true);
      setBillingMessage('Abrindo pagamento...');
      const outcome = await purchaseNativeSubscription(chosenPlan);
      if (outcome.status === 'success') {
        setBillingMessage('Assinatura iniciada! Atualizando seu acesso...');
        const synced = await syncStoreAccess(accessToken);
        if (!synced) setBillingMessage('Compra feita na loja, mas não consegui confirmar seu acesso agora. Toque em Atualizar situação em instantes.');
        await loadPlan();
        setTimeout(() => { void loadPlan(); }, 4000);
      } else if (outcome.status === 'cancelled') {
        setBillingMessage('');
      } else {
        setBillingMessage(outcome.message);
      }
      setIsCheckingOut(false);
      return;
    }
    // 09/11/2026 (ordem de Elton): app NATIVO (Google Play / App Store) NUNCA usa o Asaas — sem a loja disponivel, nao cai no checkout do Asaas.
    if (Platform.OS !== 'web') {
      setBillingMessage('A compra pela loja nao esta disponivel nesta versao do Panzeri Run. Atualize o aplicativo pela loja e tente de novo.');
      return;
    }
    if (cpf.replace(/\D/g, '').length !== 11) {
      setBillingMessage('Informe um CPF válido (11 números) para continuar.');
      return;
    }
    // Rastreamento de intenção real de pagamento (intenção do usuário, não mount do componente).
    trackFunnel('payment_started');
    setIsCheckingOut(true);
    setBillingMessage('Preparando pagamento seguro...');
    let response: Response;
    try {
      response = await fetchWithRetry(API_URL + '/billing/checkout', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
        body: JSON.stringify({ cpf: cpf.replace(/\D/g, '') }),
      });
    } catch {
      setBillingMessage('Não consegui conectar. Verifique sua internet e tente novamente.');
      setIsCheckingOut(false);
      return;
    }
    try {
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof data.message === 'string' ? data.message : 'Não consegui abrir o pagamento. Tente novamente.');
      // 06/09: mesma correcao da tela Billing — acesso ja ativo retorna { activated: true }
      // sem checkoutUrl; recarrega status em vez de tratar como erro.
      if (data.activated || !data.checkoutUrl) {
        setBillingMessage(typeof data.message === 'string' ? data.message : 'Acesso liberado! Feche esta tela e acesse seus treinos.');
        setIsCheckingOut(false);
        return;
      }
      setBillingMessage('Abrindo pagamento...');
      // InitiateCheckout: checkoutUrl válida obtida — início real do checkout Asaas.
      firePixel('InitiateCheckout', {}, data.paymentId ? `checkout_${data.paymentId as string}` : undefined);
      // No navegador (PWA), Linking.openURL usa window.open — apos o await da chamada de rede
      // acima, o navegador ja nao trata isso como gesto direto do usuario e o bloqueador de
      // pop-up costuma barrar a abertura SEM erro nenhum (o servidor ja criou a cobranca, so
      // nada abre pro aluno). Navegar a propria aba nao esbarra nesse bloqueio.
      if (Platform.OS === 'web') {
        window.location.href = data.checkoutUrl;
      } else {
        await Linking.openURL(data.checkoutUrl);
        setBillingMessage('Pagamento aberto. Depois de pagar, volte ao aplicativo.');
        setIsCheckingOut(false);
      }
    } catch (error) {
      setBillingMessage(error instanceof Error ? error.message : 'Não consegui abrir o pagamento. Tente novamente.');
      setIsCheckingOut(false);
    }
  }

  async function applyCoupon() {
    if (!couponCode.trim()) {
      setBillingMessage('Digite seu cupom.');
      return;
    }
    setBillingMessage('Aplicando cupom...');
    let response: Response;
    try {
      response = await fetchWithRetry(API_URL + '/billing/coupon', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponCode }),
      });
    } catch {
      setBillingMessage('Não consegui conectar. Verifique sua internet e tente novamente.');
      return;
    }
    try {
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof data.message === 'string' ? data.message : 'Cupom inválido.');
      setCouponCode('');
      setBillingMessage(data.message ?? 'Cupom aplicado. Acesso liberado.');
      await loadPlan();
    } catch (error) {
      setBillingMessage(error instanceof Error ? error.message : 'Cupom inválido.');
    }
  }
  const sessions = plan?.sessions.length ? plan.sessions : (!plan ? (notGeneratedRange?.sessions ?? []) : []);
  const weekRange = plan ? planWeekRange(plan) : currentWeekRange();
  const alternativeActivities = plan?.alternativeActivities ?? (!plan ? (notGeneratedRange?.alternativeActivities ?? []) : []);
  const pendingActivities = plan?.pendingActivities ?? (!plan ? (notGeneratedRange?.pendingActivities ?? []) : []);
  // 'DD/MM' a partir de 'YYYY-MM-DD' — mesma convencao de exibicao que o backend ja usa pra
  // session.date, pra atividade alternativa/pendente cair no MESMO grupo visual do dia da sessao.
  const dateLabelFromIso = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  const weekdayAbbrevFromIso = (iso: string) => {
    const names = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab'];
    return names[new Date(`${iso}T00:00:00.000Z`).getUTCDay()] ?? '';
  };
  type SessionDayGroup = { key: string; isoDate: string; day: string; date: string; sessions: WeekPlanSession[]; alternatives: AlternativeActivity[]; pending: PendingActivity[] };
  const dayGroups: SessionDayGroup[] = [];
  for (const session of sessions) {
    const key = session.date;
    const group = dayGroups.find((item) => item.key === key);
    if (group) group.sessions.push(session);
    else dayGroups.push({ key, isoDate: session.isoDate ?? '', day: session.day, date: session.date, sessions: [session], alternatives: [], pending: [] });
  }
  // Feedback de Atividade Alternativa (02/10/2026): uma atividade JA materializada (sessionId
  // presente) e' uma TrainingSession sintetica de verdade — renderiza atraves do MESMO card/
  // formulario de sessao normal (reusa 100% o SessionPrescription/CompletionForm existente, em vez
  // de criar um formulario "especial"). So' as ainda NAO materializadas (sessionId null) usam o
  // card leve AlternativeActivityCard com o botao "Registrar feedback" que materializa primeiro.
  // completion vem null quando hasFeedback=false (so' existe o stub criado na materializacao, sem
  // nenhuma resposta real ainda) — assim o formulario abre "em branco" em vez de aparentar que o
  // aluno ja' respondeu algo que na verdade nunca foi perguntado.
  function synthesizeAlternativeSession(activity: AlternativeActivity): WeekPlanSession {
    return {
      id: activity.sessionId!,
      day: weekdayAbbrevFromIso(activity.isoDate),
      date: dateLabelFromIso(activity.isoDate),
      isoDate: activity.isoDate,
      title: alternativeTitle(activity),
      detail: '',
      modality: activity.modality ?? 'outra',
      zone: '',
      durationMin: activity.durationMin,
      distanceKm: activity.distanceKm,
      structure: { type: 'extra', source: 'device', modality: activity.modality ?? 'outra' } as never,
      notes: undefined,
      routineMismatchNote: null,
      completion: activity.hasFeedback ? activity.completion : null,
      realized: null,
      isAlternative: true,
      alternativeProvider: activity.provider,
      alternativeActivityLogId: activity.activityLogId,
      ownActivity: activity.sport?.own ?? null,
    };
  }

  // Atividade alternativa/pendente cai no grupo do dia correspondente — mesmo quando esse dia NAO
  // tem nenhuma prescricao (nao esconder atividade so por faltar TrainingSession, ver pedido).
  for (const activity of alternativeActivities) {
    const key = dateLabelFromIso(activity.isoDate);
    const group = dayGroups.find((item) => item.key === key);
    if (activity.sessionId) {
      const synthetic = synthesizeAlternativeSession(activity);
      if (group) group.sessions.push(synthetic);
      else dayGroups.push({ key, isoDate: activity.isoDate, day: synthetic.day, date: key, sessions: [synthetic], alternatives: [], pending: [] });
      continue;
    }
    if (group) group.alternatives.push(activity);
    else dayGroups.push({ key, isoDate: activity.isoDate, day: weekdayAbbrevFromIso(activity.isoDate), date: key, sessions: [], alternatives: [activity], pending: [] });
  }
  for (const activity of pendingActivities) {
    const key = dateLabelFromIso(activity.isoDate);
    const group = dayGroups.find((item) => item.key === key);
    if (group) group.pending.push(activity);
    else dayGroups.push({ key, isoDate: activity.isoDate, day: weekdayAbbrevFromIso(activity.isoDate), date: key, sessions: [], alternatives: [], pending: [activity] });
  }
  // 01/12/2026 (pedido de Elton): SEMPRE aparecem os 7 dias da semana mostrada — com programa gerado ou nao, e inclusive dia fora da rotina (ex.: domingo de quem nao treina domingo).
  const weekStartIso = (plan?.startDate ?? notGeneratedRange?.startDate ?? '').slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(weekStartIso)) {
    for (let offset = 0; offset < 7; offset += 1) {
      const iso = new Date(Date.UTC(Number(weekStartIso.slice(0, 4)), Number(weekStartIso.slice(5, 7)) - 1, Number(weekStartIso.slice(8, 10)) + offset)).toISOString().slice(0, 10);
      const key = dateLabelFromIso(iso);
      if (!dayGroups.some((item) => item.key === key)) dayGroups.push({ key, isoDate: iso, day: weekdayAbbrevFromIso(iso), date: key, sessions: [], alternatives: [], pending: [] });
    }
  }
  const groupedSessions = dayGroups
    .sort((left, right) => left.isoDate.localeCompare(right.isoDate))
    .map((group) => ({ ...group, sessions: group.sessions.slice().sort((left, right) => modalityOrderRank(left.modality) - modalityOrderRank(right.modality)) }));

  // Desenho de um dia da semana (extraido em 01/12/2026 para servir tambem a semana SEM programa gerado) e o modal de treino extra.
  const todayIsoBR = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const openExtraForIso = (iso: string) => {
    setExtraForm({ ...EXTRA_FORM_DEFAULTS, date: isoDateToInputValue(iso) });
    setExtraMessage('');
    setShowExtraModal(true);
  };
  // Treino extra so' vale para hoje ou dia que ja passou (a API recusa dia futuro); a aluna precisa ter acesso e ja ter tido algum programa.
  const canAddExtra = plan ? !plan.requiresOnboarding && !plan.locked : Boolean(notGeneratedRange?.hasSubscriptionAccess && notGeneratedRange.hasEverHadPlan);
  // Arrastar treino para outro dia (04/12/2026): cada linha de dia e' um destino.
  const moveContext = { weekStartIso: (plan?.startDate ?? '').slice(0, 10), todayIso: todayIsoBR };
  const renderDayGroup = (group: (typeof groupedSessions)[number]) => (
          <View
            ref={(node) => { if (group.isoDate) dayRowRefs.current[group.isoDate] = node; }}
            style={[styles.weekItem, drag?.fromIso === group.isoDate && { zIndex: 10 }, drag?.overIso === group.isoDate && { backgroundColor: '#e0f2fe', borderRadius: 12 }]}
            key={group.key}
          >
            <View style={styles.weekDate}>
              <Text style={styles.weekDay}>{group.day}</Text>
              <Text style={styles.weekNumber}>{group.date}</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
              {group.sessions.map((session) => {
                const sessionExpanded = Boolean(expandedDays[session.id]);
                // Prova marcada pela aluna (19/11/2026): carimbo no cartao da prova e alerta de descanso nos outros treinos do mesmo dia.
                const raceOfCard = raceOfSession(session);
                const raceDayNotice = raceDayNoticeFor(session, group.sessions);
                const sessionStatus = session.completion?.status ?? null;
                // 09/09: sistema de cores por estado do treino
                // Verde = feito/ajustado | Vermelho = não feito (confirmado) | Amarelo = sem registro (passado)
                // Amarelo aplica somente após meia-noite do dia seguinte ao treino — "sem registro" ≠ "não feito"
                const nowBR = new Date(Date.now() - 3 * 60 * 60 * 1000);
                const todayBR = nowBR.toISOString().slice(0, 10);
                // isoDate = 'YYYY-MM-DD' (campo adicionado na API); date = 'DD/MM' (so exibicao).
                // A comparacao de strings so funciona corretamente com formato ISO.
                const sessionIsoDate = session.isoDate ?? ''; // fallback vazio: nao aplica amarelo
                // Prescrito x Realizado (02/10/2026): session.realized vem do Motor de
                // Reconciliacao (SessionExecutionLink ATIVO) — e' evidencia OBJETIVA de que a
                // sessao foi realizada, independente de feedback subjetivo (completion) ter sido
                // preenchido. "Sem registro" nunca se aplica quando ja existe atividade correspondente.
                const hasRealized = Boolean(session.realized);
                const isPastUnregistered = !session.isAlternative && !session.completion && !hasRealized && sessionIsoDate < todayBR && sessionIsoDate !== '';
                // Atividade alternativa (Feedback de Atividade Alternativa, 02/10/2026) usa cor
                // neutra, NUNCA vermelho/amarelo de "erro"/"nao feito" — e' so' uma classificacao
                // objetiva, nao um veredito sobre o aluno.
                // Atividade alternativa JA com feedback de "treino extra" feito: marinho (feito, mas fora da rotina planejada).
                const alternativeDone = Boolean(session.isAlternative && (session.completion?.status === 'done' || session.completion?.status === 'adjusted'));
                const cardStatusStyle = alternativeDone
                  ? { backgroundColor: '#E4E9F4', borderColor: '#132A54', borderWidth: 2 }
                  : session.isAlternative
                  ? { backgroundColor: '#F5F6F9', borderColor: '#DBDFE6' }
                  : isExtraSession(session) && (sessionStatus === 'done' || sessionStatus === 'adjusted' || (hasRealized && sessionStatus !== 'missed'))
                  ? { backgroundColor: '#E4E9F4', borderColor: '#132A54', borderWidth: 2 } // marinho: feito, mas fora da rotina planejada
                  : sessionStatus === 'done' || sessionStatus === 'adjusted' || (hasRealized && sessionStatus !== 'missed')
                  ? { backgroundColor: '#FFFFFF', borderColor: '#B1F700', borderWidth: 2 } // feito no programa: verde da logo
                  : sessionStatus === 'missed'
                  ? { backgroundColor: '#fef2f2', borderColor: '#fecaca' }
                  : isPastUnregistered
                  ? { backgroundColor: '#fefce8', borderColor: '#fde047' }
                  : session.structure?.type === 'run' && session.structure.physicalTest
                  ? { backgroundColor: '#f5f3ff', borderColor: TEST_COLOR, borderWidth: 2 }
                  : {};
                const sessionDone = Boolean(session.completion || session.realized);
                const movable = isMovableSession(session) && moveContext.weekStartIso !== '';
                return (
                  <DraggableSessionCard
                    key={session.id}
                    enabled={movable}
                    color={PRColors.ocean}
                    dayRefs={dayRowRefs}
                    canDrop={(iso) => canMoveTo({ ...moveContext, targetIso: iso, currentIso: session.isoDate ?? '', done: sessionDone })}
                    onDragState={(state) => setDrag(state ? { fromIso: group.isoDate, overIso: state.overIso } : null)}
                    onDrop={(iso) => requestMove(session.id, new Date(`${iso}T12:00:00Z`).getUTCDay())}
                  >
                    {(dragHandle) => (
                  <View ref={(node) => { sessionCardRefs.current[session.id] = node; }} style={[styles.weekSessionCard, cardStatusStyle]}>
                    {session.structure?.type === 'run' && session.structure.physicalTest ? (
                      <TestSessionBanner canAct={!session.completion && !session.realized} onCancel={() => void cancelTestSession(session.id)} onRegister={onOpenTest} />
                    ) : null}
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Pressable
                      style={[styles.collapseHeader, { flex: 1, minWidth: 0 }]}
                      onPress={() => {
                        setExpandedDays((current) => ({ ...current, [session.id]: !current[session.id] }));
                        // Autoload (01/10/2026): busca sono/estresse so ao abrir, nao pra semana
                        // inteira de uma vez — mesmo padrao de "so o que o aluno esta olhando agora".
                        if (!expandedDays[session.id]) {
                          void loadSleepNightForDate(session.isoDate ?? '');
                          void loadRecentStressCheckin();
                        }
                      }}
                    >
                      <View style={styles.weekSessionTitleBlock}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Ionicons name={iconForModality(session.modality)} size={18} color="#06122B" />
                          <Text style={styles.sessionTitle}>{session.title}</Text>
                        </View>
                        {raceOfCard ? (
                          <Text accessibilityLabel={RACE_STAMP_TEXT} style={{ alignSelf: 'flex-start', marginTop: 4, fontSize: 20 }}>🏁</Text>
                        ) : null}
                        {raceDayNotice ? (
                          <Text style={{ marginTop: 4, color: '#92400e', fontSize: 12, fontWeight: '700' }}>🏁 Dia de prova: sugerimos descansar</Text>
                        ) : null}
                        {/* 12/09: exibe tempo e distancia no cabecalho colapsado.
                            17/09: prefere valores realizados (completion) sobre prescrição —
                            essencial para sessões extras sem prescrição (durationMin=0/null). */}
                        {!sessionExpanded ? (() => {
                          // Prescrito x Realizado: prefere o dado OBJETIVO (realized) sobre o
                          // feedback manual (completion) sobre o prescrito, so pro resumo compacto.
                          // 03/12/2026: depois de registrado ou sincronizado, o resumo mostra so' o que foi feito; o programado so' aparece enquanto nao ha' registro.
                          const answered = Boolean(session.realized || session.completion);
                          const done = session.completion && session.completion.status !== 'missed' ? session.completion : null;
                          const dur = answered ? session.realized?.durationMin ?? done?.durationMin : session.durationMin;
                          const dist = answered ? session.realized?.distanceKm ?? done?.distanceKm : session.distanceKm;
                          if (!dur && !dist) return null;
                          return (
                            <Text style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                              {[dur ? `${Math.round(dur)} min` : null, dist ? `${Math.round(dist * 100) / 100} km` : null].filter(Boolean).join(' · ')}
                            </Text>
                          );
                        })() : null}
                        <Text style={styles.sessionDetail}>{sessionExpanded ? 'Toque para recolher' : 'Toque para ver o treino'}</Text>
                        {session.isAlternative ? (
                          <>
                            <Text style={{ fontSize: 12, color: '#64748b', fontWeight: '600' }}>{session.ownActivity ? `${session.ownActivity}: você já faz` : 'Atividade alternativa'}</Text>
                            {session.completion ? (
                              <Text style={[styles.sessionStatusDone, alternativeDone && { color: '#132A54', fontWeight: '800' }]}>{alternativeDone ? '✓ Treino extra realizado' : '✓ Feedback registrado'}</Text>
                            ) : (
                              <Text style={{ fontSize: 12, color: '#132A54', fontWeight: '600' }}>Registrar feedback</Text>
                            )}
                            <ProviderLabel provider={session.alternativeProvider ?? null} />
                          </>
                        ) : sessionStatus === 'missed' ? (
                          <Text style={styles.sessionStatusMissed}>✗ Não feito</Text>
                        ) : sessionStatus === 'done' || sessionStatus === 'adjusted' || hasRealized ? (
                          <Text style={[styles.sessionStatusDone, isExtraSession(session) && { color: '#132A54', fontWeight: '800' }]}>{isExtraSession(session) ? '✓ Treino extra realizado' : '✓ Realizado'}</Text>
                        ) : isPastUnregistered ? (
                          <Text style={{ fontSize: 12, color: '#92400e', fontWeight: '600' }}>⚠ Sem registro</Text>
                        ) : null}
                        <FeedbackBadgeView state={feedbackBadge({ hasRealized, isAlternative: Boolean(session.isAlternative), completion: session.completion })} />
                        {session.movedFrom ? <Text style={{ fontSize: 12, color: '#92400e', fontWeight: '700' }}>Movido de {moveDayLabel(session.movedFrom.fromIsoDate)}</Text> : null}
                      </View>
                      <Ionicons name={sessionExpanded ? 'chevron-up' : 'chevron-down'} size={22} color={PRColors.ocean} />
                    </Pressable>
                    {dragHandle}
                    </View>

                    {sessionExpanded ? (
                      <View style={[styles.formSection, { borderLeftWidth: 4, borderLeftColor: modalityAccentColor(session.modality) }]}>
                        <View style={styles.weekSessionHeader}>
                          <View style={styles.weekSessionTitleBlock}>
                            <Text style={styles.sessionDetail}>{session.detail}</Text>
                            {session.prescribedIsoDate && !session.movedFrom ? <Text style={styles.sessionDetail}>Este treino foi prescrito para ser realizado em {session.prescribedIsoDate.split('-').reverse().join('/')}.</Text> : null}
                            {session.movedFrom && isMovableSession(session) && canMoveTo({ ...moveContext, targetIso: session.movedFrom.fromIsoDate, currentIso: session.isoDate ?? '', done: sessionDone }) ? (
                              <Pressable accessibilityRole="button" style={{ paddingVertical: 8 }} onPress={() => requestMove(session.id, new Date(`${session.movedFrom!.fromIsoDate}T12:00:00Z`).getUTCDay())}>
                                <Text style={{ color: PRColors.ocean, fontWeight: '700', fontSize: 13 }}>Voltar para {moveDayLabel(session.movedFrom.fromIsoDate)}</Text>
                              </Pressable>
                            ) : null}
                          </View>
                        </View>
                        {/* 04/09: aviso de desvio de rotina util so pro treinador (vai pro Telegram) —
                            nao exibe mais pro aluno aqui. O campo continua salvo no banco. */}
                        {/* 12/09: session.notes (texto IA: aquecimento/resfriamento) agora aparece dentro
                            do colapsivel da SessionPrescription em vez de sempre visivel aqui */}
                        {raceDayNotice ? (
                          <Text style={{ fontSize: 12, fontWeight: '700', color: '#92400e', backgroundColor: '#fffbeb', borderWidth: 1, borderColor: '#f59e0b', padding: 8, borderRadius: 8 }}>{raceDayNotice}</Text>
                        ) : null}
                        <RealizedComparisonCard realized={session.realized} prescribedDistanceKm={session.distanceKm} prescribedDurationMin={session.durationMin} />
                        <ExecutionReportCard title="Relatório do treino" lines={plan?.sessionReports?.[session.id]?.lines} updating={Boolean(plan?.sessionReportsUpdating?.includes(session.id))} />
                        {onStartRun && isRunSession(session) && !session.isAlternative && !session.realized ? (
                          <Pressable style={styles.secondaryOutlineButton} onPress={() => onStartRun({ id: session.id, title: session.title, structure: session.structure as unknown as StoredRunStructure })} accessibilityRole="button">
                            <Text style={styles.secondaryOutlineButtonText}>Iniciar treino</Text>
                          </Pressable>
                        ) : null}
                        {session.realized || sessionShareFor(session) ? <ActivityDetailButton activityLogId={session.realized?.activityLogId ?? session.alternativeActivityLogId ?? null} accessToken={accessToken} share={sessionShareFor(session)} /> : null}
                        {session.realized && plan?.recordingChoices?.[session.realized.activityLogId] ? (
                          <RecordingChoiceCard apiUrl={API_URL} accessToken={accessToken} activityLogId={session.realized.activityLogId} choice={plan.recordingChoices[session.realized.activityLogId]} onChanged={reloadOpenWeek} />
                        ) : null}
                        {session.realized ? <ActivityLinkControls activityLogId={session.realized.activityLogId} linked accessToken={accessToken} onChanged={reloadOpenWeek} /> : null}
                        {session.isAlternative && session.alternativeActivityLogId ? <ActivityLinkControls activityLogId={session.alternativeActivityLogId} linked={false} accessToken={accessToken} onChanged={reloadOpenWeek} /> : null}
                        <SessionPrescription
                          session={session}
                          sessionNotes={'notes' in session && session.notes ? session.notes : undefined}
                          exerciseFeedback={completionDrafts[session.id]?.exerciseFeedback}
                          onExerciseFeedbackChange={(name, patch) => {
                            const draft = getSessionDraft(session);
                            const existing = draft.exerciseFeedback.find((item) => item.name === name) ?? { name, loadKg: '', satisfaction: '' };
                            const merged = { ...existing, ...patch };
                            const updated = draft.exerciseFeedback.filter((item) => item.name !== name);
                            updateCompletionDraft(session, {
                              exerciseFeedback: merged.loadKg || merged.satisfaction ? [...updated, merged] : updated,
                            });
                          }}
                          feedbackLocked={!!(session.completion && !(expandedDays[`edit:${session.id}`]))}
                        />
                        <CompletionForm
                          session={session}
                          draft={getSessionDraft(session)}
                          onChange={(patch) => updateCompletionDraft(session, patch)}
                          onSave={() => saveCompletion(session)}
                          onSkipFeedback={() => saveCompletion(session, { skip: true })}
                          onCancelFeedback={session.isAlternative ? undefined : () => cancelCompletion(session)}
                          message={completionMessages[session.id]}
                          onOpenPainReport={onOpenPainReport}
                          onCollapse={() => setExpandedDays((cur) => ({ ...cur, [session.id]: false }))}
                          sleepAlreadyRegistered={!completionDrafts[session.id] && Boolean(sleepNightByDate[session.isoDate ?? ''])}
                          stressAlreadyRegistered={!completionDrafts[session.id] && Boolean(recentStressCheckin)}
                          accessToken={accessToken}
                        />
                        {/* Reagendar nao faz sentido pra uma atividade alternativa: ela ja aconteceu
                            numa data real do relogio/provedor, nao e uma prescricao a mover. */}
                        {isMovableSession(session) ? (
                          <RescheduleControl session={session} planStartDate={plan?.startDate} onReschedule={requestMove} />
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                    )}
                  </DraggableSessionCard>
                );
              })}
              {group.alternatives.map((activity) => (
                <AlternativeActivityCard activity={activity} accessToken={accessToken} onMaterialized={reloadOpenWeek} highlighted={highlightActivityId === activity.activityLogId} key={activity.activityLogId ?? activity.startedAt} />
              ))}
              {group.pending.map((activity) => (
                <PendingActivityCard activity={activity} accessToken={accessToken} onConfirmed={reloadOpenWeek} highlighted={highlightActivityId === activity.activityLogId} key={activity.activityLogId} />
              ))}
              {group.sessions.length === 0 && group.alternatives.length === 0 && group.pending.length === 0 ? <Text style={styles.metaText}>Dia livre</Text> : null}
              {canAddExtra && group.isoDate !== '' && group.isoDate <= todayIsoBR ? (
                <Pressable style={{ paddingVertical: 6 }} onPress={() => openExtraForIso(group.isoDate)} accessibilityRole="button" accessibilityLabel={`Adicionar treino em ${group.date}`}>
                  <Text style={{ color: PRColors.ocean, fontWeight: '700', fontSize: 13 }}>＋ Adicionar treino</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
  );
  const extraModalNode = (
      <Modal visible={showExtraModal} transparent animationType="slide" onRequestClose={() => setShowExtraModal(false)}>
        <Pressable style={styles.appMenuOverlay} onPress={() => setShowExtraModal(false)}>
          <Pressable style={[styles.appMenuSheet, { maxHeight: '90%' }]} onPress={(e) => e.stopPropagation()}>
            <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 32, gap: 16 }}>
              <Text style={styles.sectionLabel}>Registrar treino extra</Text>
              <Text style={styles.formHint}>Fez um treino fora do programa? Registre aqui, os km contam na sua evolução.</Text>

              <Text style={styles.inputLabel}>Por que você esta adicionando este treino?</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {[
                  { label: 'Me senti bem e quis treinar mais', value: 'disposicao_extra' },
                  { label: 'Repor treino que perdi', value: 'reposicao' },
                  { label: 'Atividade complementar', value: 'complementar' },
                  { label: 'Indicação do treinador', value: 'indicacao_treinador' },
                ].map((opt) => (
                  <Pressable
                    key={opt.value}
                    style={[styles.completionChip, extraForm.reason === opt.value && styles.completionChipActive]}
                    onPress={() => setExtraForm((f) => ({ ...f, reason: opt.value }))}
                  >
                    <Text style={[styles.completionChipText, extraForm.reason === opt.value && styles.completionChipTextActive]}>{opt.label}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.inputLabel}>Modalidade</Text>
              <View style={styles.completionStatusRow}>
                {[
                  { label: 'Corrida', value: 'corrida' },
                  { label: 'Musculação', value: 'forca' },
                  { label: 'Fortalecimento', value: 'fortalecimento_corredores' },
                ].map((opt) => (
                  <Pressable
                    key={opt.value}
                    style={[styles.completionChip, extraForm.modality === opt.value && styles.completionChipActive]}
                    onPress={() => setExtraForm((f) => ({ ...f, modality: opt.value }))}
                  >
                    <Text style={[styles.completionChipText, extraForm.modality === opt.value && styles.completionChipTextActive]}>{opt.label}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.inputLabel}>Data do treino</Text>
              <TextInput
                style={styles.compactInput}
                value={extraForm.date}
                onChangeText={(v) => setExtraForm((f) => ({ ...f, date: formatDateInputText(v) }))}
                placeholder="DD/MM/AAAA"
                keyboardType="numeric"
                maxLength={10}
              />

              {(extraForm.modality === 'corrida' || extraForm.modality === 'esteira') && (
                <>
                  <View style={styles.completionGrid}>
                    <View style={styles.completionWheelGroup}>
                      <Text style={styles.inputLabel}>Distancia (km)</Text>
                      <TextInput
                        style={styles.compactInput}
                        value={extraForm.distanceKm}
                        onChangeText={(v) => setExtraForm((f) => ({ ...f, distanceKm: v }))}
                        placeholder="ex: 8.5"
                        keyboardType="decimal-pad"
                      />
                    </View>
                    <View style={styles.completionWheelGroup}>
                      <Text style={styles.inputLabel}>Tempo (min)</Text>
                      <TextInput
                        style={styles.compactInput}
                        value={extraForm.durationMin}
                        onChangeText={(v) => setExtraForm((f) => ({ ...f, durationMin: v }))}
                        placeholder="ex: 55"
                        keyboardType="number-pad"
                      />
                    </View>
                  </View>
                </>
              )}

              <Text style={styles.inputLabel}>Nota (opcional)</Text>
              <TextInput
                style={[styles.compactInput, styles.multilineInput]}
                value={extraForm.notes}
                onChangeText={(v) => setExtraForm((f) => ({ ...f, notes: v }))}
                multiline
                placeholder="Como foi? Algo a registrar?"
              />

              <Text style={styles.inputLabel}>RPE, percepção de esforço (opcional)</Text>
              <View style={styles.completionStatusRow}>
                {['1','2','3','4','5','6','7','8','9','10'].map((v) => (
                  <Pressable
                    key={v}
                    style={[styles.completionChip, extraForm.perceivedEffort === v && styles.completionChipActive]}
                    onPress={() => setExtraForm((f) => ({ ...f, perceivedEffort: f.perceivedEffort === v ? '' : v }))}
                  >
                    <Text style={[styles.completionChipText, extraForm.perceivedEffort === v && styles.completionChipTextActive]}>{v}</Text>
                  </Pressable>
                ))}
              </View>

              {/* Feedback v2 (24/09/2026) — mesmo questionario de 16 perguntas do feedback normal */}
              <View style={{ height: 1, backgroundColor: '#E2DDD5', marginVertical: 12 }} />
              <FeedbackSection title="Sono" defaultExpanded>
              <QuestionLabel n={1} total={16} />
              <Text style={styles.formHint}>Como foi a qualidade do seu sono na última noite?</Text>
              <LabeledScale value={extraForm.preSleepQuality} onChange={(v) => setExtraForm((f) => ({ ...f, preSleepQuality: v }))} options={SLEEP_QUALITY_OPTIONS} />
              <QuestionLabel n={2} total={16} />
              <Text style={styles.formHint}>Quanto tempo você dormiu aproximadamente?</Text>
              <OptionChips options={SLEEP_DURATION_OPTIONS} selected={extraForm.sleepDurationCategory} onSelect={(v) => setExtraForm((f) => ({ ...f, sleepDurationCategory: v }))} />
              <QuestionLabel n={3} total={16} />
              <Text style={styles.formHint}>O quanto seu horário de dormir foi diferente do seu horário habitual?</Text>
              <LabeledScale value={extraForm.sleepScheduleIrregularity} onChange={(v) => setExtraForm((f) => ({ ...f, sleepScheduleIrregularity: v }))} options={SLEEP_IRREGULARITY_OPTIONS} />
              <QuestionLabel n={4} total={16} />
              <Text style={styles.formHint}>Quanto seu sono foi interrompido durante a noite?</Text>
              <LabeledScale value={extraForm.sleepInterruption} onChange={(v) => setExtraForm((f) => ({ ...f, sleepInterruption: v }))} options={SLEEP_INTERRUPTION_OPTIONS} />
              <QuestionLabel n={5} total={16} />
              <Text style={styles.formHint}>Quanta dificuldade você teve para pegar no sono?</Text>
              <LabeledScale value={extraForm.sleepDifficulty} onChange={(v) => setExtraForm((f) => ({ ...f, sleepDifficulty: v }))} options={SLEEP_DIFFICULTY_OPTIONS} />
              </FeedbackSection>

              <View style={{ height: 1, backgroundColor: '#E2DDD5', marginVertical: 12 }} />
              <FeedbackSection title="Estado antes do treino" defaultExpanded={false}>
              <QuestionLabel n={6} total={16} />
              <Text style={styles.formHint}>Como estava seu cansaço físico antes de começar o treino?</Text>
              <LabeledScale value={extraForm.prePhysicalFatigue} onChange={(v) => setExtraForm((f) => ({ ...f, prePhysicalFatigue: v }))} options={INTENSITY_LOW_HIGH_OPTIONS} />
              <QuestionLabel n={7} total={16} />
              <Text style={styles.formHint}>Como estava seu cansaço mental antes de começar o treino?</Text>
              <LabeledScale value={extraForm.preMentalFatigue} onChange={(v) => setExtraForm((f) => ({ ...f, preMentalFatigue: v }))} options={INTENSITY_LOW_HIGH_OPTIONS} />
              <QuestionLabel n={8} total={16} />
              <Text style={styles.formHint}>Como foi seu nivel de estresse no último dia?</Text>
              <LabeledScale value={extraForm.preStressLevel} onChange={(v) => setExtraForm((f) => ({ ...f, preStressLevel: v }))} options={INTENSITY_LOW_HIGH_OPTIONS} />
              <QuestionLabel n={9} total={16} />
              <Text style={styles.formHint}>Qual era a sua vontade de fazer o treino de hoje antes de começar?</Text>
              <LabeledScale value={extraForm.preMotivation} onChange={(v) => setExtraForm((f) => ({ ...f, preMotivation: v }))} options={MOTIVATION_INTENSITY_OPTIONS} />
              </FeedbackSection>

              <View style={{ height: 1, backgroundColor: '#E2DDD5', marginVertical: 12 }} />
              <FeedbackSection title="Resposta ao treino" defaultExpanded={false}>
              <QuestionLabel n={11} total={16} />
              <Text style={styles.formHint}>Como você avalia a forma como este treino foi elaborado para você?</Text>
              <LabeledScale
                value={String(satisfactionToNum(extraForm.satisfactionElaboracao) ?? '')}
                onChange={(v) => setExtraForm((f) => ({ ...f, satisfactionElaboracao: numToSatisfaction(Number(v)) }))}
                options={ELABORATION_OPTIONS}
              />
              <QuestionLabel n={12} total={16} />
              <Text style={styles.formHint}>Em relação ao que estava prescrito, como você realizou o treino?</Text>
              <LabeledScale value={extraForm.executionVsPrescribed} onChange={(v) => setExtraForm((f) => ({ ...f, executionVsPrescribed: v }))} options={EXECUTION_VS_PRESCRIBED_OPTIONS} />
              <QuestionLabel n={13} total={16} />
              <Text style={styles.formHint}>Quanto este treino te cansou fisicamente?</Text>
              <LabeledScale value={extraForm.postPhysicalFatigue} onChange={(v) => setExtraForm((f) => ({ ...f, postPhysicalFatigue: v }))} options={FATIGUE_AMOUNT_OPTIONS} />
              <QuestionLabel n={14} total={16} />
              <Text style={styles.formHint}>Quanto este treino te cansou mentalmente?</Text>
              <LabeledScale value={extraForm.postMentalFatigue} onChange={(v) => setExtraForm((f) => ({ ...f, postMentalFatigue: v }))} options={FATIGUE_AMOUNT_OPTIONS} />
              <QuestionLabel n={15} total={16} />
              <Text style={styles.formHint}>Como você se sentiu emocionalmente durante este treino?</Text>
              <LabeledScale value={extraForm.emotionalExperienceDuring} onChange={(v) => setExtraForm((f) => ({ ...f, emotionalExperienceDuring: v }))} options={EMOTIONAL_EXPERIENCE_OPTIONS} />
              <QuestionLabel n={16} total={16} />
              <Text style={styles.formHint}>Comparando com antes do treino, como você esta se sentindo mentalmente agora?</Text>
              <LabeledScale value={extraForm.mentalStateChangePrePost} onChange={(v) => setExtraForm((f) => ({ ...f, mentalStateChangePrePost: v }))} options={MENTAL_STATE_CHANGE_OPTIONS} />
              </FeedbackSection>

              {/* Dor */}
              <View style={{ height: 1, backgroundColor: '#E2DDD5', marginVertical: 12 }} />
              <Text style={[styles.completionTitle, { fontSize: 14, marginBottom: 4 }]}>Dor e observações</Text>
              <Text style={styles.formHint}>Você sentiu dor ou algum desconforto importante neste treino?</Text>
              <OptionChips
                options={[{ label: 'Não', value: 'none' }, { label: 'Sim', value: 'yes' }]}
                selected={extraForm.painFlag}
                onSelect={(v) => setExtraForm((f) => ({ ...f, painFlag: v, painIntensity: v === 'none' ? '' : f.painIntensity, painTiming: v === 'none' ? '' : f.painTiming }))}
              />
              {extraForm.painFlag === 'yes' && <PainIntensityField value={extraForm.painIntensity} onChangeValue={(v) => setExtraForm((f) => ({ ...f, painIntensity: v }))} />}
              {extraForm.painFlag && extraForm.painFlag !== 'none' && (
                <View>
                  <Text style={styles.formHint}>Quando essa dor ou desconforto apareceu?</Text>
                  <OptionChips options={PAIN_TIMING_OPTIONS} selected={extraForm.painTiming} onSelect={(v) => setExtraForm((f) => ({ ...f, painTiming: v }))} />
                </View>
              )}

              {(extraForm.modality === 'corrida' || extraForm.modality === 'esteira') && (
                <>
                  <View style={{ height: 1, backgroundColor: '#E2DDD5', marginVertical: 12 }} />
                  <ShoePickerField
                    accessToken={accessToken}
                    value={extraForm.shoeId}
                    onChange={(shoeId) => setExtraForm((f) => ({ ...f, shoeId }))}
                  />
                </>
              )}

              {extraMessage ? <Text style={styles.statusMessage}>{extraMessage}</Text> : null}

              <Pressable
                style={[styles.saveCompletionButton, extraSaving && styles.disabledButton]}
                disabled={extraSaving}
                onPress={() => void saveExtraSession()}
              >
                <Ionicons name="checkmark-circle" size={16} color={PRColors.mineral} />
                <Text style={styles.saveCompletionText}>{extraSaving ? 'Registrando...' : 'Registrar treino extra'}</Text>
              </Pressable>
              <Pressable style={styles.secondaryButton} onPress={() => setShowExtraModal(false)}>
                <Text style={styles.secondaryButtonText}>Cancelar</Text>
              </Pressable>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
  );

  const subscriptionOffer = isNativeStorePurchaseAvailable() ? (
    <StoreSubscriptionOffer accessToken={accessToken} busy={isCheckingOut} message={billingMessage} onSubscribe={openSubscriptionCheckout} onRefresh={() => { void loadPlan(); }} />
  ) : (
    <View style={styles.formSection}>
      <Text style={styles.formSectionTitle}>Assinatura Panzeri Run</Text>
      <StorePriceText style={styles.formHint} fallback={plan?.priceLabel ?? 'R$ 19,90 por mes'} suffix=". Plano mensal, sem fidelidade." />
      {!isNativeStorePurchaseAvailable() ? (
        <>
          <Text style={styles.inputLabel}>CPF</Text>
          <TextInput style={styles.input} value={cpf} onChangeText={setCpf} placeholder="Somente números" keyboardType="number-pad" maxLength={14} />
        </>
      ) : null}
      <Pressable style={[styles.primaryButton, isCheckingOut && styles.disabledButton]} disabled={isCheckingOut} onPress={() => { void openSubscriptionCheckout(); }}>
        <Text style={styles.primaryButtonText}>{isCheckingOut ? 'Preparando pagamento...' : 'Ativar minha assinatura'}</Text>
        <Ionicons name="card" size={18} color={PRColors.mineral} />
      </Pressable>
      <RestorePurchasesButton accessToken={accessToken} onDone={() => { void loadPlan(); }} />
      <Text style={styles.formHint}>O acesso aos treinos será liberado assim que o pagamento for confirmado.</Text>
      <InfoTip label="Como funciona o pagamento?">{'O pagamento é feito somente com cartão de crédito, em ambiente seguro. A mensalidade é renovada automaticamente todo mês, sem fidelidade. Se você tiver um cupom, informe-o antes de pagar: o valor final aparece aqui e é o que será cobrado.'}</InfoTip>
      {!iosStoreBuild() ? (
      <View style={styles.couponBox}>
        <Text style={styles.inputLabel}>Tenho um cupom</Text>
        <View style={styles.couponRow}>
          <TextInput style={[styles.input, styles.couponInput]} value={couponCode} onChangeText={setCouponCode} placeholder="Digite seu cupom" autoCapitalize="characters" />
          <Pressable style={styles.couponButton} onPress={applyCoupon}>
            <Text style={styles.couponButtonText}>Aplicar</Text>
          </Pressable>
        </View>
      </View>
      ) : null}
      {billingMessage ? <Text style={styles.statusMessage}>{billingMessage}</Text> : null}
    </View>
  );

  // 25/09/2026 (Passo 4, correcao de lacuna do fluxo): a exibicao do questionario de retorno
  // apos lacuna depende SO do estado canonico de gap ja calculado pelo backend
  // (returnGapState.pending, vindo de GET /me/context-events/return-check — a UNICA definicao de
  // "gap" que existe; o frontend nunca recalcula isso), nunca de qual branch da tela seria
  // renderizado. Checado ANTES de qualquer branch abaixo (plano existe, nao existe, carregando,
  // erro, bloqueado, etc.) — cobre TODOS os casos com um unico ponto de decisao, em vez de
  // depender de cada branch individualmente lembrar de renderizar o modal (era exatamente esse o
  // bug: so' os branches "sem plano" tinham o modal cabeado). Dedupe por gapAnchorDate ja vem
  // pronto do backend (getReturnQuestionnaireState) — responder uma vez marca a lacuna como
  // contextualizada e este bloco para de disparar sozinho, sem nenhum estado extra aqui. Nao
  // bloqueia nada: assim que returnGapState deixa de ter pending=true (respondido ou nunca esteve
  // pendente), a funcao segue direto pros branches normais abaixo, no mesmo render seguinte.
  if (returnGapState?.pending === true && !returnGapDismissed) {
    return (
      <View style={styles.section}>
        <ReturnAfterGapModal
          visible
          daysSinceLastObserved={returnGapState.daysSinceLastObserved}
          submitting={returnGapSubmitting}
          onSubmit={submitReturnGapQuestionnaire}
          onDismiss={() => setReturnGapDismissed(true)}
        />
      </View>
    );
  }

  // Bug real corrigido 12/09 (Juliana, Lucelane): "!plan && !notGeneratedRange" tambem e verdadeiro
  // durante o carregamento inicial e apos falha de API — sem as guards abaixo, qualquer dessas
  // situacoes mostrava "Seu acesso esta quase pronto" para alunos com status manual_active (cortesia).
  // Tres protecoes em camadas:
  //   1. isLoading=true inicialmente (via useState(true)) evita o flash na primeira renderizacao
  //   2. !isLoading na condicao bloqueia o bloco enquanto qualquer carga esta em andamento
  //   3. !planLoadError impede que falha de rede/servidor acione a tela de pagamento
  // A compra so aparece quando sabemos com certeza (via resposta da API) que o acesso nao foi liberado.
  if (!isLoading && !planLoadError && !plan && (!notGeneratedRange || !notGeneratedRange.hasSubscriptionAccess)) {
    return (
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Treino da semana</Text>
        <Text style={styles.titleSmall}>Seu programa de treino está quase pronto</Text>
        <View style={styles.coachBox}>
          <Text style={styles.coachTitle}>Já temos os dados para montar seu treino</Text>
          <Text style={styles.coachText}>
            Você já respondeu tudo o que precisamos. Falta só a confirmação do pagamento: assim que ela chegar, montamos o seu programa de treino.
          </Text>
        </View>
        {subscriptionOffer}
        {status ? <Text style={styles.statusMessage}>{status}</Text> : null}
      </View>
    );
  }

  // Estado de carregamento inicial: ainda nao recebemos resposta da API (plan e notGeneratedRange
  // ainda sao null). Isso cobre o tempo entre montar o componente e a API responder.
  if (isLoading && !plan && !notGeneratedRange) {
    return (
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Treino da semana</Text>
        <View style={styles.coachBox}>
          <ActivityIndicator size="large" color={PRColors.limestone} style={{ marginBottom: 16 }} />
          <Text style={styles.coachTitle}>Carregando seus treinos...</Text>
        </View>
      </View>
    );
  }

  // Estado de erro: a API respondeu com erro ou a conexao caiu. Nao sabemos o status de acesso,
  // entao NAO mostramos a tela de pagamento — exibimos o erro e um botao de tentar novamente.
  if (planLoadError && !plan && !notGeneratedRange) {
    return (
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Treino da semana</Text>
        <View style={styles.coachBox}>
          <Text style={styles.coachTitle}>Não consegui carregar</Text>
          <Text style={styles.coachText}>{status || 'Verifique sua conexao e tente novamente.'}</Text>
          <Pressable style={styles.primaryButton} onPress={() => weekOffset === 0 ? loadPlan() : loadWeekForOffset(weekOffset)}>
            <Text style={styles.primaryButtonText}>Tentar novamente</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (plan?.requiresOnboarding) {
    return <View style={styles.section}><Text style={styles.sectionLabel}>Treino da semana</Text><Text style={styles.titleSmall}>Vamos preparar seu plano</Text><View style={styles.coachBox}><Text style={styles.coachTitle}>{plan.hasSubscriptionAccess ? 'Entrevista inicial pendente' : 'Falta o pagamento e a entrevista'}</Text><Text style={styles.coachText}>{plan.hasSubscriptionAccess ? 'Conclua a entrevista para que seu treino respeite seu objetivo, sua rotina e seu histórico.' : 'Para receber seu programa de treino, confirme o pagamento e conclua a entrevista. Você já pode responder a entrevista agora; o treino só é montado depois do pagamento.'}</Text></View><Pressable style={styles.primaryButton} onPress={onOpenInterview}><Text style={styles.primaryButtonText}>Continuar entrevista</Text><Ionicons name="chatbubbles" size={18} color={PRColors.mineral} /></Pressable>{plan.hasSubscriptionAccess ? null : subscriptionOffer}</View>;
  }
  if (plan?.locked) {
    return (
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Treino da semana</Text>
        <View style={styles.moveActions}>
          <Pressable style={styles.moveButton} onPress={() => setWeekOffset((current) => current - 1)}>
            <Ionicons name="chevron-back" size={15} color={PRColors.ocean} />
            <Text style={styles.moveButtonText}>Anterior</Text>
          </Pressable>
          <Pressable style={[styles.moveButton, weekOffset >= 1 && styles.disabledButton]} disabled={weekOffset >= 1} onPress={() => setWeekOffset((current) => current + 1)}>
            <Text style={styles.moveButtonText}>Próxima</Text>
            <Ionicons name="chevron-forward" size={15} color={PRColors.ocean} />
          </Pressable>
        </View>
        <Text style={styles.titleSmall}>{weekRange}</Text>
        <View style={styles.coachBox}>
          <Text style={styles.coachTitle}>Seu programa personalizado esta pronto</Text>
          <Text style={styles.coachText}>Com base na sua entrevista, já montamos sua semana inicial. Ative sua assinatura para liberar o treino completo e começar hoje.</Text>
        </View>
        {isNativeStorePurchaseAvailable() ? (
          <StoreSubscriptionOffer accessToken={accessToken} busy={isCheckingOut} message={billingMessage} onSubscribe={openSubscriptionCheckout} onRefresh={() => { void loadPlan(); }} />
        ) : (
        <View style={styles.formSection}>
          <Text style={styles.formSectionTitle}>Assinatura Panzeri Run</Text>
          <StorePriceText style={styles.formHint} fallback={plan.priceLabel ?? 'R$ 19,90 por mes'} suffix=". Plano mensal, sem fidelidade." />
          {!isNativeStorePurchaseAvailable() ? (
            <>
              <Text style={styles.inputLabel}>CPF</Text>
              <TextInput style={styles.input} value={cpf} onChangeText={setCpf} placeholder="Somente números" keyboardType="number-pad" maxLength={14} />
            </>
          ) : null}
          <Pressable style={[styles.primaryButton, isCheckingOut && styles.disabledButton]} disabled={isCheckingOut} onPress={() => { void openSubscriptionCheckout(); }}>
            <Text style={styles.primaryButtonText}>{isCheckingOut ? 'Preparando pagamento...' : 'Ativar minha assinatura'}</Text>
            <Ionicons name="card" size={18} color={PRColors.mineral} />
          </Pressable>
          <RestorePurchasesButton accessToken={accessToken} onDone={() => { void loadPlan(); }} />
          <Text style={styles.formHint}>Seu treino já esta preparado. Após a confirmação, o acesso é liberado para iniciar os treinos.</Text>
          {!iosStoreBuild() ? (
          <View style={styles.couponBox}>
            <Text style={styles.inputLabel}>Tenho um cupom</Text>
            <View style={styles.couponRow}>
              <TextInput style={[styles.input, styles.couponInput]} value={couponCode} onChangeText={setCouponCode} placeholder="Digite seu cupom" autoCapitalize="characters" />
              <Pressable style={styles.couponButton} onPress={applyCoupon}>
                <Text style={styles.couponButtonText}>Aplicar</Text>
              </Pressable>
            </View>
          </View>
          ) : null}
          {billingMessage ? <Text style={styles.statusMessage}>{billingMessage}</Text> : null}
        </View>
        )}
      </View>
    );
  }

  // A partir de domingo meio-dia, a tela principal (offset 0) sempre mostra o botao de gerar a
  // semana seguinte — mesmo que o treino da semana que esta terminando (contendo o proprio
  // domingo) ainda exista de verdade no banco. Pra ver aquele treino, o aluno usa "Anterior"
  // (ver loadWeekForOffset, que desloca o offset real enviado pra API). Checado ANTES do bloco
  // de "sem plano gerado" de proposito, porque aqui pode existir sim um plano valido (so nao
  // queremos mostrar ele nesta tela).
  if (weekOffset === 0 && isSundayAfterNoon() && !planStartsInFuture(plan)) {
    return (
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Treino da semana</Text>
        <View style={styles.moveActions}>
          <Pressable style={styles.moveButton} onPress={() => setWeekOffset((current) => current - 1)}>
            <Ionicons name="chevron-back" size={15} color={PRColors.ocean} />
            <Text style={styles.moveButtonText}>Anterior</Text>
          </Pressable>
          <Pressable style={[styles.moveButton, styles.disabledButton]} disabled>
            <Text style={styles.moveButtonText}>Próxima</Text>
            <Ionicons name="chevron-forward" size={15} color={PRColors.ocean} />
          </Pressable>
        </View>
        <Text style={styles.titleSmall}>{upcomingWeekRangeLabel()}</Text>
        {(isLoading || isGeneratingWeek) ? (
          <View style={styles.coachBox}>
            <ActivityIndicator size="large" color={PRColors.limestone} style={{ marginBottom: 16 }} />
            <Text style={styles.coachTitle}>{isGeneratingWeek ? 'Montando seu treino da semana...' : 'Montando seu programa de treinos...'}</Text>
            <Text style={[styles.coachText, { color: PRColors.limestone }]}>{isGeneratingWeek ? 'Isso pode levar até 10 minutos. Pode continuar usando o celular, quando estiver pronto você recebe uma notificação e os treinos aparecem aqui.' : 'Isso pode levar alguns minutos. Voce pode continuar usando o celular, quando estiver pronto voce recebe uma notificacao e os treinos aparecem aqui.'}</Text>
          </View>
        ) : notGeneratedRange && !notGeneratedRange.hasEverHadPlan ? (
          <View style={styles.coachBox}>
            <Text style={styles.coachTitle}>Estamos preparando seu primeiro programa</Text>
            <Text style={styles.coachText}>Complete "Rotina de treinos" no menu principal para montarmos sua semana inicial automaticamente.</Text>
          </View>
        ) : (
          <View style={styles.coachBox}>
            <Text style={styles.coachTitle}>Sua semana esta liberada</Text>
            <Text style={styles.coachText}>Toque pra montar seu treino com tudo que voce ja nos contou ate aqui: objetivo, condicionamento, saude e a rotina que voce mesmo definiu. Nao e um treino generico puxado de uma tabela pronta e montado especificamente pra voce, nesse momento. Pra ver domingo (ou dias anteriores), use "Anterior".</Text>
            {retryAt ? (
              <Text style={[styles.statusMessage, { color: PRColors.limestone }]}>O botão de gerar o treino volta às {new Date(retryAt + 59_000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.</Text>
            ) : (
              <Pressable style={styles.primaryButton} onPress={generateCurrentWeekNow}>
                <Text style={styles.primaryButtonText}>Gerar treino da semana</Text>
              </Pressable>
            )}
            {status ? <Text style={[styles.statusMessage, { color: PRColors.limestone }]}>{status}</Text> : null}
          </View>
        )}
        <WeeklyCheckInModal
          visible={checkInGate !== null}
          step={checkInGate?.step ?? 'confirm'}
          summary={checkInGate?.summary ?? null}
          showExplanation={checkInGate?.showExplanation ?? false}
          submitting={checkInSubmitting}
          onConfirmNo={declineCheckInRegistration}
          onConfirmYes={() => setCheckInGate((current) => (current ? { ...current, step: 'questions' } : current))}
          onSkip={skipCheckInAndGenerate}
          onSubmit={submitCheckInAndGenerate}
        />
        <RoutineConfirmModal
          visible={routineGate !== null}
          availability={routineGate ?? []}
          onConfirm={() => { setRoutineGate(null); void runGenerateCurrentWeekFlow(false); }}
          onChangeRoutine={() => { setRoutineGate(null); onOpenRoutine?.(); }}
          onCancel={() => setRoutineGate(null)}
        />
        <StrengthSplitGateModal gate={splitGate} saving={splitSaving} error={splitError} onChange={(value) => setSplitGate((current) => (current ? { ...current, value } : current))} onConfirm={() => { void confirmSplitGate(); }} onCancel={() => setSplitGate(null)} />
        <TestOfferModal offer={testGate?.offer ?? null} onCancel={() => setTestGate(null)} onAnswer={(include) => { const gate = testGate; setTestGate(null); if (gate) void runGenerateCurrentWeek(gate.includeToday, { useNewRoutine: gate.useNewRoutine, includeTest: include }); }} />
      </View>
    );
  }

  if (!plan && notGeneratedRange) {
    return (
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Treino da semana</Text>
        <View style={styles.moveActions}>
          <Pressable style={styles.moveButton} onPress={() => setWeekOffset((current) => current - 1)}>
            <Ionicons name="chevron-back" size={15} color={PRColors.ocean} />
            <Text style={styles.moveButtonText}>Anterior</Text>
          </Pressable>
          <Pressable style={[styles.moveButton, weekOffset >= 1 && styles.disabledButton]} disabled={weekOffset >= 1} onPress={() => setWeekOffset((current) => current + 1)}>
            <Text style={styles.moveButtonText}>Próxima</Text>
            <Ionicons name="chevron-forward" size={15} color={PRColors.ocean} />
          </Pressable>
        </View>
        <Text style={styles.titleSmall}>{formatDayMonthUtc(new Date(notGeneratedRange.startDate))} a {formatDayMonthUtc(new Date(notGeneratedRange.endDate))}</Text>
        {weekOffset === 0 && !isBeforeWeeklyRelease() && !notGeneratedRange.hasEverHadPlan ? (
          <View style={styles.coachBox}>
            <Text style={styles.coachTitle}>Estamos preparando seu primeiro programa</Text>
            <Text style={styles.coachText}>Complete "Rotina de treinos" no menu principal para montarmos sua semana inicial automaticamente.</Text>
          </View>
        ) : weekOffset === 0 && !isBeforeWeeklyRelease() ? (
          // isGeneratingWeek=true: banner proeminente com spinner, igual ao da secao normal (linha
          // 4153). Antes so aparecia o texto "Gerando..." no botao — queda de conexao zerava
          // isLoading antes do plano chegar, e o banner some invisivel pro aluno.
          (isLoading || isGeneratingWeek) ? (
            <View style={styles.coachBox}>
              <ActivityIndicator size="large" color={PRColors.limestone} style={{ marginBottom: 16 }} />
              <Text style={styles.coachTitle}>{isGeneratingWeek ? 'Montando seu treino da semana...' : 'Montando seu programa de treinos...'}</Text>
              <Text style={[styles.coachText, { color: PRColors.limestone }]}>{isGeneratingWeek ? 'Isso pode levar até 10 minutos. Pode continuar usando o celular, quando estiver pronto você recebe uma notificação e os treinos aparecem aqui.' : 'Isso pode levar alguns minutos. Voce pode continuar usando o celular, quando estiver pronto voce recebe uma notificacao e os treinos aparecem aqui.'}</Text>
            </View>
          ) : (
            <View style={styles.coachBox}>
              <Text style={styles.coachTitle}>Sua semana esta liberada</Text>
              <Text style={styles.coachText}>Toque para gerar seu treino a partir de hoje.</Text>
              <Pressable style={styles.primaryButton} onPress={generateCurrentWeekNow}>
                <Text style={styles.primaryButtonText}>Gerar treino da semana</Text>
              </Pressable>
              {status ? <Text style={[styles.statusMessage, { color: PRColors.limestone }]}>{status}</Text> : null}
            </View>
          )
        ) : weekOffset < 0 ? (
          <View style={styles.coachBox}>
            <Text style={styles.coachTitle}>{notGeneratedRange.beforeFirstPlan ? 'Sem treino nesta semana' : 'Treino não gerado nessa semana'}</Text>
            <Text style={styles.coachText}>{notGeneratedRange.beforeFirstPlan ? 'Seu primeiro programa de treino começa depois desta semana.' : 'Essa semana ficou sem treino porque o botão "Gerar treino da semana" não foi tocado naquele momento.'}</Text>
          </View>
        ) : (
          <View style={styles.coachBox}>
            <Text style={styles.coachTitle}>{weekOffset > 0 || isBeforeWeeklyRelease() ? 'Ainda nao liberado' : 'Sem registro nesta semana'}</Text>
            <Text style={styles.coachText}>
              {weekOffset > 0 || isBeforeWeeklyRelease()
                ? 'A partir de domingo ao meio-dia, toque para gerar o treino da semana seguinte.'
                : 'Nao encontramos treino registrado para esta semana.'}
            </Text>
          </View>
        )}
        {/* 01/12/2026: mesmo sem programa gerado, a semana mostra os 7 dias e o que a aluna ja registrou, com Adicionar treino. */}
        {notGeneratedRange && notGeneratedRange.hasEverHadPlan ? <View style={styles.weekList}>{moveConfirm}{groupedSessions.map((group) => renderDayGroup(group))}</View> : null}
        {extraModalNode}
        <WeeklyCheckInModal
          visible={checkInGate !== null}
          step={checkInGate?.step ?? 'confirm'}
          summary={checkInGate?.summary ?? null}
          showExplanation={checkInGate?.showExplanation ?? false}
          submitting={checkInSubmitting}
          onConfirmNo={declineCheckInRegistration}
          onConfirmYes={() => setCheckInGate((current) => (current ? { ...current, step: 'questions' } : current))}
          onSkip={skipCheckInAndGenerate}
          onSubmit={submitCheckInAndGenerate}
        />
        <RoutineConfirmModal
          visible={routineGate !== null}
          availability={routineGate ?? []}
          onConfirm={() => { setRoutineGate(null); void runGenerateCurrentWeekFlow(false); }}
          onChangeRoutine={() => { setRoutineGate(null); onOpenRoutine?.(); }}
          onCancel={() => setRoutineGate(null)}
        />
        <StrengthSplitGateModal gate={splitGate} saving={splitSaving} error={splitError} onChange={(value) => setSplitGate((current) => (current ? { ...current, value } : current))} onConfirm={() => { void confirmSplitGate(); }} onCancel={() => setSplitGate(null)} />
        <TestOfferModal offer={testGate?.offer ?? null} onCancel={() => setTestGate(null)} onAnswer={(include) => { const gate = testGate; setTestGate(null); if (gate) void runGenerateCurrentWeek(gate.includeToday, { useNewRoutine: gate.useNewRoutine, includeTest: include }); }} />
      </View>
    );
  }

  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>Treino da semana</Text>
      <IgnoredActivitiesSection accessToken={accessToken} refreshKey={plan} onChanged={reloadOpenWeek} />
      <AppleWatchPendingBanner accessToken={accessToken} apiUrl={API_URL} refreshKey={plan} />
      {routineAlignment?.canRegenerate && weekOffset === 0 ? (
        <View style={styles.coachBox}>
          <Text style={[styles.formSectionTitle, { color: '#FFFFFF' }]}>Sua rotina mudou depois que este programa foi gerado</Text>
          <Text style={[styles.copyTight, { color: '#E2E8F0' }]}>Este programa foi montado com a rotina anterior. Como a semana ainda não começou e nenhum treino foi registrado, você pode gerar de novo com a rotina nova.</Text>
          <Pressable style={styles.primaryButton} onPress={askRegenerateWithNewRoutine} accessibilityRole="button">
            <Text style={styles.primaryButtonText}>Gerar de novo com a minha rotina nova</Text>
          </Pressable>
        </View>
      ) : null}

      {/* 07/09: banner proeminente exibido enquanto a geracao da semana esta em andamento.
          Fica no topo da secao, bem vísivel, para que o aluno saiba o que esta acontecendo
          sem precisar ler um statusMessage pequeno no rodape. */}
      {isGeneratingWeek ? (
        <View style={styles.generatingBanner}>
          <ActivityIndicator size="large" color={PRColors.pulse} style={{ marginBottom: 12 }} />
          <Text style={styles.generatingBannerTitle}>Montando seu treino da semana</Text>
          <Text style={styles.generatingBannerText}>Isso pode levar até 10 minutos. Pode continuar usando o celular, quando estiver pronto você recebe uma notificação e os treinos aparecem aqui.</Text>
        </View>
      ) : null}

      <View style={styles.moveActions}>
        <Pressable style={styles.moveButton} onPress={() => setWeekOffset((current) => current - 1)}>
          <Ionicons name="chevron-back" size={15} color={PRColors.ocean} />
          <Text style={styles.moveButtonText}>Anterior</Text>
        </Pressable>
        <Pressable style={[styles.moveButton, weekOffset >= 1 && styles.disabledButton]} disabled={weekOffset >= 1} onPress={() => setWeekOffset((current) => current + 1)}>
          <Text style={styles.moveButtonText}>Próxima</Text>
          <Ionicons name="chevron-forward" size={15} color={PRColors.ocean} />
        </Pressable>
      </View>
      <Text style={styles.titleSmall}>{weekRange}</Text>
      {weekOffset === 0 && plan?.weekNotice ? <Text style={styles.statusMessage}>{plan.weekNotice}</Text> : null}
      <Text style={styles.metaText}>A partir de domingo ao meio-dia, toque em "Gerar treino da semana" para receber os treinos da semana seguinte.</Text>
      {plan?.generatedAt ? <Text style={styles.metaText}>Gerado em {formatDayMonth(new Date(plan.generatedAt))} as {new Date(plan.generatedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.</Text> : null}

      {status ? <Text style={styles.statusMessage}>{status}</Text> : null}

      {/* Convite para quem conectou a Zepp e ainda nao autorizou o envio de treinos ao relogio (30/10/2026). */}
      {onOpenZepp ? <ZeppWatchPrompt accessToken={accessToken} apiUrl={API_URL} onOpen={onOpenZepp} /> : null}

      {/* Teste de 3km desativado temporariamente (pedido do treinador, 2026-07-28) — a tela e o
          endpoint continuam existindo, so o convite pra fazer o teste ficou escondido daqui. */}

      <View style={styles.weekList}>
        <ExecutionReportCard title="Relatório da semana anterior" lines={plan?.weeklyExecutionReport?.lines} collapsible />
        {plan?.recommendation ? (
          <View style={styles.coachBox}>
            <Pressable style={styles.collapseHeader} onPress={() => setRecommendationOpen((open) => !open)}>
              <Text style={styles.coachTitle}>Orientação da semana</Text>
              <Ionicons name={recommendationOpen ? 'chevron-up' : 'chevron-down'} size={20} color="#fff" />
            </Pressable>
            {recommendationOpen ? <Text style={styles.coachText}>{plan.recommendation}</Text> : null}
          </View>
        ) : null}
        {/* 08/09: cada modalidade do dia vira um card independente — antes todas ficavam num
            so card aberto com "+" no titulo, obrigando a rolar a tela inteira pra achar a
            modalidade certa. Agora Corrida e Musculacao no mesmo dia sao dois cards separados,
            cada um com seu proprio toggle, sem scroll gigante. expandedDays agora e' indexado
            por session.id (antes era por data, colapsava tudo junto). */}
        {moveConfirm}{groupedSessions.map((group) => renderDayGroup(group))}
      </View>

      {/* Botao de treino extra — visivel quando ha plano ativo e o aluno ja tem acesso */}
      {plan && !plan.requiresOnboarding && !plan.locked && (
        <Pressable
          style={[styles.secondaryButton, { marginTop: 16, alignSelf: 'center' }]}
          onPress={() => {
            setExtraForm({ ...EXTRA_FORM_DEFAULTS, date: todayDateInputValue() });
            setExtraMessage('');
            setShowExtraModal(true);
          }}
        >
          <Ionicons name="add-circle-outline" size={18} color={PRColors.ocean} />
          <Text style={styles.secondaryButtonText}>Registrar treino extra</Text>
        </Pressable>
      )}

      {/* Iniciar treino sem prescricao (treino livre): o Panzeri Run grava tempo, distancia, ritmo e percurso */}
      {plan && !plan.requiresOnboarding && !plan.locked && onStartRun ? (
        <Pressable style={[styles.secondaryButton, { marginTop: 8, alignSelf: 'center' }]} onPress={() => onStartRun(null)} accessibilityRole="button">
          <Ionicons name="play-circle-outline" size={18} color={PRColors.ocean} />
          <Text style={styles.secondaryButtonText}>Gravar um treino livre</Text>
        </Pressable>
      ) : null}

      {/* Estruturar treino extra (01/12/2026): a propria aluna monta um treino com blocos e executa guiado; so' no aplicativo (precisa de GPS), nunca na web. */}
      {plan && !plan.requiresOnboarding && !plan.locked && onStartRun ? (
        <Pressable style={[styles.secondaryButton, { marginTop: 8, alignSelf: 'center' }]} onPress={() => setShowExtraBuilder(true)} accessibilityRole="button">
          <Ionicons name="construct-outline" size={18} color={PRColors.ocean} />
          <Text style={styles.secondaryButtonText}>Estruturar treino extra</Text>
        </Pressable>
      ) : null}
      <Modal visible={showExtraBuilder} animationType="slide" onRequestClose={() => setShowExtraBuilder(false)}>
        {showExtraBuilder ? <ExtraWorkoutBuilder apiUrl={API_URL} accessToken={accessToken} onSaved={() => { setShowExtraBuilder(false); void loadPlan(); }} onClose={() => setShowExtraBuilder(false)} onStart={(custom) => { setShowExtraBuilder(false); onStartRun?.(custom); }} /> : null}
      </Modal>

      {extraModalNode}

    </View>
  );
}

// ---------------------------------------------------------------------------
// Evolução do Atleta — tela mobile (Step 6, 09/09/2026)
// Tipos inline — apps separados, sem compartilhamento de tipos com a API.
// ---------------------------------------------------------------------------
interface EvolutionWeekMobile {
  weekStart: string;
  sessoesPrescritas: number;
  sessoesFeitas: number;
  sessoesNaoFeitas: number;
  sessoesSemRegistro: number;
  adherencePercent: number | null;
  coveragePercent: number;
  lowCoverageWarning: boolean;
  kmPercorridos: number | null;
  kmPrescritos: number | null;
  kmExtras: number | null;
}
interface EvolutionAdherenceMobile {
  sessoesPrescritas: number;
  sessoesFeitas: number;
  sessoesNaoFeitas: number;
  sessoesSemRegistro: number;
  adherencePercent: number | null;
  coveragePercent: number;
  lowCoverageWarning: boolean;
  kmPercorridos: number | null;
}
interface EvolutionModalityMobile {
  modality: string;
  sessoesPrescritas: number;
  percentOfTotalPrescribed: number;
  adherencePercent: number | null;
}
interface EvolutionOverviewMobile {
  dataAvailableSince: string | null;
  totalWeeksWithPlan: number;
  totalSemRegistro: number;
  totalKmPercorridos: number;
  adherence: {
    allTime: EvolutionAdherenceMobile;
    last4Weeks: EvolutionAdherenceMobile;
    last8Weeks: EvolutionAdherenceMobile;
  };
  consistency: { currentStreakWeeks: number; longestStreakWeeks: number; lastRegisteredDate: string | null };
  modalityBreakdown: EvolutionModalityMobile[];
  recentWeeks: EvolutionWeekMobile[];
}

// 10/09: Gráfico de linhas interativo (sem área preenchida) para km por semana.
// Suporta múltiplas séries: percorrido (verde), prescrito (cinza), extras (ciano).
// 18/09: cores alinhadas com a mesma paleta usada no painel do treinador (Evolução) —
// antes "percorrido" era azul e "extras" verde aqui, mas verde=Realizado e ciano=Extra
// no admin; a mesma sessão aparecia com cores diferentes pro aluno e pro treinador.
// Sem preenchimento de área (mais limpo conforme pedido). Scrollável horizontalmente.

type KmSerie = { key: 'percorrido' | 'prescrito' | 'extras'; label: string; color: string; data: (number | null)[] };

// `serverBand` (02/11/2026): faixa habitual do SERVIDOR por semana (chave = dia do meio-dia de segunda, como nas observacoes); a mesma do painel e do texto. Substitui a
// faixa calculada aqui (media de 8 semanas ± 2 desvios): uma matematica so'.
function KmLineChart({ weeks, series, serverBand, yearly = false }: { weeks: EvolutionWeekMobile[]; series: Array<'percorrido' | 'prescrito' | 'extras'>; serverBand?: Map<number, { lower: number; upper: number; mean: number }>; yearly?: boolean }) {
  // Linha vertical movel (15/12/2026, pedido de Elton): um toque no grafico liga a linha; arrastar o dedo a move; "Fechar linha" volta a rolagem.
  const [cursor, setCursor] = useState<number | null>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  if (weeks.length === 0) return null;

  const activeSeries: KmSerie[] = [];
  if (series.includes('percorrido')) {
    activeSeries.push({
      key: 'percorrido',
      label: 'Percorrido',
      color: '#132A54',
      data: weeks.map((w) => {
        // kmPercorridos JA' INCLUI os extras (contrato da API: evolution.types.ts, "Ja' incluso em kmPercorridos"). Somar kmExtras de novo contava o extra duas vezes (bug 24/10/2026).
        const total = w.kmPercorridos ?? 0;
        return total > 0 ? total : null;
      }),
    });
  }
  if (series.includes('prescrito')) {
    activeSeries.push({ key: 'prescrito', label: 'Prescrito', color: '#94a3b8', data: weeks.map((w) => w.kmPrescritos) });
  }
  if (series.includes('extras')) {
    activeSeries.push({ key: 'extras', label: 'Extras', color: '#06b6d4', data: weeks.map((w) => w.kmExtras) });
  }

  const allValues = activeSeries.flatMap((s) => s.data).filter((v): v is number => v != null && v > 0);
  const hasAnyData = allValues.length > 0;

  if (!hasAnyData) {
    return (
      <View style={{ paddingVertical: 20, alignItems: 'center' }}>
        <Text style={{ fontSize: 12, color: '#94a3b8' }}>Nenhuma distância registrada nesse período</Text>
        <Text style={{ fontSize: 11, color: '#cbd5e1', marginTop: 4 }}>Preencha a distância ao registrar o treino</Text>
      </View>
    );
  }

  const n = weeks.length;
  const chartH = 100;
  const paddingLeft = 34;
  const paddingBottom = 24;
  const paddingTop = 20 + activeSeries.length * 8;
  const paddingRight = 12;
  const spacing = yearly ? Math.max(48, Math.min(72, 260 / Math.max(n - 1, 1))) : Math.max(24, Math.min(36, 260 / Math.max(n - 1, 1)));
  const svgW = paddingLeft + (n - 1) * spacing + paddingRight;
  const svgH = chartH + paddingBottom + paddingTop;

  // "Sua faixa habitual" (pedido de Elton, 15/10) acompanha o percorrido. Desde 02/11/2026 vem do servidor (referencias anteriores, P10-P90). A semana em andamento nao
  // entra; semana sem faixa sustentada pelo servidor nao desenha faixa. So apresentacao, nao e' meta nem alerta.
  const todayIsoKm = new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);
  const hasRunSerie = activeSeries.some((s) => s.key === 'percorrido');
  const channelPts: Array<{ index: number; lower: number; upper: number; mean: number }> = [];
  if (hasRunSerie && serverBand) {
    weeks.forEach((w, index) => {
      if (isWeekInProgress(w.weekStart, todayIsoKm)) return;
      const band = serverBand.get(dayFromIso(`${w.weekStart.slice(0, 10)}T12:00:00.000Z`));
      if (band) channelPts.push({ index, ...band });
    });
  }
  const maxKm = Math.max(...allValues, ...channelPts.map((c) => c.upper), 0.1);
  const getX = (i: number) => paddingLeft + i * spacing;
  const getY = (km: number) => paddingTop + chartH - (km / maxKm) * (chartH - 4);

  // Marcas do eixo Y: 0 + 2 intermediários + máximo
  const yTicks = [0, 0.5, 1].map((frac) => ({
    value: maxKm * frac,
    y: getY(maxKm * frac),
    label: frac === 0 ? '0' : frac === 1
      ? (maxKm >= 10 ? `${Math.round(maxKm)}` : maxKm.toFixed(1))
      : (maxKm * 0.5 >= 10 ? `${Math.round(maxKm * 0.5)}` : (maxKm * 0.5).toFixed(1)),
  }));

  return (
    <View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 4 }} scrollEnabled={cursor == null}>
      <View
        onTouchStart={(e) => { touchStart.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }; }}
        onTouchMove={(e) => { if (cursor != null) setCursor(Math.max(0, Math.min(n - 1, Math.round((e.nativeEvent.locationX - paddingLeft) / spacing)))); }}
        onTouchEnd={(e) => {
          const start = touchStart.current; touchStart.current = null;
          if (cursor != null || !start) return;
          if (Math.abs(e.nativeEvent.pageX - start.x) < 8 && Math.abs(e.nativeEvent.pageY - start.y) < 8) setCursor(Math.max(0, Math.min(n - 1, Math.round((e.nativeEvent.locationX - paddingLeft) / spacing))));
        }}
      >
      <Svg width={svgW} height={svgH}>
        {/* Grade horizontal leve */}
        {[0.25, 0.5, 0.75, 1].map((frac) => {
          const yG = getY(maxKm * frac).toFixed(1);
          return <Rect key={frac} x={paddingLeft} y={yG} width={svgW - paddingLeft - paddingRight} height={1} fill={frac === 1 ? '#cbd5e1' : '#EEF0F5'} />;
        })}
        <Rect x={paddingLeft} y={(paddingTop + chartH).toFixed(1)} width={svgW - paddingLeft - paddingRight} height={1} fill="#DBDFE6" />

        {/* Eixo Y */}
        {yTicks.map((tick) => (
          <SvgText key={tick.value} x={paddingLeft - 3} y={tick.y + 3} textAnchor="end" fontSize={8} fill="#94a3b8">
            {tick.label}
          </SvgText>
        ))}

        {/* Faixa habitual (canal de tendência), atrás das linhas */}
        {channelPts.length > 1 ? (
          <Path
            d={`M ${channelPts.map((c) => `${getX(c.index).toFixed(1)} ${getY(c.upper).toFixed(1)}`).join(' L ')} L ${[...channelPts].reverse().map((c) => `${getX(c.index).toFixed(1)} ${getY(c.lower).toFixed(1)}`).join(' L ')} Z`}
            fill="#B1F700" fillOpacity={0.12} stroke="#B1F700" strokeOpacity={0.3} strokeWidth={1}
          />
        ) : null}

        {/* Séries */}
        {activeSeries.map((serie, si) => {
          const pts = serie.data.map((km, i) => ({
            x: getX(i),
            y: km != null && km > 0 ? getY(km) : null,
            km,
            i,
          }));

          // Linha: conecta pontos consecutivos com valor > 0, quebrando onde não há dado
          const segments: string[] = [];
          let inSegment = false;
          let segPath = '';
          for (const p of pts) {
            if (p.y !== null) {
              segPath += `${inSegment ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)} `;
              inSegment = true;
            } else {
              if (segPath) segments.push(segPath.trim());
              segPath = '';
              inSegment = false;
            }
          }
          if (segPath) segments.push(segPath.trim());

          // Offset vertical do rótulo por série para não sobrepor quando múltiplas séries ativas
          const labelOffsetY = 9 + si * 9;

          return (
            <G key={serie.key}>
              {segments.map((d, sgi) => (
                <Path key={sgi} d={d} fill="none" stroke={serie.color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
              ))}
              {pts.map((p) =>
                p.y !== null ? (
                  <G key={p.i}>
                    <Circle cx={p.x} cy={p.y} r={3} fill="#fff" stroke={serie.color} strokeWidth={2} />
                    {p.km != null && p.km > 0 && (
                      <SvgText x={p.x} y={p.y - labelOffsetY} textAnchor="middle" fontSize={7.5} fontWeight="600" fill={serie.color}>
                        {formatNumberBr(p.km, p.km >= 10 ? 0 : 1)}
                      </SvgText>
                    )}
                  </G>
                ) : (
                  <Circle key={p.i} cx={p.x} cy={paddingTop + chartH - 2} r={2} fill="#DBDFE6" />
                ),
              )}
            </G>
          );
        })}

        {/* Eixo X — datas das semanas */}
        {weeks.map((w, i) => {
          const show = n <= 8 || i % 2 === 0 || i === n - 1;
          return show ? (
            <SvgText key={i} x={getX(i)} y={svgH - 6} textAnchor="middle" fontSize={7.5} fill="#94a3b8">
              {yearly ? w.weekStart.slice(0, 4) : w.weekStart.slice(8, 10) + '/' + w.weekStart.slice(5, 7)}
            </SvgText>
          ) : null;
        })}
        {cursor != null && cursor < n ? <Rect x={getX(cursor) - 0.75} y={paddingTop - 6} width={1.5} height={chartH + 6} fill="#0ea5e9" /> : null}
      </Svg>
      </View>
    </ScrollView>
    {cursor != null && cursor < n ? (() => {
      const w = weeks[cursor];
      const fmt = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
      const end = new Date(`${w.weekStart.slice(0, 10)}T12:00:00Z`); end.setUTCDate(end.getUTCDate() + 6);
      const label = yearly ? w.weekStart.slice(0, 4) : `${fmt(w.weekStart)} a ${fmt(end.toISOString())}`;
      const km = (v: number | null) => (v != null && v > 0 ? `${formatNumberBr(v, v >= 10 ? 0 : 1)} km` : '-');
      return (
        <View style={{ marginTop: 6, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 10, backgroundColor: '#EEF6FD', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <Text style={{ flex: 1, fontSize: 12, color: '#0f172a' }}>
            <Text style={{ fontWeight: '800' }}>{label}</Text>{'  '}Percorrido {km(w.kmPercorridos)}
            {series.includes('prescrito') ? `  ·  Prescrito ${km(w.kmPrescritos)}` : ''}{series.includes('extras') ? `  ·  Extras ${km(w.kmExtras)}` : ''}
          </Text>
          <Pressable onPress={() => setCursor(null)} accessibilityRole="button" accessibilityLabel="Fechar a linha do gráfico"><Text style={{ fontSize: 12, fontWeight: '700', color: '#0b5ea8' }}>Fechar linha</Text></Pressable>
        </View>
      );
    })() : <Text style={{ fontSize: 10, color: '#94a3b8', marginTop: 4 }}>Toque no gráfico para ver uma semana; arraste para mover a linha.</Text>}
    {channelPts.length > 1 ? (
      <Text style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>Faixa clara: sua faixa habitual, onde o que você percorre costuma ficar (média das últimas 8 semanas completas). Ela se ajusta com o tempo.</Text>
    ) : null}
    </View>
  );
}

const MODALITY_LABEL: Record<string, string> = {
  corrida: '🏃 Corrida',
  fortalecimento_corredores: '💪 Fortalecimento',
  forca: '🏋 Força',
};

// 10/09: períodos do gráfico de km — filtro client-side sobre as 24 semanas buscadas.
const CHART_PERIODS = [
  { key: '4sem', label: '4 sem', weeks: 4 },
  { key: '8sem', label: '8 sem', weeks: 8 },
  { key: '3m', label: '3 meses', weeks: 13 },
  { key: '6m', label: '6 meses', weeks: 26 },
  { key: '1a', label: '1 ano', weeks: 52 },
  { key: 'tudo', label: 'Tudo (por ano)', weeks: 0 }, // 0 = todo o historico, somado por ano (15/12/2026, ordem de Elton)
] as const;

/** Soma as semanas por ano para o periodo "Tudo": cada ponto e' um ano. */
function weeksByYear(weeks: EvolutionWeekMobile[]): EvolutionWeekMobile[] {
  const byYear = new Map<string, EvolutionWeekMobile>();
  for (const w of weeks) {
    const year = w.weekStart.slice(0, 4);
    const acc = byYear.get(year) ?? { ...w, weekStart: `${year}-01-01`, kmPercorridos: 0, kmPrescritos: 0, kmExtras: 0, sessoesPrescritas: 0, sessoesFeitas: 0, sessoesNaoFeitas: 0, sessoesSemRegistro: 0 };
    acc.kmPercorridos = (acc.kmPercorridos ?? 0) + (w.kmPercorridos ?? 0);
    acc.kmPrescritos = (acc.kmPrescritos ?? 0) + (w.kmPrescritos ?? 0);
    acc.kmExtras = (acc.kmExtras ?? 0) + (w.kmExtras ?? 0);
    byYear.set(year, acc);
  }
  return [...byYear.values()].sort((a, b) => a.weekStart.localeCompare(b.weekStart));
}
type ChartPeriodKey = (typeof CHART_PERIODS)[number]['key'];

// `focus` (02/11/2026, nova Evolução em seis áreas): 'training' mostra só volume/ritmo/cadência; 'adherence' só aderência. Sem `focus`, a tela inteira de sempre.
function Progress({ accessToken, focus }: { accessToken: string; focus?: ProgressFocus }) {
  const [data, setData] = useState<EvolutionOverviewMobile | null>(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<'allTime' | 'last4Weeks' | 'last8Weeks'>('last4Weeks');
  const [chartPeriod, setChartPeriod] = useState<ChartPeriodKey>('3m');
  // 10/09: checkboxes de séries do gráfico — percorrido ativo por padrão.
  const [chartSeries, setChartSeries] = useState<Set<'percorrido' | 'prescrito' | 'extras'>>(new Set(['percorrido']));

  function toggleSerie(key: 'percorrido' | 'prescrito' | 'extras') {
    setChartSeries((prev) => {
      const next = new Set(prev);
      if (next.has(key)) { next.delete(key); } else { next.add(key); }
      return next;
    });
  }

  useEffect(() => {
    if (!accessToken) return;
    setLoading(true);
    // Busca todo o historico (ate' 600 semanas): 1 ano e "Tudo" saem do mesmo pedido, sem refetch (15/12/2026).
    fetch(`${API_URL}/me/evolution/overview?recentWeeks=600`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d) setData(d as EvolutionOverviewMobile); })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [accessToken]);

  // 02/11/2026: faixa habitual do volume vinda do servidor (mesma serie do texto e do painel); so' busca quando a tela mostra o volume.
  const [kmSnapshot, setKmSnapshot] = useState<SnapshotLite | null>(null);
  useEffect(() => {
    if (!accessToken || focus === 'adherence') return;
    let alive = true;
    fetchSnapshot('training.volumeCompletedTotalKm', accessToken, { reference: true }).then((s) => { if (alive) setKmSnapshot(s); });
    return () => { alive = false; };
  }, [accessToken, focus]);
  const kmServerBand = useMemo(() => new Map(referenceChannelPoints(kmSnapshot).map((p) => [p.x, { lower: p.lower, upper: p.upper, mean: p.mean }] as const)), [kmSnapshot]);

  const adherence = data
    ? period === 'allTime'
      ? data.adherence.allTime
      : period === 'last4Weeks'
      ? data.adherence.last4Weeks
      : data.adherence.last8Weeks
    : null;

  const chartPeriodWeeks = CHART_PERIODS.find((p) => p.key === chartPeriod)?.weeks ?? 13;
  const slicedWeeks = chartPeriodWeeks === 0 ? (data?.recentWeeks ?? []) : (data?.recentWeeks.slice(-chartPeriodWeeks) ?? []);
  // kmPercorridos ja' inclui os extras: nunca somar kmExtras por cima (mesma regra do grafico e do "Total" vindo da API).
  const periodKm = slicedWeeks.reduce((acc, w) => acc + (w.kmPercorridos ?? 0), 0);
  const weeksWithKm = slicedWeeks.filter((w) => (w.kmPercorridos ?? 0) > 0).length;
  const avgWeeklyKm = weeksWithKm > 0 ? periodKm / weeksWithKm : 0;
  const bestWeekKm = slicedWeeks.reduce((best, w) => Math.max(best, w.kmPercorridos ?? 0), 0);

  function fmtKm(km: number): string {
    if (km === 0) return '-';
    return km >= 10 ? `${Math.round(km)}` : km.toFixed(1);
  }
  function fmtDate(iso: string | null): string {
    if (!iso) return '-';
    const d = new Date(iso);
    return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}`;
  }

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 48 }}>
      <Text style={styles.sectionLabel}>Evolução</Text>
      <Text style={[styles.titleSmall, { marginBottom: 16 }]}>{focus === 'adherence' ? 'Aderência' : focus === 'training' ? 'Evolução do treinamento' : 'Evolução objetiva do treinamento'}</Text>

      {loading ? (
        <ActivityIndicator size="small" color={PRColors.ocean} />
      ) : !data ? (
        <Text style={styles.formHint}>Não foi possível carregar os dados de evolução.</Text>
      ) : (
        <>
          {focus !== 'training' ? (<>
          {/* Seletor de período */}
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
            {(['last4Weeks', 'last8Weeks', 'allTime'] as const).map((p) => (
              <Pressable
                key={p}
                onPress={() => setPeriod(p)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 20,
                  backgroundColor: period === p ? PRColors.ocean : '#EEF0F5',
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: '600', color: period === p ? '#fff' : '#64748b' }}>
                  {p === 'last4Weeks' ? '4 sem.' : p === 'last8Weeks' ? '8 sem.' : 'Tudo'}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Cards de resumo */}
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
            <View style={{ flex: 1, backgroundColor: '#F3F5FA', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#CAD4E8' }}>
              <Text style={{ fontSize: 11, color: '#132A54', fontWeight: '600', marginBottom: 4 }}>ADERÊNCIA</Text>
              <Text style={{ fontSize: 22, fontWeight: '800', color: '#132A54' }}>
                {adherence?.adherencePercent != null ? `${adherence.adherencePercent}%` : '-'}
              </Text>
              <Text style={{ fontSize: 10, color: '#132A54', marginTop: 2 }}>
                {adherence ? `${adherence.sessoesFeitas} feito${adherence.sessoesFeitas !== 1 ? 's' : ''} / ${adherence.sessoesFeitas + adherence.sessoesNaoFeitas} reg.` : ''}
              </Text>
              {adherence && adherence.sessoesNaoFeitas > 0 ? (
                <Text style={{ fontSize: 10, color: '#dc2626', marginTop: 1 }}>
                  {adherence.sessoesNaoFeitas} perdido{adherence.sessoesNaoFeitas !== 1 ? 's' : ''}
                </Text>
              ) : null}
            </View>
            <View style={{ flex: 1, backgroundColor: '#eff6ff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#bfdbfe' }}>
              <Text style={{ fontSize: 11, color: '#2563eb', fontWeight: '600', marginBottom: 4 }}>SEQUÊNCIA</Text>
              <Text style={{ fontSize: 22, fontWeight: '800', color: '#1d4ed8' }}>
                {data.consistency.currentStreakWeeks}
              </Text>
              <Text style={{ fontSize: 10, color: '#93c5fd', marginTop: 2 }}>
                {data.consistency.currentStreakWeeks === 1 ? 'semana ativa' : 'semanas ativas'}
              </Text>
            </View>
            <View style={{ flex: 1, backgroundColor: '#fefce8', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#fde047' }}>
              <Text style={{ fontSize: 11, color: '#92400e', fontWeight: '600', marginBottom: 4 }}>SEM REG.</Text>
              <Text style={{ fontSize: 22, fontWeight: '800', color: '#92400e' }}>
                {data.totalSemRegistro}
              </Text>
              <Text style={{ fontSize: 10, color: '#ca8a04', marginTop: 2 }}>treinos</Text>
            </View>
          </View>

          </>) : null}

          {/* Aviso de baixa cobertura */}
          {focus !== 'training' && adherence?.lowCoverageWarning ? (
            <View style={{ backgroundColor: '#fefce8', borderRadius: 10, padding: 10, marginBottom: 12, borderLeftWidth: 3, borderLeftColor: '#fde047' }}>
              <Text style={{ fontSize: 12, color: '#92400e' }}>
                ⚠ Aderência calculada sobre {adherence.coveragePercent}% dos treinos, registre mais para um número preciso.
              </Text>
            </View>
          ) : null}

          {focus !== 'adherence' ? (<>
          {/* Gráfico de km — linhas interativas, 10/09 */}
          <View style={{ backgroundColor: '#fff', borderRadius: 12, padding: 12, marginBottom: 16, borderWidth: 1, borderColor: '#DBDFE6' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#1e293b' }}>{chartPeriod === 'tudo' ? 'Volume por ano' : 'Volume por semana'}</Text>
              <Text style={{ fontSize: 13, fontWeight: '800', color: '#0369a1' }}>
                {data.totalKmPercorridos > 0
                  ? `${formatNumberBr(data.totalKmPercorridos)} km total`
                  : '-'}
              </Text>
            </View>

            {/* Seletor de período do gráfico */}
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
              {CHART_PERIODS.map((p) => (
                <Pressable
                  key={p.key}
                  onPress={() => setChartPeriod(p.key)}
                  style={{
                    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14,
                    backgroundColor: chartPeriod === p.key ? '#0ea5e9' : '#EEF0F5',
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '600', color: chartPeriod === p.key ? '#fff' : '#64748b' }}>
                    {p.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* O gráfico em si */}
            {(() => {
              const periodWeeks = CHART_PERIODS.find((p) => p.key === chartPeriod)?.weeks ?? 13;
              const yearly = periodWeeks === 0;
              const sliced = yearly ? weeksByYear(data.recentWeeks) : data.recentWeeks.slice(-periodWeeks);
              return <KmLineChart weeks={sliced} series={[...chartSeries]} serverBand={yearly ? undefined : kmServerBand} yearly={yearly} />;
            })()}

            {/* Checkboxes de séries — abaixo do gráfico */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#EEF0F5' }}>
              {([
                { key: 'percorrido' as const, label: 'Total percorrido', color: '#132A54' },
                { key: 'prescrito' as const, label: 'Total prescrito', color: '#94a3b8' },
                { key: 'extras' as const, label: 'Extras (pelo aluno)', color: '#06b6d4' },
              ]).map((serie) => {
                const active = chartSeries.has(serie.key);
                return (
                  <Pressable
                    key={serie.key}
                    onPress={() => toggleSerie(serie.key)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
                  >
                    <View style={{
                      width: 16, height: 16, borderRadius: 4,
                      borderWidth: 2, borderColor: serie.color,
                      backgroundColor: active ? serie.color : 'transparent',
                      alignItems: 'center', justifyContent: 'center',
                    }}>
                      {active && <Text style={{ color: '#fff', fontSize: 10, fontWeight: '900', lineHeight: 12 }}>✓</Text>}
                    </View>
                    <Text style={{ fontSize: 11, color: active ? '#1e293b' : '#94a3b8', fontWeight: active ? '600' : '400' }}>
                      {serie.label}
                    </Text>
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() => setChartSeries(new Set(['percorrido', 'prescrito']))}
                accessibilityRole="button"
                accessibilityLabel="Comparar prescrito e realizado"
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: '#0b5ea8', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}
              >
                <Text style={{ fontSize: 11, color: '#0b5ea8', fontWeight: '700' }}>Comparar prescrito × realizado</Text>
              </Pressable>
            </View>

            {/* Os cinco blocos (14/11/2026): seguem o que está marcado no gráfico (realizado, prescrito, os dois ou extras). */}
            <View style={{ marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#EEF0F5' }}>
              <IndicatorMeaning id={volumeReadingId(chartSeries) ?? 'training.volume'} />
            </View>
          </View>


          {/* Interpretação em texto + ritmo + cadência (motor longitudinal; Evolução objetiva, 04/10/2026) */}
          <EvolutionObjectiveSections accessToken={accessToken} weeks={data.recentWeeks.slice(-26)} todayIso={saoPauloDateString(new Date())} />

          </>) : null}

          {/* Rodapé */}
          <Text style={{ fontSize: 11, color: '#94a3b8', textAlign: 'center' }}>
            Desde {data.dataAvailableSince ? data.dataAvailableSince.slice(0, 7).replace('-', '/') : '-'} · {data.totalWeeksWithPlan} semanas com programa
          </Text>
        </>
      )}
    </ScrollView>
  );
}

interface TargetRaceItem {
  id: string;
  name: string;
  raceDate: string;
  distanceKm: number;
  targetSeconds: number | null;
  priority: string;
  status: string;
  notes: string | null;
  // 11/12/2026: resultado da prova que ja passou ('feita' | 'nao_feita'); null/ausente = ainda nao aconteceu.
  outcome?: 'feita' | 'nao_feita' | null;
  // Local e horario da prova (09/11/2026).
  city: string | null;
  state: string | null;
  startTime: string | null;
  paceSecondsPerKm: number | null;
  speedKmh: number | null;
  performanceIntent: number | null;
  socialIntent: number | null;
  personalImportance: number | null;
  perceivedDifficulty: number | null;
  dedicationWillingness: number | null;
  achievementSatisfaction: number | null;
  confidenceLevel: number | null;
  injuryConcern: number | null;
  adjustmentOpenness: number | null;
  anxietyLevel: number | null;
  isFirstTimeAtDistance: boolean | null;
}

// Pergunta de escala 1-10 reutilizada nas 10 perguntas de contexto da meta de prova — mesmo
// padrao visual ja usado pra PSE (percepcao de esforco) no formulario de conclusao de treino.
function ScaleQuestion({ label, value, onChange }: { label: string; value: number | null; onChange: (next: number | null) => void }) {
  return (
    <View>
      <Text style={styles.formHint}>{label}</Text>
      <View style={styles.completionStatusRow}>
        {Array.from({ length: 10 }, (_, index) => index + 1).map((option) => (
          <Pressable
            key={option}
            style={[styles.completionChip, value === option && styles.completionChipActive]}
            onPress={() => onChange(value === option ? null : option)}
          >
            <Text style={[styles.completionChipText, value === option && styles.completionChipTextActive]}>{option}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function TargetRaceScreen({ accessToken }: { accessToken: string }) {
  const [races, setRaces] = useState<TargetRaceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  // 10/09: toggle entre formulário de nova meta e linha do tempo das provas.
  const [viewMode, setViewMode] = useState<'form' | 'timeline'>('form');
  const [name, setName] = useState('');
  const [raceDateInput, setRaceDateInput] = useState('');
  // Local e horario da prova (09/11/2026, ordem do Elton): cidade e horario obrigatorios ao CADASTRAR; UF opcional. Para o futuro indice de bulbo umido (WBGT).
  const [cityInput, setCityInput] = useState('');
  const [stateInput, setStateInput] = useState('');
  const [startTimeInput, setStartTimeInput] = useState('');
  const [distanceInput, setDistanceInput] = useState('');
  const [hours, setHours] = useState('');
  const [minutes, setMinutes] = useState('');
  const [seconds, setSeconds] = useState('');
  const [priority, setPriority] = useState('principal');
  // Edicao de meta (14/10/2026): quando preenchido, o formulario salva por PATCH em vez de criar uma meta nova.
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  // Questionario de contexto sobre a meta (pedido explicito do treinador, 10/08) — ajuda a IA a
  // calibrar tom e o quanto vale empurrar alem do confortavel. Tudo opcional.
  const [isFirstTime, setIsFirstTime] = useState<boolean | null>(null);
  const [performanceIntent, setPerformanceIntent] = useState<number | null>(null);
  const [socialIntent, setSocialIntent] = useState<number | null>(null);
  const [personalImportance, setPersonalImportance] = useState<number | null>(null);
  const [perceivedDifficulty, setPerceivedDifficulty] = useState<number | null>(null);
  const [dedicationWillingness, setDedicationWillingness] = useState<number | null>(null);
  const [achievementSatisfaction, setAchievementSatisfaction] = useState<number | null>(null);
  const [confidenceLevel, setConfidenceLevel] = useState<number | null>(null);
  const [injuryConcern, setInjuryConcern] = useState<number | null>(null);
  const [adjustmentOpenness, setAdjustmentOpenness] = useState<number | null>(null);
  const [anxietyLevel, setAnxietyLevel] = useState<number | null>(null);

  async function load() {
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/me/target-races`, { headers: { Authorization: `Bearer ${accessToken}` } });
      if (response.ok) setRaces((await response.json()) as TargetRaceItem[]);
    } catch {
      setMessage('Não consegui carregar suas metas.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, [accessToken]);

  const distanceKm = Number(distanceInput.replace(',', '.'));
  const totalSeconds = Number(hours || '0') * 3600 + Number(minutes || '0') * 60 + Number(seconds || '0');
  const previewPace = distanceKm > 0 && totalSeconds > 0 ? formatPace(Math.round(totalSeconds / distanceKm)) : null;

  function resetForm() {
    setName('');
    setRaceDateInput('');
    setCityInput('');
    setStateInput('');
    setStartTimeInput('');
    setDistanceInput('');
    setHours('');
    setMinutes('');
    setSeconds('');
    setNotes('');
    setPriority('principal');
    setIsFirstTime(null);
    setPerformanceIntent(null);
    setSocialIntent(null);
    setPersonalImportance(null);
    setPerceivedDifficulty(null);
    setDedicationWillingness(null);
    setAchievementSatisfaction(null);
    setConfidenceLevel(null);
    setInjuryConcern(null);
    setAdjustmentOpenness(null);
    setAnxietyLevel(null);
  }

  // Abre o MESMO formulario ja preenchido com os dados da meta.
  function startEdit(race: TargetRaceItem) {
    setEditingId(race.id);
    setName(race.name);
    setRaceDateInput(formatDateFromApi(race.raceDate));
    setCityInput(race.city ?? '');
    setStateInput(race.state ?? '');
    setStartTimeInput(race.startTime ?? '');
    setDistanceInput(String(race.distanceKm).replace('.', ','));
    const total = race.targetSeconds ?? 0;
    setHours(total >= 3600 ? String(Math.floor(total / 3600)) : '');
    setMinutes(Math.floor((total % 3600) / 60) > 0 ? String(Math.floor((total % 3600) / 60)) : '');
    setSeconds(total % 60 > 0 ? String(total % 60) : '');
    setPriority(race.priority === 'secundaria' ? 'secundaria' : 'principal');
    setNotes(race.notes ?? '');
    setIsFirstTime(race.isFirstTimeAtDistance);
    setPerformanceIntent(race.performanceIntent);
    setSocialIntent(race.socialIntent);
    setPersonalImportance(race.personalImportance);
    setPerceivedDifficulty(race.perceivedDifficulty);
    setDedicationWillingness(race.dedicationWillingness);
    setAchievementSatisfaction(race.achievementSatisfaction);
    setConfidenceLevel(race.confidenceLevel);
    setInjuryConcern(race.injuryConcern);
    setAdjustmentOpenness(race.adjustmentOpenness);
    setAnxietyLevel(race.anxietyLevel);
    setMessage('');
    setViewMode('form');
  }

  function cancelEdit() {
    setEditingId(null);
    resetForm();
    setMessage('');
  }

  async function saveRace() {
    if (!name.trim()) { setMessage('Digite o nome da prova.'); return; }
    const isoDate = dateInputValueToIso(raceDateInput);
    if (!isoDate) { setMessage('Digite uma data válida no formato dia/mês/ano.'); return; }
    if (!distanceKm || distanceKm <= 0) { setMessage('Digite uma distância válida em quilômetros.'); return; }
    const locationProblem = validateRaceLocation({ city: cityInput, state: stateInput, time: startTimeInput }, { required: editingId === null });
    if (locationProblem) { setMessage(locationProblem); return; }
    const timeProblem = validateTargetTime(hours, minutes, seconds);
    if (timeProblem) { setMessage(timeProblem); return; }
    setSaving(true);
    setMessage('');
    try {
      // Na edicao, campo apagado vai como null (limpa o valor); na criacao, simplesmente nao vai.
      const clear = editingId ? null : undefined;
      const response = await fetch(editingId ? `${API_URL}/me/target-races/${editingId}` : `${API_URL}/me/target-races`, {
        method: editingId ? 'PATCH' : 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          raceDate: isoDate,
          city: cityInput.trim() || clear,
          state: stateInput.trim().toUpperCase() || clear,
          startTime: normalizeStartTime(startTimeInput) ?? clear,
          distanceKm,
          targetSeconds: totalSeconds > 0 ? totalSeconds : clear,
          priority,
          notes: notes.trim() || clear,
          isFirstTimeAtDistance: isFirstTime ?? clear,
          performanceIntent: performanceIntent ?? clear,
          socialIntent: socialIntent ?? clear,
          personalImportance: personalImportance ?? clear,
          perceivedDifficulty: perceivedDifficulty ?? clear,
          dedicationWillingness: dedicationWillingness ?? clear,
          achievementSatisfaction: achievementSatisfaction ?? clear,
          confidenceLevel: confidenceLevel ?? clear,
          injuryConcern: injuryConcern ?? clear,
          adjustmentOpenness: adjustmentOpenness ?? clear,
          anxietyLevel: anxietyLevel ?? clear,
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setMessage(describeTargetRaceError(response.status, data));
        return;
      }
      const wasEditing = editingId !== null;
      resetForm();
      setEditingId(null);
      setMessage(wasEditing ? 'Meta atualizada! Vamos considerar a mudanca no planejamento do seu treino.' : 'Meta registrada! Vamos considerar essa prova no planejamento do seu treino.');
      if (wasEditing) setViewMode('timeline');
      await load();
    } catch {
      setMessage(describeTargetRaceError(0, null));
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(raceId: string, status: string) {
    try {
      const response = await fetch(`${API_URL}/me/target-races/${raceId}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) {
        setMessage(describeTargetRaceError(response.status, await response.json().catch(() => ({}))));
        return;
      }
      setMessage('Status da prova atualizado.');
      await load();
    } catch {
      setMessage('Não consegui atualizar essa meta.');
    }
  }

  // Excluir exige confirmacao (um toque nao apaga mais). No navegador (PWA) Alert.alert nao tem garantia de aparecer: usa window.confirm.
  function askRemove(race: TargetRaceItem) {
    const text = `Remover a meta "${race.name}"? Essa acao nao pode ser desfeita.`;
    if (Platform.OS === 'web') {
      if (window.confirm(text)) void removeRace(race.id);
      return;
    }
    Alert.alert('Remover meta', text, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Remover', style: 'destructive', onPress: () => { void removeRace(race.id); } },
    ]);
  }

  async function removeRace(raceId: string) {
    try {
      const response = await fetch(`${API_URL}/me/target-races/${raceId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } });
      if (!response.ok) {
        setMessage('Não consegui remover essa meta.');
        return;
      }
      if (editingId === raceId) cancelEdit();
      setMessage('Meta removida.');
      await load();
    } catch {
      setMessage('Não consegui remover essa meta.');
    }
  }

  // dia de hoje no calendario do aparelho (antes usava UTC: depois das 21h virava "amanha").
  const nowLocal = new Date();
  const today = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;

  // Agrupa provas por mês YYYY-MM e ordena cronologicamente para a linha do tempo.
  const activeRaces = races.filter((r) => r.status === 'em_andamento');
  const sortedRaces = [...races].sort((a, b) => a.raceDate.localeCompare(b.raceDate));
  const racesByMonth = sortedRaces.reduce<Map<string, TargetRaceItem[]>>((acc, r) => {
    const month = r.raceDate.slice(0, 7);
    if (!acc.has(month)) acc.set(month, []);
    acc.get(month)!.push(r);
    return acc;
  }, new Map());

  function formatRaceDate(iso: string) {
    // a API devolve data com horario ("2026-10-10T00:00:00.000Z"): usa so' o dia (antes aparecia "Invalid Date").
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });
  }

  function formatRaceMonth(ym: string) {
    const [y, m] = ym.split('-').map(Number);
    const dt = new Date(y, m - 1, 1);
    return dt.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  }

  function daysUntilRace(iso: string) {
    const diff = Math.ceil((new Date(`${iso.slice(0, 10)}T12:00:00`).getTime() - new Date(`${today}T12:00:00`).getTime()) / 86400000);
    if (diff < 0) return `há ${Math.abs(diff)} dias`;
    if (diff === 0) return 'hoje!';
    if (diff === 1) return 'amanha';
    return `em ${diff} dias`;
  }

  const racePriorityLabel: Record<string, string> = { principal: 'Principal', secundaria: 'Secundaria', principal_: 'Principal' };
  const raceStatusLabel: Record<string, string> = { em_andamento: 'Em andamento', concluida: 'Concluida', arquivada: 'Arquivada' };

  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>Prova alvo</Text>
      <Text style={styles.titleSmall}>Suas metas de prova</Text>

      {/* Toggle Nova meta / Linha do tempo */}
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
        <Pressable
          style={[styles.secondaryButton, viewMode === 'form' && { backgroundColor: '#6366f1', borderColor: '#6366f1' }]}
          onPress={() => setViewMode('form')}
        >
          <Text style={[styles.secondaryButtonText, viewMode === 'form' && { color: '#fff' }]}>Nova meta</Text>
        </Pressable>
        <Pressable
          style={[styles.secondaryButton, viewMode === 'timeline' && { backgroundColor: '#6366f1', borderColor: '#6366f1' }]}
          onPress={() => setViewMode('timeline')}
        >
          <Text style={[styles.secondaryButtonText, viewMode === 'timeline' && { color: '#fff' }]}>Linha do tempo {activeRaces.length > 0 ? `(${activeRaces.length})` : ''}</Text>
        </Pressable>
      </View>

      {/* ── LINHA DO TEMPO ── */}
      {viewMode === 'timeline' ? (
        <View>
          {loading ? <Text style={styles.statusMessage}>Carregando...</Text> : null}
          {!loading && races.length === 0 ? (
            <Text style={styles.copyTight}>Nenhuma prova registrada ainda. Use "Nova meta" para adicionar.</Text>
          ) : null}
          {Array.from(racesByMonth.entries()).map(([month, monthRaces]) => (
            <View key={month} style={{ marginBottom: 20 }}>
              <Text style={[styles.sectionLabel, { marginBottom: 8, textTransform: 'uppercase', fontSize: 11, letterSpacing: 0.8 }]}>
                {formatRaceMonth(month)}
              </Text>
              {monthRaces.map((race) => {
                const isPast = race.raceDate.slice(0, 10) < today;
                const isConcluida = race.status === 'concluida';
                return (
                  <View
                    key={race.id}
                    style={{
                      backgroundColor: isPast ? '#f9fafb' : '#F3F5FA',
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: isPast ? '#e5e7eb' : '#CAD4E8',
                      padding: 12,
                      marginBottom: 8,
                      opacity: isConcluida ? 0.7 : 1,
                    }}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: '#111' }}>{race.name}</Text>
                        <Text style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>
                          {formatRaceDate(race.raceDate)}
                          {race.distanceKm ? ` · ${race.distanceKm} km` : ''}
                        </Text>
                        {formatRaceWhere(race) ? <Text style={{ fontSize: 12, color: '#6b7280', marginTop: 1 }}>{formatRaceWhere(race)}</Text> : null}
                        {race.paceSecondsPerKm ? (
                          <Text style={{ fontSize: 12, color: '#6b7280', marginTop: 1 }}>
                            Pace alvo: {formatPace(race.paceSecondsPerKm)}
                          </Text>
                        ) : null}
                        <Text style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>
                          {racePriorityLabel[race.priority] ?? race.priority} · {raceStatusLabel[race.status] ?? race.status}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end', marginLeft: 8 }}>
                        {race.outcome ? (
                          <Text style={{ fontSize: 13, fontWeight: '800', color: race.outcome === 'feita' ? '#132A54' : '#b91c1c' }}>
                            {race.outcome === 'feita' ? 'Feita ✓' : 'Não feita'}
                          </Text>
                        ) : (
                          <Text style={{ fontSize: 12, fontWeight: '600', color: isPast ? '#6b7280' : '#132A54' }}>
                            {daysUntilRace(race.raceDate)}
                          </Text>
                        )}
                      </View>
                    </View>
                    {/* Ações rápidas */}
                    <View style={[styles.couponRow, { marginTop: 8 }]}>
                      <Pressable style={styles.secondaryButton} onPress={() => startEdit(race)}>
                        <Text style={styles.secondaryButtonText}>Editar</Text>
                      </Pressable>
                      {race.status === 'em_andamento' ? (
                        <Pressable style={styles.secondaryButton} onPress={() => updateStatus(race.id, 'concluida')}>
                          <Text style={styles.secondaryButtonText}>Concluída</Text>
                        </Pressable>
                      ) : (
                        <Pressable style={styles.secondaryButton} onPress={() => updateStatus(race.id, 'em_andamento')}>
                          <Text style={styles.secondaryButtonText}>Reabrir</Text>
                        </Pressable>
                      )}
                      <Pressable style={styles.secondaryButton} onPress={() => askRemove(race)}>
                        <Text style={styles.secondaryButtonText}>Remover</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      ) : null}

      {/* ── FORMULÁRIO DE NOVA META ── */}
      {viewMode === 'form' ? (
        <>
          {editingId ? <Text style={styles.statusMessage}>Editando a meta "{name || 'sem nome'}". Altere o que precisar e toque em "Salvar alteracoes".</Text> : null}
          <Text style={styles.copyTight}>
            Registre a prova que voce esta buscando. Vamos usar isso como norte para montar seu treino, mas fatores que nao controlamos diretamente (sua rotina, alimentacao, sono e dedicacao) tambem influenciam o resultado final. Por isso, escolha uma meta realista com aquilo que voce esta disposto a se comprometer a treinar ate la. Nao garantimos o resultado, mas vamos trabalhar para chegar o mais perto possivel dele com seguranca.
          </Text>
          <View style={styles.formSection}>
        <Text style={styles.formSectionTitle}>Nova meta</Text>
        <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Nome da prova (ex: Meia Maratona de SP)" />
        <TextInput style={styles.input} value={raceDateInput} onChangeText={(text) => setRaceDateInput(formatDateInputText(text))} placeholder="Data (dd/mm/aaaa)" keyboardType="number-pad" maxLength={10} />
        <Text style={styles.inputLabel}>Onde e que horas é a prova</Text>
        <TextInput style={styles.input} value={cityInput} onChangeText={setCityInput} placeholder="Cidade da prova (ex: Belo Horizonte)" maxLength={80} />
        <View style={styles.couponRow}>
          <TextInput style={[styles.input, styles.couponInput]} value={stateInput} onChangeText={(text) => setStateInput(text.replace(/[^A-Za-z]/g, '').toUpperCase())} placeholder="UF (opcional)" autoCapitalize="characters" maxLength={2} />
          <TextInput style={[styles.input, styles.couponInput]} value={startTimeInput} onChangeText={(text) => setStartTimeInput(formatTimeInputText(text))} placeholder="Largada (hh:mm)" keyboardType="number-pad" maxLength={5} />
        </View>
        <Text style={styles.formHint}>Cidade e horário ajudam a avaliar o calor e a umidade na hora da prova.</Text>
        <TextInput style={styles.input} value={distanceInput} onChangeText={setDistanceInput} placeholder="Distância em km (ex: 21 ou 134,5)" keyboardType="decimal-pad" />
        <Text style={styles.inputLabel}>Tempo que espera fazer (opcional)</Text>
        <View style={styles.couponRow}>
          <TextInput style={[styles.input, styles.couponInput]} value={hours} onChangeText={setHours} placeholder="Horas" keyboardType="number-pad" maxLength={3} />
          <TextInput style={[styles.input, styles.couponInput]} value={minutes} onChangeText={setMinutes} placeholder="Min" keyboardType="number-pad" maxLength={2} />
          <TextInput style={[styles.input, styles.couponInput]} value={seconds} onChangeText={setSeconds} placeholder="Seg" keyboardType="number-pad" maxLength={2} />
        </View>
        {previewPace ? <Text style={styles.formHint}>Isso equivale a um pace de {previewPace}.</Text> : null}
        <Text style={styles.inputLabel}>Prioridade</Text>
        <View style={styles.answerList}>
          {[option('Principal', 'principal'), option('Secundaria', 'secundaria')].map((item) => (
            <Pressable key={item.value} style={[styles.answerButton, priority === item.value && styles.answerButtonActive]} onPress={() => setPriority(item.value)}>
              <Text style={[styles.answerButtonText, priority === item.value && styles.answerButtonTextActive]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.copyTight}>
          Essas respostas ajudam a gente a montar seu treino do jeito certo pra voce, uma prova de diversao com os amigos merece um preparo diferente de uma meta pessoal seria e queremos acertar isso desde o inicio. Todas sao opcionais.
        </Text>

        <Text style={styles.inputLabel}>E a primeira vez que você vai correr essa distância?</Text>
        <View style={styles.answerList}>
          {[{ label: 'Sim', value: true }, { label: 'Não', value: false }].map((item) => (
            <Pressable key={item.label} style={[styles.answerButton, isFirstTime === item.value && styles.answerButtonActive]} onPress={() => setIsFirstTime(isFirstTime === item.value ? null : item.value)}>
              <Text style={[styles.answerButtonText, isFirstTime === item.value && styles.answerButtonTextActive]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>

        <ScaleQuestion label="O quanto você quer melhorar sua performance/tempo nessa prova?" value={performanceIntent} onChange={setPerformanceIntent} />
        <ScaleQuestion label="O quanto e sobre curtir a experiência, o evento, estar com outras pessoas?" value={socialIntent} onChange={setSocialIntent} />
        <ScaleQuestion label="O quanto essa prova é importante pra você pessoalmente?" value={personalImportance} onChange={setPersonalImportance} />
        <ScaleQuestion label="O quanto você acha que isso vai ser difícil pra você?" value={perceivedDifficulty} onChange={setPerceivedDifficulty} />
        <ScaleQuestion label="O quanto você esta disposta a se dedicar pra isso?" value={dedicationWillingness} onChange={setDedicationWillingness} />
        <ScaleQuestion label="O quanto conseguir esse resultado vai te trazer satisfação pessoal?" value={achievementSatisfaction} onChange={setAchievementSatisfaction} />
        <ScaleQuestion label="O quanto você confia que vai conseguir alcancar essa meta?" value={confidenceLevel} onChange={setConfidenceLevel} />
        <ScaleQuestion label="O quanto te preocupa se machucar ou ter algum problema de saúde tentando alcancar essa meta?" value={injuryConcern} onChange={setInjuryConcern} />
        <ScaleQuestion label="Se ao longo da preparação a gente perceber que talvez não de pra alcancar exatamente essa meta, o quanto você estaria aberta a ajustar?" value={adjustmentOpenness} onChange={setAdjustmentOpenness} />
        <ScaleQuestion label="O quanto você sente ansiedade ou nervosismo em relação a essa prova?" value={anxietyLevel} onChange={setAnxietyLevel} />

        <TextInput style={styles.input} value={notes} onChangeText={setNotes} placeholder="Quer contar mais sobre essa prova? (opcional)" />
        <Pressable style={styles.primaryButton} onPress={saveRace} disabled={saving}>
          <Text style={styles.primaryButtonText}>{saving ? 'Salvando...' : editingId ? 'Salvar alteracoes' : 'Salvar meta'}</Text>
        </Pressable>
        {editingId ? (
          <Pressable style={styles.secondaryButton} onPress={cancelEdit} disabled={saving}>
            <Text style={styles.secondaryButtonText}>Cancelar edição</Text>
          </Pressable>
        ) : null}
      </View>
          {message ? <Text style={styles.statusMessage}>{message}</Text> : null}
          {loading ? <Text style={styles.statusMessage}>Carregando...</Text> : null}
        </>
      ) : null}
    </View>
  );
}

// Opcoes identicas a pergunta 'objective' da entrevista guiada (interviewQuestions) — duplicado
// aqui de proposito, pra essa edicao rapida nao depender de importar o array inteiro da
// entrevista. Se a pergunta original mudar as opcoes, atualize aqui tambem.
const QUICK_EDIT_OBJECTIVE_OPTIONS = [
  option('Começar a correr', 'Comecar a correr'), option('Completar 5 km'), option('Melhorar meu tempo nos 5 km'), option('Completar 10 km'),
  option('Melhorar meu tempo nos 10 km'), option('Completar 21 km'), option('Melhorar meu tempo nos 21 km'),
  option('Completar 42 km'), option('Melhorar meu tempo nos 42 km'), option('Correr ultramaratona'),
];

// (01/11/2026) Tabela da rotina semanal (modalidades x dias). Reutilizada na tela "Rotina semanal" e na confirmacao da rotina que aparece antes de gerar o programa da semana.
function RoutineTable({ availability }: { availability: SavedAvailabilityDay[] }) {
  // Ordem de exibição: Seg → Dom (weekday 1..6, 0)
  const DAYS = [
    { label: 'Seg', weekday: 1 },
    { label: 'Ter', weekday: 2 },
    { label: 'Qua', weekday: 3 },
    { label: 'Qui', weekday: 4 },
    { label: 'Sex', weekday: 5 },
    { label: 'Sáb', weekday: 6 },
    { label: 'Dom', weekday: 0 },
  ] as const;

  const MODALITIES = [
    { label: 'Corrida', key: 'corrida' },
    { label: 'Fortalecimento', key: 'fortalecimento_corredores' },
    { label: 'Musculação', key: 'forca' },
  ] as const;

  // Mapa weekday → entrada da WA para acesso O(1)
  const byWeekday = new Map<number, SavedAvailabilityDay>();
  for (const day of availability) {
    byWeekday.set(day.weekday, day);
  }

  // Retorna conteúdo e estado visual da célula para um dado dia + modalidade
  function cellInfo(weekday: number, modalityKey: string): { text: string; active: boolean; rest: boolean } {
    const entry = byWeekday.get(weekday);
    if (!entry) return { text: '-', active: false, rest: false };
    if (entry.noTraining) return { text: 'DESC', active: false, rest: true };
    const hasModality = entry.modalities.includes(modalityKey);
    if (!hasModality) return { text: 'NÃO', active: false, rest: false };
    const duration = (entry.modalityDurations as Record<string, number> | null | undefined)?.[modalityKey] ?? entry.availableMin;
    return { text: duration ? `${duration}min` : '✓', active: true, rest: false };
  }

  const CELL_W = 52;
  const LABEL_W = 122;
  const ROW_H = 46;
  const HEADER_H = 32;


  return (
    <>
      {/* Tabela: coluna fixa de labels + dias em scroll horizontal */}
      <View style={{ flexDirection: 'row', marginBottom: 20, borderWidth: 1, borderColor: PRColors.stone, borderRadius: 8, overflow: 'hidden' }}>
        {/* Coluna de labels (fixa) */}
        <View style={{ width: LABEL_W, borderRightWidth: 1, borderRightColor: PRColors.stone }}>
          {/* Célula do cabeçalho (vazia, alinhada com as colunas dos dias) */}
          <View style={{ height: HEADER_H, backgroundColor: PRColors.graphite }} />
          {MODALITIES.map((mod, i) => (
            <View
              key={mod.key}
              style={{
                height: ROW_H,
                justifyContent: 'center',
                paddingHorizontal: 10,
                borderTopWidth: 1,
                borderTopColor: PRColors.stone,
                backgroundColor: i % 2 === 0 ? '#FAFAF8' : '#EDEFF3',
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: PRColors.graphite }}>{mod.label}</Text>
            </View>
          ))}
          {/* Linha de tempo disponível por dia */}
          <View
            style={{
              height: ROW_H,
              justifyContent: 'center',
              paddingHorizontal: 10,
              borderTopWidth: 2,
              borderTopColor: PRColors.stone,
              backgroundColor: '#EEECEA',
            }}
          >
            <Text style={{ fontSize: 11, fontWeight: '600', color: PRColors.slate }}>Tempo disponível</Text>
          </View>
        </View>

        {/* Colunas dos dias (scroll horizontal) */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row' }}>
            {DAYS.map((day, di) => {
              const entry = byWeekday.get(day.weekday);
              const tempoDisp = entry && !entry.noTraining ? entry.availableMin : null;
              return (
                <View
                  key={day.weekday}
                  style={{
                    width: CELL_W,
                    borderRightWidth: di < DAYS.length - 1 ? 1 : 0,
                    borderRightColor: PRColors.stone,
                  }}
                >
                  {/* Cabeçalho do dia */}
                  <View style={{ height: HEADER_H, justifyContent: 'center', alignItems: 'center', backgroundColor: PRColors.graphite }}>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: PRColors.pulse, letterSpacing: 0.5 }}>
                      {day.label}
                    </Text>
                  </View>
                  {/* Células de cada modalidade */}
                  {MODALITIES.map((mod, i) => {
                    const cell = cellInfo(day.weekday, mod.key);
                    return (
                      <View
                        key={mod.key}
                        style={{
                          height: ROW_H,
                          justifyContent: 'center',
                          alignItems: 'center',
                          borderTopWidth: 1,
                          borderTopColor: PRColors.stone,
                          backgroundColor: cell.active
                            ? '#DBE2EF'
                            : cell.rest
                            ? '#EFEFED'
                            : i % 2 === 0 ? '#FAFAF8' : '#EDEFF3',
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 10,
                            fontWeight: cell.active ? '700' : '500',
                            color: cell.active
                              ? PRColors.success
                              : cell.rest
                              ? PRColors.slate
                              : '#C0BDB5',
                          }}
                          numberOfLines={1}
                        >
                          {cell.text}
                        </Text>
                      </View>
                    );
                  })}
                  {/* Célula de tempo disponível */}
                  <View
                    style={{
                      height: ROW_H,
                      justifyContent: 'center',
                      alignItems: 'center',
                      borderTopWidth: 2,
                      borderTopColor: PRColors.stone,
                      backgroundColor: '#EEECEA',
                    }}
                  >
                    <Text style={{ fontSize: 10, fontWeight: '600', color: tempoDisp ? PRColors.ocean : '#C0BDB5' }} numberOfLines={1}>
                      {tempoDisp ? `${tempoDisp}min` : (entry?.noTraining ? 'DESC' : '-')}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </ScrollView>
      </View>

    </>
  );
}

// 09/09: tela de visão geral da rotina semanal — exibe tabela de modalidades × dias
// antes de entrar na entrevista de configuração de rotina.
// Layout: coluna fixa de labels à esquerda + ScrollView horizontal com as 7 colunas de dias.
// Fonte de dados: SavedAvailabilityDay[] da WA canônica (passada como prop).
function RoutineOverviewScreen({
  accessToken,
  availability,
  onSetup,
  onBack,
}: {
  accessToken: string;
  availability: SavedAvailabilityDay[];
  onSetup: () => void;
  onBack: () => void;
}) {
  const hasRoutine = availability.length > 0;

  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>Rotina semanal</Text>
      <Text style={[styles.reportText, { marginBottom: 16 }]}>
        {hasRoutine
          ? 'Sua rotina atual de treinos.'
          : 'Você ainda não configurou sua rotina. Configure para receber treinos personalizados.'}
      </Text>

      <RoutineTable availability={availability} />

      <StrengthSplitCard accessToken={accessToken} />

      {/* Botão principal */}
      <Pressable style={styles.primaryButton} onPress={onSetup}>
        <Text style={styles.primaryButtonText}>
          {hasRoutine ? 'Alterar rotina semanal' : 'Configurar rotina semanal'}
        </Text>
      </Pressable>

      {/* Voltar */}
      <Pressable style={[styles.secondaryButton, { marginTop: 12 }]} onPress={onBack}>
        <Text style={styles.secondaryButtonText}>Voltar</Text>
      </Pressable>
    </View>
  );
}

function emptyRoutineDays(): RoutineDay[] {
  // Primeiro cadastro: NENHUM dia vem preenchido (nada de rotina sugerida/inventada) — o aluno escolhe os dias e o tempo que realmente tem.
  return defaultRoutineDays.map((day) => ({ ...day, modalities: ['Sem treinos'], minutesByModality: {}, extras: undefined }));
}

// Preferencia de divisao da musculacao por dia (16/11/2026, ideia de Elton). Sem preferencia = a IA decide; com preferencia = a aluna marca os grupos de cada dia de musculacao. Fortalecimento para corredores fica de fora.
const STRENGTH_SPLIT_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'membros_inferiores', label: 'Membros inferiores' }, { id: 'costas', label: 'Costas' }, { id: 'peito', label: 'Peito' }, { id: 'ombro', label: 'Ombro' },
  { id: 'biceps', label: 'Bíceps' }, { id: 'triceps', label: 'Tríceps' }, { id: 'abdomen', label: 'Abdômen' },
];
interface StrengthSplitValue { hasPreference: boolean | null; days: Record<string, string[]> }
interface StrengthSplitStatus { revision: number; applies: boolean; pending: boolean; strengthDays: number[]; current: { hasPreference: boolean; days: Record<string, string[]> } | null; previous: { hasPreference: boolean; days: Record<string, string[]> } | null }

async function loadStrengthSplitStatus(accessToken: string): Promise<StrengthSplitStatus | null> {
  try {
    const response = await fetch(`${API_URL}/me/strength-split`, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!response.ok) return null;
    const data = (await response.json()) as Partial<StrengthSplitStatus>;
    if (typeof data.revision !== 'number' || typeof data.applies !== 'boolean' || typeof data.pending !== 'boolean' || !Array.isArray(data.strengthDays)) return null;
    return data as StrengthSplitStatus;
  } catch {
    return null;
  }
}

// Valor inicial da tela: resposta da rotina atual (vale como esta) ou, se a rotina mudou, so' as marcacoes antigas como ponto de partida — a pergunta 1 volta em branco para ela confirmar de novo.
function initialStrengthSplit(status: StrengthSplitStatus | null): StrengthSplitValue {
  if (status?.current) return { hasPreference: status.current.hasPreference, days: status.current.days };
  if (status?.previous?.hasPreference) return { hasPreference: null, days: status.previous.days };
  return { hasPreference: null, days: {} };
}

// Corpo enviado ao servidor; null quando nao ha musculacao nos dias ou a pergunta 1 ainda nao foi respondida.
function strengthSplitPayload(value: StrengthSplitValue, strengthWeekdays: number[]) {
  if (strengthWeekdays.length === 0 || value.hasPreference === null) return null;
  if (!value.hasPreference) return { hasPreference: false };
  const days: Record<string, string[]> = {};
  for (const weekday of strengthWeekdays) days[String(weekday)] = value.days[String(weekday)] ?? [];
  return { hasPreference: true, days };
}

function StrengthSplitForm({ strengthDays, value, onChange }: { strengthDays: Array<{ weekday: number; label: string }>; value: StrengthSplitValue; onChange: (next: StrengthSplitValue) => void }) {
  const choiceStyle = (selected: boolean) => ({ borderWidth: 1.5, borderColor: selected ? PRColors.ocean : PRColors.stone, backgroundColor: selected ? PRColors.ocean : '#FFFFFF', borderRadius: 18, paddingVertical: 8, paddingHorizontal: 14, marginRight: 8, marginBottom: 8 });
  const choiceText = (selected: boolean) => ({ color: selected ? '#FFFFFF' : PRColors.ocean, fontSize: 14, fontWeight: '600' as const });
  const toggle = (weekday: number, group: string) => {
    const key = String(weekday);
    const current = value.days[key] ?? [];
    onChange({ ...value, days: { ...value.days, [key]: current.includes(group) ? current.filter((item) => item !== group) : [...current, group] } });
  };
  return (
    <View style={{ borderWidth: 1, borderColor: PRColors.stone, borderRadius: 8, backgroundColor: '#FAFAF8', padding: 12, marginTop: 12 }}>
      <Text style={styles.formSectionTitle}>Divisão da musculação</Text>
      <Text style={[styles.inputLabel, { marginTop: 6 }]}>Você tem preferência de distribuição dos treinos por grupo muscular?</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 }}>
        <Pressable style={choiceStyle(value.hasPreference === false)} onPress={() => onChange({ ...value, hasPreference: false })} accessibilityRole="button"><Text style={choiceText(value.hasPreference === false)}>Não, sem preferência</Text></Pressable>
        <Pressable style={choiceStyle(value.hasPreference === true)} onPress={() => onChange({ ...value, hasPreference: true })} accessibilityRole="button"><Text style={choiceText(value.hasPreference === true)}>Sim, tenho</Text></Pressable>
      </View>
      {value.hasPreference === false ? <Text style={styles.copyTight}>Tudo bem: a divisão dos grupos musculares fica por conta da nossa IA.</Text> : null}
      {value.hasPreference === true ? (
        <>
          <Text style={[styles.copyTight, { marginBottom: 8 }]}>Marque o que você prefere treinar em cada dia de musculação. Pode marcar mais de um grupo. Dia sem nada marcado fica sem preferência.</Text>
          {strengthDays.map((entry) => (
            <View key={entry.weekday} style={{ marginBottom: 6 }}>
              <Text style={styles.inputLabel}>{entry.label}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
                {STRENGTH_SPLIT_OPTIONS.map((option) => {
                  const selected = (value.days[String(entry.weekday)] ?? []).includes(option.id);
                  return <Pressable key={option.id} style={choiceStyle(selected)} onPress={() => toggle(entry.weekday, option.id)} accessibilityRole="button" accessibilityState={{ selected }}><Text style={choiceText(selected)}>{option.label}</Text></Pressable>;
                })}
              </View>
            </View>
          ))}
        </>
      ) : null}
    </View>
  );
}

// Antes de gerar a semana: so' aparece para quem tem musculacao na rotina atual e ainda nao respondeu para ela (ex.: rotina cadastrada antes desta pergunta existir).
// Divisao da musculacao na tela de Rotina (01/12/2026, pedido de Elton): a aluna ve o que marcou e pode conferir/alterar quando quiser (antes so' aparecia dentro da edicao da rotina ou no aviso antes de gerar).
// A resposta vale para a rotina ATUAL e para os proximos treinos gerados (ou ao refazer um dia); nao muda o programa da semana que ja foi gerado. Fortalecimento para corredores fica de fora.
const SPLIT_DAY_LABEL: Record<number, string> = { 0: 'Domingo', 1: 'Segunda-feira', 2: 'Terça-feira', 3: 'Quarta-feira', 4: 'Quinta-feira', 5: 'Sexta-feira', 6: 'Sábado' };

function StrengthSplitCard({ accessToken }: { accessToken: string }) {
  const [status, setStatus] = React.useState<StrengthSplitStatus | null>(null);
  const [open, setOpen] = React.useState(false);
  const [value, setValue] = React.useState<StrengthSplitValue>({ hasPreference: null, days: {} });
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const reload = React.useCallback(async () => { setStatus(await loadStrengthSplitStatus(accessToken)); }, [accessToken]);
  React.useEffect(() => { void reload(); }, [reload]);
  if (!status || !status.applies) return null;
  const strengthDays = status.strengthDays.map((weekday) => ({ weekday, label: SPLIT_DAY_LABEL[weekday] ?? String(weekday) }));
  const groupLabel = (id: string) => STRENGTH_SPLIT_OPTIONS.find((option) => option.id === id)?.label ?? id;
  const lines: string[] = status.current
    ? status.current.hasPreference
      ? strengthDays.map((day) => `${day.label}: ${(status.current?.days[String(day.weekday)] ?? []).map(groupLabel).join(' + ') || 'sem preferência'}`)
      : ['Você disse que não tem preferência: o Panzeri Run divide os grupos musculares livremente.']
    : ['Você ainda não respondeu para a sua rotina atual: até lá, o Panzeri Run divide os grupos musculares livremente.'];

  const openEditor = () => { setValue(initialStrengthSplit(status)); setError(''); setNotice(''); setOpen(true); };
  const save = async () => {
    const payload = strengthSplitPayload(value, status.strengthDays);
    if (!payload) { setError('Responda se você tem preferência de divisão.'); return; }
    setSaving(true); setError('');
    try {
      const response = await fetch(`${API_URL}/me/strength-split`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ expectedRevision: status.revision, ...payload }),
      });
      if (!response.ok) {
        setError(response.status === 409 ? 'Sua rotina mudou. Feche e abra esta tela de novo.' : `Não consegui salvar agora: ${await readApiError(response)}`);
        return;
      }
      setOpen(false);
      setNotice('Divisão salva. Vale para os próximos treinos que forem gerados (ou ao refazer um dia); o programa já gerado desta semana não muda sozinho.');
      await reload();
    } catch {
      setError('Não consegui conectar agora. Verifique a internet e tente de novo.');
    } finally { setSaving(false); }
  };

  return (
    <View style={[styles.formSection, { marginTop: 16 }]}>
      <Text style={styles.formSectionTitle}>Divisão da musculação por dia</Text>
      {lines.map((line) => <Text key={line} style={styles.copyTight}>{line}</Text>)}
      {notice ? <Text style={[styles.statusMessage, { color: '#132A54' }]}>{notice}</Text> : null}
      <Pressable style={[styles.secondaryButton, { marginTop: 8 }]} onPress={openEditor} accessibilityRole="button">
        <Text style={styles.secondaryButtonText}>{status.current ? 'Conferir ou alterar a divisão' : 'Responder a divisão'}</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 16 }}>
          <View style={{ backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, maxHeight: '90%' }}>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.titleSmall}>Divisão da musculação</Text>
              <StrengthSplitForm strengthDays={strengthDays} value={value} onChange={setValue} />
              {error ? <Text style={[styles.statusMessage, { color: '#b42318' }]}>{error}</Text> : null}
              <Pressable style={[styles.primaryButton, (saving || value.hasPreference == null) && styles.disabledButton, { marginTop: 12 }]} disabled={saving || value.hasPreference == null} onPress={() => void save()}>
                <Text style={styles.primaryButtonText}>{saving ? 'Salvando...' : 'Salvar divisão'}</Text>
              </Pressable>
              <Pressable style={[styles.secondaryButton, { marginTop: 8 }]} onPress={() => setOpen(false)}><Text style={styles.secondaryButtonText}>Cancelar</Text></Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function StrengthSplitGateModal({ gate, saving, error, onChange, onConfirm, onCancel }: { gate: { strengthDays: Array<{ weekday: number; label: string }>; value: StrengthSplitValue } | null; saving: boolean; error: string; onChange: (value: StrengthSplitValue) => void; onConfirm: () => void; onCancel: () => void }) {
  return (
    <Modal visible={gate !== null} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 16 }}>
        <View style={{ backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, maxHeight: '90%' }}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={styles.titleSmall}>Antes de montar a sua semana</Text>
            {gate ? <StrengthSplitForm strengthDays={gate.strengthDays} value={gate.value} onChange={onChange} /> : null}
            {error ? <Text style={[styles.statusMessage, { color: '#b42318' }]}>{error}</Text> : null}
            <Pressable style={[styles.primaryButton, (saving || gate?.value.hasPreference == null) && styles.disabledButton, { marginTop: 12 }]} disabled={saving || gate?.value.hasPreference == null} onPress={onConfirm}>
              <Text style={styles.primaryButtonText}>{saving ? 'Salvando...' : 'Continuar e gerar o treino'}</Text>
            </Pressable>
            <Pressable style={[styles.secondaryButton, { marginTop: 8 }]} onPress={onCancel}><Text style={styles.secondaryButtonText}>Cancelar</Text></Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// (26/10/2026) FORMULARIO UNICO DA ROTINA: usado no primeiro cadastro (depois da entrevista) e na edicao pelo menu. Le a rotina direto da API, confere a revisao ao salvar
// (409 = alterada em outra tela/pelo treinador), mostra de volta o que foi efetivamente gravado e nunca confirma sucesso quando a gravacao nao foi confirmada.
function RoutineEditScreen({ accessToken, firstTime, onSaved, onBack, onGoToWeek }: { accessToken: string; firstTime: boolean; onSaved: (wasFirstTime: boolean) => void; onBack: () => void; onGoToWeek?: () => void }) {
  // (01/11/2026, erro #0012) Aviso fixo depois de salvar uma rotina que ja' existia: quando a rotina nova vale e, se o servidor confirmar, o caminho para refazer o programa da semana.
  const [postSaveNotice, setPostSaveNotice] = React.useState<{ canRegenerate: boolean } | null>(null);
  const [days, setDays] = React.useState<RoutineDay[] | null>(null);
  const [revision, setRevision] = React.useState(0);
  const [loadError, setLoadError] = React.useState('');
  const [attempt, setAttempt] = React.useState(0);
  const [saving, setSaving] = React.useState(false);
  const [status, setStatus] = React.useState('');
  const [statusOk, setStatusOk] = React.useState(false);
  const [observation, setObservation] = React.useState('');
  // Preferencia de divisao da musculacao (16/11/2026): respondida aqui, junto com a rotina, e gravada na mesma transacao.
  const [split, setSplit] = React.useState<StrengthSplitValue>({ hasPreference: null, days: {} });
  React.useEffect(() => {
    let cancelled = false;
    void loadStrengthSplitStatus(accessToken).then((status) => { if (!cancelled && status) setSplit(initialStrengthSplit(status)); });
    return () => { cancelled = true; };
  }, [accessToken]);
  // (01/11/2026) Dica de longão só para quem tem prova alvo ativa de 21 km ou mais. Se a consulta falhar, a dica simplesmente não aparece (é só orientação, nunca bloqueia a rotina).
  const [hasLongRaceTarget, setHasLongRaceTarget] = React.useState(false);
  React.useEffect(() => {
    let cancelled = false;
    void fetch(`${API_URL}/me/target-races`, { headers: { Authorization: `Bearer ${accessToken}` } })
      .then((response) => (response.ok ? response.json() : []))
      .then((races: Array<{ status?: string; distanceKm?: number }>) => {
        if (!cancelled && Array.isArray(races)) setHasLongRaceTarget(races.some((race) => race.status === 'em_andamento' && Number(race.distanceKm) >= 21));
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [accessToken]);

  React.useEffect(() => {
    let cancelled = false;
    setDays(null);
    setLoadError('');
    void loadRoutineSnapshot(accessToken).then((snapshot) => {
      if (cancelled) return;
      if (!snapshot) { setLoadError('Não consegui carregar a sua rotina agora. Verifique a internet e tente de novo.'); return; }
      setRevision(snapshot.revision);
      setDays(snapshot.configured ? routineFromSavedAvailability(snapshot.availability) : emptyRoutineDays());
    });
    return () => { cancelled = true; };
  }, [accessToken, attempt]);

  const strengthSplitDays = (days ?? [])
    .filter((day) => !day.modalities.includes('Sem treinos') && day.modalities.some((modality) => normalizeModality(modality) === 'forca'))
    .map((day) => ({ weekday: day.weekday, label: day.label }));

  // Atividades por conta propria e horarios habituais (12/12/2026). scheduleLoaded evita apagar o que ja' existe quando a leitura falha.
  const [schedule, setSchedule] = React.useState<ScheduleDraft>({ own: [], times: {} });
  const [scheduleLoaded, setScheduleLoaded] = React.useState(false);
  React.useEffect(() => {
    let cancelled = false;
    void fetch(`${API_URL}/me/schedule-context`, { headers: { Authorization: `Bearer ${accessToken}` } })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: ScheduleData | null) => { if (!cancelled && data) { setSchedule(draftFromData(data)); setScheduleLoaded(true); } })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [accessToken]);
  const trainingSlots: TrainingSlot[] = (days ?? []).flatMap((day) => day.modalities.filter((modality) => modality !== 'Sem treinos').map((modality) => ({ weekday: day.weekday, modality: normalizeModality(modality), label: `${day.label} · ${modality}` })));

  // Vai ANTES da rotina: a primeira geracao dispara ao salvar a rotina e precisa enxergar estas atividades. false = nao seguir (mensagem ja' mostrada).
  async function saveSchedule(): Promise<boolean> {
    if (!scheduleLoaded && schedule.own.length === 0 && Object.values(schedule.times).every((time) => !time)) return true;
    const { data, error } = scheduleFromDraft(schedule, trainingSlots);
    if (!data) { setStatus(error ?? 'Confira os horários.'); setStatusOk(false); return false; }
    try {
      const response = await fetch(`${API_URL}/me/schedule-context`, { method: 'PUT', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      // 404 = servidor ainda sem esta novidade: nao trava a rotina.
      if (response.ok || response.status === 404) return true;
    } catch { /* cai na mensagem abaixo */ }
    setStatus('Não consegui salvar suas atividades e horários. Verifique a internet e tente de novo.');
    setStatusOk(false);
    return false;
  }

  async function save() {
    if (!days) return;
    // Quem tem musculacao na rotina responde a pergunta da divisao antes de salvar (Nao = sem preferencia).
    if (strengthSplitDays.length > 0 && split.hasPreference === null) {
      setStatus('Responda se você tem preferência de divisão dos grupos musculares na musculação (abaixo, em "Divisão da musculação"). Se não tiver, toque em "Não, sem preferência".');
      setStatusOk(false);
      return;
    }
    setStatus('');
    // 14/12/2026 (Elton): sem nenhum dia de corrida, confirma se e' isso mesmo (pode ser esquecimento).
    const hasTraining = days.some((day) => !day.modalities.includes('Sem treinos') && day.modalities.length > 0);
    const hasRun = days.some((day) => !day.modalities.includes('Sem treinos') && day.modalities.some((modality) => normalizeModality(modality) === 'corrida'));
    if (hasTraining && !hasRun && !(await askRoutineWithoutRun())) return;
    if (!(await saveSchedule())) return;
    const includeToday = firstTime ? await askFirstPlanIncludeToday(days) : undefined;
    setSaving(true);
    const result = await saveRoutineAvailability(accessToken, days, observation, revision, strengthSplitPayload(split, strengthSplitDays.map((entry) => entry.weekday)), includeToday);
    if (result.snapshot) { setRevision(result.snapshot.revision); setDays(routineFromSavedAvailability(result.snapshot.availability)); }
    setStatus(result.message);
    setStatusOk(result.ok);
    if (result.ok) {
      setObservation('');
      if (result.saved && firstTime) trackFunnel('routine_configured');
      if (result.saved && !firstTime) {
        // Mostra o aviso na hora; o botao de refazer so' aparece depois que o servidor confirma que ha' o que refazer (falha de rede = so' o aviso).
        setPostSaveNotice({ canRegenerate: false });
        void fetch(`${API_URL}/training-plans/routine-alignment`, { headers: { Authorization: `Bearer ${accessToken}` } })
          .then((response) => (response.ok ? response.json() : null))
          .then((data: { canRegenerate?: boolean } | null) => { if (data?.canRegenerate) setPostSaveNotice({ canRegenerate: true }); })
          .catch(() => undefined);
      } else {
        setPostSaveNotice(null);
      }
      onSaved(firstTime);
    }
    setSaving(false);
  }

  if (loadError) {
    return (
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Rotina semanal</Text>
        <Text style={styles.statusMessage}>{loadError}</Text>
        <Pressable style={[styles.primaryButton, { marginTop: 12 }]} onPress={() => setAttempt((value) => value + 1)}><Text style={styles.primaryButtonText}>Tentar de novo</Text></Pressable>
        <Pressable style={[styles.secondaryButton, { marginTop: 12 }]} onPress={onBack}><Text style={styles.secondaryButtonText}>Voltar</Text></Pressable>
      </View>
    );
  }
  if (!days) return <View style={styles.section}><Text style={styles.statusMessage}>Abrindo sua rotina de treinos...</Text></View>;

  const allRest = days.every((day) => day.modalities.includes('Sem treinos') || (day.modalities.length === 0 && !day.extras));
  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>{firstTime ? 'Sua rotina de treinos' : 'Rotina semanal'}</Text>
      {firstTime ? <Text style={styles.titleSmall}>Quais dias e quanto tempo você tem para treinar?</Text> : null}
      <Text style={[styles.reportText, { marginBottom: 12 }]}>
        {firstTime
          ? 'Esta e a ultima etapa antes do seu primeiro programa: ele e montado com base nos dias e no tempo que voce informar aqui. Escolha o que voce realmente consegue cumprir, voce pode mudar a rotina depois, quando quiser, em "Rotina de treinos" no menu.'
          : 'Escolha os dias e os treinos que voce quer receber do Panzeri Run. As atividades que voce faz por conta propria (CrossFit, beach tenis, natacao...) ficam num bloco separado, mais abaixo.'}
      </Text>
      <View style={{ borderWidth: 1, borderColor: PRColors.stone, borderRadius: 8, backgroundColor: '#FAFAF8', padding: 12, marginBottom: 12 }}>
        <Text style={[styles.inputLabel, { marginBottom: 6 }]}>Dicas para montar sua rotina</Text>
        <Text style={styles.copyTight}>
          1. Valorizamos muito o treino de força para quem corre. Mas, pelo princípio da especificidade, recomendamos que a maior parte da sua disponibilidade seja para corrida. Não existe uma divisão fixa entre as modalidades. O mais importante é marcar uma rotina que você realmente consiga cumprir.
        </Text>
        {hasLongRaceTarget ? (
          <Text style={[styles.copyTight, { marginTop: 8 }]}>
            2. Para provas longas, reserve pelo menos um dia na semana com cerca de 240 minutos (4 horas). Isso não quer dizer que todo treino terá esse tempo. Mas um dia mais longo dá liberdade à nossa equipe para criar os longões e para preparar você para a prova, especialmente a maratona.
          </Text>
        ) : null}
      </View>
      <Text style={[styles.formSectionTitle, { marginBottom: 6 }]}>Treinos que você quer receber do Panzeri Run</Text>
      <Text style={[styles.copyTight, { marginBottom: 8 }]}>Corrida, musculação e fortalecimento para corredores: é isto que vamos prescrever.</Text>
      <RoutineEditor routineDays={days} onChange={setDays} />
      <TrainingTimesForm slots={trainingSlots} value={schedule} onChange={setSchedule} />
      <OwnActivitiesForm value={schedule} onChange={setSchedule} />
      {strengthSplitDays.length > 0 ? <StrengthSplitForm strengthDays={strengthSplitDays} value={split} onChange={setSplit} /> : null}
      {allRest ? <Text style={[styles.formHint, { marginTop: 8 }]}>Todos os dias estão como "Sem treinos": isso é uma pausa. Nenhum programa é gerado até você incluir dias de treino.</Text> : null}
      <Text style={[styles.inputLabel, { marginTop: 12 }]}>Quer contar algo sobre a sua rotina? (opcional)</Text>
      <TextInput style={styles.input} value={observation} onChangeText={setObservation} multiline numberOfLines={3} maxLength={2000} placeholder="Ex.: trabalho em turnos, treino musculação em outra academia" />
      <Pressable style={[styles.primaryButton, saving && styles.disabledButton, { marginTop: 12 }]} disabled={saving} onPress={save}>
        <Text style={styles.primaryButtonText}>{saving ? 'Salvando...' : firstTime ? 'Salvar rotina e montar meu programa' : 'Salvar rotina'}</Text>
      </Pressable>
      <Pressable style={[styles.secondaryButton, { marginTop: 12 }]} onPress={onBack}>
        <Text style={styles.secondaryButtonText}>Voltar</Text>
      </Pressable>
      {status ? <Text style={[styles.statusMessage, !statusOk && { color: '#b42318' }]}>{status}</Text> : null}
      {postSaveNotice ? (
        <View style={[styles.coachBox, { marginTop: 12 }]}>
          <Text style={styles.formSectionTitle}>Importante: quando a rotina nova vale</Text>
          <Text style={styles.copyTight}>A rotina nova vale a partir da próxima geração do seu programa (liberada aos domingos a partir das 12h). Os treinos que você já recebeu não mudam.</Text>
          {postSaveNotice.canRegenerate ? (
            <>
              <Text style={styles.copyTight}>Seu programa desta semana ainda não começou e nenhum treino foi registrado nele: você pode gerar de novo agora, com a rotina nova.</Text>
              <Pressable style={styles.primaryButton} onPress={() => onGoToWeek?.()} accessibilityRole="button">
                <Text style={styles.primaryButtonText}>Ir para Treinos e gerar de novo</Text>
              </Pressable>
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

// 09/09: tela "Meus dados" — exibe os dados de contato e permite editá-los via modulo
// "Dados pessoais" da entrevista sem precisar reabrir a entrevista inteira.
function MeusDados({ savedMe, onEditContactInfo, onBack }: { savedMe: MeResponse | null; onEditContactInfo: () => void; onBack?: () => void }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>Meus dados</Text>
      <Text style={styles.titleSmall}>Dados de cadastro</Text>
      <View style={styles.formSection}>
        {savedMe?.name ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
            <Text style={styles.inputLabel}>Nome</Text>
            <Text style={styles.reportText}>{savedMe.name}</Text>
          </View>
        ) : null}
        {savedMe?.email ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
            <Text style={styles.inputLabel}>E-mail</Text>
            <Text style={styles.reportText}>{savedMe.email}</Text>
          </View>
        ) : null}
        {savedMe?.birthDate ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
            <Text style={styles.inputLabel}>Nascimento</Text>
            <Text style={styles.reportText}>{formatDateFromApi(savedMe.birthDate)}</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.copyTight}>
        Para atualizar telefone, endereco ou outros dados pessoais, toque em "Editar dados" abaixo. Nome e data de nascimento sao editados aqui mesmo, em "Dados basicos".
      </Text>
      <Pressable style={styles.primaryButton} onPress={onEditContactInfo}>
        <Text style={styles.primaryButtonText}>Editar dados</Text>
        <Ionicons name="create-outline" size={18} color={PRColors.mineral} />
      </Pressable>
      {onBack ? (
        <Pressable style={[styles.secondaryButton, { marginTop: 8 }]} onPress={onBack}>
          <Text style={styles.secondaryButtonText}>Voltar ao treino</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// 09/09: lista de modulos da entrevista disponíveis para correcao granular (exclui Boas-vindas
// que e so uma nota introdutoria sem respostas editaveis, e Rotina semanal que tem aba propria).
const INTERVIEW_MODULES_FOR_FIX = Array.from(
  new Set(mainInterviewQuestions.filter((q) => q.module !== 'Boas-vindas').map((q) => q.module)),
);

function FixAnswersMenu({ accessToken, onOpenOnboarding, onOpenReassessment, onOpenModule }: { accessToken: string; onOpenOnboarding: () => void; onOpenReassessment: () => void; onOpenModule: (moduleName: string) => void }) {
  const [onboardingCompletedAt, setOnboardingCompletedAt] = useState<string | null>(null);
  const [reassessments, setReassessments] = useState<Array<{ id: string; completedAt: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  // Edicao rapida de campos simples (hoje so objetivo): grava direto por PUT /me/onboarding/answer
  // SEM chamar reopen — completedAt nunca fica nulo, entao o treino da aluna nunca some da tela
  // enquanto ela corrige so esse campo. Ver [[fix_answers_objective_quick_edit]] no PRONTUARIO
  // pra saber por que isso e provisorio e o que falta pra virar uma edicao geral de qualquer
  // resposta simples (nao so objetivo).
  const [objective, setObjective] = useState('');
  const [objectiveStep, setObjectiveStep] = useState(0);
  const [savingObjective, setSavingObjective] = useState(false);
  const [objectiveMessage, setObjectiveMessage] = useState('');
  const [ultraKm, setUltraKm] = useState('');
  // 10/09: fica recolhido por padrão — o aluno expande só se quiser alterar o objetivo.
  const [showObjectiveEdit, setShowObjectiveEdit] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [onboarding, history] = await Promise.all([
        loadInterviewState(`${API_URL}/me/onboarding`, accessToken),
        fetch(`${API_URL}/me/reassessment/history`, { headers: { Authorization: `Bearer ${accessToken}` } })
          .then((response) => (response.ok ? response.json() : []))
          .catch(() => []),
      ]);
      setOnboardingCompletedAt(onboarding?.completedAt ?? null);
      setObjective(typeof onboarding?.answers?.objective === 'string' ? onboarding.answers.objective : '');
      setObjectiveStep(onboarding?.currentStep ?? 0);
      setReassessments(Array.isArray(history) ? history.filter((item: any) => item.completedAt) : []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, [accessToken]);

  async function saveObjective(value: string) {
    setSavingObjective(true);
    setObjectiveMessage('');
    try {
      const response = await fetch(`${API_URL}/me/onboarding/answer`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'objective', value, currentStep: objectiveStep }),
      });
      if (!response.ok) throw new Error('save');
      setObjective(value);
      setObjectiveMessage(value === 'Correr ultramaratona' ? 'Informe a distancia da ultramaratona abaixo.' : 'Objetivo atualizado.');
    } catch {
      setObjectiveMessage('Não consegui salvar. Tente novamente.');
    } finally {
      setSavingObjective(false);
    }
  }

  async function saveUltraDistance() {
    const km = Number(ultraKm.trim().replace(',', '.'));
    if (!Number.isFinite(km) || km < 43 || km > 999) {
      setObjectiveMessage('Informe uma distância de 43 a 999 km.');
      return;
    }
    setSavingObjective(true);
    try {
      const response = await fetch(`${API_URL}/me/onboarding/answer`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'ultra_distance_km', value: km, currentStep: objectiveStep }),
      });
      if (!response.ok) throw new Error('save');
      setObjectiveMessage('Objetivo atualizado.');
    } catch {
      setObjectiveMessage('Não consegui salvar. Tente novamente.');
    } finally {
      setSavingObjective(false);
    }
  }

  // No navegador (PWA), Alert.alert do React Native nao tem garantia de aparecer — em varias
  // configuracoes ele simplesmente nao faz nada quando chamado na web, o que fazia esse botao
  // parecer travado (bug real relatado 03/08: "clico e nao acontece nada"). window.confirm e o
  // equivalente nativo do navegador, sempre funciona.
  function correctOnboarding() {
    const message = 'Ao continuar, sua entrevista inicial ficará marcada como pendente até você concluir a correção de novo. Seu treino da semana fica em espera nesse meio-tempo. Deseja continuar?';
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void doCorrectOnboarding();
      return;
    }
    Alert.alert(
      'Corrigir entrevista inicial',
      message,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Continuar', style: 'destructive', onPress: () => void doCorrectOnboarding() },
      ],
    );
  }

  async function doCorrectOnboarding() {
    setBusyId('onboarding');
    setMessage('');
    try {
      const response = await fetch(`${API_URL}/me/onboarding/reopen`, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` } });
      if (!response.ok) throw new Error('reopen');
      onOpenOnboarding();
    } catch {
      setMessage('Não consegui abrir a entrevista inicial para correção.');
    } finally {
      setBusyId(null);
    }
  }

  async function correctReassessment(id: string) {
    setBusyId(id);
    setMessage('');
    try {
      const response = await fetch(`${API_URL}/me/reassessment/${id}/reopen`, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` } });
      if (!response.ok) {
        const data = await response.json().catch(() => ({} as { message?: string }));
        setMessage(typeof data.message === 'string' ? data.message : 'Não consegui abrir essa reavaliação para correção.');
        return;
      }
      onOpenReassessment();
    } catch {
      setMessage('Não consegui abrir essa reavaliação para correção.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>Corrigir respostas anteriores</Text>
      <Text style={styles.titleSmall}>Errou alguma resposta? Corrija aqui</Text>
      <Text style={styles.copyTight}>
        Escolha qual entrevista voce quer corrigir. Ao corrigir, suas respostas dessa entrevista especifica sao substituidas, isso e diferente de fazer uma nova reavaliacao periodica, que fica guardada como um novo registro para acompanhar sua evolucao.
      </Text>

      {loading ? <Text style={styles.statusMessage}>Carregando...</Text> : null}
      {message ? <Text style={styles.statusMessage}>{message}</Text> : null}

      {!loading ? (
        <View style={styles.formSection}>
          <Text style={styles.formSectionTitle}>Entrevista inicial</Text>
          <Text style={styles.reportText}>{onboardingCompletedAt ? `Concluida em ${formatFullDate(new Date(onboardingCompletedAt))}` : 'Ainda nao concluida'}</Text>
          {onboardingCompletedAt ? (
            <>
              <Pressable onPress={() => setShowObjectiveEdit((v) => !v)}>
                <Text style={styles.inputLabel}>Mudar objetivo {showObjectiveEdit ? '▲' : '▼'}</Text>
              </Pressable>
              {showObjectiveEdit ? (
                <>
                  <View style={styles.answerList}>
                    {QUICK_EDIT_OBJECTIVE_OPTIONS.map((item) => (
                      <Pressable
                        key={item.value}
                        style={[styles.answerButton, objective === item.value && styles.answerButtonActive]}
                        onPress={() => saveObjective(item.value)}
                        disabled={savingObjective}
                      >
                        <Text style={[styles.answerButtonText, objective === item.value && styles.answerButtonTextActive]}>{item.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                  {objective.startsWith('Correr ultramaratona') ? (
                    <View style={styles.couponRow}>
                      <TextInput style={[styles.input, styles.couponInput]} value={ultraKm} onChangeText={setUltraKm} placeholder="Distância em km (ex.: 100)" keyboardType="numeric" />
                      <Pressable style={styles.couponButton} onPress={saveUltraDistance} disabled={savingObjective}>
                        <Text style={styles.couponButtonText}>Salvar</Text>
                      </Pressable>
                    </View>
                  ) : null}
                  {objectiveMessage ? <Text style={styles.statusMessage}>{objectiveMessage}</Text> : null}
                </>
              ) : (
                <Text style={styles.formHint}>Objetivo atual: {objective || 'não definido'}</Text>
              )}

              {/* 09/09: correcao por modulo — cada secao da entrevista pode ser corrigida
                  individualmente sem precisar reabrir a entrevista inteira (o que ocultaria
                  o treino ativo). O GuidedInterview filtrado salva via PUT /me/onboarding/answer
                  da mesma forma que durante o onboarding, sem alterar o completedAt. */}
              <Text style={styles.inputLabel}>Corrigir por secao</Text>
              <Text style={styles.formHint}>Toque na secao que quer corrigir. Suas respostas ficam pre-preenchidas, basta atualizar o que mudou.</Text>
              <View style={{ gap: 8, marginTop: 4 }}>
                {INTERVIEW_MODULES_FOR_FIX.map((mod) => (
                  <Pressable key={mod} style={styles.secondaryButton} onPress={() => onOpenModule(mod)}>
                    <Text style={styles.secondaryButtonText}>{mod}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={[styles.formHint, { marginTop: 16 }]}>Precisou corrigir algo que não funciona por secao? Use o botão abaixo para reabrir a entrevista inteira. Atenção: enquanto estiver reaberta, seu treino fica em espera.</Text>
              <Pressable style={[styles.secondaryButton, { marginTop: 4 }]} onPress={correctOnboarding} disabled={busyId === 'onboarding'}>
                <Text style={styles.secondaryButtonText}>{busyId === 'onboarding' ? 'Abrindo...' : 'Reabrir entrevista completa'}</Text>
              </Pressable>
            </>
          ) : null}
        </View>
      ) : null}

      {reassessments.map((item) => (
        <View style={styles.formSection} key={item.id}>
          <Text style={styles.formSectionTitle}>Reavaliacao de {formatFullDate(new Date(item.completedAt))}</Text>
          <Pressable style={styles.secondaryButton} onPress={() => correctReassessment(item.id)} disabled={busyId === item.id}>
            <Text style={styles.secondaryButtonText}>{busyId === item.id ? 'Abrindo...' : 'Corrigir esta reavaliacao'}</Text>
          </Pressable>
        </View>
      ))}

      {!loading && !reassessments.length ? <Text style={styles.copyTight}>Você ainda não concluiu nenhuma reavaliação periodica.</Text> : null}
    </View>
  );
}

const PAIN_REPORT_REGIONS = [
  'Joelho direito', 'Joelho esquerdo', 'Tornozelo direito', 'Tornozelo esquerdo', 'Pe direito', 'Pe esquerdo',
  'Canela direita', 'Canela esquerda', 'Panturrilha direita', 'Panturrilha esquerda', 'Coxa direita', 'Coxa esquerda',
  'Quadril direito', 'Quadril esquerdo', 'Gluteo direito', 'Gluteo esquerdo', 'Lombar/coluna', 'Nao sei responder',
];

const PAIN_ONSET_OPTIONS = [
  option('Comeca e passa durante o treino', 'starts_then_stops'),
  option('Comeca no meio do treino e continua', 'starts_mid'),
  option('Só aparece depois do treino', 'after_only'),
  option('Sinto o tempo todo, treinando ou não', 'all_the_time'),
];

const PAIN_PERSISTENCE_OPTIONS = [
  option('Esta constante, sempre presente', 'permanent'),
  option('Vai e volta (tem dias melhores e piores)', 'oscillating'),
  option('Só acontece em movimentos ou posições especificas', 'specific_movements'),
];

const PAIN_TREND_OPTIONS = [
  option('Vem piorando ao longo dos treinos', 'worsening'),
  option('Esta estável, nem melhor nem pior', 'stable'),
  option('Vem melhorando', 'improving'),
];

const PAIN_DAILY_IMPACT_OPTIONS = [
  option('Sim, atrapalha coisas do meu dia a dia', 'yes'),
  option('Um pouco, mas da pra levar numa boa', 'a_little'),
  option('Não, só sinto quando treino', 'no'),
];

const PAIN_PREVIOUS_STATUS_OPTIONS = [
  option('Não relatei dor antes', 'none_before'),
  option('Uma dor anterior sumiu totalmente', 'resolved'),
  option('Melhorou, mas ainda sinto um pouco', 'improved'),
  option('Continua igual', 'unchanged'),
];

function PainReportScreen({ accessToken, onBack }: { accessToken: string; onBack?: () => void }) {
  const [regions, setRegions] = useState<string[]>([]);
  const [otherLocation, setOtherLocation] = useState('');
  const [intensity, setIntensity] = useState<number | null>(null);
  const [onsetPattern, setOnsetPattern] = useState('');
  const [persistencePattern, setPersistencePattern] = useState('');
  const [worseningTrend, setWorseningTrend] = useState('');
  const [dailyLifeImpact, setDailyLifeImpact] = useState('');
  const [previousPainStatus, setPreviousPainStatus] = useState('');
  const [previousRegionsAvailable, setPreviousRegionsAvailable] = useState<string[]>([]);
  const [resolvedRegions, setResolvedRegions] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState<Array<{ id: string; regions: string[]; intensity: number; createdAt: string }>>([]);

  async function loadContext() {
    try {
      const [previousResponse, historyResponse] = await Promise.all([
        fetch(`${API_URL}/me/pain-reports/previous-regions`, { headers: { Authorization: `Bearer ${accessToken}` } }),
        fetch(`${API_URL}/me/pain-reports`, { headers: { Authorization: `Bearer ${accessToken}` } }),
      ]);
      if (previousResponse.ok) setPreviousRegionsAvailable((await previousResponse.json()) as string[]);
      if (historyResponse.ok) setHistory((await historyResponse.json()) as Array<{ id: string; regions: string[]; intensity: number; createdAt: string }>);
    } catch {
      setMessage('Não consegui carregar seu histórico de dor.');
    }
  }

  useEffect(() => { void loadContext(); }, [accessToken]);

  async function submit() {
    if (!regions.length) { setMessage('Marque ao menos uma regiao, ou "Não sei responder".'); return; }
    if (!intensity) { setMessage('Marque a intensidade da dor.'); return; }
    if (!onsetPattern) { setMessage('Marque quando a dor costuma aparecer.'); return; }
    if (!persistencePattern) { setMessage('Marque como a dor tem se comportado.'); return; }
    if (!worseningTrend) { setMessage('Marque se a dor esta piorando, estável ou melhorando.'); return; }
    if (!dailyLifeImpact) { setMessage('Marque se a dor atrapalha seu dia a dia.'); return; }
    setSaving(true);
    setMessage('');
    try {
      const response = await fetch(`${API_URL}/me/pain-reports`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          regions,
          otherLocation: otherLocation.trim() || undefined,
          intensity,
          onsetPattern,
          persistencePattern,
          worseningTrend,
          dailyLifeImpact,
          previousPainStatus: previousPainStatus || undefined,
          resolvedRegions,
          comment: comment.trim() || undefined,
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({} as { message?: string }));
        setMessage(typeof data.message === 'string' ? data.message : 'Não consegui enviar o relato.');
        return;
      }
      setRegions([]);
      setOtherLocation('');
      setIntensity(null);
      setOnsetPattern('');
      setPersistencePattern('');
      setWorseningTrend('');
      setDailyLifeImpact('');
      setPreviousPainStatus('');
      setResolvedRegions([]);
      setComment('');
      setMessage('Relato enviado. Obrigado por avisar, vamos considerar isso no seu próximo treino.');
      await loadContext();
      if (onBack) setTimeout(onBack, 1500); // volta sozinha ao feedback do treino, que continua preenchido
    } catch {
      setMessage('Não consegui enviar o relato.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.section}>
      {onBack ? (
        <Pressable style={styles.secondaryButton} onPress={onBack} accessibilityRole="button">
          <Text style={styles.secondaryButtonText}>← Voltar ao feedback do treino</Text>
        </Pressable>
      ) : null}
      <Text style={styles.sectionLabel}>Relatar dor</Text>
      <Text style={styles.titleSmall}>Conte para a gente o que você esta sentindo</Text>
      <Text style={styles.copyTight}>Use isto quando tiver uma dor que te preocupe ou incomode mais do que o normal. Para dor leve do dia a dia, o feedback logo após cada treino já e suficiente.</Text>
      <SourcesLink themeIds={['lesoes-ligamentares-joelho']} label="Fontes científicas sobre lesões do joelho" />

      <View style={styles.formSection}>
        <Text style={styles.formSectionTitle}>Onde você sente a dor?</Text>
        <View style={styles.answerList}>
          {PAIN_REPORT_REGIONS.map((region) => {
            const selected = regions.includes(region);
            return (
              <Pressable key={region} style={[styles.answerButton, selected && styles.answerButtonActive]} onPress={() => setRegions(selected ? regions.filter((item) => item !== region) : [...regions, region])}>
                <Text style={[styles.answerButtonText, selected && styles.answerButtonTextActive]}>{region}</Text>
              </Pressable>
            );
          })}
        </View>
        <TextInput style={styles.input} value={otherLocation} onChangeText={setOtherLocation} placeholder="Outro local (opcional)" />
      </View>

      <View style={styles.formSection}>
        <Text style={styles.formSectionTitle}>Intensidade da dor (1 a 10)</Text>
        <View style={styles.scaleGrid}>
          {Array.from({ length: 10 }, (_, i) => i + 1).map((value) => (
            <Pressable key={value} style={[styles.answerButton, styles.scaleButton, intensity === value && styles.answerButtonActive]} onPress={() => setIntensity(value)}>
              <Text style={[styles.answerButtonText, intensity === value && styles.answerButtonTextActive]}>{value}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.formSection}>
        <Text style={styles.formSectionTitle}>Quando a dor costuma aparecer?</Text>
        <View style={styles.answerList}>
          {PAIN_ONSET_OPTIONS.map((item) => (
            <Pressable key={item.value} style={[styles.answerButton, onsetPattern === item.value && styles.answerButtonActive]} onPress={() => setOnsetPattern(item.value)}>
              <Text style={[styles.answerButtonText, onsetPattern === item.value && styles.answerButtonTextActive]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.formSection}>
        <Text style={styles.formSectionTitle}>Como ela tem se comportado?</Text>
        <View style={styles.answerList}>
          {PAIN_PERSISTENCE_OPTIONS.map((item) => (
            <Pressable key={item.value} style={[styles.answerButton, persistencePattern === item.value && styles.answerButtonActive]} onPress={() => setPersistencePattern(item.value)}>
              <Text style={[styles.answerButtonText, persistencePattern === item.value && styles.answerButtonTextActive]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.formSection}>
        <Text style={styles.formSectionTitle}>Ao longo dos últimos treinos, essa dor esta...</Text>
        <View style={styles.answerList}>
          {PAIN_TREND_OPTIONS.map((item) => (
            <Pressable key={item.value} style={[styles.answerButton, worseningTrend === item.value && styles.answerButtonActive]} onPress={() => setWorseningTrend(item.value)}>
              <Text style={[styles.answerButtonText, worseningTrend === item.value && styles.answerButtonTextActive]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.formSection}>
        <Text style={styles.formSectionTitle}>Essa dor atrapalha seu dia a dia, fora do treino?</Text>
        <View style={styles.answerList}>
          {PAIN_DAILY_IMPACT_OPTIONS.map((item) => (
            <Pressable key={item.value} style={[styles.answerButton, dailyLifeImpact === item.value && styles.answerButtonActive]} onPress={() => setDailyLifeImpact(item.value)}>
              <Text style={[styles.answerButtonText, dailyLifeImpact === item.value && styles.answerButtonTextActive]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.formSection}>
        <Text style={styles.formSectionTitle}>Alguma dor que você relatou antes já sumiu ou melhorou?</Text>
        <View style={styles.answerList}>
          {PAIN_PREVIOUS_STATUS_OPTIONS.map((item) => (
            <Pressable key={item.value} style={[styles.answerButton, previousPainStatus === item.value && styles.answerButtonActive]} onPress={() => setPreviousPainStatus(item.value)}>
              <Text style={[styles.answerButtonText, previousPainStatus === item.value && styles.answerButtonTextActive]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
        {(previousPainStatus === 'resolved' || previousPainStatus === 'improved') && previousRegionsAvailable.length ? (
          <View style={styles.answerList}>
            {previousRegionsAvailable.map((region) => {
              const selected = resolvedRegions.includes(region);
              return (
                <Pressable key={region} style={[styles.answerButton, selected && styles.answerButtonActive]} onPress={() => setResolvedRegions(selected ? resolvedRegions.filter((item) => item !== region) : [...resolvedRegions, region])}>
                  <Text style={[styles.answerButtonText, selected && styles.answerButtonTextActive]}>{region}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>

      <View style={styles.formSection}>
        <Text style={styles.formSectionTitle}>Comentario (opcional)</Text>
        <TextInput style={styles.input} value={comment} onChangeText={setComment} placeholder="Escreva algo mais, se quiser" multiline />
      </View>

      <Pressable style={styles.primaryButton} onPress={submit} disabled={saving}>
        <Text style={styles.primaryButtonText}>{saving ? 'Enviando...' : 'Enviar relato'}</Text>
      </Pressable>
      {message ? <Text style={styles.statusMessage}>{message}</Text> : null}

      {history.length ? (
        <View style={styles.formSection}>
          <Text style={styles.formSectionTitle}>Seus relatos anteriores</Text>
          {history.slice(0, 10).map((item) => (
            <Text key={item.id} style={styles.reportText}>{formatDayMonth(new Date(item.createdAt))} · {item.regions.join(', ') || 'Regiao nao informada'} · intensidade {item.intensity}/10</Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

interface ObservationItem {
  id: string;
  content: string;
  active: boolean;
  createdAt: string;
}

function ObservationsScreen({ accessToken }: { accessToken: string }) {
  const [content, setContent] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [items, setItems] = useState<ObservationItem[]>([]);

  async function loadItems() {
    try {
      const response = await fetch(`${API_URL}/me/observations`, { headers: { Authorization: `Bearer ${accessToken}` } });
      if (response.ok) setItems((await response.json()) as ObservationItem[]);
    } catch {
      setMessage('Não consegui carregar suas observações anteriores.');
    }
  }

  useEffect(() => { void loadItems(); }, [accessToken]);

  async function submit() {
    if (content.trim().length < 3) {
      setMessage('Escreva um pouco mais para deixar claro o que você quer avisar.');
      return;
    }
    setSaving(true);
    setMessage('');
    try {
      const response = await fetch(`${API_URL}/me/observations`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: content.trim() }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({} as { message?: string }));
        setMessage(typeof data.message === 'string' ? data.message : 'Não consegui enviar sua observação.');
        return;
      }
      setContent('');
      setMessage('Observação registrada. Seu treinador foi avisado.');
      await loadItems();
    } catch {
      setMessage('Não consegui enviar sua observação.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>Relatar observação</Text>
      <Text style={styles.titleSmall}>Avise sobre algo que pode afetar seus próximos treinos</Text>
      <Text style={styles.copyTight}>
        Use isto para contar alguma circunstância pessoal que talvez seu treinador e o sistema que monta seus treinos precisem saber, por exemplo, uma viagem chegando, uma mudança de rotina, uma prova na faculdade, ou qualquer coisa parecida que não seja dor (para dor, use a tela "Relatar dor").
      </Text>
      <Text style={styles.copyTight}>
        Isso não é um pedido garantido, é um contexto que será levado em conta quando fizer sentido, na medida do possível, mas não obriga a mudar nada. Escreva com clareza: diga o que vai acontecer, quando e o que isso pode significar para o seu treino. Não precisa se justificar, só avisar.
      </Text>
      <Text style={styles.copyTight}>
        Exemplo bom: "Vou viajar do dia 10 ao dia 17, provavelmente sem lugar para correr." Exemplo vago (evite): "Semana que vem vai ser corrida."
      </Text>

      <View style={styles.formSection}>
        <Text style={styles.formSectionTitle}>Sua observação</Text>
        <TextInput
          style={[styles.input, styles.multilineInput]}
          value={content}
          onChangeText={setContent}
          placeholder="Escreva aqui o que quer avisar..."
          multiline
        />
      </View>

      <Pressable style={styles.primaryButton} onPress={submit} disabled={saving}>
        <Text style={styles.primaryButtonText}>{saving ? 'Enviando...' : 'Enviar observação'}</Text>
      </Pressable>
      {message ? <Text style={styles.statusMessage}>{message}</Text> : null}

      {items.length ? (
        <View style={styles.formSection}>
          <Text style={styles.formSectionTitle}>Suas observações registradas</Text>
          {items.map((item) => (
            <Text key={item.id} style={styles.reportText}>
              {formatDayMonth(new Date(item.createdAt))} · {item.content}{!item.active ? ' (arquivada)' : ''}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

// ── Ciclo Menstrual (calendário longitudinal) ───────────────────────────────────────────────────
// 25/09/2026 — evolução do acompanhamento menstrual: calendário mensal de verdade, nunca mais um
// campo de texto AAAA-MM-DD. Observado (registrado pela aluna) e estimado (previsão calculada pelo
// backend) são visualmente distintos — nunca a mesma aparência (seção 4/15 do pedido). Nenhum
// cálculo aqui: tudo já vem pronto de GET /menstrual-cycle/overview (mesma Camada Matemática usada
// pela Training Intelligence).

interface CycleSummary {
  id: string;
  startDate: string;
  endDate: string | null;
  cycleDurationDays: number | null;
  periodDurationDays: number | null;
  crampsLevel: number | null;
  energyLevel: number | null;
  moodLevel: number | null;
  flowIntensity: string | null;
}
interface CycleOverviewResponse {
  cycles: CycleSummary[];
  currentDayOfCycle: number | null;
  isCurrentlyMenstruating: boolean | null;
  cycleLengthStats: { n: number; median: number | null; mad: number | null; habitualLower: number | null; habitualUpper: number | null; isPartialWindow: boolean } | null;
  periodLengthStats: { n: number; median: number | null; mad: number | null; isPartialWindow: boolean } | null;
  predictedNextPeriod: { windowStart: string; windowEnd: string; basedOnCycles: number } | null;
  maturity: 'none' | 'low' | 'moderate' | 'established';
  reliabilityCaveats: string[];
}
interface DailyLog {
  id: string;
  date: string;
  crampsLevel: number | null;
  energyLevel: number | null;
  moodLevel: number | null;
  flowIntensity: string | null;
  symptoms?: string[] | null;
  notes?: string | null;
}

const WEEKDAY_LABELS = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'];
const MONTH_LABELS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const FLOW_OPTIONS = [{ value: 'leve', label: 'Leve' }, { value: 'moderado', label: 'Moderado' }, { value: 'intenso', label: 'Intenso' }];

function isoDateLocal(d: Date): string {
  const y = d.getFullYear(); const m = String(d.getMonth() + 1).padStart(2, '0'); const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
function addDaysLocal(d: Date, n: number): Date { const r = new Date(d); r.setDate(r.getDate() + n); return r; }
function buildMonthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1);
  const firstWeekday = (first.getDay() + 6) % 7; // 0 = segunda
  const gridStart = addDaysLocal(first, -firstWeekday);
  return Array.from({ length: 42 }, (_, i) => addDaysLocal(gridStart, i));
}
/**
 * OBSERVADO ≠ ESTIMADO ≠ INCERTO — nunca a mesma aparência (item 1 do pedido de 26/09). Deriva do
 * histórico já calculado, sem inventar dias. A janela estimada em si já é mais larga quanto mais
 * irregular o histórico (calculado no backend); aqui só decidimos a APARÊNCIA: com poucos ciclos
 * (maturity='moderate', a única maturidade em que existe previsão mas com pouca base — 'low' nunca
 * chega a ter predictedNextPeriod) o mesmo estado visual sinaliza "menos confiável", nunca disfarçado
 * de estimativa firme.
 */
function classifyDay(dateStr: string, overview: CycleOverviewResponse): 'observed' | 'predicted' | 'predicted_uncertain' | 'none' {
  const lastCycle = overview.cycles[overview.cycles.length - 1];
  const todayStr = isoDateLocal(new Date());
  for (const c of overview.cycles) {
    if (c.endDate) {
      if (dateStr >= c.startDate && dateStr <= c.endDate) return 'observed';
    } else if (c.id === lastCycle?.id && overview.isCurrentlyMenstruating) {
      if (dateStr >= c.startDate && dateStr <= todayStr) return 'observed';
    } else if (dateStr === c.startDate) {
      return 'observed';
    }
  }
  if (overview.predictedNextPeriod && dateStr >= overview.predictedNextPeriod.windowStart && dateStr <= overview.predictedNextPeriod.windowEnd) {
    return overview.maturity === 'established' ? 'predicted' : 'predicted_uncertain';
  }
  return 'none';
}
function dateLabelLong(dateStr: string): string {
  return new Date(dateStr + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' });
}
function dateLabelShort(dateStr: string): string {
  return new Date(dateStr + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

function MonthCalendar({ overview, onDayPress }: { overview: CycleOverviewResponse; onDayPress: (dateStr: string) => void }) {
  const [cursor, setCursor] = useState(() => { const n = new Date(); return { year: n.getFullYear(), month: n.getMonth() }; });
  const grid = buildMonthGrid(cursor.year, cursor.month);
  const todayStr = isoDateLocal(new Date());

  return (
    <View style={mcStyles.card}>
      <View style={mcStyles.header}>
        <Pressable onPress={() => setCursor((c) => (c.month === 0 ? { year: c.year - 1, month: 11 } : { year: c.year, month: c.month - 1 }))} style={mcStyles.navButton} hitSlop={8}>
          <Ionicons name="chevron-back" size={20} color={PRColors.mineral} />
        </Pressable>
        <Text style={mcStyles.title}>{MONTH_LABELS[cursor.month]} {cursor.year}</Text>
        <Pressable onPress={() => setCursor((c) => (c.month === 11 ? { year: c.year + 1, month: 0 } : { year: c.year, month: c.month + 1 }))} style={mcStyles.navButton} hitSlop={8}>
          <Ionicons name="chevron-forward" size={20} color={PRColors.mineral} />
        </Pressable>
      </View>
      <View style={mcStyles.weekdayRow}>
        {WEEKDAY_LABELS.map((w) => <Text key={w} style={mcStyles.weekdayLabel}>{w}</Text>)}
      </View>
      <View style={mcStyles.grid}>
        {grid.map((d, i) => {
          const dateStr = isoDateLocal(d);
          const inMonth = d.getMonth() === cursor.month;
          const state = classifyDay(dateStr, overview);
          const isToday = dateStr === todayStr;
          return (
            <Pressable key={i} onPress={() => onDayPress(dateStr)} style={mcStyles.dayCell}>
              <View style={[
                mcStyles.dayCircle,
                state === 'observed' && mcStyles.dayObserved,
                state === 'predicted' && mcStyles.dayPredicted,
                state === 'predicted_uncertain' && mcStyles.dayPredictedUncertain,
                isToday && mcStyles.dayToday,
              ]}>
                <Text style={[mcStyles.dayNumber, !inMonth && mcStyles.dayNumberOutside, state === 'observed' && mcStyles.dayNumberObserved]}>{d.getDate()}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={mcStyles.legendRow}>
        <View style={mcStyles.legendItem}><View style={[mcStyles.legendDot, mcStyles.dayObserved]} /><Text style={mcStyles.legendText}>Registrado</Text></View>
        <View style={mcStyles.legendItem}><View style={[mcStyles.legendDot, mcStyles.dayPredicted]} /><Text style={mcStyles.legendText}>Estimado</Text></View>
        <View style={mcStyles.legendItem}><View style={[mcStyles.legendDot, mcStyles.dayPredictedUncertain]} /><Text style={mcStyles.legendText}>Pouco confiável</Text></View>
      </View>
      {overview.maturity === 'moderate' && (
        <Text style={mcStyles.maturityHint}>Ainda poucos ciclos registrados, a previsão vai ficar mais precisa conforme você registrar mais.</Text>
      )}
    </View>
  );
}

function SymptomPicker({ label, hint, value, onChange }: { label: string; hint: string; value: number | null; onChange: (n: number | null) => void }) {
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={styles.copyTight}>{label}</Text>
      <Text style={[styles.copyTight, { fontSize: 10, color: '#94a3b8' }]}>{hint}</Text>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
        {[1, 2, 3, 4, 5].map((n) => {
          const isActive = value === n;
          const color = SCALE_GRADIENT[n - 1];
          return (
            <Pressable key={n} style={[styles.scalePickerOption, { borderColor: color, backgroundColor: isActive ? color : '#EDE9E0', width: 34, height: 34 }]} onPress={() => onChange(value === n ? null : n)}>
              <Text style={[styles.scalePickerOptionText, { color: isActive ? '#FFFFFF' : PRColors.graphite }]}>{n}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Bottom sheet do dia — texto e ações mudam conforme o dia já tem registro, está em sangramento em curso, ou é uma data futura (estimada ou não). Seção 7 do pedido. */
function DaySheet({ dateStr, overview, dailyLogs, accessToken, onClose, onChanged }: {
  dateStr: string; overview: CycleOverviewResponse; dailyLogs: DailyLog[]; accessToken: string; onClose: () => void; onChanged: () => void;
}) {
  const todayStr = isoDateLocal(new Date());
  const isFuture = dateStr > todayStr;
  const cycleStartingHere = overview.cycles.find((c) => c.startDate === dateStr) ?? null;
  const lastCycle = overview.cycles[overview.cycles.length - 1] ?? null;
  const isOngoingBleedDay = !cycleStartingHere && !!lastCycle && !lastCycle.endDate && dateStr > lastCycle.startDate && dateStr <= todayStr && !!overview.isCurrentlyMenstruating;
  const existingDailyLog = dailyLogs.find((l) => l.date.slice(0, 10) === dateStr) ?? null;

  const [cramps, setCramps] = useState<number | null>(existingDailyLog?.crampsLevel ?? cycleStartingHere?.crampsLevel ?? null);
  const [energy, setEnergy] = useState<number | null>(existingDailyLog?.energyLevel ?? cycleStartingHere?.energyLevel ?? null);
  const [mood, setMood] = useState<number | null>(existingDailyLog?.moodLevel ?? cycleStartingHere?.moodLevel ?? null);
  const [flow, setFlow] = useState<string | null>(existingDailyLog?.flowIntensity ?? cycleStartingHere?.flowIntensity ?? null);
  const [symptoms, setSymptoms] = useState<string[]>(Array.isArray(existingDailyLog?.symptoms) ? (existingDailyLog?.symptoms as string[]) : []);
  const [notes, setNotes] = useState<string>(existingDailyLog?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  async function post(path: string, method: 'POST' | 'PATCH', body: unknown): Promise<boolean> {
    setSaving(true); setMessage('');
    try {
      const res = await fetch(`${API_URL}/menstrual-cycle/${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify(body),
      });
      if (!res.ok) { setMessage('Não foi possível salvar.'); return false; }
      onChanged();
      return true;
    } catch { setMessage('Não foi possível salvar.'); return false; }
    finally { setSaving(false); }
  }

  async function markStart() {
    const ok = await post('start', 'POST', { date: dateStr, crampsLevel: cramps ?? undefined, energyLevel: energy ?? undefined, moodLevel: mood ?? undefined, flowIntensity: flow ?? undefined });
    if (ok) onClose();
  }
  async function markEnd() {
    if (!lastCycle) return;
    const ok = await post(`${lastCycle.id}/end`, 'PATCH', { date: dateStr });
    if (ok) onClose();
  }
  async function saveDailyLog() {
    const ok = await post('daily-log', 'POST', { date: dateStr, crampsLevel: cramps ?? undefined, energyLevel: energy ?? undefined, moodLevel: mood ?? undefined, flowIntensity: flow ?? undefined, symptoms, notes: notes.trim() || undefined });
    if (ok) onClose();
  }

  function explainPrediction() {
    Alert.alert(
      'Como calculamos esta previsão',
      overview.predictedNextPeriod
        ? `Baseado em ${overview.predictedNextPeriod.basedOnCycles} ciclo(s) que você já registrou, calculamos o intervalo mais comum entre suas menstruações. A janela mostrada (${dateLabelShort(overview.predictedNextPeriod.windowStart)} a ${dateLabelShort(overview.predictedNextPeriod.windowEnd)}) reflete a variação real do seu histórico, não é uma data fixa, é uma estimativa que fica mais precisa quanto mais ciclos você registrar.`
        : 'Ainda não há histórico suficiente pra estimar.',
      [{ text: 'Entendi' }],
    );
  }

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.appMenuOverlay} onPress={onClose}>
        <Pressable style={[styles.appMenuSheet, { maxHeight: '85%' }]} onPress={(e) => e.stopPropagation()}>
          <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 32, gap: 4 }}>
            <Text style={styles.sectionLabel}>{dateLabelLong(dateStr)}</Text>

            {isFuture ? (
              overview.predictedNextPeriod && dateStr >= overview.predictedNextPeriod.windowStart && dateStr <= overview.predictedNextPeriod.windowEnd ? (
                <View style={{ marginTop: 8 }}>
                  <Text style={styles.copyTight}>Início da próxima menstruação estimado</Text>
                  <Text style={[styles.copyTight, { color: '#94a3b8', marginTop: 4 }]}>
                    Janela estimada: {dateLabelShort(overview.predictedNextPeriod.windowStart)} a {dateLabelShort(overview.predictedNextPeriod.windowEnd)} · baseado em {overview.predictedNextPeriod.basedOnCycles} ciclo(s)
                  </Text>
                  {overview.maturity !== 'established' && (
                    <Text style={[styles.copyTight, { color: '#C97B6E', marginTop: 4, fontSize: 11 }]}>Estimativa ainda pouco confiável, poucos ciclos registrados até agora.</Text>
                  )}
                  <Pressable onPress={explainPrediction} style={{ marginTop: 10 }}>
                    <Text style={[styles.copyTight, { color: PRColors.ocean }]}>ⓘ Entenda esta previsão</Text>
                  </Pressable>
                </View>
              ) : (
                <Text style={[styles.copyTight, { marginTop: 8, color: '#94a3b8' }]}>Sem informação estimada para esta data ainda.</Text>
              )
            ) : (
              <>
                {cycleStartingHere && (
                  <Text style={[styles.copyTight, { marginTop: 4, color: PRColors.success }]}>Menstruação começou neste dia{cycleStartingHere.endDate ? ` · terminou em ${dateLabelShort(cycleStartingHere.endDate)}` : ''}</Text>
                )}
                {isOngoingBleedDay && <Text style={[styles.copyTight, { marginTop: 4, color: PRColors.success }]}>Dentro do período de sangramento em curso</Text>}

                <View style={{ marginTop: 14 }}>
                  <SymptomPicker label="🩸 Cólica" hint="1=sem • 5=intensa" value={cramps} onChange={setCramps} />
                  <SymptomPicker label="⚡ Energia" hint="1=muito baixa • 5=alta" value={energy} onChange={setEnergy} />
                  <SymptomPicker label="😊 Humor" hint="1=instável • 5=estável" value={mood} onChange={setMood} />
                  <Text style={styles.copyTight}>Fluxo</Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 4, marginBottom: 4 }}>
                    {FLOW_OPTIONS.map((opt) => (
                      <Pressable key={opt.value} style={[styles.completionChip, flow === opt.value && styles.completionChipActive]} onPress={() => setFlow(flow === opt.value ? null : opt.value)}>
                        <Text style={[styles.completionChipText, flow === opt.value && styles.completionChipTextActive]}>{opt.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <Text style={[styles.copyTight, { marginTop: 8 }]}>Outros sintomas de hoje</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                    {CYCLE_SYMPTOM_OPTIONS.map((opt) => {
                      const active = symptoms.includes(opt.id);
                      return (
                        <Pressable key={opt.id} style={[styles.completionChip, active && styles.completionChipActive]} onPress={() => setSymptoms(active ? symptoms.filter((item) => item !== opt.id) : [...symptoms, opt.id])}>
                          <Text style={[styles.completionChipText, active && styles.completionChipTextActive]}>{opt.label}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text style={[styles.copyTight, { marginTop: 10 }]}>Quer contar algo específico sobre hoje?</Text>
                  <TextInput style={[styles.input, { minHeight: 70, textAlignVertical: 'top' }]} multiline maxLength={CYCLE_NOTES_MAX_CHARS} value={notes} onChangeText={setNotes} placeholder="Escreva aqui, se quiser (opcional)" />
                </View>

                {!!message && <Text style={styles.statusMessage}>{message}</Text>}

                <View style={{ gap: 10, marginTop: 14 }}>
                  {!cycleStartingHere && (
                    <Pressable style={[styles.primaryButton, saving && styles.disabledButton]} onPress={() => void markStart()} disabled={saving}>
                      <Text style={styles.primaryButtonText}>Menstruação começou neste dia</Text>
                    </Pressable>
                  )}
                  {(isOngoingBleedDay || (cycleStartingHere && !cycleStartingHere.endDate)) && (
                    <Pressable style={[styles.primaryButton, saving && styles.disabledButton]} onPress={() => void markEnd()} disabled={saving}>
                      <Text style={styles.primaryButtonText}>Menstruação terminou neste dia</Text>
                    </Pressable>
                  )}
                  <Pressable style={[styles.secondaryButton, saving && styles.disabledButton]} onPress={() => void saveDailyLog()} disabled={saving}>
                    <Text style={styles.secondaryButtonText}>{saving ? 'Salvando...' : 'Salvar registro do dia'}</Text>
                  </Pressable>
                </View>
              </>
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

interface MenstrualProfileResponse {
  hasActiveCycle: boolean | null;
  usesHormonalContraceptive: boolean | null;
  contraceptiveType: string | null;
  cycleRegularity: string | null;
  diuType: string | null;
  menopauseStatus: string | null;
}

const CONTRACEPTIVE_OPTIONS = [
  { value: null, label: 'Não uso' },
  { value: 'pilula_combinada', label: 'Pílula' },
  { value: 'injecao', label: 'Injeção' },
  { value: 'implante', label: 'Implante' },
  { value: 'diu_hormonal', label: 'DIU hormonal' },
  { value: 'outro', label: 'Outro' },
];
const DIU_OPTIONS = [
  { value: 'none', label: 'Não uso DIU' },
  { value: 'hormonal', label: 'DIU hormonal' },
  { value: 'non_hormonal', label: 'DIU de cobre' },
];
const REGULARITY_OPTIONS = [
  { value: 'regular', label: 'Regular' },
  { value: 'irregular', label: 'Irregular' },
  { value: 'unknown', label: 'Não sei' },
];
const MENOPAUSE_OPTIONS = [
  { value: 'none', label: 'Não se aplica' },
  { value: 'perimenopause', label: 'Perimenopausa' },
  { value: 'menopause', label: 'Menopausa' },
];

/** Uma linha de chips — mesmo padrão visual em toda a tela, pra "progressive disclosure" real (item 3 do pedido de 26/09). */
function ChipRow<T extends string | null>({ label, options, value, onChange }: {
  label: string; options: Array<{ value: T; label: string }>; value: T; onChange: (v: T) => void;
}) {
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={[styles.copyTight, { marginBottom: 4 }]}>{label}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {options.map((opt) => (
          <Pressable key={String(opt.value)} style={[styles.completionChip, value === opt.value && styles.completionChipActive]} onPress={() => onChange(opt.value)}>
            <Text style={[styles.completionChipText, value === opt.value && styles.completionChipTextActive]}>{opt.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/**
 * Seção opcional, recolhida por padrão — item 3 do pedido de 26/09 ("progressive disclosure, não
 * transformar num questionário enorme"). Reaproveita 100% o endpoint /menstrual-cycle/profile que
 * já existia; só faltava esta interface. Uso de hormonal/DIU só revela regularidade quando faz
 * sentido perguntar (ciclo natural), já que sob hormonal o padrão natural não se aplica.
 */
function MenstrualProfileSettings({ accessToken }: { accessToken: string }) {
  const [expanded, setExpanded] = useState(false);
  const [profile, setProfile] = useState<MenstrualProfileResponse | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!expanded || profile) return;
    fetch(`${API_URL}/menstrual-cycle/profile`, { headers: { Authorization: `Bearer ${accessToken}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => setProfile(p ?? {
        hasActiveCycle: null, usesHormonalContraceptive: null, contraceptiveType: null, cycleRegularity: null, diuType: null, menopauseStatus: null,
      }))
      .catch(() => {});
  }, [expanded, accessToken, profile]);

  async function save(patch: Partial<MenstrualProfileResponse>) {
    if (!profile) return;
    const next = { ...profile, ...patch };
    setProfile(next);
    setSaving(true);
    try {
      await fetch(`${API_URL}/menstrual-cycle/profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify(patch),
      });
    } catch { /* silencioso, configuracao complementar, nunca bloqueia o resto da tela */ }
    finally { setSaving(false); }
  }

  return (
    <View style={[styles.coachBox, { marginTop: 16 }]}>
      <Pressable onPress={() => setExpanded((e) => !e)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={styles.titleSmall}>Mais sobre seu ciclo (opcional)</Text>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={PRColors.mineral} />
      </Pressable>
      {expanded && (
        profile ? (
          <View style={{ marginTop: 12 }}>
            <ChipRow label="Regularidade do ciclo" options={REGULARITY_OPTIONS} value={profile.cycleRegularity} onChange={(v) => void save({ cycleRegularity: v })} />
            <ChipRow label="Contraceptivo hormonal" options={CONTRACEPTIVE_OPTIONS} value={profile.contraceptiveType} onChange={(v) => void save({ contraceptiveType: v, usesHormonalContraceptive: v !== null })} />
            <ChipRow label="DIU" options={DIU_OPTIONS} value={profile.diuType ?? 'none'} onChange={(v) => void save({ diuType: v })} />
            <ChipRow label="Fase de vida" options={MENOPAUSE_OPTIONS} value={profile.menopauseStatus ?? 'none'} onChange={(v) => void save({ menopauseStatus: v })} />
            {saving && <Text style={[styles.copyTight, { fontSize: 11, color: '#94a3b8' }]}>Salvando...</Text>}
          </View>
        ) : (
          <ActivityIndicator style={{ marginTop: 12 }} color={PRColors.ocean} />
        )
      )}
    </View>
  );
}

interface MedicationEvent {
  id: string;
  startedAt: string;
  endedAt: string | null;
  status: string;
  originalText: string | null;
}

/**
 * Medicamentos como contexto temporal (item 4 do pedido de 26/09) — reaproveita ContextEvent
 * (type='medication') via /me/context-events/medications. Recolhida por padrão, mesma lógica de
 * progressive disclosure da seção acima. Nunca infere efeito/causalidade aqui — só registra
 * início/fim, a interpretação fica inteiramente com quem lê (treinador/agente, com as devidas
 * regras de privacidade e anti-causalidade já no prompt).
 */
function MedicationsSection({ accessToken }: { accessToken: string }) {
  const [expanded, setExpanded] = useState(false);
  const [medications, setMedications] = useState<MedicationEvent[] | null>(null);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    try {
      const res = await fetch(`${API_URL}/me/context-events/medications`, { headers: { Authorization: `Bearer ${accessToken}` } });
      if (res.ok) setMedications(await res.json() as MedicationEvent[]);
    } catch { /* silencioso */ }
  }

  useEffect(() => { if (expanded && medications === null) void load(); }, [expanded]);

  async function startMedication() {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await fetch(`${API_URL}/me/context-events/medications`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ name: name.trim(), startDate: isoDateLocal(new Date()) }),
      });
      setName('');
      await load();
    } catch { /* silencioso */ }
    finally { setSaving(false); }
  }

  async function endMedication(id: string) {
    setSaving(true);
    try {
      await fetch(`${API_URL}/me/context-events/medications/${id}/end`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ endDate: isoDateLocal(new Date()) }),
      });
      await load();
    } catch { /* silencioso */ }
    finally { setSaving(false); }
  }

  return (
    <View style={[styles.coachBox, { marginTop: 12 }]}>
      <Pressable onPress={() => setExpanded((e) => !e)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={styles.titleSmall}>Medicamentos (opcional)</Text>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={PRColors.mineral} />
      </Pressable>
      {expanded && (
        medications ? (
          <View style={{ marginTop: 12 }}>
            <Text style={[styles.copyTight, { fontSize: 11, color: '#94a3b8', marginBottom: 8 }]}>
              Fica registrado como contexto, nunca usado pra decidir seu treino automaticamente e nunca compartilhado como diagnóstico.
            </Text>
            {medications.filter((m) => m.status === 'ongoing').map((m) => (
              <View key={m.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <Text style={styles.copyTight}>{m.originalText} · desde {dateLabelShort(m.startedAt.slice(0, 10))}</Text>
                <Pressable onPress={() => void endMedication(m.id)} disabled={saving}>
                  <Text style={[styles.copyTight, { color: PRColors.ocean, fontSize: 12 }]}>Marcar fim</Text>
                </Pressable>
              </View>
            ))}
            {medications.filter((m) => m.status === 'ended').slice(0, 5).map((m) => (
              <Text key={m.id} style={[styles.copyTight, { fontSize: 12, color: '#94a3b8', marginBottom: 4 }]}>
                {m.originalText} · {dateLabelShort(m.startedAt.slice(0, 10))} a {m.endedAt ? dateLabelShort(m.endedAt.slice(0, 10)) : ''}
              </Text>
            ))}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Nome do medicamento"
                placeholderTextColor="#94a3b8"
                value={name}
                onChangeText={setName}
              />
              <Pressable style={[styles.secondaryButton, saving && styles.disabledButton]} onPress={() => void startMedication()} disabled={saving || !name.trim()}>
                <Text style={styles.secondaryButtonText}>Adicionar</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <ActivityIndicator style={{ marginTop: 12 }} color={PRColors.ocean} />
        )
      )}
    </View>
  );
}

interface PendingCycleCheck {
  type: 'period_likely_ended' | 'period_expected_overdue';
  cycleId: string;
  suggestedDate: string;
  message: string;
}

/**
 * Banner de confirmação (item 9/10 do pedido de 26/09) — observar -> detectar (backend) -> perguntar
 * (aqui) -> responder -> registrar -> recalcular -> atualizar estado (load() no final). "Ainda não"
 * não grava nada — a pergunta é auto-resolvente (some sozinha quando a condição deixa de existir),
 * então ela simplesmente volta a aparecer depois se continuar valendo, sem estado extra aqui.
 */
function PendingCheckBanner({ pending, accessToken, onResolved, onOpenDay }: {
  pending: PendingCycleCheck; accessToken: string; onResolved: () => void; onOpenDay: (dateStr: string) => void;
}) {
  const [dismissed, setDismissed] = useState(false);
  const [saving, setSaving] = useState(false);
  if (dismissed) return null;

  async function confirmYes() {
    setSaving(true);
    try {
      if (pending.type === 'period_likely_ended') {
        await fetch(`${API_URL}/menstrual-cycle/${pending.cycleId}/end`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
          body: JSON.stringify({ date: pending.suggestedDate }),
        });
      } else {
        await fetch(`${API_URL}/menstrual-cycle/start`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
          body: JSON.stringify({ date: pending.suggestedDate }),
        });
      }
      onResolved();
    } catch { /* silencioso, ela pode corrigir manualmente pelo calendario */ }
    finally { setSaving(false); }
  }

  return (
    <View style={[styles.coachBox, { marginTop: 16, borderColor: PRColors.ocean, borderWidth: 1 }]}>
      <Text style={styles.copyTight}>{pending.message}</Text>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        <Pressable style={[styles.primaryButton, saving && styles.disabledButton, { paddingHorizontal: 16 }]} onPress={() => void confirmYes()} disabled={saving}>
          <Text style={styles.primaryButtonText}>Sim</Text>
        </Pressable>
        <Pressable style={[styles.secondaryButton, { paddingHorizontal: 16 }]} onPress={() => setDismissed(true)} disabled={saving}>
          <Text style={styles.secondaryButtonText}>Ainda não</Text>
        </Pressable>
        <Pressable style={[styles.secondaryButton, { paddingHorizontal: 16 }]} onPress={() => onOpenDay(pending.suggestedDate)} disabled={saving}>
          <Text style={styles.secondaryButtonText}>Atualizar calendário</Text>
        </Pressable>
      </View>
    </View>
  );
}

function MenstrualCycleScreen({ accessToken }: { accessToken: string }) {
  const [overview, setOverview] = useState<CycleOverviewResponse | null>(null);
  const [dailyLogs, setDailyLogs] = useState<DailyLog[]>([]);
  const [pendingCheck, setPendingCheck] = useState<PendingCycleCheck | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  // (10/11/2026) Aceite do ciclo para a IA: o texto e a versao vem do servidor; a aluna aceita (ou retira) aqui.
  const [aiConsent, setAiConsent] = useState<{ text: string; version: string; textHash: string; accepted: boolean; acceptedAt: string | null; needsReconfirmation: boolean } | null>(null);
  const [aiConsentChecked, setAiConsentChecked] = useState(false);
  const [aiConsentBusy, setAiConsentBusy] = useState(false);
  const [aiConsentMessage, setAiConsentMessage] = useState('');

  async function loadAiConsent() {
    try {
      const res = await fetch(`${API_URL}/menstrual-cycle/ai-consent`, { headers: { Authorization: `Bearer ${accessToken}` } });
      if (res.ok) setAiConsent(await res.json());
    } catch { /* o cartao simplesmente nao aparece; o ciclo continua so no calendario */ }
  }

  async function changeAiConsent(accept: boolean) {
    if (!aiConsent || aiConsentBusy) return;
    setAiConsentBusy(true);
    setAiConsentMessage('');
    try {
      const res = await fetch(`${API_URL}/menstrual-cycle/ai-consent${accept ? '' : '/revoke'}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: accept ? JSON.stringify({ version: aiConsent.version, textHash: aiConsent.textHash }) : undefined,
      });
      if (res.ok) {
        setAiConsent(await res.json());
        setAiConsentChecked(false);
        setAiConsentMessage(accept ? 'Autorização registrada.' : 'Autorização retirada. Seus dados de ciclo não vão mais à inteligência artificial.');
      } else {
        const data = await res.json().catch(() => ({}));
        setAiConsentMessage(typeof data?.message === 'string' ? data.message : 'Não consegui registrar agora. Tente de novo.');
        if (accept) void loadAiConsent();
      }
    } catch {
      setAiConsentMessage('Sem conexão com o servidor. Tente de novo.');
    } finally {
      setAiConsentBusy(false);
    }
  }

  async function load() {
    try {
      const [overviewRes, dailyRes, pendingRes] = await Promise.all([
        fetch(`${API_URL}/menstrual-cycle/overview`, { headers: { Authorization: `Bearer ${accessToken}` } }),
        fetch(`${API_URL}/menstrual-cycle/daily-logs`, { headers: { Authorization: `Bearer ${accessToken}` } }),
        fetch(`${API_URL}/menstrual-cycle/pending-check`, { headers: { Authorization: `Bearer ${accessToken}` } }),
      ]);
      if (overviewRes.ok) setOverview(await overviewRes.json() as CycleOverviewResponse);
      if (dailyRes.ok) setDailyLogs(await dailyRes.json() as DailyLog[]);
      if (pendingRes.ok) setPendingCheck(await pendingRes.json() as PendingCycleCheck | null);
    } catch { /* silencioso, dados de contexto, nao criticos */ }
    finally { setLoading(false); }
  }

  useEffect(() => { void load(); void loadAiConsent(); }, [accessToken]);

  const MATURITY_LABELS: Record<string, string> = { none: 'sem dado ainda', low: 'baixa', moderate: 'moderada', established: 'estabelecida' };

  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>Ciclo menstrual</Text>
      <Text style={styles.titleSmall}>Seu calendário de acompanhamento</Text>
      <Text style={styles.copyTight}>
        Toque em qualquer dia pra registrar ou corrigir.
      </Text>
      {/* (10/11/2026) Aceite explicito do uso do ciclo pela IA (decisao de Elton de 01/11). Sem aceite vigente o servidor NAO envia o ciclo a IA; o calendario funciona igual. */}
      {aiConsent ? (
        <View style={[styles.coachBox, { marginTop: 8 }]}>
          <Text style={styles.copyTight}>{aiConsent.text}</Text>
          {aiConsent.accepted ? (
            <>
              <Text style={[styles.copyTight, { marginTop: 8, fontWeight: '700' }]}>
                ✓ Você autorizou{aiConsent.acceptedAt ? ` em ${new Date(aiConsent.acceptedAt).toLocaleDateString('pt-BR')}` : ''}.
              </Text>
              <Pressable style={[styles.secondaryButton, { marginTop: 8 }, aiConsentBusy && { opacity: 0.6 }]} disabled={aiConsentBusy} onPress={() => void changeAiConsent(false)} accessibilityRole="button">
                <Text style={styles.secondaryButtonText}>Retirar autorização</Text>
              </Pressable>
            </>
          ) : (
            <>
              {aiConsent.needsReconfirmation ? (
                <Text style={[styles.copyTight, { marginTop: 8, color: '#A35C00' }]}>O texto desta autorização mudou. Leia e aceite de novo para seus dados de ciclo voltarem a ser usados pela inteligência artificial.</Text>
              ) : (
                <Text style={[styles.copyTight, { marginTop: 8 }]}>Enquanto você não aceitar, seus dados de ciclo ficam só no seu calendário e não são usados pela inteligência artificial.</Text>
              )}
              <Pressable style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }} onPress={() => setAiConsentChecked((value) => !value)} accessibilityRole="checkbox" accessibilityState={{ checked: aiConsentChecked }}>
                <Switch value={aiConsentChecked} onValueChange={setAiConsentChecked} />
                <Text style={[styles.copyTight, { flex: 1, marginLeft: 8 }]}>Li e autorizo o uso dos meus dados de ciclo pela inteligência artificial.</Text>
              </Pressable>
              <Pressable style={[styles.primaryButton, { marginTop: 8 }, (!aiConsentChecked || aiConsentBusy) && { opacity: 0.5 }]} disabled={!aiConsentChecked || aiConsentBusy} onPress={() => void changeAiConsent(true)} accessibilityRole="button">
                <Text style={styles.primaryButtonText}>Aceitar</Text>
              </Pressable>
            </>
          )}
          {aiConsentMessage ? <Text style={[styles.copyTight, { marginTop: 8 }]}>{aiConsentMessage}</Text> : null}
        </View>
      ) : null}

      {pendingCheck && (
        <PendingCheckBanner
          pending={pendingCheck}
          accessToken={accessToken}
          onResolved={() => void load()}
          onOpenDay={(dateStr) => setSelectedDate(dateStr)}
        />
      )}

      {loading ? (
        <ActivityIndicator style={{ marginTop: 24 }} color={PRColors.ocean} />
      ) : overview ? (
        <>
          {overview.cycles.length > 0 && (
            <View style={[styles.coachBox, { marginTop: 16 }]}>
              {overview.currentDayOfCycle != null && (
                <Text style={styles.reportText}>Dia {overview.currentDayOfCycle + 1} do ciclo{overview.isCurrentlyMenstruating ? ' · menstruando' : ''}</Text>
              )}
              {overview.predictedNextPeriod && (
                <Text style={[styles.copyTight, { marginTop: 4 }]}>
                  Próxima menstruação estimada entre {dateLabelShort(overview.predictedNextPeriod.windowStart)} e {dateLabelShort(overview.predictedNextPeriod.windowEnd)}
                </Text>
              )}
              <Text style={[styles.copyTight, { fontSize: 11, color: '#94a3b8', marginTop: 4 }]}>Maturidade da estimativa: {MATURITY_LABELS[overview.maturity]}</Text>
              {overview.reliabilityCaveats.map((c, i) => (
                <Text key={i} style={[styles.copyTight, { fontSize: 12, color: '#A35C00', marginTop: 4 }]}>⚠️ {c}</Text>
              ))}
            </View>
          )}

          <View style={{ marginTop: 16 }}>
            <MonthCalendar overview={overview} onDayPress={setSelectedDate} />
          </View>

          {overview.cycles.length === 0 && (
            <View style={[styles.coachBox, { marginTop: 16 }]}>
              <Text style={styles.copyTight}>Nenhum ciclo registrado ainda. Toque num dia no calendário pra começar.</Text>
            </View>
          )}

          <CycleReportSection accessToken={accessToken} apiUrl={API_URL} />
          <MenstrualProfileSettings accessToken={accessToken} />
          <MedicationsSection accessToken={accessToken} />
        </>
      ) : null}

      {selectedDate && overview && (
        <DaySheet
          dateStr={selectedDate}
          overview={overview}
          dailyLogs={dailyLogs}
          accessToken={accessToken}
          onClose={() => setSelectedDate(null)}
          onChanged={() => void load()}
        />
      )}
    </View>
  );
}

const mcStyles = StyleSheet.create({
  card: { backgroundColor: '#ffffff', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#EDE9E0' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  navButton: { padding: 6 },
  title: { fontSize: 15, fontWeight: '800', color: PRColors.mineral },
  weekdayRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  weekdayLabel: { flex: 1, textAlign: 'center', fontSize: 10, fontWeight: '700', color: '#94a3b8' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 3 },
  dayCircle: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  dayObserved: { backgroundColor: PRColors.danger },
  dayPredicted: { backgroundColor: '#F4C7C0' },
  // Mesma família de cor do "Estimado", mas sem preenchimento sólido (só contorno tracejado-like via
  // borda fina) — sinaliza visualmente "isto é uma estimativa MENOS confiável", nunca a mesma
  // aparência de uma previsão com base sólida (item 1 do pedido de 26/09).
  dayPredictedUncertain: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: '#F4C7C0' },
  dayToday: { borderWidth: 2, borderColor: PRColors.ocean },
  dayNumber: { fontSize: 13, color: PRColors.graphite, fontWeight: '600' },
  dayNumberOutside: { color: '#D9D6CC' },
  dayNumberObserved: { color: '#ffffff' },
  legendRow: { flexDirection: 'row', gap: 16, marginTop: 12, justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 11, color: '#94a3b8' },
  maturityHint: { fontSize: 11, color: '#94a3b8', textAlign: 'center', marginTop: 8, fontStyle: 'italic' },
});

function StravaSync({ accessToken }: { accessToken: string }) {
  const [connection, setConnection] = useState<StravaConnectionStatus | null>(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  async function loadStatus() {
    try {
      const response = await fetch(`${API_URL}/strava/status`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (response.ok) setConnection((await response.json()) as StravaConnectionStatus);
    } catch {
      setMessage('Não consegui consultar a conexão agora.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadStatus();
    const timer = setInterval(() => void loadStatus(), 5000);
    return () => clearInterval(timer);
  }, [accessToken]);

  async function connectStrava() {
    if (connecting) return;
    setConnecting(true);
    setMessage('');
    try {
      const response = await fetch(`${API_URL}/strava/connect-url`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) {
        setMessage('Não consegui iniciar a autorização do Strava.');
        return;
      }
      const data = (await response.json()) as { url: string };
      navigateTopLevel(data.url);
    } catch {
      setMessage('Não consegui abrir a autorização do Strava.');
    } finally {
      setConnecting(false);
    }
  }

  async function verifyNow() {
    setMessage('Verificando atividades...');
    try {
      const response = await fetch(`${API_URL}/strava/sync`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) {
        setMessage('A conta ainda não esta conectada.');
        return;
      }
      await loadStatus();
      setMessage('Verificação concluída. A sincronização automatica continua ativa.');
    } catch {
      setMessage('Não consegui verificar agora. Tente novamente mais tarde.');
    }
  }

  // Desconectar (05/10/2026): para a coleta na hora E apaga os dados do Strava guardados no Panzeri Run.
  async function runDisconnect() {
    setDisconnecting(true);
    setMessage('');
    try {
      const response = await fetch(`${API_URL}/strava/disconnect`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) {
        setMessage('Não consegui desconectar o Strava agora. Tente novamente.');
        return;
      }
      setMessage('Strava desconectado. Nenhuma nova atividade será recebida e os dados do Strava foram apagados do Panzeri Run.');
    } catch {
      setMessage('Não consegui desconectar agora. Verifique sua internet e tente novamente.');
    } finally {
      setDisconnecting(false);
      void loadStatus();
    }
  }

  function disconnectStrava() {
    if (disconnecting) return;
    const title = 'Desconectar o Strava?';
    const text = 'O Panzeri Run deixa de receber suas atividades do Strava e apaga agora os dados do Strava que guardou. Seus treinos e feedbacks registrados no Panzeri Run não são afetados.';
    if (Platform.OS === 'web') {
      if (window.confirm(`${title}\n\n${text}`)) void runDisconnect();
      return;
    }
    Alert.alert(title, text, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Desconectar e apagar', style: 'destructive', onPress: () => { void runDisconnect(); } },
    ]);
  }

  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>Integração</Text>
      <Text style={styles.titleSmall}>Sincronizar com Strava</Text>
      <Text style={styles.formHint}>Autorize uma vez. Depois, os treinos enviados pelo seu relogio ao Strava aparecem aqui para você, automaticamente.</Text>

      <View style={styles.formSection}>
        <View style={styles.reportRow}>
          <Text style={styles.reportTitle}>{loading ? 'Consultando conexao...' : connection?.connected ? 'Strava conectado' : 'Strava nao conectado'}</Text>
          <Text style={styles.reportText}>
            {connection?.connected
              ? connection.automaticSync
                ? 'Sincronizacao automatica ativa. Voce nao precisa apertar nenhum botao depois dos treinos.'
                : 'Conta conectada. A ativacao da sincronizacao automatica esta sendo concluida.'
              : 'Conecte sua conta para ver aqui as atividades que seu relogio envia ao Strava.'}
          </Text>
        </View>

        {connection?.lastActivityAt ? (
          <View style={styles.reportRow}>
            <Text style={styles.reportTitle}>Última atividade recebida</Text>
            <Text style={styles.reportText}>{connection.lastActivityName ?? 'Atividade do Strava'} - {formatConnectionDate(connection.lastActivityAt)}</Text>
          </View>
        ) : null}

        {!connection?.connected ? (
          <>
            <View style={styles.reportRow}>
              <Text style={styles.reportTitle}>O que você autoriza</Text>
              <Text style={styles.reportText}>Leitura das suas atividades no Strava, inclusive as privadas ("Somente voce"). Nada e publicado nem alterado no seu Strava.</Text>
              <Text style={styles.reportText}>Como usamos: os dados do Strava aparecem somente para você, neste app. Eles não são mostrados ao treinador, não são enviados a inteligência artificial e ficam guardados por até 7 dias.</Text>
              <Text style={styles.reportText}>Como retirar a autorizacao: toque em "Desconectar" aqui (os dados sao apagados) ou, no Strava, em Configuracoes &gt; Meus aplicativos.</Text>
            </View>
            {/* Botao OFICIAL Connect with Strava, sem alteracao (ver src/stravaBrand.ts). Inicia o OAuth existente. */}
            <Pressable accessibilityRole="button" accessibilityLabel="Connect with Strava" disabled={connecting} onPress={connectStrava} style={connecting ? styles.disabledButton : undefined}>
              <Image source={STRAVA_CONNECT_BUTTON} resizeMode="contain" style={{ height: STRAVA_BUTTON_HEIGHT, width: STRAVA_BUTTON_WIDTH }} />
            </Pressable>
          </>
        ) : (
          <>
            <Pressable style={styles.secondaryOutlineButton} onPress={verifyNow}>
              <Text style={styles.secondaryOutlineButtonText}>Verificar agora</Text>
              <Ionicons name="refresh" size={18} color={PRColors.ocean} />
            </Pressable>
            <Pressable
              style={[styles.secondaryOutlineButton, { borderColor: '#b91c1c' }, disconnecting && styles.disabledButton]}
              disabled={disconnecting}
              onPress={disconnectStrava}
            >
              <Text style={[styles.secondaryOutlineButtonText, { color: '#b91c1c' }]}>{disconnecting ? 'Desconectando...' : 'Desconectar Strava e apagar dados'}</Text>
              <Ionicons name="unlink" size={18} color="#b91c1c" />
            </Pressable>
          </>
        )}
        {STRAVA_COMPATIBLE_LOGO ? (
          <Image source={STRAVA_COMPATIBLE_LOGO} resizeMode="contain" style={{ height: 24, width: 160, marginTop: 8 }} />
        ) : null}
        {message ? <Text style={styles.statusMessage}>{message}</Text> : null}
      </View>
    </View>
  );
}

function formatConnectionDate(value: string) {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
}

// Interface minima para o primeiro teste real da integracao Polar: so conectar e mostrar o
// estado. Sem botao de sincronizar/verificar agora (o POST /polar/sync existe no backend mas
// nao e exposto aqui ainda — fora do escopo desta tarefa). O /polar/callback e uma pagina HTML
// publica fora da navegacao do app, entao a unica forma de saber se a autorizacao deu certo
// depois do aluno voltar e consultar o /polar/status.
// variant (05/10/2026): 'profile' = tela de Perfil (comportamento original); 'status' e 'manage' sao as duas
// metades usadas pela area Privacidade e dados — mesmo componente, mesmos endpoints, sem regra duplicada.
function PolarConnect({ accessToken, variant = 'profile' }: { accessToken: string; variant?: 'profile' | 'status' | 'manage' }) {
  const [connection, setConnection] = useState<PolarConnectionStatus | null>(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [syncResult, setSyncResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function loadStatus() {
    try {
      const response = await fetch(`${API_URL}/polar/status`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (response.ok) setConnection((await response.json()) as PolarConnectionStatus);
    } catch {
      setMessage('Não consegui consultar a conexão agora.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadStatus();
    // Verifica de novo ao voltar pro app depois da autorizacao (callback acontece fora da
    // navegacao do app, no navegador/webview do sistema) — mesmo intervalo usado pelo Strava.
    const timer = setInterval(() => void loadStatus(), 5000);
    return () => clearInterval(timer);
  }, [accessToken]);

  async function connectPolar() {
    if (connecting) return;
    setConnecting(true);
    setMessage('');
    try {
      const response = await fetch(`${API_URL}/polar/connect-url`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) {
        setMessage('Não consegui iniciar a autorização da Polar.');
        return;
      }
      const data = (await response.json()) as { url: string };
      navigateTopLevel(data.url);
    } catch {
      setMessage('Não consegui abrir a autorização da Polar.');
    } finally {
      setConnecting(false);
    }
  }

  // Interface minima para a primeira sincronizacao real (01/10/2026): so chama o POST
  // /polar/sync ja implementado e mostra o retorno exato na tela — nao decide nada, nao
  // interpreta o resultado, so exibe. Mesma autenticacao normal do usuario logado (accessToken),
  // nenhum JWT manual.
  async function syncNow() {
    if (syncing) return;
    setSyncing(true);
    setSyncResult(null);
    try {
      const response = await fetch(`${API_URL}/polar/sync`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      let body: unknown = null;
      try { body = await response.json(); } catch { /* resposta sem corpo JSON */ }
      if (response.ok) {
        const data = body as { status?: string; imported?: number; resumedTransaction?: boolean } | null;
        if (data?.status === 'in_progress') {
          setSyncResult({ ok: true, text: 'Já existe uma sincronização em andamento. Aguarde alguns instantes e tente de novo.' });
          return;
        }
        const imported = data?.imported ?? 0;
        const detail = data?.status === 'no_new_data' ? ' (nenhum exercicio novo pendente na Polar)' : data?.resumedTransaction ? ' (retomando sincronizacao anterior)' : '';
        setSyncResult({ ok: true, text: `Sincronizacao concluida: ${imported} exercicio(s) importado(s)${detail}.` });
      } else {
        const data = body as { message?: string | string[] } | null;
        const apiMessage = Array.isArray(data?.message) ? data.message.join(' ') : data?.message;
        setSyncResult({ ok: false, text: apiMessage || `A sincronizacao falhou (status ${response.status}).` });
      }
    } catch {
      setSyncResult({ ok: false, text: 'Não consegui sincronizar agora. Verifique sua internet e tente novamente.' });
    } finally {
      setSyncing(false);
      void loadStatus();
    }
  }

  // Desconectar (04/10/2026): para novas sincronizacoes e revoga o acesso; NAO apaga o historico ja
  // importado. O texto da confirmacao deixa isso explicito (window.confirm na web/PWA, Alert no nativo).
  async function runDisconnect() {
    setDisconnecting(true);
    setSyncResult(null);
    try {
      const response = await fetch(`${API_URL}/polar/disconnect`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) {
        setSyncResult({ ok: false, text: 'Não consegui desconectar a Polar agora. Tente novamente.' });
        return;
      }
      setSyncResult({ ok: true, text: 'Polar desconectada. Nenhuma nova sincronização será feita; o histórico já importado foi mantido.' });
    } catch {
      setSyncResult({ ok: false, text: 'Não consegui desconectar agora. Verifique sua internet e tente novamente.' });
    } finally {
      setDisconnecting(false);
      void loadStatus();
    }
  }

  function disconnectPolar() {
    if (disconnecting) return;
    const title = 'Desconectar a Polar?';
    const message = 'Desconectar interrompe novas sincronizações, mas não apaga automaticamente o histórico já importado.';
    if (Platform.OS === 'web') {
      if (window.confirm(`${title}\n\n${message}`)) void runDisconnect();
      return;
    }
    Alert.alert(title, message, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Desconectar', style: 'destructive', onPress: () => { void runDisconnect(); } },
    ]);
  }

  // Excluir dados importados da Polar (05/10/2026): acao SEPARADA de desconectar. Exige conexao desconectada
  // (a API recusa com 409 senao) e confirmacao explicita.
  async function runDeleteData() {
    setDeleting(true);
    setSyncResult(null);
    try {
      const response = await fetch(`${API_URL}/polar/data`, { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } });
      let body: { activities?: number; preservedMaterialized?: unknown[]; message?: string | string[] } | null = null;
      try { body = await response.json(); } catch { /* sem corpo */ }
      if (!response.ok) {
        const apiMessage = Array.isArray(body?.message) ? body?.message.join(' ') : body?.message;
        setSyncResult({ ok: false, text: apiMessage || 'Nao consegui excluir os dados agora. Tente novamente.' });
        return;
      }
      const kept = body?.preservedMaterialized?.length ?? 0;
      setSyncResult({
        ok: true,
        text: `Dados importados da Polar excluidos (${body?.activities ?? 0} atividade(s)).${kept > 0 ? ` ${kept} treino(s) com informacoes que voce mesmo registrou foram mantidos, sem os valores que vieram da Polar.` : ''}`,
      });
    } catch {
      setSyncResult({ ok: false, text: 'Não consegui excluir agora. Verifique sua internet e tente novamente.' });
    } finally {
      setDeleting(false);
    }
  }

  function deletePolarData() {
    if (deleting || connection?.connected) return;
    const title = 'Excluir dados importados da Polar?';
    const message = 'Serão removidos os dados que vieram exclusivamente da Polar (atividades, amostras e séries). Informações que você mesmo registrou no Panzeri Run, como esforço percebido, dor e observações, podem ser preservadas, sem os valores da Polar. Esta ação não pode ser desfeita.';
    if (Platform.OS === 'web') {
      if (window.confirm(`${title}\n\n${message}`)) void runDeleteData();
      return;
    }
    Alert.alert(title, message, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir dados', style: 'destructive', onPress: () => { void runDeleteData(); } },
    ]);
  }

  return (
    <View style={variant === 'profile' ? styles.section : { gap: 8 }}>
      {variant === 'profile' ? (
        <>
          <Text style={styles.sectionLabel}>Integração</Text>
          <Text style={styles.titleSmall}>Conectar Polar</Text>
          <Text style={styles.formHint}>Autorize sua conta Polar para o Panzeri Run comecar a receber seus treinos. As atividades recebidas sao usadas no seu acompanhamento; veja os detalhes em Privacidade e dados.</Text>
        </>
      ) : null}

      <View style={styles.formSection}>
        <View style={styles.reportRow}>
          <Text style={styles.reportTitle}>{loading ? 'Consultando conexao...' : connection?.connected ? 'Polar conectado' : 'Polar nao conectado'}</Text>
          {connection?.connected && connection.connectedAt ? (
            <Text style={styles.reportText}>Conectado em {formatConnectionDate(connection.connectedAt)}</Text>
          ) : null}
        </View>

        {variant === 'manage' ? (
          <>
            <Text style={styles.reportTitle}>Desconectar a Polar</Text>
            <Text style={styles.formHint}>Interrompe novas sincronizações e retira a autorização. Não apaga o histórico já importado.</Text>
            {connection?.connected ? (
              <Pressable style={[styles.secondaryOutlineButton, disconnecting && styles.disabledButton]} disabled={disconnecting} onPress={disconnectPolar}>
                <Text style={styles.secondaryOutlineButtonText}>{disconnecting ? 'Desconectando...' : 'Desconectar Polar'}</Text>
                <Ionicons name="unlink" size={18} color={PRColors.ocean} />
              </Pressable>
            ) : (
              <Text style={styles.reportText}>A Polar não está conectada.</Text>
            )}
            <View style={{ height: 1, backgroundColor: '#DBDFE6', marginVertical: 8 }} />
            <Text style={styles.reportTitle}>Excluir dados importados da Polar</Text>
            <Text style={styles.formHint}>Ação diferente de desconectar. Remove os dados que vieram exclusivamente da Polar; informações que você mesmo registrou podem ser preservadas. Para excluir, desconecte primeiro.</Text>
            <Pressable
              style={[styles.secondaryOutlineButton, { borderColor: '#b91c1c' }, (deleting || connection?.connected) && styles.disabledButton]}
              disabled={deleting || Boolean(connection?.connected)}
              onPress={deletePolarData}
            >
              <Text style={[styles.secondaryOutlineButtonText, { color: '#b91c1c' }]}>{deleting ? 'Excluindo...' : 'Excluir dados importados'}</Text>
              <Ionicons name="trash-outline" size={18} color="#b91c1c" />
            </Pressable>
          </>
        ) : !connection?.connected ? (
          <Pressable style={[styles.primaryButton, connecting && styles.disabledButton]} disabled={connecting} onPress={connectPolar}>
            <Text style={styles.primaryButtonText}>{connecting ? 'Abrindo autorizacao...' : 'Conectar Polar'}</Text>
            <Ionicons name="link" size={18} color={PRColors.mineral} />
          </Pressable>
        ) : variant === 'status' ? null : (
          <>
            <Pressable style={[styles.secondaryOutlineButton, syncing && styles.disabledButton]} disabled={syncing} onPress={syncNow}>
              <Text style={styles.secondaryOutlineButtonText}>{syncing ? 'Sincronizando...' : 'Sincronizar agora'}</Text>
              <Ionicons name="sync" size={18} color={PRColors.ocean} />
            </Pressable>
            <Pressable style={[styles.secondaryOutlineButton, disconnecting && styles.disabledButton]} disabled={disconnecting} onPress={disconnectPolar}>
              <Text style={styles.secondaryOutlineButtonText}>{disconnecting ? 'Desconectando...' : 'Desconectar Polar'}</Text>
              <Ionicons name="unlink" size={18} color={PRColors.ocean} />
            </Pressable>
          </>
        )}
        {message ? <Text style={styles.statusMessage}>{message}</Text> : null}
        {syncResult ? (
          <Text style={[styles.statusMessage, syncResult.ok ? null : { color: '#b91c1c' }]}>{syncResult.text}</Text>
        ) : null}
      </View>
    </View>
  );
}

interface LegalSummary {
  version: string;
  updatedLabel: string;
  contact: string;
  sections: Array<{ id: string; title: string; paragraphs: string[] }>;
}

// Conteudo de "Dispositivos e integracoes" — usado por Privacidade e dados (Polar so' status) e pela tela do menu (Polar completo).
// Nao duplica logica: cada integracao continua sendo o seu proprio componente.
function DevicesIntegrationsPanel({ accessToken, onOpenStrava, polarVariant }: { accessToken: string; onOpenStrava: () => void; polarVariant: 'profile' | 'status' }) {
  return (
    <>
      <PolarConnect accessToken={accessToken} variant={polarVariant} />
      {/* Strava escondido das alunas (19/11/2026, ordem de Elton): sem entrada nesta lista. */}
      {/* Apple Saude (28/10/2026): sincronizacao simples; so' aparece no app nativo iOS. A antiga tela tecnica (AppleHealthProofCard) nao e' mais exibida ao aluno. */}
      <AppleHealthSyncCard accessToken={accessToken} apiUrl={API_URL} />
    </>
  );
}

// Wahoo (08/10/2026): conectar, sincronizar atividades, desconectar e (em Privacidade e dados) excluir os dados importados.
// Le atividades gravadas por dispositivos/apps da Wahoo; ainda NAO envia treinos.
interface WahooConnectionStatus {
  connected: boolean;
  connectedAt: string | null;
  lastSyncCompletedAt: string | null;
  needsReauthorization: boolean;
}

function WahooConnect({ accessToken, variant = 'screen' }: { accessToken: string; variant?: 'screen' | 'manage' }) {
  const [connection, setConnection] = useState<WahooConnectionStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [available, setAvailable] = useState(variant === 'screen');
  const [connecting, setConnecting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  // 15/12/2026: Atlas e percurso GPS pedidos na tela da conexao (desmarcados); a escolha e' registrada quando a conexao fica ativa.
  const [wantedChoices, setWantedChoices] = useState<Record<string, boolean>>({});
  const legacyDoc = useLegacyDocument('wahoo', API_URL, accessToken);

  async function loadStatus() {
    try {
      const response = await fetch(`${API_URL}/wahoo/status`, { headers: { Authorization: `Bearer ${accessToken}` } });
      if (response.ok) {
        const status = (await response.json()) as WahooConnectionStatus;
        setConnection(status);
        if (status.connected && variant === 'screen' && (await grantPendingLegacyChoices('wahoo', API_URL, accessToken)) > 0) setMessage({ ok: true, text: 'Conta conectada e autorização registrada. Você pode mudar em Dispositivos e integrações.' });
      }
    } catch {
      setMessage({ ok: false, text: 'Não consegui consultar a conexão agora.' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadStatus();
    // O callback acontece fora da navegacao do app; ao voltar, o status e verificado de novo (mesmo intervalo da Polar/Strava).
    const timer = setInterval(() => void loadStatus(), 5000);
    return () => clearInterval(timer);
  }, [accessToken]);

  // Em Privacidade e dados o bloco so aparece para quem a Wahoo esta disponivel (ou ja conectou): o catalogo do servidor decide.
  useEffect(() => {
    if (variant !== 'manage') return;
    let alive = true;
    fetch(`${API_URL}/me/integrations`, { headers: { Authorization: `Bearer ${accessToken}` } })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error('status'))))
      .then((data: { providers: Array<{ id: string; availability: string }> }) => {
        if (alive) setAvailable(data.providers.some((item) => item.id === 'wahoo' && item.availability !== 'unavailable'));
      })
      .catch(() => { if (alive) setAvailable(false); });
    return () => { alive = false; };
  }, [accessToken, variant]);

  async function connectWahoo() {
    if (connecting) return;
    setConnecting(true);
    setMessage(null);
    try {
      const response = await fetch(`${API_URL}/wahoo/connect-url`, { headers: { Authorization: `Bearer ${accessToken}` } });
      if (!response.ok) {
        setMessage({ ok: false, text: 'Não consegui iniciar a autorização da Wahoo.' });
        return;
      }
      const data = (await response.json()) as { url: string };
      await saveWantedLegacyChoices('wahoo', wantedChoices);
      navigateTopLevel(data.url);
    } catch {
      setMessage({ ok: false, text: 'Não consegui abrir a autorização da Wahoo.' });
    } finally {
      setConnecting(false);
    }
  }

  async function syncNow() {
    if (syncing) return;
    setSyncing(true);
    setMessage(null);
    try {
      const response = await fetch(`${API_URL}/wahoo/sync`, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` } });
      let body: { status?: string; imported?: number; message?: string | string[] } | null = null;
      try { body = await response.json(); } catch { /* sem corpo */ }
      if (!response.ok) {
        const apiMessage = Array.isArray(body?.message) ? body?.message.join(' ') : body?.message;
        setMessage({ ok: false, text: apiMessage || 'A sincronizacao falhou. Tente novamente em instantes.' });
      } else if (body?.status === 'reauthorization_required') {
        setMessage({ ok: false, text: 'Para importar suas atividades, desconecte e conecte a Wahoo de novo para autorizar a leitura.' });
      } else if (body?.status === 'rate_limited') {
        setMessage({ ok: false, text: 'A Wahoo limitou as consultas agora. Tente de novo em alguns minutos.' });
      } else if (body?.status === 'in_progress') {
        setMessage({ ok: true, text: 'Já existe uma sincronização em andamento. Aguarde alguns instantes.' });
      } else {
        const imported = body?.imported ?? 0;
        setMessage({ ok: true, text: imported > 0 ? `Sincronizacao concluida: ${imported} atividade(s) importada(s).` : 'Sincronizacao concluida: nenhuma atividade nova.' });
      }
    } catch {
      setMessage({ ok: false, text: 'Não consegui sincronizar agora. Verifique sua internet e tente novamente.' });
    } finally {
      setSyncing(false);
      void loadStatus();
    }
  }

  async function runDisconnect() {
    setDisconnecting(true);
    setMessage(null);
    try {
      const response = await fetch(`${API_URL}/wahoo/disconnect`, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` } });
      if (!response.ok) {
        setMessage({ ok: false, text: 'Não consegui desconectar a Wahoo agora. Tente novamente.' });
        return;
      }
      setMessage({ ok: true, text: 'Wahoo desconectada. Nenhuma nova atividade será importada; o histórico já importado foi mantido.' });
    } catch {
      setMessage({ ok: false, text: 'Não consegui desconectar agora. Verifique sua internet e tente novamente.' });
    } finally {
      setDisconnecting(false);
      void loadStatus();
    }
  }

  function confirmThen(title: string, text: string, action: () => void) {
    if (Platform.OS === 'web') {
      if (window.confirm(`${title}\n\n${text}`)) action();
      return;
    }
    Alert.alert(title, text, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Confirmar', style: 'destructive', onPress: action },
    ]);
  }

  function disconnectWahoo() {
    if (disconnecting) return;
    confirmThen('Desconectar a Wahoo?', 'Desconectar interrompe a importacao de novas atividades e revoga a autorizacao na Wahoo, mas nao apaga automaticamente o historico ja importado.', () => { void runDisconnect(); });
  }

  async function runDeleteData() {
    setDeleting(true);
    setMessage(null);
    try {
      const response = await fetch(`${API_URL}/wahoo/data`, { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } });
      let body: { activities?: number; preservedMaterialized?: unknown[]; message?: string | string[] } | null = null;
      try { body = await response.json(); } catch { /* sem corpo */ }
      if (!response.ok) {
        const apiMessage = Array.isArray(body?.message) ? body?.message.join(' ') : body?.message;
        setMessage({ ok: false, text: apiMessage || 'Nao consegui excluir os dados agora. Tente novamente.' });
        return;
      }
      const kept = body?.preservedMaterialized?.length ?? 0;
      setMessage({
        ok: true,
        text: `Dados importados da Wahoo excluidos (${body?.activities ?? 0} atividade(s)).${kept > 0 ? ` ${kept} treino(s) com informacoes que voce mesmo registrou foram mantidos, sem os valores da Wahoo.` : ''}`,
      });
    } catch {
      setMessage({ ok: false, text: 'Não consegui excluir agora. Verifique sua internet e tente novamente.' });
    } finally {
      setDeleting(false);
    }
  }

  function deleteWahooData() {
    if (deleting || connection?.connected) return;
    confirmThen(
      'Excluir dados importados da Wahoo?',
      'Serão removidos os dados que vieram exclusivamente da Wahoo (atividades e resumos). Informações que você mesmo registrou no Panzeri Run, como esforço percebido, dor e observações, podem ser preservadas, sem os valores da Wahoo. Esta ação não pode ser desfeita.',
      () => { void runDeleteData(); },
    );
  }

  if (!available) return null;

  if (variant === 'manage') {
    return (
      <View style={styles.formSection}>
        <Text style={styles.reportTitle}>Wahoo</Text>
        <Text style={styles.reportText}>{loading ? 'Consultando conexao...' : connection?.connected ? 'Wahoo conectada' : 'Wahoo nao conectada'}</Text>
        {connection?.connected ? (
          <Pressable style={[styles.secondaryOutlineButton, disconnecting && styles.disabledButton]} disabled={disconnecting} onPress={disconnectWahoo}>
            <Text style={styles.secondaryOutlineButtonText}>{disconnecting ? 'Desconectando...' : 'Desconectar Wahoo'}</Text>
            <Ionicons name="unlink" size={18} color={PRColors.ocean} />
          </Pressable>
        ) : null}
        <Text style={styles.formHint}>Excluir os dados importados é uma ação diferente de desconectar. Para excluir, desconecte primeiro.</Text>
        <Pressable
          style={[styles.secondaryOutlineButton, { borderColor: '#b91c1c' }, (deleting || connection?.connected) && styles.disabledButton]}
          disabled={deleting || Boolean(connection?.connected)}
          onPress={deleteWahooData}
        >
          <Text style={[styles.secondaryOutlineButtonText, { color: '#b91c1c' }]}>{deleting ? 'Excluindo...' : 'Excluir dados importados da Wahoo'}</Text>
          <Ionicons name="trash-outline" size={18} color="#b91c1c" />
        </Pressable>
        {message ? <Text style={[styles.statusMessage, message.ok ? null : { color: '#b91c1c' }]}>{message.text}</Text> : null}
      </View>
    );
  }

  return (
    <View style={styles.formSection}>
      <Text style={styles.reportTitle}>{loading ? 'Consultando conexao...' : connection?.connected ? 'Wahoo conectada' : 'Wahoo nao conectada'}</Text>
      {connection?.connected && connection.connectedAt ? (
        <Text style={styles.reportText}>Conectada em {formatConnectionDate(connection.connectedAt)}</Text>
      ) : null}
      {connection?.connected && connection.lastSyncCompletedAt ? (
        <Text style={styles.reportText}>Ultima sincronizacao em {formatConnectionDate(connection.lastSyncCompletedAt)}</Text>
      ) : null}
      <Text style={styles.formHint}>A conexão importa as atividades gravadas em dispositivos e aplicativos Wahoo. Atividades de outros aplicativos que apenas sincronizam com a Wahoo não são compartilhadas por ela. O envio de treinos para a Wahoo ainda não está disponível.</Text>
      <Text style={styles.formHint}>Recurso novo: a importação ainda está em validação com atividades reais. Se algo não aparecer ou der erro, avise o treinador.</Text>
      {connection?.connected && connection.needsReauthorization ? (
        <Text style={[styles.statusMessage, { color: '#b45309' }]}>Sua conexão foi feita antes da importação de atividades. Desconecte e conecte a Wahoo de novo para autorizar a leitura.</Text>
      ) : null}
      {!connection?.connected ? <ConnectionConsentChoices doc={legacyDoc} wanted={wantedChoices} onChange={setWantedChoices} /> : null}
      {!connection?.connected ? (
        <Pressable style={[styles.primaryButton, connecting && styles.disabledButton]} disabled={connecting} onPress={connectWahoo}>
          <Text style={styles.primaryButtonText}>{connecting ? 'Abrindo autorizacao...' : 'Conectar Wahoo'}</Text>
          <Ionicons name="link" size={18} color={PRColors.mineral} />
        </Pressable>
      ) : (
        <>
          {!connection.needsReauthorization ? (
            <Pressable style={[styles.secondaryOutlineButton, syncing && styles.disabledButton]} disabled={syncing} onPress={syncNow}>
              <Text style={styles.secondaryOutlineButtonText}>{syncing ? 'Sincronizando...' : 'Sincronizar agora'}</Text>
              <Ionicons name="sync" size={18} color={PRColors.ocean} />
            </Pressable>
          ) : null}
          <Pressable style={[styles.secondaryOutlineButton, disconnecting && styles.disabledButton]} disabled={disconnecting} onPress={disconnectWahoo}>
            <Text style={styles.secondaryOutlineButtonText}>{disconnecting ? 'Desconectando...' : 'Desconectar Wahoo'}</Text>
            <Ionicons name="unlink" size={18} color={PRColors.ocean} />
          </Pressable>
        </>
      )}
      {message ? <Text style={[styles.statusMessage, message.ok ? null : { color: '#b91c1c' }]}>{message.text}</Text> : null}
    </View>
  );
}

// Registro central: qual conteudo ja existente abre para cada id do catalogo (GET /me/integrations).
// Fabricante sem entrada aqui (Samsung, Garmin, COROS) so mostra o texto de indisponibilidade do catalogo.
function DevicesIntegrationsScreen({ accessToken, initialProviderId, onOpenProblemReport }: { accessToken: string; initialProviderId?: string; onOpenProblemReport?: () => void }) {
  const screens: IntegrationScreens = {
    // Polar/Wahoo ja' conectadas: o pedido do Atlas aparece logo abaixo (so' para quem esta conectada); sem resposta, nada muda.
    // 01/11/2026: Polar = UM cartao so' (saude + Atlas, um "Salvar"); o cartao separado do Atlas so' continua para a Wahoo.
    polar: () => (<><PolarConnect accessToken={accessToken} variant="profile" /><PolarHealthConsentCard apiUrl={API_URL} accessToken={accessToken} /></>),
    strava: () => <StravaSync accessToken={accessToken} />,
    wahoo: () => (<><WahooConnect accessToken={accessToken} /><LegacyAtlasConsentCard provider="wahoo" apiUrl={API_URL} accessToken={accessToken} /><LegacyAtlasConsentCard provider="wahoo" purpose="route_gps" apiUrl={API_URL} accessToken={accessToken} /></>),
    // Apple Saude: sincronizacao simples (so aparece no app nativo iOS; o proprio card se autolimita).
    // 06/11/2026: o envio de treinos ao relogio (autorizacao + "Sincronizar envio de treinos ao relogio") vive AQUI, e nao mais no card de cada treino.
    apple_watch: () => (<><AppleWatchWorkoutsCard accessToken={accessToken} apiUrl={API_URL} /><AppleHealthSyncCard accessToken={accessToken} apiUrl={API_URL} /></>),
    health_connect: () => <HealthConnectCard accessToken={accessToken} apiUrl={API_URL} />,
    // Samsung / Galaxy Watch: os dados chegam pelo Health Connect, entao o cartao abre a MESMA tela (22/10/2026).
    // 17/11/2026: aviso de funcionalidade nova + autorizacoes + pareamento do relogio Wear OS, liberados para todas as alunas, acima do Health Connect (que fica de fora no PWA: so' funciona no app Android e mostrava 'Disponivel somente no app Android' sob o pareamento do relogio).
    samsung: () => (<><WearOsNotice onOpenProblemReport={onOpenProblemReport} /><WearOsConsentCard accessToken={accessToken} apiUrl={API_URL} /><WearOsPairingCard accessToken={accessToken} apiUrl={API_URL} />{Platform.OS === 'web' ? null : <HealthConnectCard accessToken={accessToken} apiUrl={API_URL} />}</>),
    // Zepp/Amazfit (consentimento 2.0): conexao, autorizacoes separadas (importar, historico, enviar treinos, Atlas) e Privacidade e permissoes.
    zepp: () => <ZeppIntegration accessToken={accessToken} apiUrl={API_URL} privacyUrl={LEGAL_PRIVACY_URL} termsUrl={LEGAL_TERMS_URL} />,
    // COROS (30/10/2026): conexao pelo COROS MCP, autorizacoes separadas (importar, historico, enviar treinos, Atlas) e Privacidade e permissoes. Mesmo padrao da Zepp.
    coros: () => <CorosIntegration accessToken={accessToken} apiUrl={API_URL} privacyUrl={LEGAL_PRIVACY_URL} termsUrl={LEGAL_TERMS_URL} />,
    // Garmin (08/11/2026): conexao oficial (Garmin Connect Developer Program), autorizacoes separadas (importar, enviar treinos, Atlas) e Privacidade e permissoes. Mesmo padrao da COROS; sem GPS.
    garmin: () => <GarminIntegration accessToken={accessToken} apiUrl={API_URL} privacyUrl={LEGAL_PRIVACY_URL} termsUrl={LEGAL_TERMS_URL} />,
  };
  return (
    <View style={styles.section}>
      {!initialProviderId ? <FileImportCard accessToken={accessToken} apiUrl={API_URL} /> : null}
      <IntegrationsHub accessToken={accessToken} apiUrl={API_URL} screens={screens} initialProviderId={initialProviderId} fallback={[{ id: 'polar', name: 'Polar' }]} />
    </View>
  );
}

// Privacidade e dados (05/10/2026): camada de transparencia e controle. NAO substitui Politica, Termos nem
// consentimento. O texto vem de GET /legal/summary (mesma fonte canonica dos documentos publicos); as acoes
// reutilizam PolarConnect (status/desconectar/excluir) e a aba do Strava.
function PrivacyDataScreen({ accessToken, onOpenStrava, onOpenBilling, onAccountDeleted }: { accessToken: string; onOpenStrava: () => void; onOpenBilling: () => void; onAccountDeleted: () => void }) {
  const [summary, setSummary] = useState<LegalSummary | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch(`${API_URL}/legal/summary`)
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error('status'))))
      .then((data: LegalSummary) => { if (alive) setSummary(data); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);

  const section = (id: string) => summary?.sections.find((item) => item.id === id);
  const renderText = (id: string) => (section(id)?.paragraphs ?? []).map((paragraph, index) => (
    <Text key={`${id}-${index}`} style={styles.formHint}>{paragraph.startsWith('- ') ? `• ${paragraph.slice(2)}` : paragraph}</Text>
  ));
  const block = (id: string, title: string, children?: React.ReactNode) => (
    <View style={styles.section}>
      <Text style={styles.titleSmall}>{title}</Text>
      {summary ? renderText(id) : failed ? null : <ActivityIndicator />}
      {children}
    </View>
  );

  return (
    <View style={{ gap: 16 }}>
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Transparência</Text>
        <Text style={styles.titleSmall}>Privacidade e dados</Text>
        <Text style={styles.formHint}>Aqui você vê, em resumo, como seus dados são usados e controla as integrações. Os documentos completos são a Política de Privacidade e os Termos de Uso.</Text>
        {failed ? <Text style={styles.statusMessage}>Não foi possível carregar os textos agora. Os controles abaixo continuam funcionando e os documentos completos estão nos links.</Text> : null}
      </View>

      {block('dados', 'Seus dados')}

      {block('integracoes', 'Dispositivos e integrações', (
        <DevicesIntegrationsPanel accessToken={accessToken} onOpenStrava={onOpenStrava} polarVariant="status" />
      ))}

      {block('ia', 'Inteligência Artificial')}

      {block('gerenciar', 'Gerenciar dados da integração', (
        <>
          <PolarConnect accessToken={accessToken} variant="manage" />
          <WahooConnect accessToken={accessToken} variant="manage" />
          <ZeppIntegration accessToken={accessToken} apiUrl={API_URL} variant="manage" privacyUrl={LEGAL_PRIVACY_URL} termsUrl={LEGAL_TERMS_URL} />
          <CorosIntegration accessToken={accessToken} apiUrl={API_URL} variant="manage" privacyUrl={LEGAL_PRIVACY_URL} termsUrl={LEGAL_TERMS_URL} />
          <GarminIntegration accessToken={accessToken} apiUrl={API_URL} variant="manage" privacyUrl={LEGAL_PRIVACY_URL} termsUrl={LEGAL_TERMS_URL} />
        </>
      ))}

      <View style={styles.section}>
        <Text style={styles.titleSmall}>Privacidade e Termos</Text>
        <Text style={styles.termsText}>
          <Text style={styles.termsLink} onPress={() => Linking.openURL(LEGAL_PRIVACY_URL)}>Política de Privacidade</Text>
          {'  ·  '}
          <Text style={styles.termsLink} onPress={() => Linking.openURL(LEGAL_TERMS_URL)}>Termos de Uso</Text>
        </Text>
        {summary ? <Text style={styles.formHint}>Versão de {summary.updatedLabel}.</Text> : null}
      </View>

      {block('terceiros', 'Terceiros e processamento')}

      {block('solicitacoes', 'Solicitações sobre meus dados')}

      <ExportDataSection accessToken={accessToken} apiUrl={API_URL} />
      <DeleteAccountSection accessToken={accessToken} apiUrl={API_URL} onOpenBilling={onOpenBilling} onDeleted={onAccountDeleted} />
    </View>
  );
}

function Anamnese({
  accessToken,
  userEmail,
  userName,
  savedMe,
  onSavedMeChange,
  onNameChange,
  onOpenRoutine,
}: {
  accessToken: string;
  userEmail: string;
  userName: string;
  savedMe: MeResponse | null;
  onSavedMeChange: (me: MeResponse | null) => void;
  onNameChange: (name: string) => void;
  onOpenRoutine: () => void;
}) {
  const [name, setName] = useState(userName);
  const [birthDate, setBirthDate] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [sleep, setSleep] = useState('6_7');
  const [stress, setStress] = useState('moderado');
  const [anxiety, setAnxiety] = useState('nao');
  const [healthProblems, setHealthProblems] = useState('');
  const [medications, setMedications] = useState('');
  const [injuries, setInjuries] = useState('Sem lesao impeditiva informada.');
  const [preferredModalities, setPreferredModalities] = useState<string[]>(['Corrida']);
  const [otherModalities, setOtherModalities] = useState<string[]>([]);
  const [trainingLocations, setTrainingLocations] = useState<string[]>(['Corrida na rua']);
  const [mainGoal, setMainGoal] = useState('');
  const [status, setStatus] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  useEffect(() => {
    if (!savedMe) {
      return;
    }

    setName(savedMe.name ?? userName);
    setBirthDate(savedMe.birthDate ? formatDateFromApi(savedMe.birthDate) : '');
    setHeightCm(savedMe.heightCm ? String(savedMe.heightCm) : '');
    setWeightKg(savedMe.weightKg ? String(savedMe.weightKg).replace('.', ',') : '');
    setSleep(savedMe.healthProfile?.averageSleep ?? '6_7');
    setStress(savedMe.healthProfile?.stressLevel ?? 'moderado');
    setAnxiety(savedMe.healthProfile?.anxietyLevel ?? 'nao');
    setHealthProblems(savedMe.healthProfile?.healthProblems ?? '');
    setMedications(savedMe.healthProfile?.medications ?? '');
    setInjuries(savedMe.healthProfile?.previousInjuries ?? 'Sem lesao impeditiva informada.');
    setPreferredModalities(savedMe.preferences?.preferredModalities?.length ? savedMe.preferences.preferredModalities : ['Corrida']);
    setOtherModalities(savedMe.preferences?.otherModalities ?? []);
    setTrainingLocations(savedMe.preferences?.trainingLocations?.length ? savedMe.preferences.trainingLocations : ['Corrida na rua']);
    setMainGoal(canonicalGoal(savedMe.preferences?.mainGoal));
  }, [savedMe, userName]);

  async function saveProfile() {
    const cleanName = name.trim();
    const cleanEmail = (savedMe?.email ?? userEmail).trim().toLowerCase();
    const apiBirthDate = parseBrazilianDate(birthDate);
    const parsedHeight = Number(heightCm);
    const parsedWeight = Number(weightKg.replace(',', '.'));

    setStatus('');

    if (!accessToken) {
      setStatus('Entre novamente na conta para salvar o perfil.');
      return;
    }

    if (!cleanName || !cleanEmail || !apiBirthDate || !Number.isFinite(parsedHeight) || !Number.isFinite(parsedWeight)) {
      setStatus('Preencha nome, nascimento em dia/mês/ano, altura e peso.');
      return;
    }

    if (parsedHeight < 100 || parsedHeight > 230) {
      setStatus('Informe uma altura entre 100 e 230 cm.');
      return;
    }

    if (parsedWeight < 30 || parsedWeight > 250) {
      setStatus('Informe um peso entre 30 e 250 kg.');
      return;
    }

    setIsSaving(true);
    try {
      const headers = {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      };

      const response = await fetch(`${API_URL}/me/anamnese`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          profile: {
            name: cleanName,
            email: cleanEmail,
            birthDate: apiBirthDate,
            sex: savedMe?.sex ?? 'prefiro_nao_informar', // 24/10: preserva o sexo salvo (antes fixo, escondia o ciclo menstrual)
            heightCm: Math.round(parsedHeight),
            weightKg: parsedWeight,
          },
          health: {
            averageSleep: sleep,
            stressLevel: stress,
            anxietyLevel: anxiety,
            previousInjuries: injuries,
            healthProblems,
            medications,
          },
          preferences: {
            preferredModalities,
            otherModalities,
            trainingLocations,
            mainGoal,
            experienceLevel: 'iniciante_intermediario',
          },
        }),
      });

      if (response.status === 404) {
        const legacySaved = await saveAnamneseWithLegacyApi({
          headers,
          profile: {
            name: cleanName,
            email: cleanEmail,
            birthDate: apiBirthDate,
            sex: savedMe?.sex ?? 'prefiro_nao_informar', // 24/10: preserva o sexo salvo (antes fixo, escondia o ciclo menstrual)
            heightCm: Math.round(parsedHeight),
            weightKg: parsedWeight,
          },
          health: {
            averageSleep: sleep,
            stressLevel: stress,
            anxietyLevel: anxiety,
            previousInjuries: injuries,
            healthProblems,
            medications,
          },
          preferences: {
            preferredModalities,
            otherModalities,
            trainingLocations,
            mainGoal,
            experienceLevel: 'iniciante_intermediario',
          },
        });

        if (!legacySaved.ok) {
          setStatus(legacySaved.status === 401 ? 'Sua sessao expirou. Saia e entre novamente.' : `Nao consegui salvar: ${legacySaved.message}`);
          return;
        }

        onNameChange(cleanName);
        onSavedMeChange(await loadSavedMe(accessToken));
        setStatus('Seus dados foram atualizados com sucesso.');
        return;
      }

      if (!response.ok) {
        const apiMessage = await readApiError(response);
        setStatus(response.status === 401 ? 'Sua sessao expirou. Saia e entre novamente.' : `Nao consegui salvar: ${apiMessage}`);
        return;
      }

      onNameChange(cleanName);
      const savedResponse = (await response.json()) as MeResponse & { routineChanged?: boolean };
      onSavedMeChange(savedResponse);
      setStatus('Seus dados foram atualizados com sucesso.');
    } catch {
      setStatus('Não consegui conectar agora. Verifique sua internet e tente novamente.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>Anamnese</Text>
      <Text style={styles.titleSmall}>Suas informações</Text>
      {/* BLOCO 3 (04/10/2026): nome/nascimento sairam deste formulario — agora sao editados em
          "Conta" (PUT /me/profile). Continuam sendo enviados aqui (via savedMe, sem edicao), pois
          PUT /me/anamnese exige profile.name/birthDate/sex no mesmo payload (DTO existente, nao
          alterado), nunca sao reescritos por este formulario. */}

      <View style={styles.formGrid}>
        <TextInput
          style={styles.input}
          value={heightCm}
          onChangeText={(value) => setHeightCm(value.replace(/[^0-9]/g, ''))}
          keyboardType="numeric"
          placeholder="Altura em cm"
        />
        <TextInput
          style={styles.input}
          value={weightKg}
          onChangeText={(value) => setWeightKg(value.replace(/[^0-9,.]/g, ''))}
          keyboardType="numeric"
          placeholder="Peso em kg"
        />
      </View>

      <View style={styles.formSection}>
        <Text style={styles.formSectionTitle}>Saúde e segurança</Text>
        <Text style={styles.formHint}>Sono medio</Text>
        <OptionGroup
          options={[
            { label: 'Menos de 5h', value: 'menos_5' },
            { label: '5 a 6h', value: '5_6' },
            { label: '6 a 7h', value: '6_7' },
            { label: '7 a 8h', value: '7_8' },
            { label: 'Mais de 8h', value: 'mais_8' },
          ]}
          selected={[sleep]}
          onToggle={(value) => setSleep(value)}
        />

        <Text style={styles.formHint}>Nivel de estresse</Text>
        <OptionGroup
          options={[
            { label: 'Baixo', value: 'baixo' },
            { label: 'Moderado', value: 'moderado' },
            { label: 'Alto', value: 'alto' },
            { label: 'Muito alto', value: 'muito_alto' },
          ]}
          selected={[stress]}
          onToggle={(value) => setStress(value)}
        />

        <Text style={styles.formHint}>Ansiedade</Text>
        <OptionGroup
          options={[
            { label: 'Não', value: 'nao' },
            { label: 'Leve', value: 'leve' },
            { label: 'Moderada', value: 'moderada' },
            { label: 'Alta', value: 'alta' },
          ]}
          selected={[anxiety]}
          onToggle={(value) => setAnxiety(value)}
        />

        <TextInput
          style={[styles.input, styles.multilineInput]}
          value={injuries}
          onChangeText={setInjuries}
          multiline
          placeholder="Lesões, cirurgias ou limitações"
        />
        <TextInput
          style={[styles.input, styles.multilineInput]}
          value={healthProblems}
          onChangeText={setHealthProblems}
          multiline
          placeholder="Problemas de saúde relevantes"
        />
        <TextInput
          style={styles.input}
          value={medications}
          onChangeText={setMedications}
          placeholder="Medicamentos em uso"
        />
      </View>

      <View style={styles.formSection}>
        <Text style={styles.formSectionTitle}>Objetivo</Text>
        <OptionGroup options={toOptions(goalOptions)} selected={[mainGoal]} onToggle={setMainGoal} />
      </View>

      <View style={styles.formSection}>
        <Text style={styles.formSectionTitle}>Modalidades preferidas</Text>
        <OptionGroup options={toOptions(modalityOptions)} selected={preferredModalities} onToggle={(value) => toggleSelection(preferredModalities, value, setPreferredModalities)} />
      </View>

      <View style={styles.formSection}>
        <Text style={styles.formSectionTitle}>Outras modalidades</Text>
        <Text style={styles.formHint}>Marque se já pratica ou vai iniciar junto com o programa.</Text>
        <OptionGroup options={toOptions(modalityOptions)} selected={otherModalities} onToggle={(value) => toggleSelection(otherModalities, value, setOtherModalities)} />
      </View>

      <View style={styles.formSection}>
        <Text style={styles.formSectionTitle}>Locais disponiveis</Text>
        <OptionGroup options={toOptions(locationOptions)} selected={trainingLocations} onToggle={(value) => toggleSelection(trainingLocations, value, setTrainingLocations)} />
      </View>

      <View style={styles.formSection}>
        <Text style={styles.formSectionTitle}>Rotina de treinos</Text>
        <Text style={styles.formHint}>Seus dias e o tempo disponível para treinar ficam em "Rotina de treinos": um formulário próprio, separado da entrevista e deste perfil.</Text>
        <Pressable style={[styles.secondaryOutlineButton, { marginTop: 8 }]} onPress={onOpenRoutine}>
          <Text style={styles.secondaryOutlineButtonText}>Abrir Rotina de treinos</Text>
        </Pressable>
      </View>

      <Pressable style={[styles.primaryButton, isSaving && styles.disabledButton]} disabled={isSaving} onPress={saveProfile}>
        <Text style={styles.primaryButtonText}>{isSaving ? 'Salvando...' : 'Salvar anamnese'}</Text>
        <Ionicons name="save" size={18} color={PRColors.mineral} />
      </Pressable>

      {status ? <Text style={styles.statusMessage}>{status}</Text> : null}
    </View>
  );
}

function Billing({ accessToken }: { accessToken: string }) {
  const [details, setDetails] = useState<{
    planName: string;
    priceLabel: string;
    status: string;
    providerStatus?: string | null;
    nextChargeAt?: string | null;
    checkoutUrl?: string | null;
    canCancel: boolean;
    syncError?: boolean;
    hasCpf?: boolean;
    storeManaged?: boolean;
    // 05/09: contexto semântico de assinatura — derivado pelo backend, elimina lógica duplicada
    // no app. Pode ser null em versões antigas da API (fallback para lógica anterior).
    subscriptionContext?: {
      state: string;
      hasHadAccess: boolean;
      ctaLabel: string | null;
      ctaAction: 'open_checkout' | 'pay_overdue' | 'reactivate' | null;
      actionUrl: string | null;
      accessEndsAt: string | null;
      statusMessage: string;
      detailMessage: string | null;
    } | null;
  } | null>(null);
  const [message, setMessage] = useState('');
  const [couponCode, setCouponCode] = useState('');
  // 11/09: fluxo multi-etapas de cancelamento (pesquisa de saída).
  // cancelStep=null → botão "Cancelar assinatura"; 'reason'→'feedback'→'return' → confirma.
  const [cancelStep, setCancelStep] = useState<'reason' | 'feedback' | 'return' | null>(null);
  // 21/10/2026: quem ja tem assinatura (inclusive pela loja) pode abrir "Ver planos e precos" e ver a tela de assinatura da Apple; o revisor nunca fica sem ve-la.
  const [showPlans, setShowPlans] = useState(true);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelFeedbackText, setCancelFeedbackText] = useState('');
  const [cancelWouldReturn, setCancelWouldReturn] = useState('');
  const [cpf, setCpf] = useState('');
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [history, setHistory] = useState<Array<{ id: string; dueDate: string | null; value: number | null; status: string; paidAt: string | null; invoiceUrl: string | null }>>([]);

  async function loadBilling(showConfirmation = false) {
    if (showConfirmation) setMessage('Consultando sua assinatura...');
    // 18/10/2026: no botao 'Atualizar situacao', assinante da loja pede ANTES ao RevenueCat que releia o recibo na Apple — o RevenueCat pode estar com
    // cancelamento/expiracao desatualizados (sem isso o servidor so repete o que ele sabe). Falha aqui nao bloqueia a consulta ao servidor, mas a tela nao diz 'atualizada'.
    let storeRefreshFailed = false;
    if (showConfirmation && details?.storeManaged && isNativeStorePurchaseAvailable()) {
      try {
        await Promise.race([
          Purchases.syncPurchasesForResult(),
          new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 10000)),
        ]);
      } catch {
        storeRefreshFailed = true;
      }
    }
    try {
      const response = await fetchWithRetry(API_URL + '/billing/me' + (showConfirmation ? '?force=1' : ''), { headers: { Authorization: 'Bearer ' + accessToken } });
      if (!response.ok) throw new Error();
      const data = await response.json();
      // Rastreamento: se o status mudou para ativo nesta atualizacao, e' o momento do pagamento.
      const prevStatus = details?.status;
      const newStatus = data?.status;
      if (prevStatus && prevStatus !== 'active' && newStatus === 'active') {
        trackFunnel('payment_completed');
      }
      setDetails(data);
      if (showConfirmation) {
        setMessage(data.syncError || storeRefreshFailed ? 'Mostrando a ultima situacao salva. Nao consegui atualizar agora.' : 'Situacao da assinatura atualizada.');
      }
    } catch {
      setMessage('Não consegui consultar sua assinatura agora.');
    }
  }

  // Historico de faturas (pedido 16/08 — tela tipo "Historico de contas" da Cemig). Falha aqui
  // e silenciosa de proposito: e um extra informativo, nunca pode travar o resto da tela de
  // faturamento se o Asaas demorar ou a lista vier vazia.
  async function loadHistory() {
    try {
      const response = await fetch(API_URL + '/billing/history', { headers: { Authorization: 'Bearer ' + accessToken } });
      if (!response.ok) return;
      const data = await response.json();
      setHistory(Array.isArray(data?.payments) ? data.payments : []);
    } catch {
      // silencioso
    }
  }

  useEffect(() => {
    void loadBilling(false);
    void loadHistory();
    // payment_started foi movido para subscribe() e openSubscriptionCheckout() (intenção real do
    // usuário, não mount do componente) — não disparar aqui para evitar falsos positivos.
  }, [accessToken]);

  async function subscribe(planId?: string) {
    const chosenPlan = typeof planId === 'string' ? planId : undefined; // evento de toque nunca vira plano
    // Trava contra cliques repetidos: sem isso, cada toque no botao (mesmo que o anterior ainda
    // esteja em andamento) disparava uma nova cobranca no Asaas e um novo aviso no Telegram do
    // treinador — se o link nao abre visivelmente (ver comentario abaixo sobre popup bloqueado),
    // o aluno tende a clicar varias vezes seguidas, gerando dezenas de tentativas.
    if (isCheckingOut) return;
    // 28/08: mesmo desvio da tela Semana (ver openSubscriptionCheckout) — no app nativo a compra
    // e' direto pela loja via RevenueCat, sem CPF nem link do Asaas.
    if (isNativeStorePurchaseAvailable()) {
      setIsCheckingOut(true);
      setMessage('Abrindo pagamento...');
      const outcome = await purchaseNativeSubscription(chosenPlan);
      if (outcome.status === 'success') {
        setMessage('Assinatura iniciada! Atualizando seu acesso...');
        const synced = await syncStoreAccess(accessToken);
        if (!synced) setMessage('Compra feita na loja, mas não consegui confirmar seu acesso agora. Toque em Atualizar situação em instantes.');
        await loadBilling(false);
        setTimeout(() => { void loadBilling(false); }, 4000);
      } else if (outcome.status === 'cancelled') {
        setMessage('');
      } else {
        setMessage(outcome.message);
      }
      setIsCheckingOut(false);
      return;
    }
    // 09/11/2026 (ordem de Elton): app NATIVO nunca cai no Asaas.
    if (Platform.OS !== 'web') {
      setMessage('A compra pela loja nao esta disponivel nesta versao do Panzeri Run. Atualize o aplicativo pela loja e tente de novo.');
      return;
    }
    if (!details?.hasCpf && cpf.replace(/\D/g, '').length !== 11) {
      setMessage('Informe um CPF válido (11 números) para continuar.');
      return;
    }
    // Rastreamento de intenção real de pagamento (movido do useEffect para cá — intenção do usuário,
    // não mount do componente).
    trackFunnel('payment_started');
    setIsCheckingOut(true);
    setMessage('Preparando pagamento seguro...');
    let response: Response;
    try {
      response = await fetchWithRetry(API_URL + '/billing/checkout', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
        body: JSON.stringify({ cpf: cpf.replace(/\D/g, '') }),
      });
    } catch {
      setMessage('Não consegui conectar. Verifique sua internet e tente novamente.');
      setIsCheckingOut(false);
      return;
    }
    try {
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof data.message === 'string' ? data.message : 'Não consegui abrir o pagamento. Tente novamente.');
      // 06/09: acesso ja ativo (testador gratuito, cupom 100%, ou status manual_active) — API
      // retorna { activated: true, message } sem checkoutUrl. Antes isso era tratado como erro
      // (!data.checkoutUrl lançava), o aluno ficava preso na tela de billing e tentava de novo,
      // na segunda tentativa o Asaas criava uma cobrança real (bug confirmado, Ricardo Davino).
      // Agora: recarrega o status de billing para refletir o acesso e sai da tela.
      if (data.activated || !data.checkoutUrl) {
        setMessage(typeof data.message === 'string' ? data.message : 'Acesso liberado! Feche esta tela e acesse seus treinos.');
        setIsCheckingOut(false);
        await loadBilling(false);
        return;
      }
      setMessage('Abrindo pagamento...');
      // InitiateCheckout: checkoutUrl válida obtida — início real do checkout Asaas.
      firePixel('InitiateCheckout', {}, data.paymentId ? `checkout_${data.paymentId as string}` : undefined);
      // No navegador (PWA), Linking.openURL usa window.open — depois de um await (a chamada
      // de rede acima), o navegador ja nao considera isso um gesto direto do usuario e o
      // bloqueador de pop-up costuma barrar a abertura SEM erro nenhum: a chamada "funciona"
      // (o servidor ja criou a cobranca, por isso o treinador recebia aviso no Telegram), mas
      // nada abre pro aluno, que fica preso na mesma tela sem entender o que aconteceu e clica
      // de novo, gerando uma cobranca nova a cada tentativa. Navegar a propria aba pro link
      // (em vez de abrir uma nova) nao esbarra nesse bloqueio. No app nativo (nao navegador),
      // Linking.openURL continua normalmente.
      if (Platform.OS === 'web') {
        window.location.href = data.checkoutUrl;
      } else {
        await Linking.openURL(data.checkoutUrl);
        setMessage('Conclua o pagamento e volte ao aplicativo.');
        setIsCheckingOut(false);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não consegui abrir o pagamento. Tente novamente.');
      setIsCheckingOut(false);
    }
  }

  async function applyBillingCoupon() {
    if (!couponCode.trim()) {
      setMessage('Digite seu cupom.');
      return;
    }
    setMessage('Aplicando cupom...');
    let response: Response;
    try {
      response = await fetchWithRetry(API_URL + '/billing/coupon', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponCode }),
      });
    } catch {
      setMessage('Não consegui conectar. Verifique sua internet e tente novamente.');
      return;
    }
    try {
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof data.message === 'string' ? data.message : 'Cupom inválido.');
      setCouponCode('');
      setMessage(data.message ?? 'Cupom aplicado. Acesso liberado.');
      await loadBilling(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Cupom inválido.');
    }
  }

  // 05/09: CTA orientado ao estado da assinatura — delega ao subscribe() quando o fluxo é de
  // checkout/reativação, abre a fatura pendente diretamente quando o estado é overdue.
  // Quem ja tem acesso (ex.: assinatura do site) tambem pode VER a oferta da App Store — com aviso claro de que assinar de novo geraria outra cobranca.
  // Permite a equipe da Apple testar a assinatura sem trocar a conta de demonstracao.
  function previewStoreOffer(planId?: string) {
    Alert.alert(
      'Assinatura pela App Store',
      'Voce ja tem acesso ativo. Assinar de novo pela App Store pode gerar outra cobranca. Deseja continuar mesmo assim?',
      [{ text: 'Agora não', style: 'cancel' }, { text: 'Continuar', onPress: () => { void subscribe(planId); } }],
    );
  }

  async function handleCta(planId?: string) {
    const ctx = details?.subscriptionContext;
    if (!ctx || ctx.ctaAction === 'open_checkout' || ctx.ctaAction === 'reactivate') {
      await subscribe(planId);
      return;
    }
    if (ctx.ctaAction === 'pay_overdue') {
      // 09/11/2026 (ordem de Elton): no app nativo quem paga e' a loja (Google Play / App Store); nada de fatura do Asaas.
      if (Platform.OS !== 'web') {
        await subscribe(planId);
        return;
      }
      if (!ctx.actionUrl) {
        setMessage('Não consegui obter o link da fatura. Atualize a situação e tente novamente.');
        return;
      }
      setMessage('Abrindo fatura para pagamento...');
      try {
        if (Platform.OS === 'web') { window.location.href = ctx.actionUrl; }
        else { await Linking.openURL(ctx.actionUrl); setMessage('Conclua o pagamento e volte ao aplicativo.'); }
      } catch {
        setMessage('Não consegui abrir o link. Verifique sua internet e tente novamente.');
      }
    }
  }

  async function cancel() {
    setMessage('Cancelando assinatura...');
    try {
      const response = await fetch(API_URL + '/billing/cancel', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
        // 11/09: envia pesquisa de saída junto com o cancelamento; campos são opcionais no servidor.
        body: JSON.stringify({
          ...(cancelReason ? { reason: cancelReason } : {}),
          ...(cancelFeedbackText.trim() ? { feedbackText: cancelFeedbackText.trim() } : {}),
          ...(cancelWouldReturn ? { wouldReturn: cancelWouldReturn } : {}),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error();
      setCancelStep(null);
      setCancelReason('');
      setCancelFeedbackText('');
      setCancelWouldReturn('');
      setMessage(data.message ?? 'Assinatura cancelada.');
      await loadBilling();
    } catch {
      setMessage('Não consegui cancelar agora. Tente novamente.');
    }
  }

  const active = details && ['active', 'manual_active', 'grace'].includes(details.status);
  // 'active' NUNCA e um status de pagamento de verdade (ver ACTIVE_STATUSES em
  // billing.service.ts: so 'confirmed'/'received'/'received_in_cash' sao). 'active' aqui so
  // aparece quando a ASSINATURA foi criada na Asaas mas nenhum pagamento existe ainda (o backend
  // usa isso como fallback de exibicao) — tratar como "pagamento confirmado" e exatamente o
  // bug real que fez uma aluna ver "Pagamento confirmado" sem ter pago nada (Asaas mostrando
  // R$ 0,00 recebido). O acesso real do aluno nunca dependeu disso (usa "active" acima, que so
  // fica verdadeiro com um pagamento de verdade ou liberacao manual do treinador).
  const paymentConfirmed = details?.providerStatus === 'confirmed' || details?.providerStatus === 'received' || details?.providerStatus === 'received_in_cash';
  const needsPaymentSetup = !active;
  // 18/10/2026: ativa, renovacao cancelada com acesso vigente e expirada sao estados distintos, vindos do servidor (nunca deduzidos so do status salvo).
  const subscriptionState = details?.subscriptionContext?.state;

  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>Plano e faturamento</Text>
      <Text style={styles.titleSmall}>{details?.planName ?? 'Panzeri Run - Plano mensal'}</Text>
      <View style={styles.formSection}>
        <Text style={styles.formSectionTitle}>Sua assinatura</Text>
        <StorePriceText style={styles.reportText} prefix="Valor: " fallback={details?.priceLabel ?? 'R$ 19,90 por mes'} />
        <Text style={styles.reportText}>Situacao: {details?.subscriptionContext?.statusMessage ?? (active ? 'Ativa' : details?.status === 'overdue' ? 'Pagamento pendente' : details?.status === 'canceled' ? 'Cancelada' : 'Aguardando ativacao')}</Text>
        <Text style={styles.reportText}>Pagamento: {subscriptionState === 'cancellation_scheduled' ? 'Renovacao cancelada (acesso vigente)' : subscriptionState === 'ex_subscriber' && details?.storeManaged ? 'Assinatura expirada' : paymentConfirmed ? 'Pagamento confirmado' : active ? 'Assinatura ativa' : 'Aguardando pagamento'}</Text>
        {details?.nextChargeAt && subscriptionState !== 'cancellation_scheduled' && subscriptionState !== 'ex_subscriber' ? <Text style={styles.reportText}>Proxima cobranca: {new Date(details.nextChargeAt).toLocaleDateString('pt-BR')}</Text> : null}
      </View>

      {/* 05/09: aviso contextual quando o estado da assinatura exige ação imediata (ex: overdue). */}
      {details?.subscriptionContext?.detailMessage ? (
        <View style={styles.formSection}>
          <Text style={styles.formHint}>{Platform.OS !== 'web' && details.subscriptionContext.ctaAction === 'pay_overdue' ? 'Seu ultimo pagamento nao foi confirmado. Toque no botao abaixo para regularizar pela loja.' : details.subscriptionContext.detailMessage}</Text>
        </View>
      ) : null}

      {/* 05/09: CTA orientado ao estado — usa subscriptionContext quando disponível, fallback
          para lógica anterior em versões antigas da API (campo ausente). */}
      {(() => {
        const ctx = details?.subscriptionContext;
        const ctaAction = ctx ? ctx.ctaAction : (needsPaymentSetup ? 'open_checkout' : null);
        const ctaLabel = ctx?.ctaLabel ?? (needsPaymentSetup ? (isCheckingOut ? 'Preparando pagamento...' : active ? 'Atualizar forma de pagamento' : 'Ativar assinatura') : null);
        if (!ctaAction || !ctaLabel) return null;
        if (ctaAction === 'pay_overdue') {
          return (
            <View style={styles.formSection}>
              <Pressable style={styles.primaryButton} onPress={() => { void handleCta(); }}>
                <Text style={styles.primaryButtonText}>{ctaLabel}</Text>
                <Ionicons name="card" size={18} color={PRColors.mineral} />
              </Pressable>
            </View>
          );
        }
        // open_checkout / reactivate: no app da loja, a tela de assinatura da Apple 3.1.2(c) (beneficios, plano real, renovacao, links); na web, o fluxo normal com CPF.
        if (isNativeStorePurchaseAvailable()) {
          return <StoreSubscriptionOffer accessToken={accessToken} busy={isCheckingOut} message={message} onSubscribe={handleCta} onRefresh={() => { void loadBilling(false); }} />;
        }
        return (
          <View style={styles.formSection}>
            {!details?.hasCpf && !isNativeStorePurchaseAvailable() ? (
              <>
                <Text style={styles.formSectionTitle}>CPF</Text>
                <Text style={styles.formHint}>Necessário para gerar a cobrança no Asaas.</Text>
                <TextInput style={styles.input} value={cpf} onChangeText={setCpf} placeholder="Somente números" keyboardType="number-pad" maxLength={14} />
              </>
            ) : null}
            <Pressable style={[styles.primaryButton, isCheckingOut && styles.disabledButton]} disabled={isCheckingOut} onPress={() => { void handleCta(); }}>
              <Text style={styles.primaryButtonText}>{isCheckingOut ? 'Preparando pagamento...' : ctaLabel}</Text>
              <Ionicons name="card" size={18} color={PRColors.mineral} />
            </Pressable>
            <RestorePurchasesButton accessToken={accessToken} onDone={() => { void loadBilling(false); }} />
          </View>
        );
      })()}

      {!active && !iosStoreBuild() ? (
        <View style={styles.formSection}>
          <Text style={styles.formSectionTitle}>Cupom de acesso</Text>
          <Text style={styles.formHint}>Use apenas se você recebeu um cupom do treinador.</Text>
          <View style={styles.couponRow}>
            <TextInput style={[styles.input, styles.couponInput]} value={couponCode} onChangeText={setCouponCode} placeholder="Digite seu cupom" autoCapitalize="characters" />
            <Pressable style={styles.couponButton} onPress={applyBillingCoupon}>
              <Text style={styles.couponButtonText}>Aplicar</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {details?.canCancel && !cancelStep ? (
        <Pressable style={styles.secondaryButton} onPress={() => { if (details?.storeManaged) { void openStoreSubscriptionManagement(setMessage); } else { setCancelStep('reason'); } }}>
          <Text style={styles.secondaryButtonText}>{details?.storeManaged ? 'Gerenciar assinatura na loja' : 'Cancelar assinatura'}</Text>
        </Pressable>
      ) : null}
      {iosStoreBuild() && active ? (
        <View style={{ gap: 12 }}>
          <Pressable accessibilityRole="button" onPress={() => setShowPlans((current) => !current)}>
            <Text style={styles.termsLink}>{showPlans ? 'Ocultar planos e preços' : 'Ver planos e preços'}</Text>
          </Pressable>
          {showPlans ? <StoreSubscriptionOffer accessToken={accessToken} busy={isCheckingOut} message={message} onSubscribe={previewStoreOffer} onRefresh={() => { void loadBilling(false); }} /> : null}
        </View>
      ) : null}

      {/* 11/09: pesquisa de saída — fluxo de 3 etapas antes de confirmar o cancelamento */}
      {cancelStep === 'reason' ? (
        <View style={styles.formSection}>
          <Text style={styles.formSectionTitle}>Por que você esta cancelando?</Text>
          <Text style={styles.formHint}>Sua resposta nos ajuda a melhorar o programa.</Text>
          {[
            { value: 'sem_tempo', label: 'Falta de tempo' },
            { value: 'sem_resultado', label: 'Não vi os resultados que esperava' },
            { value: 'preco', label: 'Preço esta alto pra mim agora' },
            { value: 'pausa', label: 'Vou dar uma pausa temporaria' },
            { value: 'objetivo', label: 'Já atingi meu objetivo' },
            { value: 'tecnico', label: 'Problemas tecnicos com o app' },
            { value: 'outro', label: 'Outro motivo' },
          ].map(opt => (
            <Pressable
              key={opt.value}
              style={[styles.optionButton, cancelReason === opt.value && styles.optionButtonSelected]}
              onPress={() => setCancelReason(opt.value)}
            >
              <Text style={[styles.optionButtonText, cancelReason === opt.value && styles.optionButtonTextSelected]}>
                {cancelReason === opt.value ? '● ' : '○ '}{opt.label}
              </Text>
            </Pressable>
          ))}
          <Pressable
            style={[styles.primaryButton, !cancelReason && styles.disabledButton]}
            disabled={!cancelReason}
            onPress={() => setCancelStep('feedback')}
          >
            <Text style={styles.primaryButtonText}>Próximo</Text>
          </Pressable>
          <Pressable style={styles.linkButton} onPress={() => { setCancelStep(null); setCancelReason(''); }}>
            <Text style={styles.linkButtonText}>Manter assinatura</Text>
          </Pressable>
        </View>
      ) : null}

      {cancelStep === 'feedback' ? (
        <View style={styles.formSection}>
          <Text style={styles.formSectionTitle}>O que poderia ter sido diferente?</Text>
          <Text style={styles.formHint}>Campo opcional, escreva o que quiser ou deixe em branco.</Text>
          <TextInput
            style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
            value={cancelFeedbackText}
            onChangeText={setCancelFeedbackText}
            placeholder="Escreva aqui..."
            multiline
            numberOfLines={3}
          />
          <Pressable style={styles.primaryButton} onPress={() => setCancelStep('return')}>
            <Text style={styles.primaryButtonText}>Próximo</Text>
          </Pressable>
          <Pressable style={styles.linkButton} onPress={() => setCancelStep('reason')}>
            <Text style={styles.linkButtonText}>← Voltar</Text>
          </Pressable>
        </View>
      ) : null}

      {cancelStep === 'return' ? (
        <View style={styles.formSection}>
          <Text style={styles.formSectionTitle}>Você voltaria para o Panzeri Run?</Text>
          {[
            { value: 'sim', label: '😊  Sim, com certeza' },
            { value: 'talvez', label: '🤔  Talvez, depende' },
            { value: 'nao', label: '😕  Provavelmente não' },
          ].map(opt => (
            <Pressable
              key={opt.value}
              style={[styles.optionButton, cancelWouldReturn === opt.value && styles.optionButtonSelected]}
              onPress={() => setCancelWouldReturn(opt.value)}
            >
              <Text style={[styles.optionButtonText, cancelWouldReturn === opt.value && styles.optionButtonTextSelected]}>
                {opt.label}
              </Text>
            </Pressable>
          ))}
          <Text style={[styles.formHint, { marginTop: 12 }]}>
            As proximas cobrancas serao interrompidas e o acesso sera encerrado.
          </Text>
          <Pressable
            style={[styles.cancelConfirmButton, !cancelWouldReturn && styles.disabledButton]}
            disabled={!cancelWouldReturn}
            onPress={cancel}
          >
            <Text style={styles.cancelConfirmButtonText}>Confirmar cancelamento</Text>
          </Pressable>
          <Pressable style={styles.primaryButton} onPress={() => setCancelStep('feedback')}>
            <Text style={styles.primaryButtonText}>← Voltar</Text>
          </Pressable>
        </View>
      ) : null}

      <Pressable style={styles.secondaryButton} onPress={() => loadBilling(true)}>
        <Ionicons name="refresh" size={18} color={PRColors.ocean} />
        <Text style={styles.secondaryButtonText}>Atualizar situação</Text>
      </Pressable>
      {message ? <Text style={styles.statusMessage}>{message}</Text> : null}
      {details?.storeManaged ? (
        <Text style={styles.formHint}>A assinatura e cobrada pela {Platform.OS === 'ios' ? 'App Store' : Platform.OS === 'android' ? 'Google Play' : 'loja de aplicativos'} e renovada automaticamente todo mes. Para cancelar, use o botao acima.</Text>
      ) : iosStoreBuild() ? null : (
        <Text style={styles.formHint}>O pagamento é feito com cartão de crédito, em ambiente seguro. A cobrança é renovada automaticamente todo mês.</Text>
      )}

      {history.length > 0 && !iosStoreBuild() && !details?.storeManaged ? (
        <View style={styles.formSection}>
          <Text style={styles.formSectionTitle}>Histórico de faturas</Text>
          {history.map((payment) => (
            <View key={payment.id} style={styles.couponRow}>
              <Text style={styles.reportText}>{billingMonthLabel(payment.dueDate)}{payment.value != null ? ` - R$ ${payment.value.toFixed(2).replace('.', ',')}` : ''}</Text>
              <Text style={styles.reportText}>{payment.status}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

// "2026-08-15" -> "Agosto 2026" (pedido 16/08 — tela tipo "Historico de contas" da Cemig).
function billingMonthLabel(isoDate: string | null) {
  if (!isoDate) return 'Data nao informada';
  const [year, month] = isoDate.split('-');
  const months = ['Janeiro', 'Fevereiro', 'Marco', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const monthIndex = Number(month) - 1;
  return monthIndex >= 0 && monthIndex < 12 ? `${months[monthIndex]} ${year}` : isoDate;
}

// ---------------------------------------------------------------------------
// ContaScreen — BLOCO 3 (04/10/2026): "Conta" responde "quais sao meus dados e qual e minha
// relacao administrativa com o Panzeri Run" — identidade basica, assinatura, logout. Reaproveita
// 100% dos componentes/endpoints existentes (MeusDados, Billing, PUT /me/profile): nenhum model,
// endpoint ou fluxo financeiro novo foi criado. "Perfil do atleta" (contexto esportivo — altura,
// peso, saude, objetivo, modalidades, rotina, ciclo menstrual) continua na aba 'profile'
// (componente Anamnese + PolarConnect, ja existente), sem os campos de identidade abaixo.
// ---------------------------------------------------------------------------
function ContaScreen({
  accessToken,
  userEmail,
  userName,
  savedMe,
  onSavedMeChange,
  onNameChange,
  onEditContactInfo,
  onOpenBilling,
  onLogout,
}: {
  accessToken: string;
  userEmail: string;
  userName: string;
  savedMe: MeResponse | null;
  onSavedMeChange: (me: MeResponse | null) => void;
  onNameChange: (name: string) => void;
  onEditContactInfo: () => void;
  onOpenBilling: () => void;
  onLogout: () => void;
}) {
  const [name, setName] = useState(userName);
  const [birthDate, setBirthDate] = useState('');
  const [status, setStatus] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!savedMe) return;
    setName(savedMe.name ?? userName);
    setBirthDate(savedMe.birthDate ? formatDateFromApi(savedMe.birthDate) : '');
  }, [savedMe, userName]);

  // Reusa PUT /me/profile (ja existente, nunca chamado pelo app ate agora) — fonte canonica de
  // User.name/birthDate. Os demais campos exigidos pelo mesmo DTO (sex/heightCm/weightKg/email) sao
  // enviados sem alteracao (passthrough de savedMe): este formulario so edita identidade, nunca
  // dados fisicos/esportivos (isso continua em "Perfil", via PUT /me/anamnese).
  async function saveBasicData() {
    const cleanName = name.trim();
    const apiBirthDate = parseBrazilianDate(birthDate);
    setStatus('');

    if (!accessToken) {
      setStatus('Entre novamente na conta para salvar.');
      return;
    }
    if (!cleanName || !apiBirthDate) {
      setStatus('Preencha nome e nascimento em dia/mês/ano.');
      return;
    }
    if (!savedMe?.heightCm || !savedMe?.weightKg) {
      // DTO de /me/profile exige altura/peso ja preenchidos (ver Perfil) — nao inventa valor.
      setStatus('Complete altura e peso em "Perfil" antes de editar seus dados pessoais aqui.');
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch(`${API_URL}/me/profile`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanName,
          email: (savedMe?.email ?? userEmail).trim().toLowerCase(),
          birthDate: apiBirthDate,
          sex: savedMe?.sex ?? 'prefiro_nao_informar',
          heightCm: savedMe.heightCm,
          weightKg: savedMe.weightKg,
          address: savedMe.address ?? undefined,
        }),
      });

      if (!response.ok) {
        const apiMessage = await readApiError(response);
        setStatus(response.status === 401 ? 'Sua sessao expirou. Saia e entre novamente.' : `Nao consegui salvar: ${apiMessage}`);
        return;
      }

      onNameChange(cleanName);
      onSavedMeChange(await loadSavedMe(accessToken));
      setStatus('Seus dados foram atualizados com sucesso.');
    } catch {
      setStatus('Não consegui conectar agora. Verifique sua internet e tente novamente.');
    } finally {
      setIsSaving(false);
    }
  }

  // Mesmo padrao dual web/nativo ja usado em correctOnboarding() — Alert.alert nao tem garantia
  // de aparecer no navegador (PWA). Confirmacao obrigatoria: logout nunca acontece por toque unico.
  function confirmLogout() {
    const message = 'Deseja realmente sair da sua conta?';
    if (Platform.OS === 'web') {
      if (window.confirm(message)) onLogout();
      return;
    }
    Alert.alert('Sair da conta', message, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: onLogout },
    ]);
  }

  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>Conta</Text>
      <Text style={styles.copyTight}>Seus dados, sua assinatura e seu acesso ao Panzeri Run.</Text>

      <View style={styles.formSection}>
        <Text style={styles.formSectionTitle}>Dados basicos</Text>
        <View style={styles.formGrid}>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Nome" />
          <TextInput
            style={styles.input}
            value={birthDate}
            onChangeText={(value) => setBirthDate(formatBrazilianDateInput(value))}
            keyboardType="numeric"
            placeholder="Nascimento: DD/MM/AAAA"
          />
        </View>
        <Pressable style={[styles.primaryButton, isSaving && styles.disabledButton]} disabled={isSaving} onPress={saveBasicData}>
          <Text style={styles.primaryButtonText}>{isSaving ? 'Salvando...' : 'Salvar'}</Text>
          <Ionicons name="save" size={18} color={PRColors.mineral} />
        </Pressable>
        {status ? <Text style={styles.statusMessage}>{status}</Text> : null}
      </View>

      <MeusDados savedMe={savedMe} onEditContactInfo={onEditContactInfo} />

      <Billing accessToken={accessToken} />

      <Pressable style={[styles.secondaryButton, { marginTop: 8 }]} onPress={confirmLogout}>
        <Ionicons name="log-out-outline" size={18} color={PRColors.mineral} />
        <Text style={styles.secondaryButtonText}>Sair da conta</Text>
      </Pressable>

      {/* Exclusao de conta: tambem aqui (alem de Privacidade e dados), porque e' onde a aluna e a Apple procuram. Mesmo componente e mesmo fluxo. */}
      <DeleteAccountSection accessToken={accessToken} apiUrl={API_URL} onOpenBilling={onOpenBilling} onDeleted={onLogout} />
    </View>
  );
}

// ---------------------------------------------------------------------------
// HistoryCalendar — calendario de todas as semanas estilo Strava (09/09/2026)
// ---------------------------------------------------------------------------

interface HistorySessionMobile {
  id: string;
  date: string;
  weekday: number;
  modality: string;
  title: string;
  completionStatus: 'done' | 'adjusted' | 'missed' | null;
  completedDistanceKm: number | null;
  isExtra: boolean;
  // Execucao objetiva (relogio) — independe do feedback. Opcionais: API antiga nao envia.
  executionStatus?: 'realized' | null;
  feedbackPending?: boolean;
  isAlternativeActivity?: boolean;
}
interface HistoryWeekMobile {
  weekStart: string;
  weekLabel: string;
  totalKmDone: number;
  sessions: HistorySessionMobile[];
}

// 10/09: semana começa na segunda, só iniciais (igual Strava).
// DAY_ORDER: índice de weekday (0=Dom..6=Sab) na ordem de exibição.
const DAY_LABELS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Seg Ter Qua Qui Sex Sab Dom
// Cores alternadas claras por coluna para ajudar a separar os dias visualmente.
const DAY_COL_BG = ['#f4f7ff', '#f9fafb', '#f4f7ff', '#f9fafb', '#f4f7ff', '#f9fafb', '#fff0f4'];

function computeWeekOffsetMobile(weekStart: string): number {
  const now = new Date(Date.now() - 3 * 60 * 60 * 1000);
  const today = now.toISOString().slice(0, 10);
  // Segunda-feira da semana atual
  const d = new Date(today + 'T12:00:00Z');
  const dow = d.getUTCDay();
  const diff = dow === 0 ? -6 : 1 - dow;
  d.setUTCDate(d.getUTCDate() + diff);
  const currentWS = d.toISOString().slice(0, 10);
  const diffMs = new Date(weekStart + 'T12:00:00Z').getTime() - new Date(currentWS + 'T12:00:00Z').getTime();
  return Math.round(diffMs / (7 * 24 * 60 * 60 * 1000));
}

// 10/09: retorna a cor de fundo de uma sessão baseado em status + modalidade.
function isHistorySessionDone(session: HistorySessionMobile): boolean {
  return session.executionStatus === 'realized' || session.completionStatus === 'done' || session.completionStatus === 'adjusted';
}

function sessionBubbleColor(session: HistorySessionMobile, today: string): string {
  const isRun = session.modality === 'corrida' || session.modality === 'esteira';
  if (isHistorySessionDone(session)) {
    return isRun ? '#B1F700' : '#6366f1';
  }
  if (session.completionStatus === 'missed') return '#ef4444';
  if (session.date < today) return '#f59e0b';
  return '#DBDFE6';
}

function SessionBubble({ session }: { session: HistorySessionMobile }) {
  const today = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const bgColor = sessionBubbleColor(session, today);
  const km = session.completedDistanceKm;
  const label = km != null && km > 0 ? (km >= 10 ? `${Math.round(km)}` : `${km}`) : null;

  return (
    <View style={{
      width: 34, height: 34, borderRadius: 17,
      backgroundColor: bgColor,
      alignItems: 'center', justifyContent: 'center',
      ...(session.isExtra ? { borderWidth: 2, borderColor: '#06b6d4' } : {}),
    }}>
      {label ? (
        <Text style={{ color: '#fff', fontSize: 10, fontWeight: '900' }}>{label}</Text>
      ) : (
        <Ionicons name={iconForModality(session.modality)} size={13} color="#fff" />
      )}
    </View>
  );
}

// 10/09: quando há múltiplas sessões no mesmo dia, renderiza uma bola maior com badge
// (número de sessões no canto) e km no centro quando há corrida — igual ao Strava.
function DayCellMulti({ sessions, colIndex }: { sessions: HistorySessionMobile[]; colIndex: number }) {
  const cellBg = DAY_COL_BG[colIndex % DAY_COL_BG.length];
  const today = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);

  if (sessions.length === 0) {
    return (
      <View style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: cellBg }}>
        <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#dde3ee' }} />
      </View>
    );
  }

  if (sessions.length === 1) {
    const s = sessions[0];
    const bgColor = sessionBubbleColor(s, today);
    const km = s.completedDistanceKm;
    const label = km != null && km > 0 ? (km >= 10 ? `${Math.round(km)}` : `${km}`) : null;
    return (
      <View style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: cellBg }}>
        <View style={{
          width: 34, height: 34, borderRadius: 17,
          backgroundColor: bgColor,
          alignItems: 'center', justifyContent: 'center',
          ...(s.isExtra ? { borderWidth: 2, borderColor: '#06b6d4' } : {}),
        }}>
          {label ? (
            <Text style={{ color: '#fff', fontSize: 10, fontWeight: '900' }}>{label}</Text>
          ) : (
            <Ionicons name={iconForModality(s.modality)} size={13} color="#fff" />
          )}
        </View>
      </View>
    );
  }

  // Múltiplas sessões: bola maior, cor dominante, km se tem corrida.
  const hasRun = sessions.some((s) => s.modality === 'corrida' || s.modality === 'esteira');
  const allDone = sessions.every(isHistorySessionDone);
  const anyMissed = sessions.some((s) => s.completionStatus === 'missed' && !isHistorySessionDone(s));
  const isPast = sessions.some((s) => s.date < today);
  const hasExtra = sessions.some((s) => s.isExtra);

  let bgColor = '#DBDFE6';
  if (allDone) bgColor = hasRun ? '#B1F700' : '#6366f1';
  else if (anyMissed) bgColor = '#ef4444';
  else if (isPast) bgColor = '#f59e0b';

  const totalKm = sessions.reduce((sum, s) => sum + (s.completedDistanceKm ?? 0), 0);
  const kmLabel = hasRun && totalKm > 0
    ? (totalKm >= 10 ? `${Math.round(totalKm)}` : `${totalKm.toFixed(1)}`)
    : null;

  return (
    <View style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: cellBg }}>
      <View style={{
        width: 38, height: 38, borderRadius: 19,
        backgroundColor: bgColor,
        alignItems: 'center', justifyContent: 'center',
        ...(hasExtra ? { borderWidth: 2, borderColor: '#06b6d4' } : {}),
      }}>
        <Text style={{ color: '#fff', fontSize: kmLabel ? 11 : 12, fontWeight: '900' }}>
          {kmLabel ?? `×${sessions.length}`}
        </Text>
      </View>
      {/* Badge Strava: número de sessões no canto superior direito */}
      <View style={{
        position: 'absolute', top: 2, right: 2,
        width: 15, height: 15, borderRadius: 8,
        backgroundColor: '#1e293b',
        alignItems: 'center', justifyContent: 'center',
      }}>
        <Text style={{ color: '#fff', fontSize: 8, fontWeight: '800' }}>{sessions.length}</Text>
      </View>
    </View>
  );
}

function HistoryCalendar({ accessToken, onNavigateToWeek }: { accessToken: string; onNavigateToWeek: (offset: number) => void }) {
  const [weeks, setWeeks] = useState<HistoryWeekMobile[]>([]);
  const [loading, setLoading] = useState(true);
  // Recarrega as semanas quando o aluno responde uma "atividade para confirmar" (a contagem pode ter mudado).
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!accessToken) return;
    setLoading(true);
    fetch(`${API_URL}/training-plans/history?weeks=600`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setWeeks(Array.isArray(d) ? d as HistoryWeekMobile[] : []))
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [accessToken, reloadKey]);

  // 10/09: legenda compacta em 2 linhas, acima do cabeçalho.
  const legendItems = [
    { color: '#132A54', label: 'Corrida' },
    { color: '#6366f1', label: 'Força' },
    { color: '#ef4444', label: 'Não feito' },
    { color: '#f59e0b', label: 'Sem registro' },
    { color: '#DBDFE6', label: 'Futuro' },
  ];

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 48 }}>
      {/* Atividades para confirmar (excecao): so' aparece com pendencia real de identidade; "responder depois" nao tira nada do lugar */}
      <PendingIdentitySection accessToken={accessToken} onResolved={() => setReloadKey((k) => k + 1)} />
      <View style={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 }}>
        <Text style={styles.sectionLabel}>Histórico de treinos</Text>
        <Text style={[styles.formHint, { marginBottom: 10 }]}>Toque em uma semana para ver e registrar feedback.</Text>

        {/* Legenda horizontal compacta */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          {legendItems.map((item) => (
            <View key={item.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: item.color }} />
              <Text style={{ fontSize: 10, color: '#64748b' }}>{item.label}</Text>
            </View>
          ))}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#B1F700', borderWidth: 2, borderColor: '#06b6d4' }} />
            <Text style={{ fontSize: 10, color: '#64748b' }}>Extra</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <View style={{ width: 15, height: 15, borderRadius: 8, backgroundColor: '#B1F700', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#fff', fontSize: 7, fontWeight: '800' }}>2</Text>
            </View>
            <Text style={{ fontSize: 10, color: '#64748b' }}>+ sessões no dia</Text>
          </View>
        </View>
      </View>

      {/* Cabeçalho fixo dos dias — S T Q Q S S D com fundo alternado */}
      <View style={{ flexDirection: 'row', marginBottom: 0 }}>
        <View style={{ width: 56 }} />
        {DAY_LABELS.map((label, colIndex) => (
          <View key={colIndex} style={{ width: 44, height: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: DAY_COL_BG[colIndex] }}>
            <Text style={{ fontSize: 10, fontWeight: '800', color: '#94a3b8', letterSpacing: 0.5 }}>{label}</Text>
          </View>
        ))}
        <View style={{ flex: 1 }} />
      </View>

      {loading ? (
        <ActivityIndicator size="small" color={PRColors.ocean} style={{ marginTop: 24 }} />
      ) : weeks.length === 0 ? (
        <Text style={[styles.formHint, { paddingHorizontal: 16 }]}>Nenhuma semana encontrada ainda.</Text>
      ) : (
        weeks.map((week, weekIndex) => {
          const offset = computeWeekOffsetMobile(week.weekStart);
          const byDay: Record<number, HistorySessionMobile[]> = {};
          for (const s of week.sessions) {
            if (!byDay[s.weekday]) byDay[s.weekday] = [];
            byDay[s.weekday].push(s);
          }
          return (
            <View key={week.weekStart}>
              {/* Separador de semana — label acima das bolinhas, estilo Strava */}
              <View style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: 16,
                paddingTop: weekIndex === 0 ? 6 : 10,
                paddingBottom: 4,
                borderTopWidth: weekIndex === 0 ? 0 : 1,
                borderTopColor: '#DBDFE6',
              }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: '#475569', flex: 1 }}>{week.weekLabel}</Text>
                {week.totalKmDone > 0 ? (
                  <Text style={{ fontSize: 11, fontWeight: '800', color: '#0ea5e9' }}>{formatNumberBr(week.totalKmDone)} km</Text>
                ) : (
                  <Text style={{ fontSize: 11, color: '#cbd5e1' }}>-</Text>
                )}
              </View>

              {/* Linha de bolinhas — toca para navegar para a semana */}
              <Pressable
                onPress={() => onNavigateToWeek(offset)}
                style={{ flexDirection: 'row', alignItems: 'center' }}
              >
                <View style={{ width: 56 }} />
                {DAY_ORDER.map((wd, colIndex) => (
                  <DayCellMulti key={wd} sessions={byDay[wd] ?? []} colIndex={colIndex} />
                ))}
                <View style={{ flex: 1 }} />
              </Pressable>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

// Comparacao tolerante (maiusculas): o menu do ciclo nao pode sumir por diferenca de caixa no cadastro.
function isFemaleSex(sex?: string | null): boolean {
  return typeof sex === 'string' && sex.trim().toLowerCase() === 'feminino';
}

function AppMenu({ visible, activeTab, notificationsCount, onChange, onLogout, onClose, isFeminino }: { visible: boolean; activeTab: Tab; notificationsCount: number; onChange: (tab: Tab) => void; onLogout: () => void; onClose: () => void; isFeminino: boolean }) {
  const tabs: Array<{ id: Tab; label: string; icon: keyof typeof Ionicons.glyphMap }> = [
    { id: 'home', label: 'Página inicial', icon: 'home-outline' },
    { id: 'notifications', label: 'Avisos', icon: 'notifications-outline' },
    { id: 'week', label: 'Treino da semana', icon: 'calendar' },
    // 10/09: removido do menu — era redundante com "Corrigir respostas anteriores", que ja tem
    // a opcao "Reabrir entrevista completa" la dentro. Para alunos em onboarding, o redirect
    // automatico (useEffect) ja leva para a aba 'interview' sem precisar do item no menu.
    // { id: 'interview', label: 'Entrevista inicial', icon: 'chatbubbles' },
    { id: 'routine', label: 'Rotina de treinos', icon: 'time' },
    { id: 'reassessment', label: 'Reavaliação periodica', icon: 'refresh-circle' },
    { id: 'shoes', label: 'Equipamentos', icon: 'footsteps-outline' },
    { id: 'fixAnswers', label: 'Corrigir respostas anteriores', icon: 'create-outline' },
    { id: 'targetRace', label: 'Prova alvo', icon: 'trophy' },
    { id: 'painReport', label: 'Relatar dor', icon: 'medkit' },
    { id: 'observations', label: 'Relatar observação', icon: 'chatbox-ellipses' },
    { id: 'progress', label: 'Evolução', icon: 'stats-chart' },
    { id: 'recovery', label: 'Minha recuperação', icon: 'pulse-outline' },
    // Testes físicos: visibilidade controlada por PHYSICAL_TESTS_ENABLED (liberado em todas as plataformas desde 31/10/2026).
    ...(PHYSICAL_TESTS_ENABLED ? [{ id: 'physicalTests' as Tab, label: 'Testes físicos', icon: 'speedometer-outline' as keyof typeof Ionicons.glyphMap }] : []),
    { id: 'history', label: 'Calendário de treinos', icon: 'calendar-outline' },
    // 06/10/2026: porta unica para Polar, Strava e Apple (mesmos componentes ja usados em Perfil/Strava/Privacidade).
    { id: 'devices', label: 'Dispositivos e integrações', icon: 'watch-outline' },
    { id: 'profile', label: 'Perfil', icon: 'person' },
    // BLOCO 3 (04/10/2026): "Meus dados" e "Plano e faturamento" deixaram de ser itens proprios do
    // menu — seu conteudo (mesmos componentes, reaproveitados sem alteracao) agora vive dentro de
    // "Conta", pra nao ter duas portas pro mesmo lugar. A aba interna 'meusDados' foi removida
    // (orfa, confirmado por busca); 'billing' continua existindo (redirects automaticos do funil
    // de pagamento ainda usam 'billing').
    // 05/10/2026: transparencia e controle de dados como parte visivel do produto (area permanente).
    { id: 'privacy', label: 'Privacidade e dados', icon: 'shield-checkmark-outline' },
    { id: 'fontes', label: 'Fontes científicas e metodologia', icon: 'book-outline' },
    // 13/11/2026: canal direto da aluna com o treinador para relatar erro, dificuldade, dado incorreto ou sugestao (avisa no Telegram).
    { id: 'problemReport', label: 'Relatar problema', icon: 'chatbubble-ellipses-outline' },
    // 19/11/2026: a aluna escolhe temas, quantidade por dia e horario dos avisos.
    { id: 'notificationPreferences', label: 'Preferências de notificações', icon: 'notifications-outline' },
    // 28/12/2026: voz e vibração do treino gravado (só nos aplicativos das lojas; o PWA não grava treino).
    ...(Platform.OS !== 'web' ? [{ id: 'runAlerts' as Tab, label: 'Avisos do treino', icon: 'volume-high-outline' as keyof typeof Ionicons.glyphMap }] : []),
    { id: 'conta', label: 'Conta', icon: 'settings-outline' },
    // Ciclo menstrual: so visivel para alunas (sex=Feminino) — 11/09
    ...(isFeminino ? [{ id: 'ciclo' as Tab, label: 'Registrar ciclo menstrual', icon: 'medical-outline' as keyof typeof Ionicons.glyphMap }] : []),
  ];

  // Bug real reportado 16/08 (aluna Vanessa) — o menu tinha 13 itens dentro de um View comum,
  // sem rolagem nenhuma. A correcao (ScrollView com maxHeight:'70%') resolveu o corte, mas o menu
  // continuava empurrando o conteudo da pagina pra baixo, no mesmo fluxo — ficava uma caixinha
  // pequena logo abaixo do cabecalho, com os itens espremidos e o conteudo da tela ja visivel
  // logo em seguida (relato real 18/08, print mostrando so 2 itens antes da tela de treino
  // aparecer colada embaixo). Agora o menu abre como um Modal de verdade (sheet), cobrindo a tela
  // com fundo escurecido atras — espaco proprio e generoso pra lista, sem competir com o resto da
  // pagina. Toque fora do menu fecha.
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.appMenuOverlay} onPress={onClose}>
        <Pressable style={styles.appMenuSheet} onPress={(event) => event.stopPropagation()}>
          <ScrollViewWithBar contentContainerStyle={styles.appMenuContent}>
            {tabs.map((tab) => {
              const active = tab.id === activeTab || (tab.id === 'devices' && activeTab === 'strava');
              return (
                <Pressable style={[styles.menuItem, active && styles.menuItemActive]} key={tab.id} onPress={() => onChange(tab.id)}>
                  <Ionicons name={tab.icon} size={21} color={active ? PRColors.ocean : '#64748b'} />
                  <Text style={[styles.menuItemText, active && styles.menuItemTextActive]}>{tab.label}</Text>
                  {tab.id === 'notifications' && notificationsCount > 0 ? (
                    <View style={styles.menuBadge}>
                      <Text style={styles.menuBadgeText}>{notificationsCount}</Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
            <Pressable style={styles.menuItem} onPress={onLogout}>
              <Ionicons name="log-out-outline" size={21} color="#64748b" />
              <Text style={styles.menuItemText}>Sair</Text>
            </Pressable>
            {/* (01/11/2026) Versão do app no fim do menu (pedido de Elton). 01/12/2026: com a plataforma ("1.0.7 ios", "1.0.7 android" ou "1.0.7 pwa") para o treinador confirmar com a aluna o que ela realmente usa. Vem do app.json em tempo de build; no PWA mostra a versão do app.json no momento do deploy. */}
            <Text style={[styles.copyTight, { textAlign: 'center', marginTop: 12, marginBottom: 4 }]}>
              Panzeri Run · versão {Constants.expoConfig?.version ?? '-'} {Platform.OS === 'web' ? 'pwa' : Platform.OS}
            </Text>
          </ScrollViewWithBar>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

async function refreshAuthSession(refreshToken: string, saved?: AuthSession): Promise<AuthSession | null> {
  try {
    const response = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!response.ok) {
      return null;
    }
    const data = (await response.json()) as AuthResponse;
    if (!data.tokens?.accessToken || !data.tokens.refreshToken) {
      return null;
    }
    return {
      email: saved?.email ?? '',
      name: saved?.name ?? '',
      accessToken: data.tokens.accessToken,
      refreshToken: data.tokens.refreshToken,
    };
  } catch {
    return null;
  }
}

// 28/08: decodificador base64 proprio, sem depender de `atob` global — o runtime nativo (Hermes,
// Android/iOS) nao garante ter `atob` disponivel (achado por auto-revisao: nenhum outro lugar do
// projeto usa/confirma isso), e uma dependencia nova so' pra isso seria exagero pra uma unica
// funcao pequena. Base64 -> string, funciona em qualquer engine JS.
const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function decodeBase64ToString(base64: string): string {
  const clean = base64.replace(/=+$/, '');
  let bits = 0;
  let value = 0;
  let output = '';
  for (const char of clean) {
    const index = BASE64_CHARS.indexOf(char);
    if (index === -1) continue;
    value = (value << 6) | index;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      output += String.fromCharCode((value >> bits) & 0xff);
    }
  }
  return decodeURIComponent(
    output
      .split('')
      .map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))
      .join(''),
  );
}

// 28/08: le a validade (claim "exp") do accessToken salvo sem chamar a API — o backend so mantem
// UM refresh token valido por vez (troca a cada uso, ver auth.service.ts). Usado tanto no inicio
// a frio do app (restoreAuthSession, so' roda uma vez ao montar) quanto no timer de 12 em 12
// minutos mais abaixo — sem essa trava, os dois desperdicavam o unico refresh token valido
// mesmo com o accessToken (valido por 12h) longe de vencer, arriscando exatamente o mesmo bug
// corrigido no painel do treinador: uma renovacao correndo com outra e derrubando uma sessao boa.
// Nao existe listener de AppState nesse arquivo — voltar do segundo plano NAO reroda essa
// checagem, so' o timer periodico e o proximo start a frio do app.
function isAccessTokenStillValid(accessToken: string): boolean {
  try {
    const payloadPart = accessToken.split('.')[1];
    if (!payloadPart) return false;
    const normalized = payloadPart.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(decodeBase64ToString(normalized)) as { exp?: number };
    if (!payload.exp) return false;
    // Margem de 5 minutos antes do vencimento de verdade, pra nao arriscar o token expirar no
    // meio de uma chamada logo em seguida.
    return payload.exp * 1000 > Date.now() + 5 * 60 * 1000;
  } catch {
    return false;
  }
}

// 28/08: mesmo truque de isAccessTokenStillValid — le a claim "sub" (= User.id no banco, ver
// auth.service.ts: `const payload = { sub: userId, ... }`) direto do token, sem chamada extra a
// API. E' esse mesmo id que o RevenueCat precisa como app_user_id, pra bater exatamente com o que
// o webhook do RevenueCat (processRevenueCatWebhook em billing.service.ts) usa pra achar o aluno.
function getUserIdFromAccessToken(accessToken: string): string | null {
  try {
    const payloadPart = accessToken.split('.')[1];
    if (!payloadPart) return null;
    const normalized = payloadPart.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(decodeBase64ToString(normalized)) as { sub?: string };
    return payload.sub ?? null;
  } catch {
    return null;
  }
}

// 28/08: chave publica do SDK do RevenueCat (Android) — nao e segredo, e' igual a uma chave
// publica de pagamento (o app.json ja fica embutido no bundle do app de qualquer forma). Fica
// vazia ate o treinador criar o projeto no RevenueCat e colar a chave em app.json ->
// extra.revenueCatAndroidApiKey — com isso vazio, todo o fluxo abaixo fica inerte de proposito
// (sem key, nao tenta configurar nem comprar nada, so cai no link do Asaas como ja fazia).
const REVENUECAT_ANDROID_API_KEY = (Constants.expoConfig?.extra?.revenueCatAndroidApiKey as string | undefined) ?? '';
// Chave PUBLICA do SDK do RevenueCat para iOS (appl_...). Vazia => no iPhone nativo o fluxo da loja fica inerte (a build NAO deve sair sem ela).
const REVENUECAT_IOS_API_KEY = (Constants.expoConfig?.extra?.revenueCatIosApiKey as string | undefined) ?? '';
function revenueCatApiKey(): string {
  return Platform.OS === 'ios' ? REVENUECAT_IOS_API_KEY : Platform.OS === 'android' ? REVENUECAT_ANDROID_API_KEY : '';
}

// iPhone nativo com a loja ativa: nenhuma contratacao/desbloqueio fora do In-App Purchase (Apple 3.1.1) — sem cupom e sem link de fatura do Asaas.
const IOS_STORE_PRODUCT_ID = 'panzeri_run_mensal';
function iosStoreBuild(): boolean {
  return Platform.OS === 'ios' && isNativeStorePurchaseAvailable();
}
// Pacote da oferta atual: no iOS, o produto panzeri_run_mensal (nunca "o primeiro que vier"); sem ele, o primeiro (Android inalterado).
function pickStorePackage(offerings: { current?: { availablePackages?: Array<{ product?: { identifier?: string } }> } | null }) {
  const packages = offerings.current?.availablePackages ?? [];
  if (Platform.OS === 'ios') return packages.find((pkg) => pkg.product?.identifier === IOS_STORE_PRODUCT_ID || pkg.product?.identifier?.startsWith(IOS_STORE_PRODUCT_ID)) ?? null;
  return packages[0] ?? null;
}

function isNativeStorePurchaseAvailable(): boolean {
  // So' Android: a chave configurada e' do Google Play; no iOS nativo o SDK recusaria a chave e o aluno cairia no link do Asaas, como no PWA.
  return revenueCatApiKey().length > 0;
}

let revenueCatConfiguredUserId: string | null = null;
// Chamado apos login/restauracao de sessao (ver applyAuthSession). Configura o SDK na primeira
// vez e so troca de usuario (logIn) se um aluno diferente logar no mesmo aparelho.
async function configureRevenueCatIfNeeded(userId: string | null) {
  if (!isNativeStorePurchaseAvailable() || !userId || revenueCatConfiguredUserId === userId) return;
  try {
    if (!revenueCatConfiguredUserId) {
      Purchases.configure({ apiKey: revenueCatApiKey(), appUserID: userId });
    } else {
      await Purchases.logIn(userId);
    }
    revenueCatConfiguredUserId = userId;
  } catch (error) {
    console.error('Falha ao configurar RevenueCat:', error);
  }
}

// Chamado no logout (ver logout()) pra nao deixar a sessao do RevenueCat presa no aluno anterior
// caso outra pessoa faca login no mesmo aparelho.
async function logOutRevenueCatIfNeeded() {
  if (!isNativeStorePurchaseAvailable() || !revenueCatConfiguredUserId) return;
  try {
    await Purchases.logOut();
  } catch {
    // sem tratamento especial - o proximo login reconfigura certo mesmo assim.
  }
  revenueCatConfiguredUserId = null;
}

type NativePurchaseOutcome = { status: 'success' } | { status: 'cancelled' } | { status: 'error'; message: string };

// Usado pelas duas telas de assinatura (Week e Billing) quando a compra e' nativa (loja), em vez
// do link do Asaas. Sem CPF/checkout de servidor aqui: quem cobra e valida e' a propria loja
// (Google Play), o RevenueCat so' repassa o resultado pro nosso backend via webhook.
// 28/12/2026: planId = produto escolhido na tela dos planos (anual, semestral ou mensalidade). Sem planId, o comportamento antigo (mensal de R$ 19,90) continua igual.
async function purchaseNativeSubscription(planId?: string): Promise<NativePurchaseOutcome> {
  try {
    const offerings = await Purchases.getOfferings();
    const pkg = planId ? findPackageByProductId(offerings as never, planId) : pickStorePackage(offerings as never);
    if (!pkg) {
      return { status: 'error', message: 'Assinatura indisponível no momento. Tente novamente mais tarde ou fale com o treinador.' };
    }
    await Purchases.purchasePackage(pkg as never);
    return { status: 'success' };
  } catch (error) {
    const purchasesError = error as { userCancelled?: boolean | null; message?: string };
    if (purchasesError?.userCancelled) {
      return { status: 'cancelled' };
    }
    return { status: 'error', message: purchasesError?.message || 'Nao foi possivel concluir a compra. Tente novamente.' };
  }
}

// O acesso NUNCA e' liberado so' pela confirmacao local do aparelho: depois de comprar/restaurar, o app pede ao SERVIDOR que valide no RevenueCat
// (POST /billing/store/sync, usuario pelo token). Melhor esforco: o webhook do RevenueCat continua sendo a via principal.
// 18/10/2026: retorna se o SERVIDOR confirmou (HTTP 2xx). Resposta de erro (502/503 etc.) ou rede fora = false, para o app nao dizer que o acesso foi atualizado.
async function syncStoreAccess(accessToken: string, automatic = false): Promise<boolean> {
  try {
    const response = await fetch(`${API_URL}/billing/store/sync${automatic ? '?auto=1' : ''}`, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` } });
    return response.ok;
  } catch {
    return false; // sem rede: o proximo ciclo (abrir o app, voltar ao primeiro plano, rotina do servidor) tenta de novo
  }
}

// "Restaurar compras" (exigido pela Apple): recupera a assinatura da conta Apple/Google e pede a validacao ao servidor.
async function restoreNativePurchases(accessToken: string): Promise<{ status: 'restored' | 'none' | 'error'; message: string }> {
  try {
    const info = await Purchases.restorePurchases();
    const synced = await syncStoreAccess(accessToken);
    if (!synced && info.activeSubscriptions.length > 0) {
      return { status: 'error', message: 'Encontramos sua assinatura na loja, mas não consegui confirmar o acesso agora. Tente novamente em instantes.' };
    }
    return info.activeSubscriptions.length > 0
      ? { status: 'restored', message: 'Assinatura restaurada. Atualizando seu acesso...' }
      : { status: 'none', message: 'Nenhuma assinatura ativa foi encontrada nesta conta da loja.' };
  } catch {
    return { status: 'error', message: 'Não foi possível restaurar agora. Tente novamente.' };
  }
}

// Preco REAL da loja (exigencia da Apple: mostrar o preco que a loja vai cobrar). Fora do app nativo, ou se a loja nao responder, usa o texto do servidor.
function StorePriceText({ fallback, prefix = '', suffix = '', style }: { fallback: string; prefix?: string; suffix?: string; style: object }) {
  const [price, setPrice] = useState<string | null>(null);
  useEffect(() => {
    if (!isNativeStorePurchaseAvailable()) return;
    let alive = true;
    const load = () => Purchases.getOfferings().then((offerings) => {
      const label = (pickStorePackage(offerings as never) as { product?: { priceString?: string } } | null)?.product?.priceString;
      if (alive && label) setPrice(`${label} por mes`);
    });
    load().catch(() => { setTimeout(() => { load().catch(() => undefined); }, 2000); });
    return () => { alive = false; };
  }, []);
  return <Text style={style}>{prefix}{price ?? fallback}{suffix}</Text>;
}

// Planos reais da loja para a tela de assinatura (Apple 3.1.2(c)): nome, preco e periodo vem do produto devolvido pelo StoreKit/Play via RevenueCat, nada fixo no codigo.
// So' entra o pacote que o fluxo de compra existente consegue comprar (pickStorePackage) — a tela nunca mostra um plano que o botao nao compra.
function storePeriodLabel(iso: string | null | undefined): string | null {
  const match = /^P(d+)([DWMY])$/.exec(iso ?? '');
  if (!match) return null;
  const n = Number(match[1]);
  const unit = { D: ['dia', 'dias'], W: ['semana', 'semanas'], M: ['mês', 'meses'], Y: ['ano', 'anos'] }[match[2] as 'D' | 'W' | 'M' | 'Y'];
  return n === 1 ? `por ${unit[0]}` : `a cada ${n} ${unit[1]}`;
}
async function loadStorePlanViews(): Promise<StorePlanView[]> {
  const offerings = await Purchases.getOfferings();
  // 28/12/2026: se a oferta dos planos novos existir no RevenueCat, mostra os tres planos. Se nao existir, cai no mensal de sempre.
  const newPlans = (offerings as unknown as { all?: Record<string, { availablePackages?: StorePackageLike[] }> }).all?.[NEW_PLANS_OFFERING_ID]?.availablePackages ?? [];
  if (newPlans.length > 0) {
    const ids = newPlans.map((pkg) => pkg.product?.identifier).filter((id): id is string => !!id);
    const eligible: Record<string, boolean> = {};
    if (Platform.OS === 'ios') {
      // iPhone: o teste gratis so' aparece se a Apple confirmar que esta pessoa pode usar. Sem confirmacao, nao promete.
      try {
        const result = await Purchases.checkTrialOrIntroductoryPriceEligibility(ids);
        for (const id of ids) eligible[id] = result?.[id]?.status === Purchases.INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE;
      } catch { /* sem confirmacao: sem teste na tela */ }
    } else {
      // Android: o SDK ja devolve como padrao a oferta que a pessoa pode usar; o teste so' aparece para quem tem direito.
      for (const id of ids) eligible[id] = true;
    }
    const views = buildPlanViews(newPlans, eligible);
    if (views.length > 0) return views;
  }
  const pkg = pickStorePackage(offerings as never) as { identifier?: string; packageType?: string; product?: { identifier?: string; title?: string; priceString?: string; subscriptionPeriod?: string | null; defaultOption?: { billingPeriod?: { unit?: string; value?: number } | null } | null; introPrice?: { priceString?: string; price?: number; periodNumberOfUnits?: number; periodUnit?: string; cycles?: number } | null } } | null;
  const product = pkg?.product;
  if (!pkg || !product?.priceString) return [];
  // O Google devolve o titulo com o nome do app entre parenteses; o nome do plano e' so' a primeira parte.
  const name = (product.title ?? '').replace(/s*([^)]*)s*$/, '').trim() || 'Panzeri Run';
  const intro = product.introPrice;
  // Periodo da cobranca: o ISO da loja (P1M) e' o caminho normal; se o iOS devolver nulo, usa o proprio produto cadastrado (tipo do pacote, opcao padrao ou o id "mensal").
  // A Apple exige o periodo junto do preco, entao a tela nunca fica sem ele quando o produto e' mensal.
  const optionPeriod = product.defaultOption?.billingPeriod;
  const periodLabel = storePeriodLabel(product.subscriptionPeriod)
    ?? (optionPeriod?.unit === 'MONTH' && optionPeriod.value ? storePeriodLabel(`P${optionPeriod.value}M`) : null)
    ?? (pkg.packageType === 'MONTHLY' || /mensal|monthly/i.test(product.identifier ?? '') ? 'por mês' : null);
  const units: Record<string, [string, string]> = { DAY: ['dia', 'dias'], WEEK: ['semana', 'semanas'], MONTH: ['mês', 'meses'], YEAR: ['ano', 'anos'] };
  let introLabel: string | null = null;
  if (intro && intro.periodNumberOfUnits && intro.periodUnit && units[intro.periodUnit]) {
    const unit = units[intro.periodUnit][intro.periodNumberOfUnits === 1 ? 0 : 1];
    introLabel = intro.price === 0
      ? `Teste gratuito de ${intro.periodNumberOfUnits} ${unit}, depois ${product.priceString}${periodLabel ? ` ${periodLabel}` : ''}.`
      : `Oferta de introdução: ${intro.priceString ?? ''} por ${intro.periodNumberOfUnits} ${unit}.`;
  }
  return [{ id: product.identifier ?? pkg.identifier ?? 'store-plan', name, priceString: product.priceString, periodLabel, introLabel }];
}

// Tela de assinatura da loja usada nos tres pontos de compra (Semana, programa travado e Cobranca). Reaproveita o handler de compra e o restaurar que ja existiam.
function StoreSubscriptionOffer({ accessToken, busy, message, onSubscribe, onRefresh }: { accessToken: string; busy: boolean; message?: string; onSubscribe: () => void; onRefresh: () => void }) {
  return (
    <StoreSubscriptionPaywall
      store={Platform.OS === 'ios' ? 'apple' : 'google'}
      loadPlans={loadStorePlanViews}
      onSubscribe={onSubscribe}
      busy={busy}
      message={message}
      restore={() => restoreNativePurchases(accessToken)}
      onRestored={onRefresh}
      onOpenTerms={() => { void Linking.openURL(LEGAL_TERMS_URL); }}
      onOpenPrivacy={() => { void Linking.openURL(LEGAL_PRIVACY_URL); }}
    />
  );
}

function RestorePurchasesButton({ accessToken, onDone }: { accessToken: string; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  if (!isNativeStorePurchaseAvailable()) return null;
  return (
    <View style={{ gap: 6 }}>
      <Pressable
        disabled={busy}
        accessibilityRole="button"
        onPress={async () => {
          if (busy) return;
          setBusy(true);
          const result = await restoreNativePurchases(accessToken);
          setMessage(result.message);
          setBusy(false);
          if (result.status === 'restored') { onDone(); setTimeout(onDone, 4000); }
        }}
      >
        <Text style={styles.termsLink}>{busy ? 'Restaurando...' : 'Restaurar compras'}</Text>
      </Pressable>
      {message ? <Text style={styles.formHint}>{message}</Text> : null}
      {/* Apple 3.1.2: renovacao automatica, como cancelar e links dos documentos, junto da oferta. */}
      <Text style={styles.formHint}>
        Assinatura mensal com renovação automática, cobrada na sua conta {Platform.OS === 'ios' ? 'Apple' : 'Google Play'}. Para cancelar, {Platform.OS === 'ios' ? 'abra Ajustes > seu nome > Assinaturas' : 'abra a Google Play > Pagamentos e assinaturas > Assinaturas'}, pelo menos 24 horas antes da renovação.{' '}
        <Text style={styles.termsLink} onPress={() => Linking.openURL(LEGAL_TERMS_URL)}>Termos de Uso</Text>{'  ·  '}
        <Text style={styles.termsLink} onPress={() => Linking.openURL(LEGAL_PRIVACY_URL)}>Política de Privacidade</Text>
      </Text>
    </View>
  );
}

// Assinatura comprada na loja so' pode ser cancelada na propria loja. Abre a gestao oficial (URL do RevenueCat quando disponivel).
async function openStoreSubscriptionManagement(report: (message: string) => void): Promise<void> {
  try {
    let url: string | null = null;
    if (isNativeStorePurchaseAvailable()) {
      try { url = (await Purchases.getCustomerInfo()).managementURL ?? null; } catch { url = null; }
    }
    if (!url) url = Platform.OS === 'ios' ? 'https://apps.apple.com/account/subscriptions' : Platform.OS === 'android' ? 'https://play.google.com/store/account/subscriptions' : null;
    if (!url) { report('Cancele pela loja em que assinou (App Store ou Google Play).'); return; }
    await Linking.openURL(url);
  } catch {
    report('Nao consegui abrir a gestao de assinaturas. No iPhone: Ajustes > seu nome > Assinaturas. No Android: Google Play > Assinaturas.');
  }
}

async function restoreAuthSession(): Promise<AuthSession | null> {
  try {
    const raw = await AsyncStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) {
      return null;
    }
    const saved = JSON.parse(raw) as AuthSession;
    if (!saved.refreshToken) {
      await AsyncStorage.removeItem(AUTH_SESSION_KEY);
      return null;
    }
    if (saved.accessToken && isAccessTokenStillValid(saved.accessToken)) {
      return saved;
    }
    const refreshed = await refreshAuthSession(saved.refreshToken, saved);
    if (!refreshed) {
      await AsyncStorage.removeItem(AUTH_SESSION_KEY);
    }
    return refreshed;
  } catch {
    await AsyncStorage.removeItem(AUTH_SESSION_KEY);
    return null;
  }
}

// "Link magico" dos e-mails de aquecimento de prospecto (18/08) — troca o token de uso unico da
// URL (?loginToken=...) por uma sessao de verdade. Proposital: so troca via POST, disparado por
// JS depois da pagina carregar, nunca automaticamente so por causa de um GET na URL — scanners de
// seguranca de e-mail corporativo/Gmail costumam pre-visitar (prefetch) links antes do usuario
// clicar de verdade, e um GET simples gastaria o token de uso unico sem ninguem ter clicado. Se o
// token nao existir/ja tiver sido usado/expirado, falha silenciosamente (nunca mostra erro) e o
// app cai no fluxo normal de login — a pessoa so ve a tela de entrar com e-mail/senha.
async function exchangeLoginLinkIfPresent(): Promise<AuthSession | null> {
  // 28/08, bug real achado testando o primeiro build nativo de verdade (sempre rodou so' como
  // PWA ate hoje): no app nativo, `window` existe (o React Native cria um alias global pra ele)
  // mas `window.location`/`window.history` NAO existem — sao conceito exclusivo de navegador.
  // Acessar `window.location.search` la embaixo lancava excecao nao tratada, a Promise dessa
  // funcao REJEITAVA em vez de resolver, e como o `.then()` que chama isso no App.tsx nao tinha
  // `.catch()`, `setIsRestoringSession(false)` nunca rodava — o app ficava preso pra sempre na
  // tela "Abrindo aplicativo...", especifico de rodar como app nativo (nunca acontecia no PWA).
  // Checa Platform.OS (nao so' `typeof window`) de proposito: essa funcao usa VARIAS APIs so' de
  // navegador (location, history) — checar cada uma feature-by-feature deixaria facil esquecer
  // de proteger a proxima que for adicionada aqui no futuro.
  if (Platform.OS !== 'web') return null;
  const params = new URLSearchParams(window.location.search);
  const token = params.get('loginToken');
  if (!token) return null;

  // Limpa o token da URL imediatamente, sucesso ou nao — nunca deixa o token de uso unico exposto
  // num refresh de pagina (que tentaria trocar de novo e falharia, sem nenhum prejuizo real, mas
  // sem necessidade de manter na barra de enderecos depois do primeiro uso).
  params.delete('loginToken');
  const cleanedSearch = params.toString();
  window.history.replaceState({}, '', window.location.pathname + (cleanedSearch ? `?${cleanedSearch}` : ''));

  try {
    const response = await fetch(`${API_URL}/auth/login-link/exchange`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as AuthResponse;
    if (!data.tokens?.accessToken || !data.tokens.refreshToken) return null;
    return {
      email: data.user?.email ?? '',
      name: data.user?.name ?? '',
      accessToken: data.tokens.accessToken,
      refreshToken: data.tokens.refreshToken,
    };
  } catch {
    return null;
  }
}

function Metric({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <View style={styles.metricCard}>
      <Ionicons name={icon} size={22} color={PRColors.ocean} />
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
}

function SessionCard({
  icon,
  title,
  detail,
  note,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  detail: string;
  note: string;
}) {
  return (
    <View style={styles.sessionCard}>
      <View style={styles.sessionIcon}>
        <Ionicons name={icon} size={22} color="#06122B" />
      </View>
      <View style={styles.sessionText}>
        <Text style={styles.sessionTitle}>{title}</Text>
        <Text style={styles.sessionDetail}>{detail}</Text>
        <Text style={styles.sessionNote}>{note}</Text>
      </View>
    </View>
  );
}

// Etapa 2.1: relatorio deterministico (sem IA) — texto montado dos indicadores calculados; some quando nao ha linhas.
function ExecutionReportCard({ title, lines, updating, collapsible = false }: { title: string; lines?: string[] | null; updating?: boolean; collapsible?: boolean }) {
  // 01/12/2026 (Elton): o relatorio da semana anterior na tela TREINOS pode ser recolhido.
  // 30/12/2026 (Elton): comeca RECOLHIDO; o texto atrapalhava ver o treino. A aluna abre quando quiser.
  const [collapsed, setCollapsed] = useState(collapsible);
  const hasLines = Boolean(lines && lines.length > 0);
  if (!hasLines && !updating) return null;
  const hidden = collapsible && collapsed;
  return (
    <View style={{ gap: 4, padding: 12, borderRadius: 10, backgroundColor: '#eff6ff', marginVertical: 6 }}>
      {collapsible ? (
        <Pressable onPress={() => setCollapsed((value) => !value)} accessibilityRole="button" accessibilityState={{ expanded: !collapsed }} accessibilityLabel={`${title}, ${collapsed ? 'mostrar' : 'recolher'}`} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: '#1e3a8a' }}>{title.toUpperCase()}</Text>
          <Text style={{ fontSize: 12, fontWeight: '700', color: '#1e3a8a' }}>{collapsed ? 'Mostrar ▾' : 'Recolher ▴'}</Text>
        </Pressable>
      ) : <Text style={{ fontSize: 12, fontWeight: '700', color: '#1e3a8a' }}>{title.toUpperCase()}</Text>}
      {updating && !hidden ? <Text style={{ fontSize: 12, fontWeight: '700', color: '#92400e' }}>Em atualização, uma correção recente ainda está sendo processada.</Text> : null}
      {hasLines && !hidden ? lines!.map((line, index) => <Text key={index} style={{ fontSize: 14, color: '#06122B' }}>{line}</Text>) : null}
    </View>
  );
}

// Nome discreto do provedor — nunca "tela Polar": so' um rotulo pequeno sobre a origem do dado,
// o mesmo componente serve pra qualquer provedor futuro (Garmin/COROS/Apple) sem mudar nada aqui.
function ProviderLabel({ provider }: { provider: string | null }) {
  if (!provider) return null;
  const label = provider.charAt(0).toUpperCase() + provider.slice(1);
  return <Text style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>{label}</Text>;
}

function roundKm(value: number) {
  return Math.round(value * 100) / 100;
}

// Prescrito x Realizado (02/10/2026): quando ha' atividade correspondente (SessionExecutionLink
// ATIVO), mostra prescrito x realizado lado a lado — NUNCA como julgamento (vermelho/erro/
// "incompleto"), so' os dados objetivos disponiveis. Linha so' aparece quando o dado existe (nunca
// zero fabricado). Se o valor realizado bate exatamente com o prescrito, mostra so' uma linha (nao
// repete a mesma informacao duas vezes).
// 03/10/2026 — "Ver treino completo": detalhe canonico da execucao (GET /me/activity-reconciliation/:id/detail).
// Provider aparece so' como origem. Null nunca vira zero: cada linha so' aparece quando o dado existe.
// Tipos e corpo do 'Treino completo' em src/activityDetail.tsx (Bloco 1, 04/10/2026).
// Correcao pelo aluno (10/2026): "Vincular a treino prescrito" (atividade extra), "Trocar treino" e "Desfazer vinculo" (atividade vinculada).
// O app so' mostra o que a API devolve (treinos validos para a atividade) e envia a escolha; quem valida e grava e' o servico de vinculos.
function confirmAsync(title: string, message: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) => {
    Alert.alert(title, message, [{ text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) }, { text: 'Confirmar', onPress: () => resolve(true) }], { cancelable: true, onDismiss: () => resolve(false) });
  });
}

type LinkOption = {
  id: string; title: string; modality: string; isoDate: string; durationMin: number | null; distanceKm: number | null; hasFeedback: boolean;
  linkedToThisActivity: boolean; linkedToAnotherActivity: boolean; compatibility: { needsConfirmation: boolean; reasons: string[] };
};
type LinkExtra = { role?: 'part'; confirmIncompatible?: boolean; keepFeedback?: 'session' | 'activity'; confirmMove?: boolean };

// Conciliacao (30/10/2026): TODA atividade tem a opcao de vincular, a qualquer treino prescrito de qualquer semana. Quando os dados nao parecem compativeis o app
// mostra o aviso e a aluna confirma; quando o treino e a atividade ja tem feedback, ela escolhe qual manter (o outro fica guardado). Nunca apaga nada.
// Botoes pequenos e coloridos das atividades (18/12/2026, pedido de Elton).
const activityChip = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 38, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 19, borderWidth: 1, backgroundColor: '#FFFFFF' },
  text: { fontSize: 13, fontWeight: '800' },
});

function ActivityLinkControls({ activityLogId, linked, accessToken, onChanged, confirmedAt }: { activityLogId: string; linked: boolean; accessToken: string; onChanged: () => void; confirmedAt?: string | null }) {
  const [options, setOptions] = React.useState<LinkOption[] | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState('');
  const [feedbackChoice, setFeedbackChoice] = React.useState<{ option: LinkOption; extra: LinkExtra } | null>(null);
  // Tirar a atividade da analise (01/11/2026): "ignorar" (fica guardada, reversivel) ou "excluir" (apaga os detalhes). As duas a tiram de volume, carga, evolucao e IA.
  const [removal, setRemoval] = React.useState<{ mode: 'ignored' | 'deleted'; reason: string } | null>(null);
  const headers = { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' };
  // Na web/PWA a confirmacao e' feita DENTRO do app (window.confirm no PWA do iPhone pode deixar a tela sem responder ao toque depois do dialogo nativo).
  const [pendingConfirm, setPendingConfirm] = React.useState<{ title: string; message: string; resolve: (ok: boolean) => void } | null>(null);
  function ask(title: string, message: string): Promise<boolean> {
    if (Platform.OS !== 'web') return confirmAsync(title, message);
    return new Promise((resolve) => setPendingConfirm({ title, message, resolve }));
  }
  function answer(ok: boolean) {
    pendingConfirm?.resolve(ok);
    setPendingConfirm(null);
  }

  async function openOptions() {
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch(`${API_URL}/me/activity-reconciliation/${activityLogId}/linkable-sessions`, { headers });
      if (!response.ok) throw new Error();
      const list = (await response.json()) as LinkOption[];
      setOptions(list);
      if (list.length === 0) setMessage('Não encontrei treinos prescritos perto da data desta atividade.');
    } catch {
      setMessage('Não foi possível carregar os treinos agora.');
    } finally {
      setBusy(false);
    }
  }

  async function post(path: 'unlink' | 'classify' | 'confirm', body: Record<string, unknown>) {
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch(`${API_URL}/me/activity-reconciliation/${activityLogId}/${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { message?: string } | null;
        setMessage(payload?.message ?? 'Não foi possível salvar agora.');
        return;
      }
      setOptions(null);
      onChanged();
    } catch {
      setMessage('Não foi possível salvar agora.');
    } finally {
      setBusy(false);
    }
  }

  async function link(option: LinkOption, extra: LinkExtra = {}) {
    setBusy(true);
    setMessage('');
    let ok = false;
    let payload: { code?: string; message?: string; reasons?: string[] } | null = null;
    try {
      const response = await fetch(`${API_URL}/me/activity-reconciliation/${activityLogId}/link`, { method: 'POST', headers, body: JSON.stringify({ trainingSessionId: option.id, ...extra }) });
      ok = response.ok;
      if (!ok) payload = await response.json().catch(() => null);
    } catch {
      setMessage('Não foi possível salvar agora.');
      setBusy(false);
      return;
    }
    setBusy(false);
    if (ok) { setOptions(null); setFeedbackChoice(null); onChanged(); return; }
    if (payload?.code === 'needs_confirmation') {
      const confirmed = await ask('Os dados parecem diferentes', `${(payload.reasons ?? []).join('\n')}\n\nConfirma que esta atividade foi este treino?`);
      if (confirmed) await link(option, { ...extra, confirmIncompatible: true });
      return;
    }
    if (payload?.code === 'date_conflict') {
      const confirmed = await ask('Já existe um treino nesse dia', payload.message ?? 'Já existe um treino da mesma modalidade no dia em que você fez. Quer mover mesmo assim?');
      if (confirmed) await link(option, { ...extra, confirmMove: true });
      return;
    }
    if (payload?.code === 'feedback_choice_required') { setFeedbackChoice({ option, extra }); return; }
    setMessage(payload?.message ?? 'Não foi possível salvar agora.');
  }

  async function choose(option: LinkOption, extra: LinkExtra = {}) {
    const title = extra.role === 'part' ? 'Adicionar como parte do treino' : 'Vincular atividade';
    const replaces = extra.role !== 'part' && option.linkedToAnotherActivity ? '\n\nEsse treino já tinha outra atividade vinculada; ela passará a ser uma atividade extra.' : '';
    const ok = await ask(title, `Confirma que esta atividade foi o treino "${option.title}" de ${option.isoDate.split('-').reverse().join('/')}? O seu feedback será mantido. Se você fez em outro dia, o treino passa para o dia em que você realmente fez.${replaces}`);
    if (ok) await link(option, extra);
  }

  async function unlink() {
    const ok = await ask('Desfazer vínculo', 'Esta atividade deixará de ser contada como esse treino e passará a ser uma atividade extra. O feedback do treino será mantido. Se o treino tinha sido movido para o dia em que você fez, ele volta ao dia prescrito.');
    if (ok) await post('unlink', {});
  }

  async function submitRemoval() {
    if (!removal) return;
    // 15/12/2026 (caso Duane): a aluna apagou sem querer o registro do Panzeri Run junto com o do relógio. Só a cópia sai quando o motivo é "já está registrado"; qualquer outro motivo
    // retira o treino inteiro, e isso precisa de uma confirmação que diga isso com todas as letras.
    if (removal.reason !== 'same_workout_registered') {
      const ok = await ask('Apagar o treino inteiro?', `Isto tira TODOS os registros deste treino, inclusive o que você fez no Panzeri Run e o do relógio.${removal.mode === 'deleted' ? '\n\nComo você escolheu Excluir, os detalhes são apagados e NÃO voltam.' : '\n\nComo você escolheu Ignorar, dá para desfazer depois.'}\n\nSe o treino aparece duas vezes, volte e escolha "É o mesmo treino que já está registrado".`);
      if (!ok) return;
    } else if (removal.mode === 'deleted') {
      const ok = await ask('Excluir a cópia?', 'Só a cópia repetida será excluída e os detalhes dela não voltam. O registro principal do treino continua.');
      if (!ok) return;
    }
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch(`${API_URL}/me/activity-reconciliation/${activityLogId}/exclude`, { method: 'POST', headers, body: JSON.stringify(removal) });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { message?: string } | null;
        setMessage(payload?.message ?? 'Não foi possível salvar agora.');
        return;
      }
      setRemoval(null);
      onChanged();
    } catch {
      setMessage('Não foi possível salvar agora.');
    } finally {
      setBusy(false);
    }
  }

  if (pendingConfirm) {
    return (
      <View style={{ gap: 8, marginTop: 6 }}>
        <Text style={{ fontSize: 14, fontWeight: '700' }}>{pendingConfirm.title}</Text>
        <Text style={{ fontSize: 13, color: '#475569' }}>{pendingConfirm.message}</Text>
        <Pressable style={styles.secondaryOutlineButton} onPress={() => answer(true)}><Text style={styles.secondaryOutlineButtonText}>Confirmar</Text></Pressable>
        <Pressable style={styles.secondaryOutlineButton} onPress={() => answer(false)}><Text style={styles.secondaryOutlineButtonText}>Cancelar</Text></Pressable>
      </View>
    );
  }

  if (feedbackChoice) {
    return (
      <View style={{ gap: 8, marginTop: 6 }}>
        <Text style={{ fontSize: 14, fontWeight: '700' }}>Qual feedback manter?</Text>
        <Text style={{ fontSize: 13, color: '#475569' }}>Os dois registros têm feedback. Escolha qual fica como principal; o outro continua guardado, nada é apagado.</Text>
        <Pressable style={[styles.secondaryOutlineButton, busy && styles.disabledButton]} disabled={busy} onPress={() => link(feedbackChoice.option, { ...feedbackChoice.extra, keepFeedback: 'session' })}>
          <Text style={styles.secondaryOutlineButtonText}>Manter o feedback do treino</Text>
        </Pressable>
        <Pressable style={[styles.secondaryOutlineButton, busy && styles.disabledButton]} disabled={busy} onPress={() => link(feedbackChoice.option, { ...feedbackChoice.extra, keepFeedback: 'activity' })}>
          <Text style={styles.secondaryOutlineButtonText}>Manter o feedback da atividade</Text>
        </Pressable>
        <Pressable onPress={() => setFeedbackChoice(null)}><Text style={{ fontSize: 12, color: '#64748b', textAlign: 'center' }}>Cancelar</Text></Pressable>
        {message ? <Text style={{ fontSize: 12, color: '#b91c1c' }}>{message}</Text> : null}
      </View>
    );
  }

  if (removal) {
    const reasons: Array<[string, string]> = [
      ['same_workout_registered', 'É o mesmo treino que já está registrado'],
      ['not_mine_or_error', 'Não é minha atividade ou o relógio errou'],
      ['dont_count', 'Não quero que conte'],
      ['other', 'Outro motivo'],
    ];
    const choiceStyle = (selected: boolean) => [styles.secondaryOutlineButton, selected && { borderColor: '#132A54', backgroundColor: '#E8F2FA' }, busy && styles.disabledButton];
    return (
      <View style={{ gap: 8, marginTop: 6 }}>
        <Text style={{ fontSize: 14, fontWeight: '700' }}>Tirar esta atividade da análise</Text>
        <Text style={{ fontSize: 13, color: '#475569' }}>Ela deixa de contar no volume, na carga, na sua evolução e no programa de treino. Se o motivo for "é o mesmo treino que já está registrado", só a cópia repetida sai e o registro principal continua. Com qualquer outro motivo, saem todos os registros deste treino (relógio e Panzeri Run, por exemplo). O feedback que você escreveu é mantido.</Text>
        <Pressable style={choiceStyle(removal.mode === 'ignored')} disabled={busy} onPress={() => setRemoval({ ...removal, mode: 'ignored' })} accessibilityRole="radio" accessibilityState={{ selected: removal.mode === 'ignored' }}>
          <Text style={styles.secondaryOutlineButtonText}>Ignorar</Text>
        </Pressable>
        <Text style={{ fontSize: 11, color: '#64748b' }}>Fica guardada, mas não conta em nada. Você pode desfazer depois.</Text>
        <Pressable style={choiceStyle(removal.mode === 'deleted')} disabled={busy} onPress={() => setRemoval({ ...removal, mode: 'deleted' })} accessibilityRole="radio" accessibilityState={{ selected: removal.mode === 'deleted' }}>
          <Text style={styles.secondaryOutlineButtonText}>Excluir</Text>
        </Pressable>
        <Text style={{ fontSize: 11, color: '#64748b' }}>Apaga os detalhes (percurso, frequência cardíaca...) e não dá para desfazer.</Text>
        <Text style={{ fontSize: 13, fontWeight: '700' }}>Motivo:</Text>
        {reasons.map(([value, label]) => (
          <Pressable key={value} style={choiceStyle(removal.reason === value)} disabled={busy} onPress={() => setRemoval({ ...removal, reason: value })} accessibilityRole="radio" accessibilityState={{ selected: removal.reason === value }}>
            <Text style={styles.secondaryOutlineButtonText}>{label}</Text>
          </Pressable>
        ))}
        <Pressable style={[styles.secondaryOutlineButton, busy && styles.disabledButton]} disabled={busy} onPress={() => void submitRemoval()}>
          <Text style={styles.secondaryOutlineButtonText}>{busy ? 'Salvando...' : removal.mode === 'deleted' ? 'Confirmar exclusão' : 'Confirmar'}</Text>
        </Pressable>
        <Pressable onPress={() => { setRemoval(null); setMessage(''); }}><Text style={{ fontSize: 12, color: '#64748b', textAlign: 'center' }}>Cancelar</Text></Pressable>
        {message ? <Text style={{ fontSize: 12, color: '#b91c1c' }}>{message}</Text> : null}
      </View>
    );
  }

  return (
    <View style={{ gap: 6, marginTop: 6 }}>
      {options == null ? (
        <>
          {/* 18/12/2026 (pedido de Elton): botoes menores, em fila, com cor e icone para dar destaque sem ocupar a tela. */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Pressable style={[activityChip.base, { backgroundColor: '#132A54', borderColor: '#132A54' }, busy && styles.disabledButton]} disabled={busy} onPress={openOptions} accessibilityRole="button">
            <Ionicons name="link-outline" size={15} color="#FFFFFF" />
            <Text style={[activityChip.text, { color: '#FFFFFF' }]}>{busy ? 'Carregando...' : linked ? 'Trocar treino vinculado' : 'Vincular a um treino'}</Text>
          </Pressable>
          {linked ? (
            <Pressable style={[activityChip.base, { borderColor: '#94a3b8' }, busy && styles.disabledButton]} disabled={busy} onPress={unlink} accessibilityRole="button">
              <Ionicons name="unlink-outline" size={15} color="#334155" />
              <Text style={[activityChip.text, { color: '#334155' }]}>Desfazer vínculo</Text>
            </Pressable>
          ) : (
            <Pressable style={[activityChip.base, { borderColor: '#84B800', backgroundColor: '#F1FBD6' }, busy && styles.disabledButton]} disabled={busy} onPress={() => post('classify', { kind: 'daily' })} accessibilityRole="button">
              <Ionicons name="repeat-outline" size={15} color="#4D6B00" />
              <Text style={[activityChip.text, { color: '#4D6B00' }]}>É rotina do dia a dia</Text>
            </Pressable>
          )}
          {/* "Confirmar atividade" (31/12/2026): a aluna diz que o card esta certo. So' registra; nao muda nenhuma conta. */}
          {confirmedAt === undefined ? null : confirmedAt ? (
            <View style={[activityChip.base, { borderColor: '#84B800', backgroundColor: '#F1FBD6' }]}>
              <Ionicons name="checkmark-circle" size={15} color="#4D6B00" />
              <Text style={[activityChip.text, { color: '#4D6B00' }]}>Atividade confirmada</Text>
            </View>
          ) : (
            <Pressable style={[activityChip.base, { borderColor: '#132A54', backgroundColor: '#FFFFFF' }, busy && styles.disabledButton]} disabled={busy} onPress={() => post('confirm', {})} accessibilityRole="button">
              <Ionicons name="checkmark-circle-outline" size={15} color="#132A54" />
              <Text style={[activityChip.text, { color: '#132A54' }]}>Confirmar atividade</Text>
            </Pressable>
          )}
          <Pressable style={[activityChip.base, { borderColor: '#E7B4B4', backgroundColor: '#FFF5F5' }, busy && styles.disabledButton]} disabled={busy} onPress={() => { setMessage(''); setRemoval({ mode: 'ignored', reason: 'same_workout_registered' }); }} accessibilityRole="button">
            <Ionicons name="eye-off-outline" size={15} color="#B91C1C" />
            <Text style={[activityChip.text, { color: '#B91C1C' }]}>Excluir ou ignorar</Text>
          </Pressable>
          </View>
          <Text style={{ fontSize: 11, color: '#64748b' }}>{linked ? 'Excluir ou ignorar: use se for o mesmo treino que você já registrou, ou se o relógio errou. A atividade sai do volume, da carga e do programa.' : '“Rotina do dia a dia” vale como exercício extra e entra na sua carga. “Excluir ou ignorar”: use se for o mesmo treino que você já registrou, ou se o relógio errou; a atividade sai do volume, da carga e do programa.'}</Text>
        </>
      ) : (
        <>
          <Text style={{ fontSize: 13, fontWeight: '700' }}>Escolha o treino:</Text>
          <Text style={{ fontSize: 12, color: '#475569' }}>O relógio parou e você recomeçou? Vincule a primeira atividade ao treino. Na segunda, escolha o mesmo treino e toque em “Adicionar como parte deste treino”: as duas contam como um treino só.</Text>
          {options.map((option) => (
            <View key={option.id} style={{ gap: 4 }}>
              <Pressable style={[styles.secondaryOutlineButton, (busy || option.linkedToThisActivity) && styles.disabledButton]} disabled={busy || option.linkedToThisActivity} onPress={() => choose(option)}>
                <Text style={styles.secondaryOutlineButtonText}>{`${option.isoDate.split('-').reverse().slice(0, 2).join('/')} · ${option.title}${option.linkedToThisActivity ? ' (atual)' : option.linkedToAnotherActivity ? ' (já vinculado a outra atividade)' : ''}`}</Text>
              </Pressable>
              <Text style={{ fontSize: 11, color: '#64748b' }}>
                {[option.durationMin ? `${Math.round(option.durationMin)} min` : null, option.distanceKm ? `${String(option.distanceKm).replace('.', ',')} km` : null, option.hasFeedback ? 'já tem feedback' : null].filter(Boolean).join(' · ')}
                {option.compatibility.needsConfirmation ? '  ·  pode não corresponder' : ''}
              </Text>
              {option.linkedToAnotherActivity && !option.linkedToThisActivity ? (
                <Pressable style={[styles.secondaryOutlineButton, busy && styles.disabledButton]} disabled={busy} onPress={() => choose(option, { role: 'part' })} accessibilityRole="button">
                  <Text style={styles.secondaryOutlineButtonText}>Adicionar como parte deste treino</Text>
                </Pressable>
              ) : null}
            </View>
          ))}
          <Pressable onPress={() => { setOptions(null); setMessage(''); }}><Text style={{ fontSize: 12, color: '#64748b', textAlign: 'center' }}>Cancelar</Text></Pressable>
        </>
      )}
      {message ? <Text style={{ fontSize: 12, color: '#b91c1c' }}>{message}</Text> : null}
    </View>
  );
}

// Atividades que a aluna (ou o treinador) IGNOROU (01/11/2026): ficam guardadas e fora de toda analise; aqui ela pode desfazer. So' aparece quando existe alguma.
// As EXCLUIDAS nao aparecem (os detalhes foram apagados, nao ha o que recuperar).
type IgnoredActivity = { id: string; provider: string; startedAt: string; utcOffsetMinutes: number | null; sport: string | null; durationSec: number | null; distanceMeters: number | null; excludedBy: string | null; exclusionReason: string | null };
const IGNORED_REASON_LABEL: Record<string, string> = {
  same_workout_registered: 'é o mesmo treino que já estava registrado',
  not_mine_or_error: 'não era minha ou o relógio errou',
  dont_count: 'não queria que contasse',
  other: 'outro motivo',
};
function IgnoredActivitiesSection({ accessToken, refreshKey, onChanged }: { accessToken: string; refreshKey?: unknown; onChanged: () => void }) {
  const [items, setItems] = React.useState<IgnoredActivity[]>([]);
  const [open, setOpen] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState('');
  const load = React.useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/me/activity-reconciliation/ignored`, { headers: { Authorization: `Bearer ${accessToken}` } });
      if (!response.ok) return;
      setItems((await response.json()) as IgnoredActivity[]);
    } catch {
      // sem a lista, a tela segue normal
    }
  }, [accessToken]);
  React.useEffect(() => { void load(); }, [load, refreshKey]);

  async function restore(id: string) {
    setBusyId(id);
    setMessage('');
    try {
      const response = await fetch(`${API_URL}/me/activity-reconciliation/${id}/restore`, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` } });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { message?: string } | null;
        setMessage(payload?.message ?? 'Não foi possível desfazer agora.');
        return;
      }
      await load();
      onChanged();
    } catch {
      setMessage('Não foi possível desfazer agora.');
    } finally {
      setBusyId(null);
    }
  }

  if (items.length === 0) return null;
  const dayOf = (item: IgnoredActivity) => new Date(new Date(item.startedAt).getTime() + (item.utcOffsetMinutes ?? -180) * 60_000).toISOString().slice(0, 10).split('-').reverse().slice(0, 2).join('/');
  return (
    <View style={styles.coachBox}>
      <Pressable onPress={() => setOpen((current) => !current)} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <Text style={styles.formSectionTitle}>{`Atividades ignoradas (${items.length}) ${open ? '▲' : '▼'}`}</Text>
      </Pressable>
      {open ? (
        <View style={{ gap: 8 }}>
          <Text style={styles.copyTight}>Estas atividades ficam guardadas, mas não contam no volume, na carga nem no programa. Toque em desfazer para voltarem a contar.</Text>
          {items.map((item) => (
            <View key={item.id} style={{ gap: 4 }}>
              <Text style={{ fontSize: 13, fontWeight: '600' }}>
                {[dayOf(item), item.sport ?? 'atividade', item.distanceMeters != null ? `${(item.distanceMeters / 1000).toFixed(1).replace('.', ',')} km` : null, item.durationSec != null ? `${Math.round(item.durationSec / 60)} min` : null].filter(Boolean).join(' · ')}
              </Text>
              <Text style={{ fontSize: 11, color: '#64748b' }}>{`${item.excludedBy === 'coach' ? 'Ignorada pelo treinador' : 'Ignorada por você'}${item.exclusionReason ? ` · ${IGNORED_REASON_LABEL[item.exclusionReason] ?? item.exclusionReason}` : ''}`}</Text>
              <Pressable style={[styles.secondaryOutlineButton, busyId === item.id && styles.disabledButton]} disabled={busyId === item.id} onPress={() => void restore(item.id)}>
                <Text style={styles.secondaryOutlineButtonText}>{busyId === item.id ? 'Desfazendo...' : 'Desfazer (voltar a contar)'}</Text>
              </Pressable>
            </View>
          ))}
          {message ? <Text style={{ fontSize: 12, color: '#b91c1c' }}>{message}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

// Modal "Treino completo" (detalhe da atividade do relogio). Usado pelo botao de cada treino e pelas Melhores marcas (que abrem o treino da marca).
function ActivityDetailModal({ activityLogId, accessToken, visible, onClose }: { activityLogId: string; accessToken: string; visible: boolean; onClose: () => void }) {
  const [detail, setDetail] = useState<ActivityDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  // Modal em tela cheia no iOS fica ATRAS do status bar/notch: sem respeitar a area segura superior o titulo e o "Fechar" ficavam
  // sob o status bar (inacessiveis). No Android o Modal ja' comeca abaixo da barra de status — nao adicionar nada la'.
  const safeAreaInsets = useSafeAreaInsets();
  const modalTopInset = Platform.OS === 'ios' ? safeAreaInsets.top : 0;

  useEffect(() => {
    if (!visible || (detail && detail.activityLogId === activityLogId)) return;
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    (async () => {
      try {
        // 13/11/2026: ?pace=estimated = este app sabe mostrar o ritmo ESTIMADO pelo GPS com o aviso (apps antigos nao pedem e nao o recebem).
        const response = await fetch(`${API_URL}/me/activity-reconciliation/${activityLogId}/detail?pace=estimated`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (cancelled) return;
        if (!response.ok) { setFailed(true); return; }
        setDetail((await response.json()) as ActivityDetail);
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [visible, activityLogId, accessToken, detail]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#fff' }}>
        {/* Cabecalho FIXO (fora do ScrollView): so' o conteudo do relatorio rola. */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 12, paddingTop: modalTopInset + 12, borderBottomWidth: 1, borderBottomColor: '#e5e7eb', backgroundColor: '#fff' }}>
          <Text style={{ fontSize: 17, fontWeight: '700' }}>Treino completo</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Fechar" hitSlop={12} onPress={onClose} style={{ paddingVertical: 8, paddingHorizontal: 8 }}>
            <Text style={{ fontSize: 15, color: '#132A54', fontWeight: '600' }}>Fechar</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
          {loading ? <Text style={{ color: '#64748b' }}>Carregando...</Text> : null}
          {failed ? <Text style={{ color: '#b91c1c' }}>Não consegui carregar o detalhe agora.</Text> : null}
          {detail && detail.activityLogId === activityLogId ? <ActivityDetailBody detail={detail} /> : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

// Cartao de compartilhar da musculacao: so' quando a sessao e' de forca e algum exercicio tem grupo conhecido na biblioteca (ou e' fortalecimento para corredores).
type SessionShare = { kind: 'run'; route?: RouteData } | { kind: 'strength'; title: string; dateLabel: string; durationMin: number | null; informedMin: number | null; exercises: NonNullable<Extract<WeekPlanSession['structure'], { type: 'strength' }>['exercises']>; runner: boolean };
function sessionShareFor(session: WeekPlanSession): SessionShare | null {
  const structure = session.structure;
  if (structure?.type === 'strength') {
    const exercises = structure.exercises ?? [];
    const runner = structure.category === 'Fortalecimento para corredores';
    const can = runner ? exercises.length > 0 : strengthShareData(exercises).groups.length > 0;
    return can ? { kind: 'strength', title: session.title, dateLabel: session.date, durationMin: session.estimatedStrengthMin ?? session.durationMin ?? null, informedMin: session.completion && session.completion.status !== 'missed' ? session.completion.durationMin ?? null : null, exercises, runner } : null;
  }
  if (session.realized) return { kind: 'run' };
  // Treino extra (06/12/2026, Elton: extras nao tinham compartilhar): vindo do relogio, usa a atividade; digitado a mao, monta o cartao com os numeros que a aluna informou (sem percurso).
  if (session.isAlternative && session.alternativeActivityLogId) return { kind: 'run' };
  // Corrida registrada a mao (extra ou nao) tambem compartilha, com os numeros informados.
  const done = session.completion && session.completion.status !== 'missed' ? session.completion : null;
  if (done && (isRunSession(session) || session.modality === 'bike')) {
    const route = manualRunRoute({ isoDate: session.isoDate ?? null, completedAt: done.completedAt, distanceKm: done.distanceKm, durationMin: done.durationMin, avgPaceSecondsKm: done.avgPaceSecondsKm, sport: session.modality === 'bike' ? 'bike' : 'corrida' });
    if (route) return { kind: 'run', route };
  }
  // Musculacao ou fortalecimento digitado a mao (22/12/2026, Elton): sem lista de exercicios, o cartao usa o tempo informado e os modelos que nao dependem de exercicios.
  if (done && (session.modality === 'forca' || session.modality === 'fortalecimento_corredores') && session.structure?.type !== 'strength') {
    return { kind: 'strength', title: session.title, dateLabel: session.date, durationMin: session.durationMin ?? null, informedMin: done.durationMin ?? null, exercises: [], runner: session.modality === 'fortalecimento_corredores' };
  }
  return null;
}

// UM unico botao Compartilhar por treino, qualquer que seja a atividade (ordem de Elton, 02/12/2026): ele abre o cartao certo (musculacao ou corrida).
function ActivityDetailButton({ activityLogId, accessToken, share }: { activityLogId: string | null; accessToken: string; share: SessionShare | null }) {
  const [open, setOpen] = useState(false);
  const [sharing, setSharing] = useState(false);
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 18, alignItems: 'center' }}>
        {activityLogId ? (
          <Pressable onPress={() => setOpen(true)} style={{ alignSelf: 'flex-start', marginTop: 8, paddingVertical: 6 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#132A54' }}>Ver treino completo ›</Text>
          </Pressable>
        ) : null}
        {share ? (
          <Pressable onPress={() => setSharing(true)} style={{ alignSelf: 'flex-start', marginTop: 8, paddingVertical: 6 }} accessibilityRole="button">
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#132A54' }}>Compartilhar ›</Text>
          </Pressable>
        ) : null}
      </View>
      {activityLogId ? <ActivityDetailModal activityLogId={activityLogId} accessToken={accessToken} visible={open} onClose={() => setOpen(false)} /> : null}
      {share ? (
        <Modal visible={sharing} animationType="slide" onRequestClose={() => setSharing(false)}>
          {sharing && share.kind === 'strength' ? <StrengthShareScreen title={share.title} dateLabel={share.dateLabel} durationMin={share.durationMin} informedMin={share.informedMin} exercises={share.exercises} kind={share.runner ? 'runner' : 'gym'} activityLogId={activityLogId} apiUrl={API_URL} accessToken={accessToken} onClose={() => setSharing(false)} /> : null}
          {sharing && share.kind === 'run' && share.route ? <ShareActivityScreen apiUrl={API_URL} accessToken={accessToken} source={{ route: share.route }} onClose={() => setSharing(false)} /> : null}
          {sharing && share.kind === 'run' && !share.route && activityLogId ? <ShareActivityScreen apiUrl={API_URL} accessToken={accessToken} source={{ activityLogId }} onClose={() => setSharing(false)} /> : null}
        </Modal>
      ) : null}
    </>
  );
}

function RealizedComparisonCard({
  realized,
  prescribedDistanceKm,
  prescribedDurationMin,
}: {
  realized?: RealizedActivity | null;
  prescribedDistanceKm?: number | null;
  prescribedDurationMin?: number | null;
}) {
  if (!realized) return null;
  const realizedDistanceKm = realized.distanceKm != null ? roundKm(realized.distanceKm) : null;
  const realizedDurationMin = realized.durationMin != null ? Math.round(realized.durationMin) : null;
  const distanceDiffers = realizedDistanceKm != null && prescribedDistanceKm != null && realizedDistanceKm !== roundKm(prescribedDistanceKm);
  const durationDiffers = realizedDurationMin != null && prescribedDurationMin != null && realizedDurationMin !== Math.round(prescribedDurationMin);

  return (
    <View style={{ backgroundColor: '#F3F5FA', borderRadius: 10, padding: 12, marginBottom: 12, gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Ionicons name="checkmark-circle" size={16} color="#132A54" />
        <Text style={{ fontSize: 13, fontWeight: '700', color: '#132A54' }}>Realizado</Text>
      </View>
      {realizedDistanceKm != null ? (
        distanceDiffers ? (
          <Text style={{ fontSize: 13, color: '#132A54' }}>Prescrito: {roundKm(prescribedDistanceKm!)} km  ·  Realizado: {realizedDistanceKm} km</Text>
        ) : (
          <Text style={{ fontSize: 13, color: '#132A54' }}>Distancia: {realizedDistanceKm} km</Text>
        )
      ) : null}
      {realizedDurationMin != null ? (
        durationDiffers ? (
          <Text style={{ fontSize: 13, color: '#132A54' }}>Duracao prescrita: {Math.round(prescribedDurationMin!)} min  ·  Realizada: {realizedDurationMin} min</Text>
        ) : (
          <Text style={{ fontSize: 13, color: '#132A54' }}>Duracao: {realizedDurationMin} min</Text>
        )
      ) : null}
      {realized.avgPaceSecondsKm ? (
        <Text style={{ fontSize: 13, color: '#132A54' }}>Ritmo medio: {paceSecondsToInput(realized.avgPaceSecondsKm)}/km</Text>
      ) : null}
      {realized.avgHeartRateBpm ? (
        <Text style={{ fontSize: 13, color: '#132A54' }}>FC media: {realized.avgHeartRateBpm} bpm{realized.maxHeartRateBpm ? ` (max ${realized.maxHeartRateBpm})` : ''}</Text>
      ) : null}
      <ProviderLabel provider={realized.provider} />
    </View>
  );
}

// Atividade 'alternative' — nao corresponde a nenhuma prescricao aplicavel. Card independente,
// mesmo padrao visual do SessionPrescription mas sem nenhuma referencia a "substituicao"/"extra".
// So' recebe atividades AINDA NAO materializadas (sessionId null) — uma vez materializada, ela
// passa a renderizar atraves do card/formulario de sessao normal (ver synthesizeAlternativeSession
// em groupedSessions), entao este componente nunca precisa saber de feedback ja existente.
function AlternativeActivityCard({ activity, accessToken, onMaterialized, highlighted }: { activity: AlternativeActivity; accessToken: string; onMaterialized: () => void; highlighted?: boolean }) {
  const distanceKm = activity.distanceKm != null ? roundKm(activity.distanceKm) : null;
  const durationMin = activity.durationMin != null ? Math.round(activity.durationMin) : null;
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState('');
  // Conciliacao (30/10/2026): com treino prescrito plausivel no mesmo dia, a API pergunta antes de criar um segundo feedback.
  const [question, setQuestion] = React.useState<Array<{ id: string; title: string; isoDate: string; hasFeedback: boolean }> | null>(null);
  const [sportMenuOpen, setSportMenuOpen] = React.useState(false);

  // Escolha do esporte (31/12/2026): vale nas contas; a tela recarrega e o icone do calendario acompanha.
  async function chooseSport(sport: string | null) {
    if (!activity.activityLogId) return;
    setSubmitting(true);
    setError('');
    try {
      const response = await fetch(`${API_URL}/me/activity-reconciliation/${activity.activityLogId}/sport`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ sport }),
      });
      if (!response.ok) throw new Error();
      setSportMenuOpen(false);
      onMaterialized();
    } catch {
      setError('Não foi possível agora. Tente novamente em instantes.');
    } finally {
      setSubmitting(false);
    }
  }

  async function registerFeedback(force = false) {
    if (!activity.activityLogId) return;
    setSubmitting(true);
    setError('');
    try {
      const response = await fetch(`${API_URL}/me/activity-reconciliation/${activity.activityLogId}/materialize`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ force }),
      });
      if (!response.ok) throw new Error();
      const data = (await response.json().catch(() => null)) as { needsLinkQuestion?: boolean; candidates?: Array<{ id: string; title: string; isoDate: string; hasFeedback: boolean }> } | null;
      if (data?.needsLinkQuestion && data.candidates) { setQuestion(data.candidates); return; }
      setQuestion(null);
      onMaterialized();
    } catch {
      setError('Não foi possível agora. Tente novamente em instantes.');
    } finally {
      setSubmitting(false);
    }
  }

  async function linkTo(sessionId: string) {
    if (!activity.activityLogId) return;
    setSubmitting(true);
    setError('');
    try {
      const response = await fetch(`${API_URL}/me/activity-reconciliation/${activity.activityLogId}/link`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ trainingSessionId: sessionId }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { message?: string } | null;
        setError(payload?.message ?? 'Não foi possível agora. Tente novamente em instantes.');
        return;
      }
      setQuestion(null);
      onMaterialized();
    } catch {
      setError('Não foi possível agora. Tente novamente em instantes.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={[styles.weekSessionCard, { backgroundColor: '#F5F6F9', borderColor: highlighted ? '#132A54' : '#DBDFE6', borderWidth: highlighted ? 2 : 1 }]}>
      <View style={{ padding: 14, gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Ionicons name={iconForModality(activity.modality ?? 'outra')} size={18} color="#475569" />
          <Text style={styles.sessionTitle}>{alternativeTitle(activity)}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ fontSize: 12, color: '#64748b', fontWeight: '600' }}>{activity.sport?.own ? `${activity.sport.own}: você já faz` : 'Atividade alternativa'}</Text>
          {activity.activityLogId ? (
            <Pressable onPress={() => setSportMenuOpen((open) => !open)} disabled={submitting} accessibilityRole="button" accessibilityLabel="Escolher qual foi a atividade" hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 2, borderWidth: 1, borderColor: '#94a3b8', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2 }}>
              <Text style={{ fontSize: 11, color: '#334155', fontWeight: '700' }}>Qual foi?</Text>
              <Ionicons name={sportMenuOpen ? 'chevron-up' : 'chevron-down'} size={13} color="#334155" />
            </Pressable>
          ) : null}
        </View>
        {sportMenuOpen ? (
          <View style={{ backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DBDFE6', borderRadius: 10, padding: 8, gap: 2, marginVertical: 4 }}>
            <Text style={{ fontSize: 12, color: '#475569', paddingHorizontal: 6, paddingBottom: 4 }}>Escolha a que mais combina com o que você fez:</Text>
            {STUDENT_SPORTS.map((option) => (
              <Pressable key={option.key} onPress={() => void chooseSport(option.key)} disabled={submitting} accessibilityRole="button" style={{ paddingVertical: 8, paddingHorizontal: 8, borderRadius: 8, backgroundColor: activity.studentSport === option.key ? '#E6EBF5' : 'transparent' }}>
                <Text style={{ fontSize: 14, color: '#06122B', fontWeight: activity.studentSport === option.key ? '800' : '500' }}>{option.label}{activity.studentSport === option.key ? '  ✓' : ''}</Text>
              </Pressable>
            ))}
            {activity.studentSport ? (
              <Pressable onPress={() => void chooseSport(null)} disabled={submitting} accessibilityRole="button" style={{ paddingVertical: 8, paddingHorizontal: 8 }}>
                <Text style={{ fontSize: 13, color: '#64748b' }}>Voltar ao que o relógio informou</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        {/* 18/12/2026 (pedido de Elton): cada dado da atividade ganha icone e mais espaco; so' aparece o que veio. */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 8 }}>
          {([
            distanceKm ? { key: 'dist', icon: 'navigate-outline', color: '#132A54', bg: '#E6EBF5', label: 'Distância', value: `${formatNumberBr(distanceKm)} km` } : null,
            durationMin ? { key: 'time', icon: 'time-outline', color: '#0F766E', bg: '#DDF3F0', label: 'Tempo total', value: durationMin >= 60 ? `${Math.floor(durationMin / 60)}h${String(Math.round(durationMin % 60)).padStart(2, '0')}` : `${durationMin} min` } : null,
            activity.avgPaceSecondsKm && distanceKm && (!activity.modality || ['corrida', 'esteira'].includes(activity.modality)) && !activity.bikeKind && !activity.sport ? { key: 'pace', icon: 'speedometer-outline', color: '#6D28D9', bg: '#EDE7FB', label: 'Ritmo médio', value: `${Math.floor(activity.avgPaceSecondsKm / 60)}:${String(Math.round(activity.avgPaceSecondsKm % 60)).padStart(2, '0')} /km` } : null,
            activity.avgHeartRateBpm ? { key: 'hr', icon: 'heart-outline', color: '#BE123C', bg: '#FDE7EC', label: 'FC média', value: `${Math.round(activity.avgHeartRateBpm)} bpm` } : null,
            activity.maxHeartRateBpm ? { key: 'hrmax', icon: 'heart', color: '#9F1239', bg: '#FBDDE5', label: 'FC máxima', value: `${Math.round(activity.maxHeartRateBpm)} bpm` } : null,
            activity.cadenceAvg ? { key: 'cad', icon: 'footsteps-outline', color: '#B45309', bg: '#FBEFD9', label: 'Cadência', value: `${Math.round(activity.cadenceAvg)} ppm` } : null,
            activity.caloriesKcal ? { key: 'kcal', icon: 'flame-outline', color: '#C2410C', bg: '#FDEBDD', label: 'Calorias', value: `${formatNumberBr(activity.caloriesKcal, 0)} kcal` } : null,
          ] as Array<{ key: string; icon: React.ComponentProps<typeof Ionicons>['name']; color: string; bg: string; label: string; value: string } | null>).filter((item): item is NonNullable<typeof item> => item !== null).map((item) => (
            <View key={item.key} style={{ flexGrow: 1, flexBasis: '46%', flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', paddingVertical: 10, paddingHorizontal: 10 }}>
              <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: item.bg, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={item.icon} size={18} color={item.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: '800', color: '#0f172a' }} numberOfLines={1}>{item.value}</Text>
                <Text style={{ fontSize: 11, color: '#64748b', fontWeight: '600' }}>{item.label}</Text>
              </View>
            </View>
          ))}
        </View>
        <ProviderLabel provider={activity.provider} />
        {question ? (
          <View style={{ gap: 6, marginTop: 8 }}>
            <Text style={{ fontSize: 14, fontWeight: '700' }}>Esta atividade foi algum destes treinos?</Text>
            <Text style={{ fontSize: 12, color: '#64748b' }}>Se foi, ela passa a fazer parte do treino e o feedback dele é mantido. Se foi um treino diferente, você registra o feedback dela separado.</Text>
            {question.map((candidate) => (
              <Pressable key={candidate.id} style={[styles.secondaryOutlineButton, submitting && styles.disabledButton]} disabled={submitting} onPress={() => linkTo(candidate.id)}>
                <Text style={styles.secondaryOutlineButtonText}>{`Sim, foi ${candidate.title} de ${candidate.isoDate.split('-').reverse().slice(0, 2).join('/')}${candidate.hasFeedback ? ' (já tem feedback)' : ''}`}</Text>
              </Pressable>
            ))}
            <Pressable style={[styles.secondaryOutlineButton, submitting && styles.disabledButton]} disabled={submitting} onPress={() => registerFeedback(true)}>
              <Text style={styles.secondaryOutlineButtonText}>Não, foi um treino diferente (extra)</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable style={[{ alignSelf: 'flex-start', marginTop: 8, paddingVertical: 8, paddingHorizontal: 14, borderWidth: 1, borderColor: '#94a3b8', borderRadius: 10 }, submitting && styles.disabledButton]} disabled={submitting} onPress={() => registerFeedback()}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#132A54' }}>{submitting ? 'Abrindo...' : 'Registrar feedback'}</Text>
          </Pressable>
        )}
        {activity.activityLogId ? <ActivityDetailButton activityLogId={activity.activityLogId} accessToken={accessToken} share={activity.bikeKind || activity.beachTennis || activity.modality === 'funcional' || activity.modality === 'natacao' || activity.modality === 'corrida' || activity.modality === 'esteira' || (activity.distanceKm != null && activity.distanceKm > 0 && activity.modality !== 'forca' && activity.modality !== 'fortalecimento_corredores') ? { kind: 'run' } : activity.modality === 'forca' || activity.modality === 'fortalecimento_corredores' ? { kind: 'strength', title: alternativeTitle(activity), dateLabel: activity.isoDate.split('-').reverse().join('/'), durationMin: activity.durationMin, informedMin: null, exercises: [], runner: activity.modality === 'fortalecimento_corredores' } : null} /> : null}
        {activity.activityLogId ? <ActivityLinkControls activityLogId={activity.activityLogId} linked={false} accessToken={accessToken} onChanged={onMaterialized} confirmedAt={activity.studentConfirmedAt ?? null} /> : null}
        {error ? <Text style={{ fontSize: 12, color: '#b91c1c' }}>{error}</Text> : null}
      </View>
    </View>
  );
}

// Atividade 'ambiguous'/'candidate' — motor ja' sabe quais prescricoes sao plausiveis, so' nao tem
// evidencia suficiente pra decidir sozinho. O mobile NUNCA decide os candidatos — so' apresenta o
// que o backend ja forneceu e manda a escolha de volta via confirmCandidateAsStudent.
function PendingActivityCard({ activity, accessToken, onConfirmed, highlighted }: { activity: PendingActivity; accessToken: string; onConfirmed: () => void; highlighted?: boolean }) {
  const [confirming, setConfirming] = React.useState('');
  const [error, setError] = React.useState('');

  async function confirm(linkId: string) {
    setConfirming(linkId);
    setError('');
    try {
      const response = await fetch(`${API_URL}/me/activity-reconciliation/${linkId}/confirm`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (!response.ok) throw new Error();
      onConfirmed();
    } catch {
      setError('Não foi possível confirmar agora. Tente novamente.');
    } finally {
      setConfirming('');
    }
  }

  return (
    <View style={[styles.weekSessionCard, { backgroundColor: '#fffbeb', borderColor: highlighted ? '#132A54' : '#fde68a', borderWidth: highlighted ? 2 : 1 }]}>
      <View style={{ padding: 14, gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Ionicons name="help-circle-outline" size={18} color="#b45309" />
          <Text style={{ fontSize: 13, fontWeight: '700', color: '#92400e' }}>Precisamos identificar esta atividade</Text>
        </View>
        <ProviderLabel provider={activity.provider} />
        <View style={{ gap: 6, marginTop: 4 }}>
          {activity.candidates.map((candidate) => (
            <Pressable
              key={candidate.linkId}
              style={[styles.secondaryOutlineButton, confirming === candidate.linkId && styles.disabledButton]}
              disabled={Boolean(confirming)}
              onPress={() => confirm(candidate.linkId)}
            >
              <Text style={styles.secondaryOutlineButtonText}>
                {confirming === candidate.linkId ? 'Confirmando...' : candidate.linkId.startsWith('extra:') ? 'Nao, foi um treino extra' : `Foi este: ${candidate.sessionTitle}`}
              </Text>
            </Pressable>
          ))}
        </View>
        {/* Conciliacao (30/10/2026): toda atividade tem a opcao de escolher OUTRO treino, de qualquer semana (as sugestoes acima sao so' as mais provaveis). */}
        <ActivityLinkControls activityLogId={activity.activityLogId} linked={false} accessToken={accessToken} onChanged={onConfirmed} />
        {error ? <Text style={{ fontSize: 12, color: '#b91c1c' }}>{error}</Text> : null}
      </View>
    </View>
  );
}

function SessionPrescription({
  session,
  sessionNotes,
  exerciseFeedback,
  onExerciseFeedbackChange,
  feedbackLocked,
}: {
  session: WeekPlanSession;
  sessionNotes?: string;
  exerciseFeedback?: Array<{ name: string; loadKg: string; satisfaction: string }>;
  onExerciseFeedbackChange?: (name: string, patch: { loadKg?: string; satisfaction?: string }) => void;
  feedbackLocked?: boolean;
}) {
  // 12/09: prescricao colapsavel — comeca expandida, pode recolher para dar espaco ao formulario
  const [prescExpanded, setPrescExpanded] = useState(true);
  const paceView = usePaceView();
  const structure = session.structure;
  if (!structure) {
    return null;
  }

  if (structure.type === 'extra') return null;

  if (structure.type === 'strength') {
    return (
      <StrengthExerciseList
        category={structure.category}
        estimatedMin={session.estimatedStrengthMin}
        exercises={structure.exercises ?? []}
        exerciseFeedback={exerciseFeedback}
        onExerciseFeedbackChange={onExerciseFeedbackChange}
        feedbackLocked={feedbackLocked}
      />
    );
  }

  if (structure.type === 'aerobic') {
    return (
      <View style={styles.prescriptionBox}>
        {structure.guidance ? <Text style={styles.prescriptionText}>{structure.guidance}</Text> : null}
        {structure.blocks?.map((block) => (
          <Text style={styles.prescriptionText} key={block.label}>
            {block.label}: {block.durationMin} min
            {block.guidance ? ` | ${block.guidance}` : ''}
          </Text>
        ))}
      </View>
    );
  }

  const mainPace = structure.paceRange ?? paceRangeFromSpeedText(structure.speedRange) ?? (structure.speedKmh ? paceFromSpeed(structure.speedKmh) : undefined);
  const runBlocks: NonNullable<Extract<SessionStructure, { type: 'run' }>['blocks']> = structure.blocks?.length
    ? structure.blocks
    : [{
        label: 'Treino principal',
        durationMin: structure.durationMin ?? session.durationMin ?? 0,
        durationType: 'time',
        distanceValue: structure.distanceKm ?? session.distanceKm ?? undefined,
        distanceUnit: 'km',
        paceRange: mainPace,
      }];

  return (
    <View style={styles.prescriptionBox}>
      {/* Toggle de visibilidade da prescricao */}
      <Pressable
        style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4, marginBottom: prescExpanded ? 8 : 0 }}
        onPress={() => setPrescExpanded((v) => !v)}
      >
        <Ionicons name={prescExpanded ? 'chevron-up' : 'chevron-down'} size={14} color={PRColors.ocean} />
        <Text style={{ fontSize: 12, color: PRColors.ocean, fontWeight: '600' }}>
          {prescExpanded ? 'Recolher prescricao' : 'Ver prescricao'}
        </Text>
      </Pressable>
      {prescExpanded && (
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
          {(['pace', 'speed'] as const).map((option) => (
            <Pressable key={option} onPress={() => setPaceView(option)} accessibilityRole="button" accessibilityState={{ selected: paceView === option }} style={{ paddingVertical: 4, paddingHorizontal: 10, borderRadius: 14, borderWidth: 1, borderColor: PRColors.ocean, backgroundColor: paceView === option ? PRColors.ocean : 'transparent' }}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: paceView === option ? '#ffffff' : PRColors.ocean }}>{paceViewOptionLabel(option)}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {prescExpanded && (
        <>
      {/* Texto do treino (notas da IA: aquecimento, resfriamento etc.) — colapsavel com prescricao */}
      {sessionNotes ? (
        <Text style={[styles.prescriptionText, { marginBottom: 8, fontStyle: 'italic', color: '#475569' }]}>{sessionNotes}</Text>
      ) : null}
      {/* Resumo global so aparece quando ha multiplos blocos (senao e redundante com o bloco unico) */}
      {runBlocks.length > 1 && (
        <View style={styles.runSummary}>
          <View>
            <Text style={styles.runMetricLabel}>Distância prevista</Text>
            <Text style={styles.runMetricValue}>{structure.distanceKm ?? session.distanceKm ?? '-'} km</Text>
          </View>
          <View>
            <Text style={styles.runMetricLabel}>Duração total</Text>
            <Text style={styles.runMetricValue}>{structure.durationRange ? collapseEqualRange(structure.durationRange) : `${structure.durationMin ?? session.durationMin ?? '-'} min`}</Text>
          </View>
        </View>
      )}
      {runBlocks.map((block) => {
        if (block.repeatCount && block.steps?.length) {
          return (
            <View style={styles.runBlock} key={block.label}>
              <Text style={styles.runBlockTitle}>Repetir {block.repeatCount}x</Text>
              {block.steps.map((step, index) => {
                if (step.pausaType === 'passiva') {
                  return (
                    <Text style={styles.prescriptionText} key={`${step.label}-${index}`}>
                      - Pausa passiva{step.durationMin ? ` (${step.durationMin} min)` : ''}
                      {step.observacao ? ` - ${step.observacao}` : ''}
                    </Text>
                  );
                }
                return (
                  <Text style={styles.prescriptionText} key={`${step.label}-${index}`}>
                    - {step.label}{step.pausaType === 'ativa' ? ' (pausa ativa' + (step.activityType ? `, ${step.activityType}` : '') + ')' : step.activityType ? ` (${step.activityType})` : ''} por {step.distanceValue}{step.distanceUnit ?? 'km'}
                    {stepPaceText(step) ? ` - ${paceViewLabel(paceView)} (${paceTextForView(stepPaceText(step), paceView)})` : ''}
                    {step.durationRange ? ` - completar entre ${collapseEqualRange(step.durationRange)}` : ''}
                  </Text>
                );
              })}
            </View>
          );
        }
        const paceRaw = block.paceRange ?? paceRangeFromSpeedText(block.speedRange) ?? (block.speedKmh ? paceFromSpeed(block.speedKmh) : null);
        const pace = paceRaw ? paceTextForView(collapseEqualRange(paceRaw), paceView) : paceRaw;
        return (
          <View style={styles.runBlock} key={block.label}>
            <View style={styles.runBlockHeader}>
              <Text style={styles.runBlockTitle}>{block.label}</Text>
              <Text style={styles.runBlockDuration}>{runBlockDurationLabel(block)}</Text>
            </View>
            <View style={styles.runBlockMetrics}>
              <Text style={styles.runBlockMetric}><Text style={styles.runBlockLabel}>Distância</Text>{'\n'}{runBlockDistanceLabel(block)}</Text>
              <Text style={styles.runBlockMetric}><Text style={styles.runBlockLabel}>{paceViewLabel(paceView)}</Text>{'\n'}{pace ?? '-'}</Text>
            </View>
            {block.rpe ? <Text style={styles.prescriptionText}>Percepcao de esforco: {rpeLabel(block.rpe)}</Text> : null}
            {block.guidance ? <Text style={styles.prescriptionText}>{block.guidance}</Text> : null}
          </View>
        );
      })}
        </>
      )}
    </View>
  );
}

function StrengthExerciseList({
  category,
  estimatedMin,
  exercises,
  exerciseFeedback,
  onExerciseFeedbackChange,
  feedbackLocked,
}: {
  estimatedMin?: number | null;
  category?: string;
  exercises: NonNullable<Extract<SessionStructure, { type: 'strength' }>['exercises']>;
  // 08/09: feedback inline por exercicio — kg + Otimo/Ok/Dificil aparecem dentro do proprio
  // exercicio expandido, nao numa secao separada la embaixo do formulario (pedido do treinador).
  exerciseFeedback?: Array<{ name: string; loadKg: string; satisfaction: string }>;
  onExerciseFeedbackChange?: (name: string, patch: { loadKg?: string; satisfaction?: string }) => void;
  feedbackLocked?: boolean;
}) {
  const [openExercise, setOpenExercise] = useState<number | null>(null);
  const hasFeedback = Boolean(onExerciseFeedbackChange);
  return (
    <View style={styles.prescriptionBox}>
      {category ? <Text style={styles.prescriptionCategory}>{category}</Text> : null}
      <View style={styles.strengthListHeader}>
        <Text style={styles.strengthHeaderText}>Exercícios</Text>
        <Text style={styles.strengthHeaderText}>{exercises.length} itens{estimatedMin ? ` · cerca de ${estimatedMin} min` : ''}</Text>
      </View>
      {exercises.map((exercise, index) => {
        const isOpen = openExercise === index;
        const fb = hasFeedback
          ? (exerciseFeedback?.find((item) => item.name === exercise.name) ?? { name: exercise.name, loadKg: '', satisfaction: '' })
          : null;
        return (
          <View style={styles.strengthExercise} key={`${exercise.name}-${index}`}>
            <Pressable style={styles.strengthExerciseTop} onPress={() => setOpenExercise(isOpen ? null : index)}>
              <View style={styles.exerciseNumber}><Text style={styles.exerciseNumberText}>{index + 1}</Text></View>
              <View style={styles.strengthExerciseName}>
                <Text style={styles.exerciseName}>{exercise.name}</Text>
                <Text style={styles.exerciseSummary}>{exercise.sets} series | {exercise.reps} reps | pausa {exercise.restSeconds}s</Text>
              </View>
              {/* Indicador rapido de feedback ja preenchido (sem precisar abrir o exercicio) */}
              {fb && (fb.loadKg || fb.satisfaction) ? (
                <Ionicons name="checkmark-circle" size={16} color="#132A54" />
              ) : null}
              <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={PRColors.ocean} />
            </Pressable>
            {isOpen ? (
              <View style={styles.exerciseExplanation}>
                <View style={styles.exerciseMetrics}>
                  <ExerciseMetric label="Series" value={String(exercise.sets)} />
                  <ExerciseMetric label="Repetições" value={exercise.reps} />
                  <ExerciseMetric label="Intensidade" value={exercise.intensity ?? 'Moderada'} />
                  <ExerciseMetric label="Pausa" value={`${exercise.restSeconds}s`} />
                </View>
                {exercise.cadence ? <Text style={styles.exerciseCadence}>Cadencia: {exercise.cadence}</Text> : null}
                <Text style={styles.explanationTitle}>Explicação</Text>
                <Text style={styles.prescriptionText}>{exercise.description || 'Explicacao ainda nao cadastrada.'}</Text>
                {exercise.videoUrl ? (
                  <Pressable style={styles.videoButton} onPress={() => Linking.openURL(exercise.videoUrl!)}>
                    <Ionicons name="play-circle" size={16} color={PRColors.ocean} />
                    <Text style={styles.videoButtonText}>Assistir demonstração</Text>
                  </Pressable>
                ) : <Text style={styles.noVideoText}>Exercício sem vídeo cadastrado.</Text>}
                {/* Feedback inline — kg + percepcao — aparece dentro do exercicio expandido */}
                {hasFeedback && fb ? (
                  <View pointerEvents={feedbackLocked ? 'none' : 'auto'} style={[{ marginTop: 10, gap: 8 }, feedbackLocked ? { opacity: 0.55 } : undefined]}>
                    <Text style={styles.exerciseFeedbackName}>Seu registro (opcional)</Text>
                    {exercise.loadField ? (
                      <View style={styles.exerciseFeedbackLoadRow}>
                        <TextInput
                          style={styles.exerciseFeedbackLoadInput}
                          value={fb.loadKg}
                          onChangeText={(value) => onExerciseFeedbackChange!(exercise.name, { loadKg: value })}
                          keyboardType="numeric"
                          placeholder="kg"
                          maxLength={6}
                        />
                        <Text style={styles.exerciseFeedbackLoadLabel}>kg</Text>
                      </View>
                    ) : null}
                    <View style={styles.completionStatusRow}>
                      {[
                        { label: 'Otimo', value: 'otimo' },
                        { label: 'Ok', value: 'ok' },
                        { label: 'Difícil', value: 'dificil' },
                      ].map((option) => (
                        <Pressable
                          key={option.value}
                          style={[styles.completionChip, fb.satisfaction === option.value && styles.completionChipActive]}
                          onPress={() => onExerciseFeedbackChange!(exercise.name, { satisfaction: fb.satisfaction === option.value ? '' : option.value })}
                        >
                          <Text style={[styles.completionChipText, fb.satisfaction === option.value && styles.completionChipTextActive]}>{option.label}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function ExerciseMetric({ label, value }: { label: string; value: string }) {
  return <View style={styles.exerciseMetric}><Text style={styles.exerciseMetricLabel}>{label}</Text><Text style={styles.exerciseMetricValue}>{value}</Text></View>;
}

// Rascunho salvo antes de 28/11/2026 pode ter a dor na escala antiga (leve/moderado/forte): vira "Sim" com a nota convertida (3/5/8), que o aluno ainda confirma.
function migratePainInDrafts(drafts: Record<string, CompletionDraft>): Record<string, CompletionDraft> {
  return Object.fromEntries(Object.entries(drafts).map(([id, d]) => [id, d.painFlag === 'leve' || d.painFlag === 'moderado' || d.painFlag === 'forte' ? { ...d, painFlag: 'yes', painIntensity: d.painFlag === 'leve' ? '3' : d.painFlag === 'moderado' ? '5' : '8' } : { ...d, painIntensity: d.painIntensity ?? '' }]));
}

// Nota da dor (28/11/2026): roda de 1 a 10 em Modal (mesmo padrao do tempo/distancia). 1 = dor muito leve, 10 = dor extremamente forte. Sem valor inicial: o aluno precisa escolher e confirmar.
function PainIntensityField({ value, onChangeValue }: { value: string; onChangeValue: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const [temp, setTemp] = useState(value ? Number(value) - 1 : 4);
  const picked = value ? Number(value) : null;
  return (
    <View style={{ marginTop: 6, marginBottom: 4 }}>
      <Text style={styles.formHint}>Qual a intensidade da dor? 1 = dor muito leve, 10 = dor extremamente forte.</Text>
      <Pressable onPress={() => { setTemp(value ? Number(value) - 1 : 4); setOpen(true); }} style={{ alignItems: 'center', gap: 3, paddingVertical: 8 }}>
        <Text style={{ fontSize: 28, fontWeight: '800', color: picked ? '#06122B' : '#9CA3AF' }}>{picked ?? '-'}<Text style={{ fontSize: 14, fontWeight: '600', color: '#6B7280' }}> / 10</Text></Text>
        <Text style={{ fontSize: 11, color: PRColors.ocean, fontWeight: '600' }}>{picked ? 'Toque para alterar' : 'Toque para escolher a nota'}</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }} onPress={() => setOpen(false)}>
          <View style={{ backgroundColor: '#FAF8F5', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 }} onStartShouldSetResponder={() => true}>
            <Text style={{ textAlign: 'center', fontSize: 14, fontWeight: '700', color: '#06122B', marginBottom: 4 }}>Intensidade da dor</Text>
            <Text style={{ textAlign: 'center', fontSize: 12, color: '#6B7280', marginBottom: 12 }}>1 = dor muito leve · 10 = dor extremamente forte</Text>
            <WheelPicker columns={[{ values: Array.from({ length: 10 }, (_, i) => String(i + 1)), selectedIndex: temp, onChangeIndex: (i) => setTemp(i) }]} />
            <Pressable style={{ backgroundColor: PRColors.ocean, borderRadius: 10, padding: 14, alignItems: 'center', marginTop: 16 }} onPress={() => { onChangeValue(String(temp + 1)); setOpen(false); }}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>Confirmar</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

// 12/09 (v3): WheelPicker em Modal — resolve o conflito de scroll (roda piscava dentro do
// ScrollView do formulario) e o teclado (TextInput) sem sacrificar a experiencia de arrastar.
// O Modal fica fora da hierarquia do ScrollView pai, entao as rodas funcionam perfeitamente.
// O aluno toca no display do tempo, a bottom-sheet abre com as 3 rodas (h/min/seg), confirma.
function DurationWheelField({ value, onChangeValue }: { value: string; onChangeValue: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const { h: dH, m: dM, s: dS } = durationMinToHms(value);
  const [tempH, setTempH] = useState(dH);
  const [tempM, setTempM] = useState(dM);
  const [tempS, setTempS] = useState(dS);

  function openModal() {
    const cur = durationMinToHms(value);
    setTempH(cur.h); setTempM(cur.m); setTempS(cur.s);
    setOpen(true);
  }
  function confirm() {
    onChangeValue(hmsToDurationMin(tempH, tempM, tempS));
    setOpen(false);
  }

  const display = value
    ? `${String(dH).padStart(2, '0')}:${String(dM).padStart(2, '0')}:${String(dS).padStart(2, '0')}`
    : '--:--:--';

  return (
    <>
      <Pressable onPress={openModal} style={{ alignItems: 'center', gap: 3 }}>
        <Text style={{ fontSize: 22, fontWeight: '700', color: '#06122B', letterSpacing: 0.5 }}>{display}</Text>
        <Text style={{ fontSize: 11, color: PRColors.ocean, fontWeight: '600' }}>Toque para alterar</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }} onPress={() => setOpen(false)}>
          <View style={{ backgroundColor: '#FAF8F5', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 }} onStartShouldSetResponder={() => true}>
            <Text style={{ textAlign: 'center', fontSize: 14, fontWeight: '700', color: '#06122B', marginBottom: 16 }}>Duração do treino</Text>
            <WheelPicker columns={[
              { label: 'h',   values: Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')), selectedIndex: tempH, onChangeIndex: (i) => setTempH(i) },
              { label: 'min', values: Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')), selectedIndex: tempM, onChangeIndex: (i) => setTempM(i) },
              { label: 'seg', values: Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')), selectedIndex: tempS, onChangeIndex: (i) => setTempS(i) },
            ]} />
            <Pressable style={{ backgroundColor: PRColors.ocean, borderRadius: 10, padding: 14, alignItems: 'center', marginTop: 16 }} onPress={confirm}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>Confirmar</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

// Converte string de km para componentes inteiros (km, decimos, centesimos).
// Resolucao: 10 m (0.01 km) — 3 colunas: km | 0.X | 0.0X.
// Ex: "30.02" → { km:30, tenths:0, hundredths:2 }
function distanceKmToComponents(val: string): { km: number; tenths: number; hundredths: number } {
  const total = Math.max(0, Math.round((Number(val) || 0) * 100)); // unidades de 0.01 km
  const km = Math.floor(total / 100);
  const rem = total % 100;
  return { km, tenths: Math.floor(rem / 10), hundredths: rem % 10 };
}
function componentsToDistanceKm(km: number, tenths: number, hundredths: number): string {
  const total = km * 100 + tenths * 10 + hundredths; // em unidades de 0.01 km
  return total > 0 ? String(total / 100) : '';
}
// Mantido para compatibilidade com outros callers (extraForm, etc.)
function distanceKmToKmM(distanceKmValue: string): { km: number; m: number } {
  const totalMeters = Math.max(0, Math.round((Number(distanceKmValue) || 0) * 1000));
  return { km: Math.floor(totalMeters / 1000), m: totalMeters % 1000 };
}
function kmMToDistanceKm(km: number, m: number): string {
  const totalMeters = km * 1000 + m;
  return totalMeters > 0 ? String(totalMeters / 1000) : '';
}
// 12/09 (v3): WheelPicker em Modal — 3 colunas (km / decimos 0.1 / centesimos 0.01).
// Permite registrar, por ex., 30,02 km com precisao de 10 m, sem abrir teclado.
function DistanceWheelField({ value, onChangeValue }: { value: string; onChangeValue: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const { km: dKm, tenths: dT, hundredths: dH } = distanceKmToComponents(value);
  const [tempKm, setTempKm] = useState(dKm);
  const [tempTenths, setTempTenths] = useState(dT);
  const [tempHundredths, setTempHundredths] = useState(dH);

  function openModal() {
    const { km, tenths, hundredths } = distanceKmToComponents(value);
    setTempKm(km); setTempTenths(tenths); setTempHundredths(hundredths);
    setOpen(true);
  }
  function confirm() {
    onChangeValue(componentsToDistanceKm(tempKm, tempTenths, tempHundredths));
    setOpen(false);
  }

  const display = value ? `${(Number(value) || 0).toFixed(2)} km` : '-- km';

  return (
    <>
      <Pressable onPress={openModal} style={{ alignItems: 'center', gap: 3 }}>
        <Text style={{ fontSize: 22, fontWeight: '700', color: '#06122B' }}>{display}</Text>
        <Text style={{ fontSize: 11, color: PRColors.ocean, fontWeight: '600' }}>Toque para alterar</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }} onPress={() => setOpen(false)}>
          <View style={{ backgroundColor: '#FAF8F5', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 }} onStartShouldSetResponder={() => true}>
            <Text style={{ textAlign: 'center', fontSize: 14, fontWeight: '700', color: '#06122B', marginBottom: 16 }}>Distância percorrida</Text>
            <WheelPicker columns={[
              { label: 'km',   values: Array.from({ length: 100 }, (_, i) => String(i)),                     selectedIndex: tempKm,         onChangeIndex: (i) => setTempKm(i) },
              { label: ',X',   values: ['0','1','2','3','4','5','6','7','8','9'],                             selectedIndex: tempTenths,     onChangeIndex: (i) => setTempTenths(i) },
              { label: ',0X',  values: ['0','1','2','3','4','5','6','7','8','9'],                             selectedIndex: tempHundredths, onChangeIndex: (i) => setTempHundredths(i) },
            ]} />
            <Pressable style={{ backgroundColor: PRColors.ocean, borderRadius: 10, padding: 14, alignItems: 'center', marginTop: 16 }} onPress={confirm}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>Confirmar</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const MISSED_REASON_OPTIONS = [
  { label: 'Falta de tempo / correria do dia', value: 'falta_tempo' },
  { label: 'Cansaço / sem energia', value: 'cansaco' },
  { label: 'Dor ou desconforto físico', value: 'dor' },
  { label: 'Doente (gripe, resfriado, etc.)', value: 'doente' },
  { label: 'Viagem', value: 'viagem' },
  { label: 'Imprevisto pessoal ou familiar', value: 'imprevisto_pessoal' },
  { label: 'Compromisso de trabalho', value: 'trabalho' },
  { label: 'Clima (chuva, calor ou frio extremo)', value: 'clima' },
  { label: 'Falta de motivação / não deu vontade', value: 'falta_motivacao' },
  { label: 'Esqueci / perdi o horário', value: 'esqueci' },
];

// Correcao definitiva do ciclo de vida da prescricao (25/09/2026) — "Fiz, mas mudei o treino"
// (status continua 'adjusted', so o rotulo mudou). Ids IGUAIS aos de ADJUSTMENT_REASON_IDS em
// upsert-workout-completion.dto.ts — nunca reordenar/remover depois de existir resposta real.
const ADJUSTMENT_REASON_OPTIONS = [
  { label: 'Corri/treinei com outra pessoa e acompanhei o ritmo dela', value: 'trained_with_someone_else' },
  { label: 'Estava com pouco tempo ou com pressa', value: 'short_on_time' },
  { label: 'Estava me sentindo muito bem e fiz mais', value: 'felt_great_did_more' },
  { label: 'Estava cansado e reduzi o treino', value: 'tired_reduced' },
  { label: 'Senti dor ou desconforto', value: 'pain_or_discomfort' },
  { label: 'O treino pareceu difícil demais naquele momento', value: 'felt_too_hard' },
  { label: 'O treino pareceu fácil e resolvi aumentar', value: 'felt_too_easy_increased' },
  { label: 'O clima atrapalhou', value: 'weather' },
  { label: 'O local ou percurso não permitiu fazer como planejado', value: 'location_route_issue' },
  { label: 'Tive um imprevisto durante o treino', value: 'unexpected_event' },
  { label: 'Preferi fazer outro treino', value: 'preferred_different_workout' },
  { label: 'Outro motivo', value: 'other' },
];

const SATISFACTION_OPTIONS = [
  { label: 'Amei', value: 'amei' },
  { label: 'Gostei', value: 'gostei' },
  { label: 'Neutro', value: 'neutro' },
  { label: 'Não gostei', value: 'nao_gostei' },
  { label: 'Detestei', value: 'detestei' },
];

// Labels de execucao para satisfactionCapacidade (feedback v1).
// Os valores no banco continuam sendo amei/gostei/neutro/nao_gostei/detestei (compativel com
// historico), so os labels exibidos ao aluno mudam para refletir a pergunta de execucao.
const EXECUCAO_OPTIONS = [
  { label: 'Muito satisfeito', value: 'amei' },
  { label: 'Satisfeito', value: 'gostei' },
  { label: 'Neutro', value: 'neutro' },
  { label: 'Insatisfeito', value: 'nao_gostei' },
  { label: 'Muito insatisfeito', value: 'detestei' },
];

// Opcoes de timing da dor (feedback v1 — bloco 3).
const PAIN_TIMING_OPTIONS = [
  { label: 'Já comecei sentindo', value: 'ja_comecei_sentindo' },
  { label: 'Apareceu no começo e passou', value: 'comeco_passou' },
  { label: 'Apareceu no começo e continuou', value: 'comeco_continuou' },
  { label: 'Apareceu durante e passou', value: 'durante_passou' },
  { label: 'Apareceu durante e continuou até o final', value: 'durante_continuou' },
  { label: 'Só percebi depois de terminar', value: 'so_depois' },
];

const CARGA_OPTIONS = [
  { label: 'Muito leve', value: 'muito_leve' },
  { label: 'Leve', value: 'leve' },
  { label: 'Na medida', value: 'na_medida' },
  { label: 'Pesada', value: 'pesada' },
  { label: 'Muito pesada', value: 'muito_pesada' },
];

/** Detecta se a sessao e' de corrida intervalada (tem steps de caminhada planejados) */
function isIntervalSession(session: WeekPlanSession): boolean {
  if (session.structure?.type !== 'run') return false;
  const blocks = (session.structure as { blocks?: Array<{ steps?: Array<{ activityType?: string }> }> }).blocks;
  return Array.isArray(blocks) && blocks.some((b) =>
    Array.isArray(b.steps) && b.steps.some((s) => s.activityType === 'caminhada'),
  );
}

// Gradiente de 10 cores para o RPE (vermelho → verde escuro), mapeando 1-10
const RPE_GRADIENT_10 = ['#E03E2D', '#E35020', '#E66214', '#F0823A', '#F5A300', '#F5C800', '#B1F700', '#B1F700', '#132A54', '#132A54'];

// Sub-opcoes quando o aluno precisou caminhar/parar em treino continuo
const WALKING_SUBOPTIONS: { label: string; value: string }[] = [
  { label: 'Caminhei apenas o pedido no treino', value: 'caminhou_conforme_prescrito' },
  { label: 'Caminhei pouco, esforço estava alto', value: 'caminhou_pouco_esforco' },
  { label: 'Caminhei bastante, esforço estava alto', value: 'caminhou_muito_esforco' },
  { label: 'Caminhei por outros motivos', value: 'caminhou_outros' },
  { label: 'Parei para beber água', value: 'parou_agua' },
  { label: 'Parei para ir ao banheiro', value: 'parou_banheiro' },
  { label: 'Parei por outros motivos', value: 'parou_outros' },
];

// Converte string de satisfacao (amei/gostei/neutro/nao_gostei/detestei) para numero 1-5 e vice-versa.
// Mantido para leitura de feedbacks antigos; novos feedbacks usam ScalePicker e armazenam diretamente.
function satisfactionToNum(v: string): number | null {
  const map: Record<string, number> = { detestei: 1, nao_gostei: 2, neutro: 3, gostei: 4, amei: 5 };
  return map[v] ?? null;
}
function numToSatisfaction(n: number): string {
  const map: Record<number, string> = { 1: 'detestei', 2: 'nao_gostei', 3: 'neutro', 4: 'gostei', 5: 'amei' };
  return map[n] ?? '';
}

// Meus Tenis (04/10/2026). shoe summary ja' vem com os totais derivados calculados pelo backend
// (ShoesService) — o mobile nunca recalcula km/treinos aqui.
interface ShoeSummary {
  id: string;
  brand: string;
  model: string;
  nickname: string | null;
  photoUrl: string | null;
  status: 'active' | 'retired';
  startedUsingAt: string;
  retiredAt: string | null;
  workoutsCount: number;
  totalDistanceKm: number;
  averageKmPerWorkout: number | null;
  firstUsedAt: string | null;
  lastUsedAt: string | null;
}

interface ShoeDetail extends ShoeSummary {
  history: Array<{ completionId: string; completedAt: string; distanceKm: number | null }>;
}

function shoeDisplayName(shoe: Pick<ShoeSummary, 'brand' | 'model' | 'nickname'>) {
  return shoe.nickname ? `${shoe.nickname} (${shoe.brand} ${shoe.model})` : `${shoe.brand} ${shoe.model}`;
}

// Seletor compacto "Qual tenis voce usou?" — usado dentro do CompletionForm, so' quando a
// modalidade e' corrida/esteira (isRun). Busca a lista so' quando o formulario esta' sendo
// editado, pra nao disparar N requisicoes quando varias sessoes aparecem na tela ao mesmo tempo.
// Melhorias pos-Bloco 4 (04/10/2026) — UX do seletor de tenis no feedback: virou um seletor
// compacto de uma linha (nao mais uma fileira de chips sempre expandida), que abre um modal curto
// ao tocar. "Nao informar" perdeu o destaque visual de opcao igual as demais (agora e' texto
// simples, nao um botao do mesmo tamanho/cor de um tenis real) e o cadastro rapido (so'
// marca+modelo, nunca o formulario completo de "Meus Tenis") passou a abrir dentro do mesmo modal
// em vez de expandir inline no meio do formulario de feedback. Escolha continua 100% opcional.
// Nenhuma mudanca na associacao ShoeUsage<->WorkoutCompletion (fica pra uma evolucao futura).
function ShoePickerField({ accessToken, value, onChange, locked }: { accessToken: string; value: string; onChange: (shoeId: string) => void; locked?: boolean }) {
  const [shoes, setShoes] = useState<ShoeSummary[] | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickBrand, setQuickBrand] = useState('');
  const [quickModel, setQuickModel] = useState('');
  const [quickSaving, setQuickSaving] = useState(false);
  const [quickError, setQuickError] = useState('');

  async function load() {
    try {
      const response = await fetch(`${API_URL}/me/shoes/picker`, { headers: { Authorization: `Bearer ${accessToken}` } });
      if (response.ok) setShoes((await response.json()) as ShoeSummary[]);
      else setShoes([]);
    } catch {
      setShoes([]);
    }
  }

  useEffect(() => { void load(); }, [accessToken]);

  function closePicker() {
    setPickerOpen(false);
    setShowQuickAdd(false);
    setQuickError('');
  }

  async function quickAddShoe() {
    if (!quickBrand.trim() || !quickModel.trim()) { setQuickError('Informe marca e modelo.'); return; }
    setQuickSaving(true);
    setQuickError('');
    try {
      const response = await fetch(`${API_URL}/me/shoes`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ brand: quickBrand.trim(), model: quickModel.trim(), startedUsingAt: dateInputValueToIso(todayDateInputValue()) }),
      });
      if (!response.ok) { setQuickError('Não consegui adicionar o tênis.'); return; }
      const created = (await response.json()) as ShoeSummary;
      setShoes((current) => [created, ...(current ?? [])]);
      onChange(created.id);
      setQuickBrand('');
      setQuickModel('');
      // Ao salvar, volta direto pro feedback com o novo tenis ja selecionado — nao fica preso no modal.
      closePicker();
    } catch {
      setQuickError('Sem conexão. Tente novamente.');
    } finally {
      setQuickSaving(false);
    }
  }

  if (shoes === null) return null; // carregando, nunca bloqueia o resto do formulario

  const selected = shoes.find((shoe) => shoe.id === value) ?? null;

  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={styles.formHint}>Qual tenis voce usou? (opcional)</Text>
      <Pressable
        disabled={locked}
        onPress={() => setPickerOpen(true)}
        style={{
          flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
          paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1,
          borderColor: '#E2DDD5', backgroundColor: '#FFFFFF',
        }}
      >
        {selected ? (
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, fontWeight: '600', color: PRColors.graphite }}>{shoeDisplayName(selected)}</Text>
            <Text style={{ fontSize: 11, color: '#9A958A', marginTop: 1 }}>{selected.totalDistanceKm} km · {selected.workoutsCount} treinos</Text>
          </View>
        ) : (
          // "Nao informar": texto simples e discreto, nunca um botao do mesmo peso visual de um tenis real.
          <Text style={{ fontSize: 13, color: '#9A958A' }}>Nenhum tênis informado</Text>
        )}
        {!locked && <Ionicons name="chevron-forward" size={16} color="#9A958A" />}
      </Pressable>

      <Modal visible={pickerOpen} transparent animationType="fade" onRequestClose={closePicker}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' }} onPress={closePicker}>
          <Pressable
            style={{ backgroundColor: '#FFFFFF', borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 16, maxHeight: '75%' }}
            onPress={() => {}}
          >
            {!showQuickAdd ? (
              <ScrollView>
                <Text style={{ fontSize: 15, fontWeight: '700', color: PRColors.graphite, marginBottom: 8 }}>Qual tênis você usou?</Text>
                <Pressable onPress={() => { onChange(''); closePicker(); }} style={{ paddingVertical: 10 }}>
                  <Text style={{ fontSize: 13, color: value === '' ? PRColors.ocean : '#9A958A', fontWeight: value === '' ? '700' : '400' }}>
                    Nao informar
                  </Text>
                </Pressable>
                <View style={{ height: 1, backgroundColor: '#EDE9E0', marginBottom: 6 }} />
                {shoes.map((shoe) => {
                  const active = value === shoe.id;
                  return (
                    <Pressable
                      key={shoe.id}
                      onPress={() => { onChange(shoe.id); closePicker(); }}
                      style={{
                        paddingVertical: 10, paddingHorizontal: 10, borderRadius: 10, marginTop: 6,
                        backgroundColor: active ? PRColors.ocean : '#F7F4EE',
                      }}
                    >
                      <Text style={{ color: active ? '#FFFFFF' : PRColors.graphite, fontSize: 13, fontWeight: '600' }}>{shoeDisplayName(shoe)}</Text>
                      <Text style={{ color: active ? '#FFFFFFCC' : '#9A958A', fontSize: 11, marginTop: 2 }}>{shoe.totalDistanceKm} km · {shoe.workoutsCount} treinos</Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={() => setShowQuickAdd(true)}
                  style={{ paddingVertical: 10, borderRadius: 10, marginTop: 10, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#C9C3B6', alignItems: 'center' }}
                >
                  <Text style={{ color: PRColors.graphite, fontSize: 13 }}>+ Adicionar tênis</Text>
                </Pressable>
              </ScrollView>
            ) : (
              <View>
                <Text style={{ fontSize: 15, fontWeight: '700', color: PRColors.graphite, marginBottom: 10 }}>Novo tênis</Text>
                <TextInput style={styles.input} placeholder="Marca (ex: ASICS)" value={quickBrand} onChangeText={setQuickBrand} />
                <TextInput style={[styles.input, { marginTop: 8 }]} placeholder="Modelo (ex: Novablast 5)" value={quickModel} onChangeText={setQuickModel} />
                {quickError ? <Text style={[styles.statusMessage, { marginTop: 6 }]}>{quickError}</Text> : null}
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                  <Pressable style={styles.secondaryButton} onPress={() => { setShowQuickAdd(false); setQuickError(''); }}>
                    <Text style={styles.secondaryButtonText}>Cancelar</Text>
                  </Pressable>
                  <Pressable style={[styles.primaryButton, { flex: 1 }]} disabled={quickSaving} onPress={quickAddShoe}>
                    <Text style={styles.primaryButtonText}>{quickSaving ? 'Salvando...' : 'Adicionar'}</Text>
                  </Pressable>
                </View>
              </View>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

// Meus Tenis agora vive em src/equipment/EquipmentScreen.tsx (Equipamentos: Tenis | Relogios, 23/10/2026).

// Melhorias pos-Bloco 1/3/4 (04/10/2026) — reducao de carga visual do feedback pos-treino: agrupa
// os blocos de perguntas (ja existentes, mesmas 17 perguntas, mesma semantica) atras de um
// cabecalho recolhivel, mesmo padrao visual do toggle "Por que responder e importante" ja usado
// nesta tela. Nao altera nenhuma pergunta, validacao, payload ou versionamento — so' a exibicao.
function FeedbackSection({ title, defaultExpanded, children }: { title: string; defaultExpanded: boolean; children: React.ReactNode }) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  return (
    <View>
      <Pressable
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 }}
        onPress={() => setExpanded((v) => !v)}
        accessibilityRole="button"
        accessibilityLabel={title}
      >
        <Text style={[styles.completionTitle, { fontSize: 14 }]}>{title}</Text>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={PRColors.ocean} />
      </Pressable>
      {expanded ? <View style={{ marginTop: 4 }}>{children}</View> : null}
    </View>
  );
}

function CompletionForm({
  session,
  draft,
  onChange,
  onSave,
  onSkipFeedback,
  onCancelFeedback,
  message,
  onOpenPainReport,
  onCollapse,
  sleepAlreadyRegistered,
  stressAlreadyRegistered,
  accessToken,
}: {
  session: WeekPlanSession;
  draft: CompletionDraft;
  onChange: (patch: Partial<CompletionDraft>) => void;
  onSave: () => Promise<boolean>;
  // "Confirmar treino e pular feedback" (31/12/2026): confirma o treino como feito, sem as perguntas.
  onSkipFeedback?: () => Promise<boolean>;
  // Cancelar o feedback (22/11/2026): so' quando o treino tem registro salvo e nao e' atividade extra.
  onCancelFeedback?: () => void;
  message?: string;
  onOpenPainReport?: () => void;
  onCollapse?: () => void;
  // 01/10/2026 — true quando o sono/estresse exibidos vieram de autoload (outra sessao do mesmo
  // dia/janela ja respondeu), nao desta sessao especifica. So' informativo; o aluno sempre pode
  // alterar normalmente pelos campos abaixo.
  sleepAlreadyRegistered?: boolean;
  stressAlreadyRegistered?: boolean;
  // Meus Tenis (04/10/2026) — so' usado pra buscar/criar tenis no ShoePickerField, quando isRun.
  accessToken: string;
}) {
  const isSavedOnServer = !!session.completion;
  const [isEditing, setIsEditing] = useState(!isSavedOnServer);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Botao "Por que responder e importante" sempre recolhido por padrao; expande ao toque
  const [whyExpanded, setWhyExpanded] = useState(false);

  useEffect(() => {
    setIsEditing(!isSavedOnServer);
    setIsSubmitting(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id]);

  async function handleSave() {
    setIsSubmitting(true);
    try {
      const success = await onSave();
      if (success) setIsEditing(false);
    } finally {
      setIsSubmitting(false);
    }
  }

  const locked = isSavedOnServer && !isEditing;
  const feedbackWasSkipped = Boolean(session.completion?.feedbackSkippedAt);
  async function handleSkipFeedback() {
    if (!onSkipFeedback) return;
    setIsSubmitting(true);
    try {
      const success = await onSkipFeedback();
      if (success) setIsEditing(false);
    } finally {
      setIsSubmitting(false);
    }
  }
  // Sessoes extras de corrida tem structure.type === 'extra', nao 'run' — checar modality tb
  const isRun = session.structure?.type === 'run' || session.modality === 'corrida' || session.modality === 'esteira';
  const isAerobic = session.structure?.type === 'aerobic';

  // 12/09: formulario unico — validacao conjunta de todos os campos para habilitar o botao Salvar.
  // 17/09: allSectionsComplete so bloqueia primeira vez (isSavedOnServer=false); atualizacao de
  // registro antigo (campos v1 vazios) nao pode ficar presa — update passa sempre.
  // 24/09: atualizado para os campos da v2 (16 perguntas) — os campos antigos postWorkoutFeeling/
  // postWorkoutMood/satisfactionCapacidade nao sao mais preenchidos pela tela v2, entao exigi-los
  // aqui travava o botao pra sempre em qualquer feedback novo (bug real: alunos sem conseguir
  // confirmar). Lista abaixo espelha exatamente o que workout-completions.service.ts exige quando
  // isV2Client=true, pra nunca bloquear no cliente algo que o servidor aceitaria.
  // 29/09/2026 — bug real reportado (caso Juliana Oliveira): a mensagem generica "Complete todas
  // as perguntas acima" nunca dizia QUAL das 16 perguntas de escala faltava. Aluna relatou que o
  // botao "trava" toda vez que preenche algo diferente (dor, treino trocado) — nao existe nenhum
  // campo do formulario que bloqueie o botao por causa disso especificamente; a explicacao mais
  // provavel e' que, num treino comum, ela toca rapido nas mesmas opcoes nas 16 perguntas (habito),
  // e quando o treino tem algo diferente ela para pra rolar a tela e escrever texto livre — fica
  // bem mais facil pular sem perceber uma das perguntas de escala em outro ponto do formulario, e
  // a mensagem generica nunca revelava qual. Lista abaixo troca "complete tudo" por "falta X, Y" —
  // resolve a queixa relatada independente de qual pergunta especifica esta sendo pulada.
  const missingFieldLabels: string[] = [];
  if (!isSavedOnServer) {
    // 01/10/2026 (2): "hoje voce acordou" formalizada como pergunta 4 da sequencia (antes ficava
    // sem numero) — total do questionario passou de 16 para 17; tudo a partir daqui renumerado.
    if (!draft.preSleepQuality) missingFieldLabels.push('qualidade do sono (pergunta 1)');
    if (!draft.sleepDurationCategory) missingFieldLabels.push('tempo de sono (pergunta 2)');
    if (!draft.bedtimeShiftDirection) missingFieldLabels.push('horario de dormir vs. habitual (pergunta 3)');
    if (!draft.wakeTimeShiftDirection) missingFieldLabels.push('horario de acordar vs. habitual (pergunta 4)');
    if (!draft.sleepInterruption) missingFieldLabels.push('sono interrompido (pergunta 5)');
    if (!draft.sleepDifficulty) missingFieldLabels.push('dificuldade para dormir (pergunta 6)');
    if (!draft.prePhysicalFatigue) missingFieldLabels.push('cansaco fisico antes do treino (pergunta 7)');
    if (!draft.preMentalFatigue) missingFieldLabels.push('cansaco mental antes do treino (pergunta 8)');
    if (!draft.preStressLevel) missingFieldLabels.push('nivel de estresse (pergunta 9)');
    if (!draft.preMotivation) missingFieldLabels.push('vontade de treinar antes de comecar (pergunta 10)');
    if (draft.status === 'done' && !draft.perceivedEffort) missingFieldLabels.push('esforco percebido - RPE (pergunta 11)');
    // Feedback de Atividade Alternativa (02/10/2026): "elaboracao do treino" se refere a' qualidade
    // da prescricao do treinador, e "execucao em relacao ao prescrito" pressupoe uma prescricao —
    // nenhuma das duas se aplica aqui (nao ha' prescricao nenhuma pra' esta atividade). Omitir
    // nunca vira zero/"treino diferente" — o backend tambem forca essas colunas pra null neste caso.
    if (!session.isAlternative) {
      if (!draft.satisfactionElaboracao) missingFieldLabels.push('avaliacao da elaboracao do treino (pergunta 12)');
      if (!draft.executionBehavior) missingFieldLabels.push('execucao em relacao ao prescrito (pergunta 13)');
    }
    if (!draft.postPhysicalFatigue) missingFieldLabels.push('cansaco fisico causado pelo treino (pergunta 14)');
    if (!draft.postMentalFatigue) missingFieldLabels.push('cansaco mental causado pelo treino (pergunta 15)');
    if (!draft.emotionalExperienceDuring) missingFieldLabels.push('experiencia emocional durante o treino (pergunta 16)');
    if (!draft.mentalStateChangePrePost) missingFieldLabels.push('mudanca no estado mental (pergunta 17)');
    if (!draft.painFlag) missingFieldLabels.push('se sentiu dor ou desconforto');
    else if (draft.painFlag === 'yes' && !draft.painIntensity) missingFieldLabels.push('a nota da dor (de 1 a 10)');
    else if (draft.painFlag !== 'none' && !draft.painTiming) missingFieldLabels.push('quando a dor apareceu');
  }
  const allSectionsComplete = isSavedOnServer || missingFieldLabels.length === 0;

  // Metricas de execucao (data, tempo, distancia, pace, modo de corrida) — compartilhado entre blocos
  function ExecMetrics() {
    return (
      <View>
        <View style={styles.completionFieldGroup}>
          <Text style={styles.inputLabel}>Data realizada</Text>
          <TextInput
            style={styles.compactInput}
            value={draft.completedDate}
            onChangeText={(v) => onChange({ completedDate: formatDateInputText(v), completedDateChosen: true })}
            keyboardType="numeric"
            placeholder="DD/MM/AAAA"
            maxLength={10}
            selectTextOnFocus
          />
        </View>
        {(isRun || isAerobic) && (
          <View>
            {/* Execucao objetiva (03/10/2026): quando ha' ActivityLog correspondente, tempo/
                distancia/pace vem do relogio, mostrado so' leitura, nunca pedindo redigitacao.
                draft.durationMin/distanceKm/avgPace ja' vem preenchidos com o dado objetivo (ver
                realizedExecMetrics); aqui so' decidimos COMO exibir, nunca recalculamos o valor. */}
            {session.realized ? (
              <View style={styles.completionFieldGroup}>
                <Text style={styles.inputLabel}>Dados do relogio</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 4 }}>
                  <Text style={{ fontSize: 13 }}>Tempo: {session.realized.durationMin != null ? `${Math.round(session.realized.durationMin)} min` : 'indisponivel'}</Text>
                  {isRun ? (
                    <Text style={{ fontSize: 13 }}>Distancia: {session.realized.distanceKm != null ? `${roundKm(session.realized.distanceKm)} km` : 'indisponivel'}</Text>
                  ) : null}
                  {isRun && session.realized.avgPaceSecondsKm != null ? (
                    <Text style={{ fontSize: 13 }}>Pace medio: {paceSecondsToInput(session.realized.avgPaceSecondsKm)}/km</Text>
                  ) : null}
                  {session.realized.avgHeartRateBpm != null ? (
                    <Text style={{ fontSize: 13 }}>
                      FC media: {session.realized.avgHeartRateBpm} bpm{session.realized.maxHeartRateBpm != null ? ` (max ${session.realized.maxHeartRateBpm})` : ''}
                    </Text>
                  ) : null}
                  {session.realized.cadenceAvg != null ? (
                    <Text style={{ fontSize: 13 }}>Cadencia media: {session.realized.cadenceAvg} passos/min</Text>
                  ) : null}
                </View>
                <Text style={[styles.formHint, { marginTop: 4 }]}>Dados do seu relogio/app conectado, não precisa digitar de novo.</Text>
              </View>
            ) : (
              <>
                <Text style={[styles.formHint, { marginBottom: 8 }]}>
                  {programmedExecutionHint(session, isRun)}Preencha o que você realmente fez. Se ainda for sincronizar o relógio, pode deixar em branco: os dados dele entram quando chegarem.
                  {session.estimatedStrengthMin ? ` Se você seguiu o treino como planejado e não informar o tempo, vale o estimado (cerca de ${session.estimatedStrengthMin} min).` : ''}
                </Text>
                {/* Tempo e distancia lado a lado como displays tapaveis que abrem Modal com rodas */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'stretch', marginBottom: 12 }}>
                  <View style={{ alignItems: 'center', flex: 1, paddingHorizontal: 8 }}>
                    <Text style={[styles.inputLabel, { marginBottom: 6 }]}>Tempo</Text>
                    <DurationWheelField value={draft.durationMin} onChangeValue={(v) => onChange(isRun ? { durationMin: v, avgPace: computePaceFromInputs(v, draft.distanceKm) } : { durationMin: v })} />
                  </View>
                  {isRun && (
                    <>
                      {/* Separador vertical */}
                      <View style={{ width: 1, backgroundColor: '#E2DDD5', marginVertical: 4 }} />
                      <View style={{ alignItems: 'center', flex: 1, paddingHorizontal: 8 }}>
                        <Text style={[styles.inputLabel, { marginBottom: 6 }]}>Distância</Text>
                        <DistanceWheelField value={draft.distanceKm} onChangeValue={(v) => onChange({ distanceKm: v, avgPace: computePaceFromInputs(draft.durationMin, v) })} />
                      </View>
                    </>
                  )}
                </View>
                {isRun && (
                  <View style={styles.completionFieldGroup}>
                    <Text style={styles.inputLabel}>Pace medio (calculado automaticamente ou edite)</Text>
                    <TextInput style={styles.compactInput} value={draft.avgPace} onChangeText={(v) => onChange({ avgPace: v })} placeholder="mm:ss" />
                  </View>
                )}
              </>
            )}
          </View>
        )}
        {isRun && (
          <View>
            {isIntervalSession(session) ? (
              <>
                <Text style={styles.formHint}>Além das pausas planejadas, você precisou parar mais?</Text>
                <OptionChips
                  options={[
                    { label: 'Fiz todos os intervalos', value: 'intervalos_completos' },
                    { label: 'Adaptei alguns', value: 'intervalos_adaptados' },
                    { label: 'Parei além do planejado', value: 'parou_alem' },
                  ]}
                  selected={draft.pacingMode}
                  onSelect={(v) => onChange({ pacingMode: v })}
                />
              </>
            ) : (
              <>
                {/* 12/09: pergunta de caminhada com logica Nao/Sim + sub-opcoes */}
                <Text style={styles.formHint}>Precisou caminhar ou parar durante o treino?</Text>
                <View style={[styles.completionStatusRow, { marginBottom: 8 }]}>
                  {[
                    { label: 'Não', primary: 'nao' },
                    { label: 'Sim', primary: 'sim' },
                  ].map(({ label, primary }) => {
                    const currentPrimary = draft.pacingMode === 'correu_tudo' ? 'nao' : draft.pacingMode ? 'sim' : '';
                    const isActive = currentPrimary === primary;
                    return (
                      <Pressable
                        key={primary}
                        style={[styles.completionChip, isActive && styles.completionChipActive]}
                        onPress={() => {
                          if (primary === 'nao') onChange({ pacingMode: 'correu_tudo' });
                          else onChange({ pacingMode: draft.pacingMode && draft.pacingMode !== 'correu_tudo' ? draft.pacingMode : 'caminhou_sim' });
                        }}
                      >
                        <Text style={[styles.completionChipText, isActive && styles.completionChipTextActive]}>{label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                {/* Sub-opcoes multi-select: aparece quando escolheu Sim (14/09/2026) */}
                {draft.pacingMode && draft.pacingMode !== 'correu_tudo' && (
                  <View style={{ marginBottom: 8 }}>
                    <Text style={[styles.formHint, { marginBottom: 6 }]}>Qual foi o motivo? (pode escolher mais de um)</Text>
                    {WALKING_SUBOPTIONS.map((opt) => {
                      const isActive = (draft.walkingReasons ?? []).includes(opt.value);
                      return (
                        <Pressable
                          key={opt.value}
                          style={[styles.completionChip, { width: '100%', marginBottom: 4, justifyContent: 'flex-start' }, isActive && styles.completionChipActive]}
                          onPress={() => {
                            const current = draft.walkingReasons ?? [];
                            const next = isActive
                              ? current.filter((r) => r !== opt.value)
                              : [...current, opt.value];
                            onChange({ walkingReasons: next });
                          }}
                        >
                          <Text style={[styles.completionChipText, isActive && styles.completionChipTextActive]}>{opt.label}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </>
            )}
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={styles.completionBox}>
      <Text style={styles.completionTitle}>Registro do treino</Text>

      {locked && (
        <View style={styles.completionRegisteredBanner}>
          <Ionicons name="checkmark-circle" size={15} color="#132A54" />
          <Text style={styles.completionRegisteredText}>
            {draft.status === 'done' ? (isExtraSession(session) ? 'Treino extra' : 'Feito como planejado') : draft.status === 'adjusted' ? 'Fiz, mas mudei o treino' : 'Nao feito'}
            {draft.completedDate ? ` em ${draft.completedDate}` : ''}{feedbackWasSkipped ? ', feedback pulado.' : ', treinador pode acompanhar.'}
          </Text>
        </View>
      )}

      <View pointerEvents={locked ? 'none' : 'auto'}>
        {/* Seletor de status — sempre visivel */}
        <View style={styles.completionStatusRow}>
          {(isExtraSession(session)
            ? [{ label: 'Esse foi um treino extra', value: 'done' }, { label: 'Não fiz', value: 'missed' }]
            : [
              { label: 'Fiz como estava planejado', value: 'done' },
              { label: 'Fiz, mas mudei o treino', value: 'adjusted' },
              { label: 'Não fiz', value: 'missed' },
            ]).map((opt) => (
            <Pressable
              key={opt.value}
              style={[styles.completionChip, draft.status === opt.value && styles.completionChipActive]}
              onPress={() => { onChange({ status: opt.value as CompletionDraft['status'] }); }}
            >
              <Text style={[styles.completionChipText, draft.status === opt.value && styles.completionChipTextActive]}>{opt.label}</Text>
            </Pressable>
          ))}
        </View>

        {/* FLUXO MISSED */}
        {draft.status === 'missed' && (
          <View>
            <Text style={styles.formHint}>Por que voce nao conseguiu fazer esse treino? (pode marcar mais de um)</Text>
            <View style={styles.completionStatusRow}>
              {MISSED_REASON_OPTIONS.map((opt) => {
                const active = draft.missedReasons.includes(opt.value);
                return (
                  <Pressable key={opt.value} style={[styles.completionChip, active && styles.completionChipActive]}
                    onPress={() => onChange({ missedReasons: active ? draft.missedReasons.filter((v) => v !== opt.value) : [...draft.missedReasons, opt.value] })}>
                    <Text style={[styles.completionChipText, active && styles.completionChipTextActive]}>{opt.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.completionFieldGroup}>
              <Text style={styles.inputLabel}>Quer contar mais sobre isso?</Text>
              <TextInput style={[styles.compactInput, styles.multilineInput]} value={draft.missedComment}
                onChangeText={(v) => onChange({ missedComment: v })} multiline placeholder="Conte com suas palavras, se quiser (opcional)" />
            </View>
          </View>
        )}

        {/* FLUXO DONE/ADJUSTED — 12/09: formulario unico em scroll; metricas primeiro */}
        {(draft.status === 'done' || draft.status === 'adjusted') && (
          <View>
            {/* SECAO 0 — Metricas do treino (tempo, distancia, pace) — PRIMEIRO */}
            <View>
              {!locked && <Text style={[styles.completionTitle, { fontSize: 14, marginBottom: 8 }]}>O que você fez</Text>}
              {ExecMetrics()}
            </View>

            {/* Divisor entre secoes */}
            <View style={{ height: 1, backgroundColor: '#E2DDD5', marginVertical: 16 }} />

            {/* "Confirmar treino e pular feedback" (31/12/2026, pedido de Elton): fica em cima do bloco Sono. O semanal continua obrigatorio. */}
            {!isSavedOnServer && draft.status === 'done' && onSkipFeedback ? (
              <View style={{ marginBottom: 14 }}>
                <Pressable
                  style={[styles.secondaryOutlineButton, isSubmitting && styles.disabledButton]}
                  disabled={isSubmitting}
                  onPress={() => void handleSkipFeedback()}
                  accessibilityRole="button"
                  accessibilityLabel="Confirmar treino e pular feedback"
                >
                  <Text style={styles.secondaryButtonText}>Confirmar treino e pular feedback</Text>
                </Pressable>
                <Text style={[styles.formHint, { marginTop: 6 }]}>Seu programa de treino fica muito melhor ajustado quando você responde o feedback depois de cada treino. Se puder, responda abaixo.</Text>
              </View>
            ) : null}

            {/* 24/09/2026 — Feedback v2: 16 perguntas reestruturadas em 3 blocos (Sono / Estado
                antes do treino / Resposta ao treino). Rolagem unica numerada (nao paginado). */}

            {/* BLOCO 1 — SONO (perguntas 1-5) */}
            <FeedbackSection title="Sono" defaultExpanded={!locked}>
              {!locked && (
                <View style={{ marginBottom: 8 }}>
                  <Pressable
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 }}
                    onPress={() => setWhyExpanded((v) => !v)}
                  >
                    <Ionicons name={whyExpanded ? 'chevron-down' : 'chevron-forward'} size={14} color={PRColors.ocean} />
                    <Text style={{ fontSize: 12, color: PRColors.ocean, fontWeight: '600' }}>Por que responder é importante</Text>
                  </Pressable>
                  {whyExpanded && (
                    <View style={{ backgroundColor: '#F0F5FF', borderRadius: 8, padding: 12, marginTop: 4 }}>
                      <Text style={{ fontSize: 12, color: PRColors.graphite, lineHeight: 18 }}>
                        Seu feedback faz parte do treino.{'\n\n'}
                        Essas respostas nos ajudam a entender como voce chegou para treinar, como respondeu ao que foi prescrito e como terminou a sessao.
                        Com o tempo, essas informacoes tornam seus proximos treinos cada vez mais individualizados.{'\n\n'}
                        treinar → registrar → compreender → ajustar → evoluir.
                      </Text>
                    </View>
                  )}
                </View>
              )}
              <QuestionLabel n={1} total={17} />
              <Text style={styles.formHint}>Como foi a qualidade do seu sono na última noite?</Text>
              <LabeledScale value={draft.preSleepQuality} onChange={(v) => onChange({ preSleepQuality: v })} options={SLEEP_QUALITY_OPTIONS} locked={locked} />

              <QuestionLabel n={2} total={17} />
              <Text style={styles.formHint}>Quanto tempo você dormiu aproximadamente?</Text>
              <OptionChips
                options={SLEEP_DURATION_OPTIONS}
                selected={draft.sleepDurationCategory}
                onSelect={locked ? () => {} : (v) => onChange({ sleepDurationCategory: v })}
              />

              {sleepAlreadyRegistered ? (
                <View style={{ backgroundColor: '#eef2ff', borderRadius: 10, padding: 10, marginBottom: 10 }}>
                  <Text style={{ fontSize: 13, color: '#3730a3', fontWeight: '600' }}>😴 Sono desta noite já registrado, pode alterar abaixo se quiser.</Text>
                </View>
              ) : null}
              <QuestionLabel n={3} total={17} />
              <Text style={styles.formHint}>Em relação ao seu horário habitual, hoje você foi dormir:</Text>
              <OptionRows value={draft.bedtimeShiftDirection} onChange={(v) => onChange({ bedtimeShiftDirection: v })} options={SLEEP_SHIFT_OPTIONS} locked={locked} />

              <QuestionLabel n={4} total={17} />
              <Text style={styles.formHint}>Em relação ao seu horário habitual, hoje você acordou:</Text>
              <OptionRows value={draft.wakeTimeShiftDirection} onChange={(v) => onChange({ wakeTimeShiftDirection: v })} options={SLEEP_SHIFT_OPTIONS} locked={locked} />

              <QuestionLabel n={5} total={17} />
              <Text style={styles.formHint}>Quanto seu sono foi interrompido durante a noite?</Text>
              <LabeledScale value={draft.sleepInterruption} onChange={(v) => onChange({ sleepInterruption: v })} options={SLEEP_INTERRUPTION_OPTIONS} locked={locked} />

              <QuestionLabel n={6} total={17} />
              <Text style={styles.formHint}>Quanta dificuldade você teve para pegar no sono?</Text>
              <LabeledScale value={draft.sleepDifficulty} onChange={(v) => onChange({ sleepDifficulty: v })} options={SLEEP_DIFFICULTY_OPTIONS} locked={locked} />
            </FeedbackSection>

            {/* Divisor entre secoes */}
            <View style={{ height: 1, backgroundColor: '#E2DDD5', marginVertical: 16 }} />

            {/* BLOCO 2 — ESTADO ANTES DO TREINO (perguntas 7-10) */}
            <FeedbackSection title="Estado antes do treino" defaultExpanded={false}>
              <QuestionLabel n={7} total={17} />
              <Text style={styles.formHint}>Como estava seu cansaço físico antes de começar o treino?</Text>
              <LabeledScale value={draft.prePhysicalFatigue} onChange={(v) => onChange({ prePhysicalFatigue: v })} options={INTENSITY_LOW_HIGH_OPTIONS} locked={locked} />

              <QuestionLabel n={8} total={17} />
              <Text style={styles.formHint}>Como estava seu cansaço mental antes de começar o treino?</Text>
              <LabeledScale value={draft.preMentalFatigue} onChange={(v) => onChange({ preMentalFatigue: v })} options={INTENSITY_LOW_HIGH_OPTIONS} locked={locked} />

              {stressAlreadyRegistered ? (
                <View style={{ backgroundColor: '#eef2ff', borderRadius: 10, padding: 10, marginBottom: 10 }}>
                  <Text style={{ fontSize: 13, color: '#3730a3', fontWeight: '600' }}>😰 Você já respondeu sobre estresse nas últimas 24h, pode manter ou atualizar abaixo.</Text>
                </View>
              ) : null}
              <QuestionLabel n={9} total={17} />
              <Text style={styles.formHint}>Nas últimas 24 horas, qual foi o seu nivel geral de estresse?</Text>
              <LabeledScale value={draft.preStressLevel} onChange={(v) => onChange({ preStressLevel: v })} options={INTENSITY_LOW_HIGH_OPTIONS} locked={locked} />

              <Text style={styles.formHint}>Nas últimas 24 horas, com que frequência você passou por momentos que aumentaram claramente seu estresse?</Text>
              <LabeledScale value={draft.stressEventFrequency} onChange={(v) => onChange({ stressEventFrequency: v })} options={STRESS_FREQUENCY_OPTIONS} locked={locked} />

              <QuestionLabel n={10} total={17} />
              <Text style={styles.formHint}>Qual era a sua vontade de fazer o treino de hoje antes de começar?</Text>
              <LabeledScale value={draft.preMotivation} onChange={(v) => onChange({ preMotivation: v })} options={MOTIVATION_INTENSITY_OPTIONS} locked={locked} />
            </FeedbackSection>

            {/* Divisor entre secoes */}
            <View style={{ height: 1, backgroundColor: '#E2DDD5', marginVertical: 16 }} />

            {/* BLOCO 3 — RESPOSTA AO TREINO (perguntas 11-17) */}
            <FeedbackSection title="Resposta ao treino" defaultExpanded={false}>
              {/* RPE 1–10 com gradiente de cor — mantido sem converter pra escala 1-5 */}
              <QuestionLabel n={11} total={17} />
              <Text style={styles.formHint}>Qual foi sua percepcao geral de esforco neste treino (RPE)?</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 4 }}>
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
                  const isActive = draft.perceivedEffort === String(n);
                  const col = RPE_GRADIENT_10[n - 1];
                  return (
                    <Pressable
                      key={n}
                      disabled={locked}
                      onPress={() => onChange({ perceivedEffort: String(n) })}
                      style={{
                        width: 38, height: 38, borderRadius: 8, borderWidth: 2,
                        borderColor: isActive ? col : locked ? '#B0B5BD' : col,
                        backgroundColor: isActive ? col : locked ? '#D9DCE1' : '#EDE9E0',
                        alignItems: 'center', justifyContent: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 14, fontWeight: '700', color: isActive ? '#ffffff' : locked ? '#9CA3AF' : '#374151' }}>{n}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
                <Text style={[styles.formHint, { marginBottom: 0 }]}>1 · Muito leve</Text>
                <Text style={[styles.formHint, { marginBottom: 0 }]}>10 · Máximo</Text>
              </View>

              {/* Feedback de Atividade Alternativa (02/10/2026): "elaboracao do treino" e' sobre a
                  prescricao do treinador, e "execucao em relacao ao prescrito" pressupoe que existe
                  uma prescricao, nenhuma das duas se aplica a uma atividade alternativa. Nunca
                  preenchidas automaticamente (ver validacao acima e forcamento a null no backend). */}
              {!session.isAlternative ? (
                <>
                  <QuestionLabel n={12} total={17} />
                  <Text style={styles.formHint}>Como você avalia a forma como este treino foi elaborado para você?</Text>
                  <LabeledScale
                    value={String(satisfactionToNum(draft.satisfactionElaboracao) ?? '')}
                    onChange={(v) => onChange({ satisfactionElaboracao: numToSatisfaction(Number(v)) })}
                    options={ELABORATION_OPTIONS}
                    locked={locked}
                  />

                  {/* 01/10/2026 (2): substitui a pergunta quantitativa antiga (executionVsPrescribed) —
                      categorias comportamentais, NAO escala ordinal. Ver OptionRows/EXECUTION_BEHAVIOR_OPTIONS. */}
                  <QuestionLabel n={13} total={17} />
                  <Text style={styles.formHint}>Em relação ao treino prescrito, como foi sua execução?</Text>
                  <OptionRows value={draft.executionBehavior} onChange={(v) => onChange({ executionBehavior: v })} options={EXECUTION_BEHAVIOR_OPTIONS} locked={locked} />
                </>
              ) : null}

              <QuestionLabel n={14} total={17} />
              <Text style={styles.formHint}>Quanto este treino te cansou fisicamente?</Text>
              <LabeledScale value={draft.postPhysicalFatigue} onChange={(v) => onChange({ postPhysicalFatigue: v })} options={FATIGUE_AMOUNT_OPTIONS} locked={locked} />

              <QuestionLabel n={15} total={17} />
              <Text style={styles.formHint}>Quanto este treino te cansou mentalmente?</Text>
              <LabeledScale value={draft.postMentalFatigue} onChange={(v) => onChange({ postMentalFatigue: v })} options={FATIGUE_AMOUNT_OPTIONS} locked={locked} />

              <QuestionLabel n={16} total={17} />
              <Text style={styles.formHint}>Como você se sentiu emocionalmente durante este treino?</Text>
              <LabeledScale value={draft.emotionalExperienceDuring} onChange={(v) => onChange({ emotionalExperienceDuring: v })} options={EMOTIONAL_EXPERIENCE_OPTIONS} locked={locked} />

              <QuestionLabel n={17} total={17} />
              <Text style={styles.formHint}>Comparando com antes do treino, como você esta se sentindo mentalmente agora?</Text>
              <LabeledScale value={draft.mentalStateChangePrePost} onChange={(v) => onChange({ mentalStateChangePrePost: v })} options={MENTAL_STATE_CHANGE_OPTIONS} locked={locked} />
            </FeedbackSection>

            {/* Divisor entre secoes */}
            <View style={{ height: 1, backgroundColor: '#E2DDD5', marginVertical: 16 }} />

            {/* SECAO 3 — Dor e observacoes */}
            <View>
              {!locked && <Text style={[styles.completionTitle, { fontSize: 14, marginBottom: 4 }]}>Dor e observações</Text>}
              <Text style={styles.formHint}>Você sentiu dor ou algum desconforto importante neste treino?</Text>
              <OptionChips
                options={[{ label: 'Não', value: 'none' }, { label: 'Sim', value: 'yes' }]}
                selected={draft.painFlag}
                onSelect={(v) => onChange({ painFlag: v, painIntensity: v === 'none' ? '' : draft.painIntensity, painTiming: v === 'none' ? '' : draft.painTiming })}
              />
              {draft.painFlag === 'yes' && <PainIntensityField value={draft.painIntensity} onChangeValue={(v) => onChange({ painIntensity: v })} />}
              {draft.painFlag && draft.painFlag !== 'none' && (
                <View>
                  <Text style={styles.formHint}>Quando essa dor ou desconforto apareceu?</Text>
                  <OptionChips options={PAIN_TIMING_OPTIONS} selected={draft.painTiming} onSelect={(v) => onChange({ painTiming: v })} />
                </View>
              )}
              {draft.painFlag && draft.painFlag !== 'none' && onOpenPainReport && (
                <View style={styles.painNudgeBox}>
                  <Text style={styles.painNudgeText}>Quer detalhar essa dor para seu treinador acompanhar melhor?</Text>
                  <Pressable style={styles.secondaryButton} onPress={onOpenPainReport}>
                    <Ionicons name="medkit" size={16} color={PRColors.ocean} />
                    <Text style={styles.secondaryButtonText}>Relatar dor em detalhes</Text>
                  </Pressable>
                </View>
              )}
              <TextInput
                style={[styles.compactInput, styles.multilineInput, { marginTop: 12 }]}
                value={draft.notes}
                onChangeText={(v) => onChange({ notes: v })}
                multiline
                placeholder="Observações opcionais: clima, terreno, alimentação, sensações diferentes..."
              />
            </View>

            {/* Meus Tenis (04/10/2026) — so' faz sentido quando houve corrida de verdade (isRun).
                Este bloco inteiro ja' esta' dentro da secao exibida so' pra status done/adjusted
                (nunca 'missed', "nao fiz o treino" nao tem tenis nenhum pra perguntar). */}
            {isRun && (
              <>
                <View style={{ height: 1, backgroundColor: '#E2DDD5', marginVertical: 16 }} />
                <ShoePickerField
                  accessToken={accessToken}
                  value={draft.shoeId}
                  onChange={(shoeId) => onChange({ shoeId })}
                  locked={locked}
                />
              </>
            )}

            {/* Correcao definitiva do ciclo de vida da prescricao (25/09/2026) — so aparece quando
                o aluno escolheu "Fiz, mas mudei o treino". A prescricao original (o que estava
                planejado) NUNCA e alterada por essas respostas, isso so descreve o PORQUE a
                execucao foi diferente. */}
            {draft.status === 'adjusted' && (
              <View>
                <View style={{ height: 1, backgroundColor: '#E2DDD5', marginVertical: 16 }} />
                {!locked && <Text style={[styles.completionTitle, { fontSize: 14, marginBottom: 4 }]}>Por que você mudou o treino?</Text>}
                <Text style={styles.formHint}>Pode marcar mais de um motivo</Text>
                <View style={styles.completionStatusRow}>
                  {ADJUSTMENT_REASON_OPTIONS.map((opt) => {
                    const active = draft.adjustmentReasons.includes(opt.value);
                    return (
                      <Pressable key={opt.value} disabled={locked} style={[styles.completionChip, active && styles.completionChipActive]}
                        onPress={() => onChange({ adjustmentReasons: active ? draft.adjustmentReasons.filter((v) => v !== opt.value) : [...draft.adjustmentReasons, opt.value] })}>
                        <Text style={[styles.completionChipText, active && styles.completionChipTextActive]}>{opt.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                {draft.adjustmentReasons.includes('preferred_different_workout') && (
                  <View style={styles.completionFieldGroup}>
                    <Text style={styles.inputLabel}>O que você preferiu fazer?</Text>
                    <TextInput style={styles.compactInput} value={draft.adjustmentPreferredActivity}
                      onChangeText={(v) => onChange({ adjustmentPreferredActivity: v })} placeholder="Ex: musculação, caminhada leve... (opcional)" editable={!locked} />
                  </View>
                )}
                <View style={styles.completionFieldGroup}>
                  <Text style={styles.inputLabel}>Quer contar melhor o que aconteceu?</Text>
                  <TextInput style={[styles.compactInput, styles.multilineInput]} value={draft.adjustmentComment}
                    onChangeText={(v) => onChange({ adjustmentComment: v })} multiline placeholder="Conte com suas palavras, se quiser (opcional)" editable={!locked} />
                </View>
              </View>
            )}
          </View>
        )}
      </View>

      {/* Botoes de salvar */}
      {locked ? (
        <>
          <Pressable style={styles.secondaryButton} onPress={() => { setIsEditing(true); }}>
            <Text style={styles.secondaryButtonText}>{feedbackWasSkipped ? 'Responder o feedback agora' : 'Alterar feedback'}</Text>
          </Pressable>
          {isSavedOnServer && onCancelFeedback ? (
            <Pressable style={[styles.secondaryButton, { marginTop: 8 }]} onPress={onCancelFeedback} accessibilityRole="button">
              <Text style={styles.secondaryButtonText}>Cancelar feedback</Text>
            </Pressable>
          ) : null}
        </>
      ) : (
        <>
          {/* 12/09: Salvar aparece sempre (formulario unico) — antes so aparecia no bloco 3 */}
          {/* 18/09: botao desabilitado para novos registros incompletos — API rejeita campos v1 faltando */}
          {(draft.status === 'missed' || draft.status === 'done' || draft.status === 'adjusted') && (
            <>
              {(() => {
                const newIncomplete = !isSavedOnServer && draft.status !== 'missed' && !allSectionsComplete;
                return (
                  <>
                    <Pressable
                      style={[styles.saveCompletionButton, (isSubmitting || newIncomplete) && styles.disabledButton]}
                      disabled={isSubmitting || newIncomplete}
                      onPress={handleSave}
                    >
                      <Ionicons name="checkmark-circle" size={16} color={PRColors.mineral} />
                      <Text style={styles.saveCompletionText}>
                        {isSubmitting ? 'Enviando...' : isSavedOnServer ? 'Atualizar feedback' : 'Confirmar treino e enviar feedback'}
                      </Text>
                    </Pressable>
                    {newIncomplete && (
                      <Text style={[styles.formHint, { textAlign: 'center', marginTop: 4 }]}>
                        {missingFieldLabels.length > 0
                          ? `Falta responder: ${missingFieldLabels.join(', ')}.`
                          : 'Complete todas as perguntas acima para confirmar o treino.'}
                      </Text>
                    )}
                  </>
                );
              })()}
            </>
          )}
          {isSavedOnServer && !isSubmitting && (
            <Pressable style={styles.secondaryButton} onPress={() => setIsEditing(false)}>
              <Text style={styles.secondaryButtonText}>Cancelar alteração</Text>
            </Pressable>
          )}
        </>
      )}
      {/* 14/09: mensagem de confirmacao fora do bloco locked/unlocked para ficar visivel apos salvar */}
      {message ? <Text style={styles.completionConfirmation}>{message}</Text> : null}
      {onCollapse && (
        <Pressable style={{ alignSelf: 'center', marginTop: 12, paddingVertical: 8, paddingHorizontal: 16 }} onPress={onCollapse}>
          <Text style={{ color: PRColors.ocean, fontSize: 13, fontWeight: '700' }}>↑ Recolher</Text>
        </Pressable>
      )}
    </View>
  );
}

function ZoneRow({ zone, label, pace }: { zone: string; label: string; pace: string }) {
  return (
    <View style={styles.zoneRow}>
      <Text style={styles.zoneName}>{zone}</Text>
      <Text style={styles.zoneLabel}>{label}</Text>
      <Text style={styles.zonePace}>{pace}</Text>
    </View>
  );
}

function Badge({
  icon,
  title,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
}) {
  return (
    <View style={styles.badge}>
      <Ionicons name={icon} size={19} color="#92400e" />
      <Text style={styles.badgeText}>{title}</Text>
    </View>
  );
}

function RoutineEditor({
  routineDays,
  onChange,
}: {
  routineDays: RoutineDay[];
  onChange: (routineDays: RoutineDay[]) => void;
}) {
  function updateDay(weekday: number, patch: Partial<RoutineDay>) {
    onChange(routineDays.map((day) => (day.weekday === weekday ? { ...day, ...patch } : day)));
  }

  function toggleDayModality(day: RoutineDay, option: string) {
    if (option === 'Sem treinos') {
      // escolha explicita do aluno: dia de descanso (atividades antigas desse dia deixam de existir)
      updateDay(day.weekday, { modalities: ['Sem treinos'], minutesByModality: {}, extras: undefined });
      return;
    }

    const withoutRest = day.modalities.filter((item) => item !== 'Sem treinos');
    const next = withoutRest.includes(option) ? withoutRest.filter((item) => item !== option) : [...withoutRest, option];
    const nextMinutes = next.reduce<Record<string, string>>((acc, modality) => {
      acc[modality] = day.minutesByModality[modality] ?? '45';
      return acc;
    }, {});

    updateDay(day.weekday, {
      modalities: next.length ? next : ['Sem treinos'],
      minutesByModality: next.length ? nextMinutes : {},
    });
  }

  function updateMinutes(day: RoutineDay, modality: string, minutes: string) {
    updateDay(day.weekday, {
      minutesByModality: {
        ...day.minutesByModality,
        [modality]: minutes,
      },
    });
  }

  return (
    <View style={styles.routineList}>
      {routineDays.map((day) => (
        <View style={styles.routineCard} key={day.weekday}>
          <Text style={styles.routineTitle}>{day.label}</Text>
          <OptionGroup
            options={toOptions(dayTrainingOptions)}
            selected={day.modalities}
            onToggle={(value) => toggleDayModality(day, value)}
          />
          {day.extras ? <Text style={styles.formHint}>{`Atividade ja cadastrada neste dia e mantida: ${Object.entries(day.extras).map(([id, minutes]) => `${id} (${minutes} min)`).join(', ')}.`}</Text> : null}
          {!day.modalities.includes('Sem treinos') && (
            <View style={styles.modalityTimeList}>
              {day.modalities.map((modality) => (
                <View style={styles.modalityTimeRow} key={`${day.weekday}-${modality}`}>
                  <Text style={styles.modalityTimeLabel}>{modality}</Text>
                  <TimeDropdown value={day.minutesByModality[modality] ?? '45'} onChange={(minutes) => updateMinutes(day, modality, minutes)} />
                </View>
              ))}
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

function OptionGroup({
  options,
  selected,
  onToggle,
}: {
  options: Array<{ label: string; value: string }>;
  selected: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <View style={styles.optionWrap}>
      {options.map((option) => {
        const active = selected.includes(option.value);
        return (
          <Pressable style={[styles.optionChip, active && styles.optionChipActive]} key={option.value} onPress={() => onToggle(option.value)}>
            <Text style={[styles.optionChipText, active && styles.optionChipTextActive]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function TimeDropdown({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const label = timeLabel(value);

  return (
    <View style={styles.dropdownBox}>
      <Pressable style={styles.dropdownButton} onPress={() => setOpen(!open)}>
        <Text style={styles.dropdownButtonText}>{label}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={PRColors.ocean} />
      </Pressable>
      {open && (
        <View style={styles.dropdownMenu}>
          {timeOptions.map((option) => (
            <Pressable
              style={[styles.dropdownOption, value === option && styles.dropdownOptionActive]}
              key={option}
              onPress={() => {
                onChange(option);
                setOpen(false);
              }}
            >
              <Text style={[styles.dropdownOptionText, value === option && styles.dropdownOptionTextActive]}>{timeLabel(option)}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

function iconForModality(modality: string): keyof typeof Ionicons.glyphMap {
  if (modality === 'forca' || modality === 'fortalecimento_corredores') {
    return 'barbell';
  }
  if (modality === 'descanso') {
    return 'moon';
  }
  if (modality === 'funcional') return 'barbell';
  if (modality === 'bike') return 'bicycle';
  if (modality === 'natacao') return 'water';
  // Atividade sem modalidade conhecida nao pode parecer caminhada (31/12/2026): icone neutro.
  if (modality === 'outra') return 'fitness';
  return 'walk';
}

// Ordem padronizada: corrida sempre primeiro, depois fortalecimento para corredores, por
// ultimo musculacao — cada modalidade com uma cor de destaque diferente para ficar visual.
function modalityOrderRank(modality: string) {
  if (modality === 'corrida' || modality === 'esteira') return 0;
  if (modality === 'fortalecimento_corredores') return 1;
  if (modality === 'forca') return 2;
  return 3;
}

function modalityAccentColor(modality: string) {
  if (modality === 'corrida' || modality === 'esteira') return PRColors.ocean;
  if (modality === 'fortalecimento_corredores') return '#d97706';
  if (modality === 'forca') return '#7c3aed';
  return '#64748b';
}

// Seletor de dia da semana pra reagendar um treino especifico dentro da mesma semana do plano —
// mesmo padrao visual do TimeDropdown (dropdownBox/dropdownButton/dropdownMenu) ja usado no
// editor de rotina. Dias ja passados aparecem desabilitados (calculado no cliente comparando com
// hoje); a validacao de verdade (colisao de modalidade, treino ja concluido) fica no servidor.
function RescheduleControl({
  session,
  planStartDate,
  onReschedule,
}: {
  session: WeekPlanSession;
  planStartDate?: string;
  onReschedule: (sessionId: string, targetWeekday: number) => void;
}) {
  const [open, setOpen] = useState(false);
  if (!planStartDate) return null;
  // planStartDate pode ser ISO completo ('2026-09-07T03:00:00Z') ou so data ('2026-09-07').
  // slice(0,10) extrai apenas 'YYYY-MM-DD' antes de concatenar o horario fixo, evitando
  // data invalida E o shift de timezone: new Date('YYYY-MM-DD') e UTC midnight, que em
  // UTC-3 vira o dia anterior. Meio-dia UTC (09h BR) resolve os dois problemas.
  const monday = new Date(planStartDate.slice(0, 10) + 'T12:00:00Z');
  const todayIso = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const options = [1, 2, 3, 4, 5, 6, 0].map((weekday) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + (weekday === 0 ? 6 : weekday - 1));
    const allowed = canMoveTo({ targetIso: date.toISOString().slice(0, 10), currentIso: session.isoDate ?? '', weekStartIso: planStartDate.slice(0, 10), todayIso, done: Boolean(session.completion || session.realized) });
    return { weekday, date, disabled: !allowed };
  });

  return (
    <View style={styles.dropdownBox}>
      <Pressable style={styles.dropdownButton} onPress={() => setOpen((current) => !current)}>
        <Text style={styles.dropdownButtonText}>Reagendar</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={PRColors.ocean} />
      </Pressable>
      {open ? (
        <View style={styles.dropdownMenu}>
          {options.map((option) => (
            <Pressable
              key={option.weekday}
              style={[styles.dropdownOption, option.disabled && styles.disabledButton]}
              disabled={option.disabled}
              onPress={() => {
                setOpen(false);
                onReschedule(session.id, option.weekday);
              }}
            >
              <Text style={styles.dropdownOptionText}>{weekdayShortLabel(option.weekday)} - {formatDayMonth(option.date)}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function sortSessionsByWeek(sessions: WeekPlanSession[]) {
  return [...sessions].sort((left, right) => {
    const leftOrder = weekSortValue(left.day);
    const rightOrder = weekSortValue(right.day);
    if (leftOrder !== rightOrder) {
      return leftOrder - rightOrder;
    }
    return left.title.localeCompare(right.title);
  });
}

function weekSortValue(day: string) {
  const weekday = dayToWeekday(day);
  return weekday === 0 ? 7 : weekday;
}

function dayToWeekday(day: string) {
  const normalized = day.toLowerCase();
  if (normalized.startsWith('seg')) return 1;
  if (normalized.startsWith('ter')) return 2;
  if (normalized.startsWith('qua')) return 3;
  if (normalized.startsWith('qui')) return 4;
  if (normalized.startsWith('sex')) return 5;
  if (normalized.startsWith('sab')) return 6;
  return 0;
}

// Treino prescrito que pode mudar de dia (04/12/2026): extra fica no dia em que foi feito; "nao feito" nao se move.
function isMovableSession(session: WeekPlanSession): boolean {
  return Boolean(session.isoDate) && !session.isAlternative && !isExtraSession(session) && session.completion?.status !== 'missed';
}

// 'AAAA-MM-DD' -> 'Qui 10/12'
function moveDayLabel(iso: string) {
  return `${weekdayShortLabel(new Date(`${iso}T12:00:00Z`).getUTCDay())} ${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

function weekdayShortLabel(weekday: number) {
  return ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab'][weekday] ?? 'Seg';
}

function planWeekRange(plan: WeekPlan) {
  const start = plan.startDate ? new Date(plan.startDate) : null;
  const end = plan.endDate ? new Date(plan.endDate) : null;

  if (start && end && !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
    return `${formatDayMonthUtc(start)} ${weekdayFullLabelUtc(start)} ate ${formatDayMonthUtc(end)} ${weekdayFullLabelUtc(end)}`;
  }

  if (plan.sessions.length) {
    const first = plan.sessions[0];
    const last = plan.sessions[plan.sessions.length - 1];
    return `${first.date} ${weekdayFullFromShort(first.day)} ate ${last.date} ${weekdayFullFromShort(last.day)}`;
  }

  return currentWeekRange();
}

function formatDayMonthUtc(date: Date) {
  return `${String(date.getUTCDate()).padStart(2, '0')}/${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

function weekdayFullLabelUtc(date: Date) {
  return ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'][date.getUTCDay()] ?? '';
}

function currentWeekRange() {
  const today = new Date();
  const day = today.getDay();
  const monday = new Date(today);
  monday.setDate(today.getDate() + (day === 0 ? -6 : 1 - day));
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return `${formatDayMonth(monday)} segunda ate ${formatDayMonth(sunday)} domingo`;
}

// Domingo antes do meio-dia: o backend deliberadamente nao libera geracao da semana seguinte
// nesse momento (mesmo corte usado em WEEKLY_RELEASE_HOUR/shouldDelayFirstGenerationToSunday e
// generateCurrentWeekOnDemand, em training-plans.service.ts) — antes disso o botao "Gerar treino
// da semana" fica escondido. Calculado aqui no cliente com o mesmo horario de Sao Paulo, sem
// precisar de nenhum campo novo vindo da API. Sabado NAO entra mais aqui (era um exagero do
// modelo antigo de pre-geracao automatica) — sabado ja pode gerar normalmente.
function isBeforeWeeklyRelease() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo', weekday: 'short', hour: '2-digit', hour12: false,
  }).formatToParts(new Date());
  const weekday = parts.find((part) => part.type === 'weekday')?.value ?? '';
  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? '0') % 24;
  return weekday === 'Sun' && hour < 12;
}

// Domingo a partir do meio-dia: a semana que esta terminando (contem o proprio domingo) "vira"
// semana anterior na navegacao, e o slot "atual" (offset 0) passa a representar a semana
// seguinte, ainda por gerar — mesmo que o treino de domingo ainda exista e tecnicamente ainda
// valha. Pedido explicito do treinador (07/08): ninguem deve ver o treino da semana antiga na
// tela principal depois do meio-dia de domingo, so o botao de gerar a proxima. Pra ver o treino
// de domingo (ou de qualquer dia daquela semana), o aluno usa o botao "Anterior".
function isSundayAfterNoon() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo', weekday: 'short', hour: '2-digit', hour12: false,
  }).formatToParts(new Date());
  const weekday = parts.find((part) => part.type === 'weekday')?.value ?? '';
  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? '0') % 24;
  return weekday === 'Sun' && hour >= 12;
}

// planStartsInFuture (distingue o plano antigo, que ainda cobre o proprio domingo, do plano novo ja
// gerado pelo botao) foi movido para ./src/weekWindow.ts em 20/09: a versao anterior misturava data
// local com UTC e, de domingo 21:00 a 23:59 (BRT), escondia o plano recem-gerado.

// Texto exibido no override de domingo-a-tarde (offset 0 ainda nao tem dados de verdade pra
// mostrar, ja que a semana seguinte so existe depois do toque no botao) — so pra dar uma nocao
// de data, calculado no fuso local do aparelho (suficiente pra exibicao, nao usado em nenhuma
// logica).
function upcomingWeekRangeLabel() {
  const monday = new Date();
  monday.setDate(monday.getDate() + 1);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return `${formatDayMonth(monday)} a ${formatDayMonth(sunday)}`;
}

function formatDayMonth(date: Date) {
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function formatFullDate(date: Date) {
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
}

function weekdayFullLabel(date: Date) {
  return ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'][date.getDay()] ?? '';
}

function weekdayFullFromShort(day: string) {
  const labels: Record<string, string> = {
    Dom: 'domingo',
    Seg: 'segunda',
    Ter: 'terca',
    Qua: 'quarta',
    Qui: 'quinta',
    Sex: 'sexta',
    Sab: 'sabado',
  };
  return labels[day] ?? '';
}

function isDetailedPlan(plan: WeekPlan) {
  // Sessoes adicionadas pelo proprio aluno (type='extra') nao devem invalidar o plano —
  // o check e sobre o formato do plano gerado pela IA, nao sobre sessions extras do aluno.
  // Bug real: Lucelane 13/09/2026 adicionou uma sessao extra e o plano inteiro caiu no
  // caminho "formato antigo" mostrando tela de pagamento / "Ainda nao liberado".
  return plan.sessions
    .filter((session) => (session.structure as { source?: string } | undefined)?.source !== 'student')
    .every(
      (session) => session.structure?.type === 'run' || session.structure?.type === 'strength' || session.structure?.type === 'aerobic',
    );
}

function isValidCpf(value: string) {
  const digits = value.replace(/\D/g, '');
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;
  const calcCheckDigit = (length: number) => {
    let total = 0;
    for (let i = 0; i < length; i += 1) total += Number(digits[i]) * (length + 1 - i);
    const remainder = (total * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };
  return calcCheckDigit(9) === Number(digits[9]) && calcCheckDigit(10) === Number(digits[10]);
}

function formatCepInputText(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

function formatPhoneInputText(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

function formatCpfInputText(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

function formatDateInputText(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function todayDateInputValue() {
  const now = new Date();
  return `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
}

function isoDateToInputValue(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return todayDateInputValue();
  // Usa métodos UTC para evitar deslocamento de fuso: datas gravadas como meia-noite UTC
  // (00:00Z) correspondem a 21h BRT do dia anterior — getDate() local retornaria o dia errado.
  return `${String(date.getUTCDate()).padStart(2, '0')}/${String(date.getUTCMonth() + 1).padStart(2, '0')}/${date.getUTCFullYear()}`;
}

function dateInputValueToIso(value: string): string | null {
  const match = value.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.toISOString();
}

// Execucao objetiva dentro do treino prescrito (03/10/2026): quando ja existe ActivityLog
// correspondente (session.realized), tempo/distancia/pace vem do dispositivo — nunca pede pro
// aluno redigitar o que o relogio ja mediu. null em qualquer campo do realized vira string vazia
// aqui (nunca um zero fabricado). Reutilizado tanto pro draft novo quanto pra reabertura de um
// feedback ja salvo (ambos preferem o dado objetivo sobre qualquer coisa digitada antes).
// Mesma regra de "corrida" do formulario (isRun): tipo 'run', ou modalidade corrida/esteira (sessoes extras tem type 'extra').
function isRunSession(session: WeekPlanSession): boolean {
  return session.structure?.type === 'run' || session.modality === 'corrida' || session.modality === 'esteira';
}
function realizedExecMetrics(session: WeekPlanSession): { durationMin: string; distanceKm: string; avgPace: string } | null {
  const realized = session.realized;
  if (!realized) return null;
  return {
    durationMin: realized.durationMin != null ? String(Math.round(realized.durationMin)) : '',
    distanceKm: realized.distanceKm != null ? String(roundKm(realized.distanceKm)) : '',
    avgPace: realized.avgPaceSecondsKm != null ? paceSecondsToInput(realized.avgPaceSecondsKm) : '',
  };
}

// Texto de apoio do formulario: mostra o programado como referencia, sem colocar o numero no campo do que foi feito.
function programmedExecutionHint(session: WeekPlanSession, isRun: boolean): string {
  const parts = [session.durationMin ? `${session.durationMin} min` : null, isRun && session.distanceKm ? `${String(session.distanceKm).replace('.', ',')} km` : null].filter(Boolean);
  return parts.length ? `Programado: ${parts.join(' · ')}. ` : '';
}

function defaultCompletionDraft(session: WeekPlanSession): CompletionDraft {
  const realized = realizedExecMetrics(session);
  return {
    status: 'done',
    completedDate: session.isoDate && session.isoDate < new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10) ? isoDateToInputValue(session.isoDate) : todayDateInputValue(),
    preSleepQuality: '',
    prePhysicalFatigue: '',
    preStressLevel: '',
    stressEventFrequency: '',
    preMotivation: '',
    perceivedEffort: '',
    satisfactionElaboracao: '',
    satisfactionCapacidade: '',
    postWorkoutFeeling: '',
    postWorkoutMood: '',
    painFlag: '',
    painIntensity: '',
    painTiming: '',
    satisfaction: '',
    satisfactionCarga: '',
    sleepDurationCategory: '',
    bedtimeShiftDirection: '',
    wakeTimeShiftDirection: '',
    sleepInterruption: '',
    sleepDifficulty: '',
    preMentalFatigue: '',
    executionVsPrescribed: '',
    executionBehavior: '',
    postPhysicalFatigue: '',
    postMentalFatigue: '',
    emotionalExperienceDuring: '',
    mentalStateChangePrePost: '',
    feedbackVersion: 2,
    // 03/12/2026: o que foi FEITO nunca nasce preenchido com o programado. So' o relogio vinculado preenche; sem ele, o campo fica vazio ate' a aluna informar.
    durationMin: realized ? realized.durationMin : '',
    distanceKm: realized ? realized.distanceKm : '',
    avgPace: realized ? realized.avgPace : '',
    notes: '',
    loadsText: '',
    pacingMode: '',
    walkingReasons: [],
    missedReasons: [],
    missedComment: '',
    adjustmentReasons: [],
    adjustmentComment: '',
    adjustmentPreferredActivity: '',
    exerciseFeedback: [],
    shoeId: '',
  };
}

function completionDraftFromSession(session: WeekPlanSession): CompletionDraft {
  const completion = session.completion;
  if (!completion) return defaultCompletionDraft(session);
  const realized = realizedExecMetrics(session);
  // Cast via unknown: WorkoutCompletionPayload tem campos obrigatorios (status), entao TS exige
  // essa dupla conversao explicita pra acessar via indice generico os poucos campos
  // (adjustmentReasons/adjustmentComment/adjustmentPreferredActivity) que ainda nao foram
  // promovidos ao tipo nomeado — mesmo padrao usado em outros pontos do arquivo.
  const completionAsRecord = completion as unknown as Record<string, unknown>;
  return {
    status: completion.status,
    completedDate: completion.completedAt ? isoDateToInputValue(completion.completedAt) : todayDateInputValue(),
    preSleepQuality: completionAsRecord.preSleepQuality != null ? String(completionAsRecord.preSleepQuality) : '',
    prePhysicalFatigue: completionAsRecord.prePhysicalFatigue != null ? String(completionAsRecord.prePhysicalFatigue) : '',
    preStressLevel: completionAsRecord.preStressLevel != null ? String(completionAsRecord.preStressLevel) : '',
    // stressEventFrequency nunca veio de completion (so existe em StressCheckin, 01/10/2026) —
    // sempre vazio aqui; preenchido via autoload (GET /workout-completions/stress-recent).
    stressEventFrequency: '',
    preMotivation: completionAsRecord.preMotivation != null ? String(completionAsRecord.preMotivation) : '',
    perceivedEffort: completion.perceivedEffort ? String(completion.perceivedEffort) : '',
    satisfactionElaboracao: completion.satisfactionElaboracao ?? '',
    satisfactionCapacidade: completion.satisfactionCapacidade ?? '',
    postWorkoutFeeling: completionAsRecord.postWorkoutFeeling != null ? String(completionAsRecord.postWorkoutFeeling) : '',
    postWorkoutMood: completionAsRecord.details != null && (completion.details as Record<string, unknown> | undefined)?.postWorkoutMood != null ? String((completion.details as Record<string, unknown>).postWorkoutMood) : '',
    painFlag: completion.painIntensity != null || (completion.painFlag && completion.painFlag !== 'none') ? 'yes' : completion.painFlag ?? '',
    painIntensity: completion.painIntensity != null ? String(completion.painIntensity) : completion.painFlag === 'leve' ? '3' : completion.painFlag === 'moderado' ? '5' : completion.painFlag === 'forte' ? '8' : '',
    painTiming: completionAsRecord.painTiming != null ? String(completionAsRecord.painTiming) : '',
    satisfaction: completion.satisfaction ?? '',
    satisfactionCarga: completion.satisfactionCarga ?? '',
    sleepDurationCategory: completion.sleepDurationCategory ?? '',
    // bedtimeShiftDirection/wakeTimeShiftDirection nunca vieram de completion (so existem em
    // NightlySleepLog, 01/10/2026) — sempre vazios aqui; preenchidos via autoload (GET
    // /workout-completions/sleep-night).
    bedtimeShiftDirection: '',
    wakeTimeShiftDirection: '',
    sleepInterruption: completion.sleepInterruption != null ? String(completion.sleepInterruption) : '',
    sleepDifficulty: completion.sleepDifficulty != null ? String(completion.sleepDifficulty) : '',
    preMentalFatigue: completion.preMentalFatigue != null ? String(completion.preMentalFatigue) : '',
    executionVsPrescribed: completion.executionVsPrescribed != null ? String(completion.executionVsPrescribed) : '',
    executionBehavior: completion.executionBehavior ?? '',
    postPhysicalFatigue: completion.postPhysicalFatigue != null ? String(completion.postPhysicalFatigue) : '',
    postMentalFatigue: completion.postMentalFatigue != null ? String(completion.postMentalFatigue) : '',
    emotionalExperienceDuring: completion.emotionalExperienceDuring != null ? String(completion.emotionalExperienceDuring) : '',
    mentalStateChangePrePost: completion.mentalStateChangePrePost != null ? String(completion.mentalStateChangePrePost) : '',
    feedbackVersion: completion.feedbackVersion ?? 1,
    // Preferencia pelo dado OBJETIVO (realized) sobre o que foi digitado/salvo antes — mesma regra
    // de defaultCompletionDraft, aplicada tambem ao reabrir um feedback ja existente (03/10/2026).
    durationMin: realized ? realized.durationMin : completion.durationMin ? String(completion.durationMin) : '',
    distanceKm: realized ? realized.distanceKm : completion.distanceKm ? String(completion.distanceKm) : '',
    avgPace: realized ? realized.avgPace : completion.avgPaceSecondsKm ? paceSecondsToInput(completion.avgPaceSecondsKm) : isRunSession(session) ? computePaceFromInputs(completion.durationMin ? String(completion.durationMin) : '', completion.distanceKm ? String(completion.distanceKm) : '') : '',
    notes: completion.notes ?? '',
    loadsText: completion.details?.loadsText ?? '',
    pacingMode: completion.details?.pacingMode ?? '',
    walkingReasons: Array.isArray((completion.details as Record<string, unknown> | undefined)?.walkingReasons) ? (completion.details as Record<string, unknown>).walkingReasons as string[] : [],
    missedReasons: completion.details?.missedReasons ?? [],
    missedComment: completion.details?.missedComment ?? '',
    adjustmentReasons: completionAsRecord.adjustmentReasons as string[] ?? [],
    adjustmentComment: (completionAsRecord.adjustmentComment as string) ?? '',
    adjustmentPreferredActivity: (completionAsRecord.adjustmentPreferredActivity as string) ?? '',
    exerciseFeedback: completion.details?.exerciseFeedback ?? [],
    shoeId: (completionAsRecord.shoeId as string) ?? '',
  };
}

function paceSecondsToInput(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

function reportStatusLabel(item: StravaReport['items'][number]) {
  if (item.status === 'as_prescribed') {
    return `Modalidade e execucao conforme prescrito${item.activityName ? `: ${item.activityName}` : ''}`;
  }
  if (item.status === 'same_modality_changed_execution') {
    return `Modalidade proposta realizada, mas execucao diferente${item.activityName ? `: ${item.activityName}` : ''}`;
  }
  if (item.status === 'different_modality') {
    return `Treinou, mas em outra modalidade: ${modalityLabel(item.actualModality)}${item.activityName ? ` - ${item.activityName}` : ''}`;
  }
  if (item.status === 'not_done') {
    return `Sem registro de ${modalityLabel(item.modality)}`;
  }
  if (item.status === 'future') {
    return 'Treino ainda nao realizado';
  }
  return `Sem registro de ${modalityLabel(item.modality)}`;
}

const BIKE_KIND_LABEL = { road: 'Ciclismo', indoor: 'Bike indoor', mountain: 'Mountain bike' } as const;

// Titulo do cartao de atividade fora do programa: o esporte que o relogio informou, com icone.
function alternativeTitle(activity: AlternativeActivity) {
  if (activity.bikeKind) return `🚴 ${BIKE_KIND_LABEL[activity.bikeKind]}`;
  if (activity.sport) return `${activity.sport.icon} ${activity.sport.label}`;
  return activity.modality ? modalityLabel(activity.modality) : 'Atividade';
}

function modalityLabel(modality?: string | null) {
  if (modality === 'corrida' || modality === 'esteira') return 'corrida';
  if (modality === 'bike') return 'bike/aerobico';
  if (modality === 'forca') return 'musculacao';
  if (modality === 'fortalecimento_corredores') return 'fortalecimento';
  if (modality === 'funcional') return 'treino funcional';
  if (modality === 'natacao') return 'natação';
  if (modality === 'caminhada') return 'caminhada';
  return 'outra atividade';
}

function paceInputToSeconds(value: string) {
  const cleanValue = value.trim();
  if (!cleanValue) {
    return null;
  }

  const match = cleanValue.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) {
    return null;
  }

  return Number(match[1]) * 60 + Number(match[2]);
}

function askRoutineWithoutRun(): Promise<boolean> {
  const title = 'Nenhum dia de corrida';
  const message = 'Sua rotina não tem nenhum dia de corrida. É isso mesmo? O seu programa de treino terá só as outras modalidades marcadas.';
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}\n\nOK → É isso mesmo\nCancelar → Voltar e marcar a corrida`));
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Voltar e marcar', style: 'cancel', onPress: () => resolve(false) },
      { text: 'É isso mesmo', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}

// Salva SOMENTE a rotina (PUT /me/availability). So' confirma depois que a API respondeu ok; o texto diz exatamente o que acontece: a rotina vale na proxima
// geracao (liberada aos domingos a partir das 12h) e nunca altera treinos ja entregues.
interface RoutineSnapshot {
  configured: boolean;
  revision: number;
  allRest: boolean;
  availability: SavedAvailabilityDay[];
}

// Rotina vigente lida DIRETO da API (nunca da entrevista nem de uma copia local): cadastrada?, revisao e os sete dias.
async function loadRoutineSnapshot(accessToken: string): Promise<RoutineSnapshot | null> {
  try {
    const response = await fetch(`${API_URL}/me/routine`, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!response.ok) return null;
    const data = (await response.json()) as Partial<RoutineSnapshot>;
    if (typeof data.configured !== 'boolean' || typeof data.revision !== 'number' || !Array.isArray(data.availability)) return null;
    return { configured: data.configured, revision: data.revision, allRest: Boolean(data.allRest), availability: data.availability };
  } catch {
    return null;
  }
}

function routineSignatureOf(days: Array<{ weekday: number; noTraining: boolean; modalities: string[]; availableMin?: number | null; modalityDurations?: Record<string, number> | null }>) {
  return JSON.stringify(
    days
      .map((day) => ({
        weekday: day.weekday,
        noTraining: day.noTraining,
        modalities: day.noTraining ? [] : [...day.modalities].sort(),
        availableMin: day.noTraining ? 0 : day.availableMin ?? 0,
        modalityDurations: day.noTraining ? [] : Object.entries(day.modalityDurations ?? {}).sort(([a], [b]) => a.localeCompare(b)),
      }))
      .sort((a, b) => a.weekday - b.weekday),
  );
}

// Grava a semana INTEIRA com a revisao carregada. So' devolve ok:true quando o servidor confirmou (saved/unchanged) E a rotina gravada corresponde ao que foi enviado;
// em qualquer outro caso devolve a rotina que esta de fato gravada (snapshot) para a tela mostrar.
// Primeira rotina (12/12/2026): se hoje e' dia de treino (e ainda nao e' domingo depois do meio-dia), pergunta se quer treino para hoje.
async function askFirstPlanIncludeToday(routineDays: RoutineDay[]): Promise<boolean | undefined> {
  const brasilia = new Date(Date.now() - 3 * 60 * 60 * 1000);
  const weekday = brasilia.getUTCDay();
  if (weekday === 0 && brasilia.getUTCHours() >= 12) return undefined;
  if (!routineToAvailability(routineDays).some((day) => day.weekday === weekday && !day.noTraining)) return undefined;
  const title = 'Quer um treino para hoje?';
  const message = 'Hoje é um dos seus dias de treino. Podemos começar o seu programa hoje ou a partir do próximo dia.';
  if (Platform.OS === 'web') return window.confirm(`${title}\n\n${message}\n\nOK → Sim, quero treinar hoje\nCancelar → Não, a partir do próximo dia`);
  return new Promise((resolve) => Alert.alert(title, message, [
    { text: 'Sim, quero treinar hoje', onPress: () => resolve(true) },
    { text: 'Não, a partir do próximo dia', style: 'cancel', onPress: () => resolve(false) },
  ], { cancelable: false }));
}

async function saveRoutineAvailability(accessToken: string, routineDays: RoutineDay[], observation: string, expectedRevision: number, strengthSplit: { hasPreference: boolean; days?: Record<string, string[]> } | null = null, includeToday?: boolean): Promise<{ ok: boolean; saved: boolean; message: string; snapshot?: RoutineSnapshot }> {
  const sent = routineToAvailability(routineDays);
  try {
    const response = await fetch(`${API_URL}/me/availability`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ availability: sent, expectedRevision, ...(observation.trim() ? { observation: observation.trim() } : {}), ...(strengthSplit ? { strengthSplit } : {}), ...(includeToday === undefined ? {} : { includeToday }) }),
    });
    if (response.status === 409) {
      const body = (await response.json().catch(() => null)) as { revision?: number; availability?: SavedAvailabilityDay[] } | null;
      const snapshot = body && typeof body.revision === 'number' && Array.isArray(body.availability)
        ? { configured: true, revision: body.revision, allRest: body.availability.every((day) => day.noTraining), availability: body.availability }
        : undefined;
      return { ok: false, saved: false, snapshot, message: 'A rotina foi alterada em outra tela ou pelo seu treinador depois que você abriu esta. Mostrei a rotina atual: revise e salve de novo se ainda quiser mudar. NADA foi sobrescrito.' };
    }
    if (!response.ok) {
      const apiMessage = await readApiError(response);
      return { ok: false, saved: false, message: response.status === 401 ? 'Sua sessao expirou. Saia e entre novamente.' : `Nao consegui salvar a rotina: ${apiMessage}` };
    }
    const data = (await response.json().catch(() => null)) as { status?: string; revision?: number; availability?: SavedAvailabilityDay[]; firstTime?: boolean; generationStarted?: boolean } | null;
    if (!data || (data.status !== 'saved' && data.status !== 'unchanged') || typeof data.revision !== 'number' || !Array.isArray(data.availability)) {
      return { ok: false, saved: false, message: 'Não foi possível confirmar que sua rotina foi salva. Recarregue a tela e confira.' };
    }
    const snapshot: RoutineSnapshot = { configured: true, revision: data.revision, allRest: data.availability.every((day) => day.noTraining), availability: data.availability };
    if (routineSignatureOf(data.availability) !== routineSignatureOf(sent)) {
      return { ok: false, saved: false, snapshot, message: 'A rotina gravada ficou diferente da que você enviou. Mostrei a que esta gravada: confira os dias antes de seguir.' };
    }
    if (data.status === 'unchanged') return { ok: true, saved: false, snapshot, message: 'Rotina conferida: nenhuma alteração em relação a que já estava salva.' };
    if (snapshot.allRest) return { ok: true, saved: true, snapshot, message: 'Rotina salva: todos os dias estão sem treino (pausa). Nenhum programa será gerado até você incluir dias de treino.' };
    if (data.generationStarted) return { ok: true, saved: true, snapshot, message: 'Rotina salva. Seu primeiro programa esta sendo preparado.' };
    if (data.firstTime) return { ok: true, saved: true, snapshot, message: 'Rotina salva. Seu primeiro programa será montado assim que a entrevista estiver concluída e o acesso estiver liberado.' };
    return { ok: true, saved: true, snapshot, message: 'Rotina salva. Ela será considerada na próxima geração do seu programa, liberada aos domingos a partir das 12h. Os treinos que você já recebeu não mudam.' };
  } catch {
    return { ok: false, saved: false, message: 'Não consegui conectar agora. Verifique sua internet e tente novamente. A rotina NÃO foi salva.' };
  }
}

function routineToAvailability(routineDays: RoutineDay[]) {
  return routineDays.map((day) => {
    const extras = day.extras ?? {};
    const extraIds = Object.keys(extras);
    const known = day.modalities.filter((modality) => modality !== 'Sem treinos');
    if (day.modalities.includes('Sem treinos') || (known.length === 0 && extraIds.length === 0)) {
      return { weekday: day.weekday, noTraining: true, modalities: [] as string[], modalityDurations: {} as Record<string, number>, availableMin: 0 };
    }
    const modalityDurations: Record<string, number> = {};
    for (const modality of known) modalityDurations[normalizeModality(modality)] = Number(day.minutesByModality[modality]) || 30;
    for (const id of extraIds) modalityDurations[id] = extras[id];
    return { weekday: day.weekday, noTraining: false, modalities: [...new Set([...known.map(normalizeModality), ...extraIds])], modalityDurations, availableMin: Math.max(...Object.values(modalityDurations)) };
  });
}

function normalizeModality(modality: string) {
  const lower = modality.toLowerCase();
  if (lower.includes('fortalecimento para corredores')) {
    return 'fortalecimento_corredores';
  }
  if (lower.includes('musculacao') || lower.includes('forca')) {
    return 'forca';
  }
  return 'corrida';
}

async function loadSavedMe(accessToken: string) {
  try {
    const response = await fetch(`${API_URL}/me`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as MeResponse;
  } catch {
    return null;
  }
}

async function readApiError(response: Response) {
  try {
    const data = (await response.json()) as { message?: string | string[] };
    if (Array.isArray(data.message)) {
      return data.message.join(' ');
    }
    return data.message || 'revise os dados informados.';
  } catch {
    return 'revise os dados informados.';
  }
}

async function saveAnamneseWithLegacyApi(input: {
  headers: Record<string, string>;
  profile: Record<string, unknown>;
  health: Record<string, unknown>;
  preferences: Record<string, unknown>;
  availability?: ReturnType<typeof routineToAvailability>;
}) {
  const requests = [
    { path: 'profile', body: input.profile },
    { path: 'health', body: input.health },
    { path: 'preferences', body: input.preferences },
    ...(input.availability ? [{ path: 'availability', body: { availability: input.availability } }] : []),
  ];

  for (const request of requests) {
    try {
      const response = await fetch(`${API_URL}/me/${request.path}`, {
        method: 'PUT',
        headers: input.headers,
        body: JSON.stringify(request.body),
      });
      if (!response.ok) {
        return { ok: false, status: response.status, message: await readApiError(response) };
      }
    } catch {
      return { ok: false, status: 0, message: 'não consegui conectar agora. Verifique sua internet e tente novamente.' };
    }
  }

  return { ok: true, status: 200, message: '' };
}

async function loadNotifications(accessToken: string) {
  try {
    const response = await fetch(`${API_URL}/notifications`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!response.ok) return [];
    const data = (await response.json()) as { items?: AppNotification[] };
    return data.items ?? [];
  } catch {
    return [];
  }
}

async function loadDismissedNotifications() {
  try {
    const raw = await AsyncStorage.getItem(DISMISSED_NOTIFICATIONS_KEY);
    if (!raw) return [];
    const saved = JSON.parse(raw) as { date?: string; ids?: string[] };
    return saved.date === localDateKey() && Array.isArray(saved.ids) ? saved.ids : [];
  } catch {
    return [];
  }
}

function localDateKey() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

const EDITOR_SAVED_MODALITIES = ['corrida', 'esteira', 'forca', 'fortalecimento_corredores'];

function routineFromSavedAvailability(availability: SavedAvailabilityDay[]) {
  if (!availability.length) {
    return [];
  }

  return defaultRoutineDays.map((defaultDay) => {
    const savedDay = availability.find((day) => day.weekday === defaultDay.weekday);
    if (!savedDay || savedDay.noTraining || !savedDay.modalities.length) {
      return { ...defaultDay, modalities: ['Sem treinos'], minutesByModality: {}, extras: undefined };
    }

    const durationOf = (modality: string) => savedDay.modalityDurations?.[modality] ?? savedDay.availableMin ?? 45;
    const known = savedDay.modalities.filter((modality) => EDITOR_SAVED_MODALITIES.includes(modality));
    const extraIds = savedDay.modalities.filter((modality) => !EDITOR_SAVED_MODALITIES.includes(modality));
    const modalities = known.map(labelFromSavedModality);
    const minutesByModality = known.reduce<Record<string, string>>((acc, modality) => {
      acc[labelFromSavedModality(modality)] = String(durationOf(modality));
      return acc;
    }, {});
    const extras = extraIds.length ? Object.fromEntries(extraIds.map((id) => [id, durationOf(id)])) : undefined;

    return { ...defaultDay, modalities, minutesByModality, extras };
  });
}

function labelFromSavedModality(modality: string) {
  if (modality === 'forca') {
    return 'Musculacao';
  }
  if (modality === 'fortalecimento_corredores') {
    return 'Fortalecimento para corredores';
  }
  return 'Corrida na rua';
}

function toOptions(options: string[]) {
  return options.map((option) => ({ label: option, value: option }));
}

function toggleSelection(selected: string[], value: string, onChange: (next: string[]) => void) {
  onChange(selected.includes(value) ? selected.filter((item) => item !== value) : [...selected, value]);
}

function canonicalGoal(value?: string | null) {
  if (!value) return '';
  const normalized = value.toLowerCase().replace(/\s+/g, '');
  const aliases: Array<[string[], string]> = [
    [['comecaracorrer'], 'Comecar a correr'],
    [['correrprimeiros5km', 'primeiros5km', 'completar5km'], 'Completar 5 km'],
    [['melhorarnos5km', 'melhorarmeutemponos5km'], 'Melhorar meu tempo nos 5 km'],
    [['primeiros10km', 'completar10km'], 'Completar 10 km'],
    [['melhorarnos10km', 'melhorarmeutemponos10km'], 'Melhorar meu tempo nos 10 km'],
    [['primeiros21km', 'completar21km'], 'Completar 21 km'],
    [['melhorarnos21km', 'melhorarmeutemponos21km'], 'Melhorar meu tempo nos 21 km'],
    [['primeiramaratona', 'completar42km'], 'Completar 42 km'],
    [['melhorarnamaratona', 'melhorarmeutemponos42km'], 'Melhorar meu tempo nos 42 km'],
  ];
  return aliases.find(([keys]) => keys.includes(normalized))?.[1] ?? value;
}

function shortGoalLabel(value: string) {
  return canonicalGoal(value)
    .replace('Melhorar meu tempo nos ', 'melhorar ')
    .replace('Completar ', 'completar ')
    .replace('Comecar a correr', 'comecar a correr');
}

function cloneRoutine(routineDays: RoutineDay[]) {
  return routineDays.map((day) => ({
    ...day,
    modalities: [...day.modalities],
    minutesByModality: { ...day.minutesByModality },
  }));
}

function timeLabel(value: string) {
  if (value === '120') {
    return 'Mais que 90 min';
  }
  return `0 a ${value} min`;
}

function paceFromSpeed(speedKmh: number) {
  if (!Number.isFinite(speedKmh) || speedKmh <= 0) {
    return '--';
  }
  return formatPace(Math.round(3600 / speedKmh));
}

function runBlockDurationLabel(block: { durationMin?: number; durationRange?: string; durationType?: string; distanceValue?: string | number; distanceUnit?: string }) {
  if (block.durationRange) return `Tempo: ${collapseEqualRange(block.durationRange)}`;
  return `${block.durationMin ?? 0} min`;
}

function runBlockDistanceLabel(block: { distanceValue?: string | number; distanceUnit?: string }) {
  if (block.distanceValue === undefined || block.distanceValue === null || block.distanceValue === '') return '-';
  const numericValue = typeof block.distanceValue === 'number' ? block.distanceValue : Number(block.distanceValue);
  const value = Number.isFinite(numericValue) ? formatDecimal(numericValue) : String(block.distanceValue);
  return `${value} ${block.distanceUnit === 'm' ? 'm' : 'km'}`;
}

function rpeLabel(value: string) {
  const labels: Record<string, string> = {
    muito_fraco: 'Muito fraco',
    fraco: 'Fraco',
    moderado: 'Moderado',
    forte: 'Forte',
    muito_forte: 'Muito forte',
  };
  return labels[value] ?? value;
}

// Ritmo SEMPRE em min/km para o aluno: uma prescricao que so' traz velocidade (ex.: esteira, "10,7 a 11,5") e' convertida para pace na apresentacao (faixa do mais rapido ao mais lento).
function paceRangeFromSpeedText(speed: string | null | undefined): string | undefined {
  if (!speed) return undefined;
  const speeds = [...speed.matchAll(/(\d+(?:[.,]\d+)?)/g)].map((match) => Number(match[1].replace(',', '.'))).filter((value) => Number.isFinite(value) && value > 0);
  if (!speeds.length) return undefined;
  const seconds = speeds.map((value) => Math.round(3600 / value)).sort((left, right) => left - right);
  return seconds.length === 1 || seconds[0] === seconds[seconds.length - 1] ? formatPace(seconds[0]) : `${formatPace(seconds[0])} a ${formatPace(seconds[seconds.length - 1])}`;
}

function stepPaceText(step: { paceRange?: string | null; speedRange?: string | null }): string | undefined {
  const raw = step.paceRange ?? paceRangeFromSpeedText(step.speedRange);
  return raw ? collapseEqualRange(raw) : undefined;
}

// Apresentacao: "5:45/km a 5:45/km" -> "5:45/km"; "10.4 a 10.4 km/h" -> "10.4 km/h"; faixa real (valores diferentes) fica como esta.
function collapseEqualRange(text: string): string {
  const match = text.match(/^\s*([\d:.,]+)([^\d\s]*?)\s+a\s+([\d:.,]+)(.*)$/);
  if (!match) return text;
  const [, first, , second, rest] = match;
  return first === second ? `${second}${rest}` : text;
}

function formatDecimal(value: number) {
  return value.toFixed(1).replace('.', ',');
}

function formatPace(secondsPerKm: number) {
  const minutes = Math.floor(secondsPerKm / 60);
  const seconds = secondsPerKm % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}/km`;
}

function formatBrazilianDateInput(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) {
    return digits;
  }
  if (digits.length <= 4) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function parseBrazilianDate(value: string) {
  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) {
    return '';
  }

  const [, day, month, year] = match;
  const parsedDate = new Date(`${year}-${month}-${day}T00:00:00.000Z`);
  if (
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.getUTCDate() !== Number(day) ||
    parsedDate.getUTCMonth() + 1 !== Number(month) ||
    parsedDate.getUTCFullYear() !== Number(year)
  ) {
    return '';
  }

  return `${year}-${month}-${day}`;
}

function formatDateFromApi(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return `${String(date.getUTCDate()).padStart(2, '0')}/${String(date.getUTCMonth() + 1).padStart(2, '0')}/${date.getUTCFullYear()}`;
}

const styles = StyleSheet.create({
  // Meus Tenis (04/10/2026) — card generico reutilizavel (mesmo visual de mcStyles.card).
  card: { backgroundColor: '#ffffff', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#EDE9E0' },
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  safeArea: {
    flex: 1,
    backgroundColor: '#F5F6F9',
  },
  screen: {
    flexGrow: 1,
    padding: 24,
    gap: 18,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  onboardingScreen: {
    justifyContent: 'center',
    gap: 24,
  },
  appShell: {
    flex: 1,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    backgroundColor: '#F5F6F9',
  },
  appHeader: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    backgroundColor: PRColors.mineral,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerStripe: { position: 'absolute', right: 6, top: -30, width: 18, height: 220, backgroundColor: PRColors.pulse, transform: [{ skewX: '-16deg' }] },
  headerStripeSoft: { position: 'absolute', right: -6, top: -30, width: 7, height: 220, backgroundColor: PRColors.pulse, transform: [{ skewX: '-16deg' }] },
  headerLogo: { width: 150, height: 31 },
  headerBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  appContent: {
    paddingHorizontal: 12,
    paddingTop: 18,
    paddingBottom: 44,
  },
  section: {
    gap: 16,
  },
  alertBox: {
    borderWidth: 1,
    borderColor: '#DBDFE6',
    borderRadius: 8,
    backgroundColor: '#ffffff',
    padding: 14,
    gap: 10,
    marginBottom: 14,
  },
  alertItem: {
    borderWidth: 1,
    borderColor: '#D9E0EE',
    borderRadius: 8,
    backgroundColor: '#F3F5FA',
    padding: 10,
    gap: 4,
  },
  alertTitle: {
    color: PRColors.ocean,
    fontSize: 13,
    fontWeight: '900',
  },
  alertText: {
    color: '#334155',
    fontSize: 13,
    lineHeight: 18,
  },
  earlyStudentNotice: {
    borderWidth: 1,
    borderColor: '#B1F700',
    borderRadius: 8,
    backgroundColor: '#F3F5FA',
    padding: 16,
    gap: 10,
  },
  earlyStudentNoticeTitle: {
    color: PRColors.ocean,
    fontSize: 17,
    fontWeight: '900',
  },
  earlyStudentNoticeText: {
    color: '#334155',
    fontSize: 14,
    lineHeight: 21,
  },
  whatsAppButton: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: PRColors.ocean,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  whatsAppButtonText: {
    color: PRColors.ocean,
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PRColors.mineral,
    borderRadius: 18,
    paddingVertical: 18,
  },
  brandLogo: { width: 230, height: 48 },
  logoMark: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: PRColors.mineral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: {
    color: PRColors.mineral,
    fontSize: 22,
    // Sem fontWeight aqui de proposito: fontFamily ja' e' BigShouldersDisplay_800ExtraBold, e
    // setar os dois juntos e' uma pegadinha conhecida do RN/iOS (o motor de fontes as vezes nao
    // resolve a combinacao e cai silenciosamente pra fonte do sistema, ignorando a de marca).
    fontFamily: PRFonts.display,
  },
  title: {
    color: PRColors.mineral,
    fontSize: 34,
    fontFamily: PRFonts.display,
    lineHeight: 40,
  },
  heroBlock: {
    gap: 10,
  },
  heroEyebrow: {
    color: PRColors.ocean,
    fontSize: 13,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  heroCopy: {
    color: '#475569',
    fontSize: 17,
    lineHeight: 25,
  },
  startGrid: {
    gap: 10,
  },
  startItem: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DBDFE6',
    backgroundColor: '#ffffff',
    padding: 16,
    gap: 6,
  },
  startTitle: {
    color: '#06122B',
    fontSize: 16,
    fontWeight: '800',
  },
  startText: {
    color: '#475569',
    fontSize: 14,
    lineHeight: 20,
  },
  heroButton: {
    minHeight: 58,
    borderRadius: 8,
    backgroundColor: PRColors.pulse,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  titleSmall: {
    color: '#06122B',
    fontSize: 26,
    fontWeight: '800',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  headerEmail: {
    color: '#B9C0CF',
    fontSize: 12,
    marginTop: 2,
  },
  headerRaceLine: { color: '#C9D3E6', fontSize: 11, fontWeight: '600', marginTop: 3 },
  headerRaceValue: { color: '#FFFFFF', fontWeight: '800' },
  headerObjective: {
    color: PRColors.pulse,
    fontSize: 12,
    fontWeight: '800',
    marginTop: 5,
  },
  headerOverline: {
    color: PRColors.ocean,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  menuButton: {
    width: 42,
    height: 42,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerActions: {
    gap: 8,
    marginLeft: 8,
  },
  bellBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: PRColors.pulse,
    borderWidth: 2,
    borderColor: PRColors.mineral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadgeText: {
    color: PRColors.mineral,
    fontSize: 11,
    fontWeight: '800',
  },
  appMenuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    alignItems: 'center',
    paddingTop: Platform.OS === 'ios' ? 100 : 76,
    paddingHorizontal: 16,
  },
  appMenuSheet: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '78%',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#06122B',
    shadowOpacity: 0.2,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  appMenuContent: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
  },
  menuItem: {
    minHeight: 52,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuItemActive: {
    backgroundColor: '#F3F5FA',
  },
  menuItemText: {
    flex: 1,
    color: '#334155',
    fontSize: 15,
    fontWeight: '800',
  },
  menuItemTextActive: {
    color: PRColors.ocean,
  },
  menuBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    backgroundColor: PRColors.pulse,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuBadgeText: {
    color: PRColors.mineral,
    fontSize: 12,
    fontWeight: '800',
  },
  scalePickerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 10,
    marginBottom: 4,
  },
  scalePickerOption: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scalePickerOptionText: {
    fontSize: 17,
    fontWeight: '800',
  },
  scalePickerLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  copy: {
    color: '#475569',
    fontSize: 16,
    lineHeight: 24,
  },
  copyTight: {
    color: '#475569',
    fontSize: 15,
    lineHeight: 22,
  },
  metaText: {
    color: '#94a3b8',
    fontSize: 11,
    lineHeight: 15,
  },
  sectionLabel: {
    color: PRColors.ocean,
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  metricGrid: {
    gap: 10,
  },
  metricCard: {
    minHeight: 86,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DBDFE6',
    backgroundColor: '#ffffff',
    padding: 16,
    gap: 4,
  },
  metricLabel: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '700',
  },
  metricValue: {
    color: '#06122B',
    fontSize: 18,
    fontWeight: '800',
  },
  input: {
    minHeight: 54,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    color: '#06122B',
    fontSize: 16,
  },
  testTimeRow: {
    flexDirection: 'row',
    gap: 12,
  },
  testTimeField: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  secureInputWrap: {
    position: 'relative',
    justifyContent: 'center',
  },
  secureInput: {
    paddingRight: 96,
  },
  showPasswordButton: {
    position: 'absolute',
    right: 8,
    minHeight: 38,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DBDFE6',
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  showPasswordText: {
    color: PRColors.ocean,
    fontSize: 13,
    fontWeight: '800',
  },
  darkInput: {
    minHeight: 46,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#475569',
    backgroundColor: '#1f2937',
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#ffffff',
    fontSize: 14,
  },
  multilineInput: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  termsText: {
    flex: 1,
    color: '#475569',
    fontSize: 14,
    lineHeight: 20,
  },
  termsLink: {
    color: PRColors.ocean,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  primaryButton: {
    // 30/08: cor de decisao primaria da identidade visual (Verde Pulso) — era azul-petroleo
    // (#132A54) generico, sem ligacao com o resto do sistema de marca. Fundo claro exige texto
    // escuro (ver primaryButtonText/os Ionicons brancos dentro de primaryButton, trocados junto
    // pra Mineral — senao ficam ilegiveis em cima do verde).
    minHeight: 54,
    borderRadius: 8,
    backgroundColor: PRColors.pulse,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  authActions: {
    gap: 10,
  },
  authButton: {
    width: '100%',
  },
  primaryButtonText: {
    color: PRColors.mineral,
    fontSize: 16,
    fontWeight: '800',
  },
  globalBackButton: {
    alignSelf: 'flex-start',
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  globalBackButtonText: {
    color: PRColors.ocean,
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryOutlineButton: {
    minHeight: 54,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: PRColors.ocean,
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  secondaryOutlineButtonText: {
    color: PRColors.ocean,
    fontSize: 16,
    fontWeight: '800',
  },
  // 07/09: estilos do redesign do modal de check-in — 3 opcoes empilhadas verticalmente
  checkInOptionsColumn: {
    flexDirection: 'column',
    gap: 10,
    marginTop: 4,
  },
  checkInSkipButton: {
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkInSkipButtonText: {
    color: PRColors.limestone,
    fontSize: 13,
    fontWeight: '500',
    textDecorationLine: 'underline',
    textAlign: 'center',
  },
  disabledButton: {
    opacity: 0.55,
  },
  secondaryButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: PRColors.ocean,
    fontSize: 15,
    fontWeight: '700',
  },
  // 11/09: estilos da pesquisa de saída (fluxo de cancelamento multi-etapas).
  optionButton: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 8,
    backgroundColor: '#F5F6F9',
  },
  optionButtonSelected: {
    borderColor: PRColors.ocean,
    backgroundColor: '#e0f2fe',
  },
  optionButtonText: {
    fontSize: 14,
    color: '#475569',
  },
  optionButtonTextSelected: {
    color: PRColors.ocean,
    fontWeight: '700',
  },
  linkButton: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  linkButtonText: {
    color: '#94a3b8',
    fontSize: 14,
  },
  cancelConfirmButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fee2e2',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#fca5a5',
    marginTop: 8,
  },
  cancelConfirmButtonText: {
    color: '#dc2626',
    fontSize: 15,
    fontWeight: '700',
  },
  statusMessage: {
    color: '#334155',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  noticeBox: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#B1F700',
    backgroundColor: '#F3F5FA',
    padding: 14,
    flexDirection: 'column',
    gap: 10,
  },
  noticeTitle: {
    color: PRColors.ocean,
    fontSize: 15,
    fontWeight: '900',
  },
  noticeText: {
    color: '#132A54',
    fontSize: 14,
    lineHeight: 20,
  },
  inputLabel: {
    color: '#06122B',
    fontSize: 14,
    fontWeight: '800',
  },
  optionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  headerLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  collapseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  statusPill: {
    borderRadius: 8,
    backgroundColor: '#fef3c7',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  statusText: {
    color: '#92400e',
    fontWeight: '800',
  },
  donePill: {
    backgroundColor: '#E4E9F4',
  },
  doneText: {
    color: '#132A54',
  },
  sessionCard: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DBDFE6',
    backgroundColor: '#ffffff',
    padding: 16,
    flexDirection: 'row',
    gap: 12,
  },
  sessionIcon: {
    width: 42,
    height: 42,
    borderRadius: 8,
    backgroundColor: '#DBDFE6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionText: {
    flex: 1,
    gap: 5,
  },
  sessionTitle: {
    color: '#06122B',
    fontSize: 17,
    fontWeight: '800',
  },
  sessionDetail: {
    color: PRColors.ocean,
    fontSize: 14,
    fontWeight: '700',
  },
  sessionStatusDone: {
    fontSize: 11,
    fontWeight: '600',
    color: '#132A54',
  },
  sessionStatusMissed: {
    fontSize: 11,
    fontWeight: '600',
    color: '#6b7280',
  },
  sessionNote: {
    color: '#475569',
    fontSize: 14,
    lineHeight: 20,
  },
  routineMismatchBanner: {
    marginTop: 4,
    marginBottom: 4,
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#fef3c7',
  },
  routineMismatchText: {
    color: '#92400e',
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
  },
  painNudgeBox: {
    marginTop: 4,
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#fff7ed',
    borderWidth: 1,
    borderColor: '#fed7aa',
    gap: 8,
  },
  painNudgeText: {
    color: '#9a3412',
    fontSize: 13,
    lineHeight: 18,
  },
  prescriptionBox: {
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#DBDFE6',
    gap: 6,
  },
  exerciseRow: {
    borderBottomWidth: 1,
    borderBottomColor: '#DBDFE6',
    paddingBottom: 8,
    gap: 3,
  },
  exerciseName: {
    color: '#06122B',
    fontSize: 14,
    fontWeight: '900',
  },
  strengthListHeader: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#cbd5e1',
  },
  strengthHeaderText: {
    color: '#64748b',
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  strengthExercise: {
    borderBottomWidth: 1,
    borderBottomColor: '#DBDFE6',
    paddingVertical: 12,
    gap: 8,
  },
  strengthExerciseTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  exerciseNumber: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: '#DBDFE6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  exerciseNumberText: {
    color: '#06122B',
    fontSize: 12,
    fontWeight: '900',
  },
  strengthExerciseName: {
    flex: 1,
    gap: 2,
  },
  exerciseSummary: {
    color: '#475569',
    fontSize: 12,
    lineHeight: 17,
  },
  exerciseMetrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  exerciseMetric: {
    minWidth: 72,
    flexGrow: 1,
    borderLeftWidth: 2,
    borderLeftColor: '#B1F700',
    paddingLeft: 6,
  },
  exerciseMetricLabel: {
    color: '#64748b',
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  exerciseMetricValue: {
    color: '#06122B',
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
  },
  exerciseCadence: {
    color: '#334155',
    fontSize: 11,
    fontWeight: '700',
  },
  exerciseExplanation: {
    borderTopWidth: 1,
    borderTopColor: '#DBDFE6',
    paddingTop: 9,
    gap: 7,
  },
  explanationTitle: {
    color: '#06122B',
    fontSize: 13,
    fontWeight: '900',
  },
  prescriptionCategory: {
    color: PRColors.ocean,
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  prescriptionText: {
    color: '#334155',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  runSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#cbd5e1',
  },
  runMetricLabel: {
    color: '#64748b',
    fontSize: 11,
    fontWeight: '800',
  },
  runMetricValue: {
    color: '#06122B',
    fontSize: 15,
    fontWeight: '900',
    marginTop: 2,
  },
  runBlock: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#DBDFE6',
    gap: 8,
  },
  runBlockHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  runBlockTitle: {
    color: '#06122B',
    fontSize: 14,
    fontWeight: '900',
  },
  runBlockDuration: {
    color: PRColors.ocean,
    fontSize: 13,
    fontWeight: '900',
  },
  runBlockMetrics: {
    gap: 6,
  },
  runBlockMetric: {
    color: '#06122B',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  runBlockLabel: {
    color: '#64748b',
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  loadField: {
    color: PRColors.ocean,
    fontSize: 13,
    fontWeight: '800',
  },
  videoButton: {
    alignSelf: 'flex-start',
    minHeight: 30,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#B1F700',
    backgroundColor: '#F3F5FA',
    paddingHorizontal: 9,
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  videoButtonText: {
    color: PRColors.ocean,
    fontSize: 12,
    fontWeight: '900',
  },
  noVideoText: {
    color: '#92400e',
    fontSize: 12,
    fontWeight: '800',
    marginTop: 4,
  },
  completionBox: {
    marginTop: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    padding: 10,
    gap: 8,
  },
  completionTitle: {
    color: '#06122B',
    fontSize: 13,
    fontWeight: '900',
  },
  completionStatusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  exerciseFeedbackRow: {
    borderTopWidth: 1,
    borderTopColor: '#DBDFE6',
    paddingTop: 10,
    marginTop: 6,
    gap: 6,
  },
  exerciseFeedbackName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1e293b',
  },
  exerciseFeedbackMeta: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 2,
  },
  exerciseFeedbackLoadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  exerciseFeedbackLoadInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 14,
    color: '#1e293b',
    width: 80,
    textAlign: 'center',
  },
  exerciseFeedbackLoadLabel: {
    fontSize: 13,
    color: '#64748b',
  },
  completionChip: {
    minHeight: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completionChipActive: {
    borderColor: PRColors.ocean,
    backgroundColor: '#D9E0EE',
  },
  completionChipText: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '800',
  },
  completionChipTextActive: {
    color: '#132A54',
  },
  completionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  completionFieldGroup: {
    flex: 1,
    minWidth: 90,
    gap: 4,
    marginBottom: 8,
  },
  // Campos com roda de selecao (Tempo, Distancia) precisam da linha inteira pra si — com
  // varias colunas de roda cada (h/min/seg ou km/m), o minWidth pequeno do grupo generico
  // acima nao reflete a largura real do conteudo, e o grid deixava de quebrar linha,
  // espremendo as rodas ate ficarem ilegiveis/sobrepostas (relatado por uma aluna).
  completionWheelGroup: {
    width: '100%',
    gap: 4,
    marginBottom: 8,
  },
  compactInput: {
    minHeight: 42,
    minWidth: 112,
    flex: 1,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    paddingHorizontal: 10,
    color: '#06122B',
    fontSize: 13,
    fontWeight: '700',
  },
  saveCompletionButton: {
    minHeight: 40,
    borderRadius: 8,
    backgroundColor: PRColors.pulse,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  saveCompletionText: {
    color: PRColors.mineral,
    fontSize: 13,
    fontWeight: '900',
  },
  completionConfirmation: {
    color: PRColors.ocean,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
    textAlign: 'center',
  },
  // Banner verde exibido quando o feedback ja foi enviado ao servidor e o formulario esta travado.
  completionRegisteredBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: '#F0F3F9',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 12,
  },
  completionRegisteredText: {
    flex: 1,
    color: '#132A54',
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  reportRow: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DBDFE6',
    backgroundColor: '#F5F6F9',
    padding: 10,
    gap: 4,
  },
  reportTitle: {
    color: '#06122B',
    fontSize: 13,
    fontWeight: '900',
  },
  reportText: {
    color: '#334155',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  // 07/09: banner proeminente mostrado enquanto isGeneratingWeek=true
  generatingBanner: {
    borderRadius: 12,
    backgroundColor: PRColors.mineral,
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
    gap: 8,
  },
  generatingBannerTitle: {
    color: PRColors.pulse,
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  generatingBannerText: {
    color: '#cbd5e1',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  coachBox: {
    borderRadius: 8,
    backgroundColor: PRColors.mineral,
    padding: 16,
    gap: 6,
  },
  coachTitle: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  coachText: {
    color: '#cbd5e1',
    fontSize: 14,
    lineHeight: 20,
  },
  weekList: {
    gap: 10,
  },
  weekItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#DBDFE6',
  },
  weekDate: {
    width: 54,
    paddingTop: 14,
    alignItems: 'center',
  },
  weekSessionCard: {
    flex: 1,
    minWidth: 0,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DBDFE6',
    backgroundColor: '#F5F6F9',
    padding: 14,
    gap: 10,
  },
  weekSessionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  weekSessionTitleBlock: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  weekDay: {
    color: '#06122B',
    fontWeight: '800',
  },
  weekNumber: {
    color: '#64748b',
    fontSize: 12,
    marginTop: 2,
  },
  weekIcon: {
    width: 42,
    height: 42,
    borderRadius: 8,
    backgroundColor: '#DBDFE6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekText: {
    flex: 1,
  },
  zonePill: {
    alignSelf: 'flex-start',
    minWidth: 42,
    borderRadius: 6,
    backgroundColor: '#D9E0EE',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginTop: 4,
  },
  zoneText: {
    color: '#132A54',
    fontSize: 12,
    fontWeight: '800',
  },
  moveActions: {
    marginTop: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  moveButton: {
    minHeight: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#B1F700',
    backgroundColor: '#F3F5FA',
    paddingHorizontal: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  moveButtonText: {
    color: PRColors.ocean,
    fontSize: 12,
    fontWeight: '800',
  },
  zoneTable: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DBDFE6',
    overflow: 'hidden',
    backgroundColor: '#ffffff',
  },
  zoneRow: {
    minHeight: 48,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#DBDFE6',
    gap: 10,
  },
  zoneName: {
    width: 34,
    color: PRColors.ocean,
    fontWeight: '900',
  },
  zoneLabel: {
    flex: 1,
    color: '#334155',
    fontWeight: '700',
  },
  zonePace: {
    color: '#06122B',
    fontWeight: '800',
  },
  badgeRow: {
    gap: 10,
  },
  badge: {
    minHeight: 48,
    borderRadius: 8,
    backgroundColor: '#fef3c7',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  badgeText: {
    color: '#92400e',
    fontWeight: '800',
  },
  formGrid: {
    gap: 10,
  },
  formSection: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DBDFE6',
    backgroundColor: '#ffffff',
    padding: 16,
    gap: 12,
  },
  formSectionTitle: {
    color: '#06122B',
    fontSize: 18,
    fontWeight: '800',
  },
  formHint: {
    color: '#475569',
    fontSize: 13,
    lineHeight: 18,
  },
  confirmationText: {
    color: '#06122B',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 4,
  },
  couponBox: {
    gap: 8,
  },
  couponRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  couponInput: {
    flex: 1,
  },
  couponButton: {
    minHeight: 54,
    borderRadius: 8,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PRColors.ocean,
  },
  couponButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '900',
  },
  interviewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  interviewCounter: {
    color: '#64748b',
    fontSize: 12,
    fontWeight: '800',
  },
  quickIntakeAckBox: {
    backgroundColor: '#F3F5FA',
    borderColor: '#B1F700',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  quickIntakeAckText: {
    color: PRColors.ocean,
    fontSize: 14,
    lineHeight: 20,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#DBDFE6',
    overflow: 'hidden',
  },
  progressFill: {
    height: 8,
    borderRadius: 4,
    backgroundColor: PRColors.ocean,
  },
  interviewQuestion: {
    color: '#06122B',
    fontSize: 22,
    lineHeight: 30,
    fontWeight: '900',
  },
  requiredMark: {
    color: '#dc2626',
  },
  wheelPickerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginTop: 8,
  },
  wheelColumnWrap: {
    alignItems: 'center',
  },
  wheelColumn: {
    alignItems: 'center',
  },
  wheelScrollBox: {
    height: WHEEL_ITEM_HEIGHT * WHEEL_VISIBLE_ITEMS,
    width: 84,
    overflow: 'hidden',
  },
  wheelStepButton: {
    width: 84,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wheelItem: {
    height: WHEEL_ITEM_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wheelValue: {
    fontSize: 18,
    color: '#9ca3af',
  },
  wheelValueActive: {
    fontSize: 24,
    fontWeight: '800',
    color: '#06122B',
  },
  wheelHighlight: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: WHEEL_ITEM_HEIGHT,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#d1d5db',
  },
  wheelColumnLabel: {
    marginTop: 4,
    fontSize: 12,
    color: '#6b7280',
  },
  dropdownField: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  dropdownFieldText: {
    fontSize: 16,
    color: '#06122B',
    fontWeight: '600',
  },
  dropdownFieldPlaceholder: {
    fontSize: 16,
    color: '#9ca3af',
  },
  dropdownOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 24,
  },
  dropdownSheet: {
    backgroundColor: '#fff',
    borderRadius: 14,
    maxHeight: 420,
    paddingVertical: 8,
  },
  interviewDropdownOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 18,
  },
  interviewDropdownOptionText: {
    fontSize: 16,
    color: '#06122B',
  },
  interviewDropdownOptionTextActive: {
    fontSize: 16,
    color: PRColors.ocean,
    fontWeight: '700',
  },
  dropdownDoneButton: {
    marginTop: 4,
    marginHorizontal: 12,
    marginBottom: 8,
    backgroundColor: PRColors.ocean,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  dropdownDoneButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  answerList: {
    gap: 9,
  },
  answerButton: {
    minHeight: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  answerButtonActive: {
    borderColor: PRColors.ocean,
    backgroundColor: '#D9E0EE',
  },
  answerButtonText: {
    color: '#334155',
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  answerButtonTextActive: {
    color: PRColors.ocean,
  },
  scaleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  scaleButton: {
    width: 52,
    minHeight: 52,
    paddingHorizontal: 0,
  },
  helpButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 36,
  },
  helpButtonText: {
    color: PRColors.ocean,
    fontSize: 13,
    fontWeight: '900',
  },
  decimalButton: {
    alignSelf: 'flex-start',
    minHeight: 36,
    borderWidth: 1,
    borderColor: PRColors.ocean,
    borderRadius: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  decimalButtonText: {
    color: PRColors.ocean,
    fontSize: 13,
    fontWeight: '900',
  },
  // 06/09: saida visivel em toda pergunta que nao seja CPF ou telefone.
  skipButton: {
    alignSelf: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    marginTop: 4,
  },
  skipButtonText: {
    color: PRColors.slate,
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  calculationBox: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#B1F700',
    backgroundColor: '#F3F5FA',
    padding: 12,
    gap: 4,
  },
  calculationTitle: {
    color: PRColors.ocean,
    fontSize: 13,
    fontWeight: '900',
  },
  calculationText: {
    color: '#334155',
    fontSize: 14,
    fontWeight: '700',
  },  interviewActions: {
    flexDirection: 'row',
    gap: 10,
  },
  optionWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionChip: {
    minHeight: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionChipActive: {
    borderColor: PRColors.ocean,
    backgroundColor: '#D9E0EE',
  },
  optionChipText: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '800',
  },
  optionChipTextActive: {
    color: '#132A54',
  },
  availabilityBox: {
    borderRadius: 8,
    backgroundColor: '#334155',
    padding: 16,
    gap: 8,
  },
  availabilityText: {
    color: '#DBDFE6',
    fontSize: 14,
  },
  routineList: {
    gap: 12,
  },
  routineCard: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DBDFE6',
    backgroundColor: '#F5F6F9',
    padding: 12,
    gap: 10,
  },
  routineTitle: {
    color: '#06122B',
    fontSize: 15,
    fontWeight: '900',
  },
  modalityTimeList: {
    gap: 8,
  },
  modalityTimeRow: {
    minHeight: 48,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#DBDFE6',
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  modalityTimeLabel: {
    flex: 1,
    color: '#06122B',
    fontSize: 14,
    fontWeight: '800',
    paddingTop: 9,
  },
  dropdownBox: {
    width: 154,
  },
  dropdownButton: {
    minHeight: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: PRColors.ocean,
    backgroundColor: '#ffffff',
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  dropdownButtonText: {
    color: PRColors.ocean,
    fontSize: 13,
    fontWeight: '800',
  },
  dropdownMenu: {
    marginTop: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    overflow: 'hidden',
  },
  dropdownOption: {
    minHeight: 36,
    paddingHorizontal: 10,
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#DBDFE6',
  },
  dropdownOptionActive: {
    backgroundColor: '#D9E0EE',
  },
  dropdownOptionText: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '700',
  },
  dropdownOptionTextActive: {
    color: '#132A54',
    fontWeight: '900',
  },
  tabBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    minHeight: 78,
    borderTopWidth: 1,
    borderTopColor: '#DBDFE6',
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 6,
  },
  tabButton: {
    minWidth: 58,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  tabText: {
    color: '#64748b',
    fontSize: 11,
    fontWeight: '800',
  },
  tabTextActive: {
    color: PRColors.ocean,
  },
});







