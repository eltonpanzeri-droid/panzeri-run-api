import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { IS_WEB, makeCardFile, shareCardFile, shareCardNative, useWebCardFile } from './shareImage';
import * as Sharing from 'expo-sharing';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { Text } from '../PtText';
import { EFFORT_ONLY_TEMPLATES, EFFORT_OPTIONAL_TEMPLATES, EffortRow, ExtraRunCard, SPORT_ONLY_TEMPLATES, RUN_CARD_TEMPLATES, RunCardTemplate } from './ShareRunCards';
import { WatchNumbers, bodyEffortStats, formatPlace, runEffort } from './shareCardData';
import { RouteMap, ROUTE_COLOR, hasNativeMap } from './RouteMap';
import { TerrainMap, terrainMapReady } from './TerrainMap';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActivityDetail, DetailChart, formatPace, paceChartData } from '../activityDetail';
import { PaceGraphCard, PaceGraphLevel } from './PaceGraphStickers';
import { RouteData, RouteSplit, cardStats, formatDurationSec, replayCamera, replayCameraAltitude, replayPosition, replayStats, splitsFromRoute } from './route';
import { SportArt, sportArt } from './sportArt';
import { BodySexContext } from './bodySex';
import { fetchJsonAuth } from '../../home/homeApi';
import { BestMarksResponse, formatMarkTime } from '../../home/bestMarks';
import { RecordMedal, recordCard, recordMedalsFrom, recordMedalsOfActivity } from '../../home/recordMedals';
import { AchievementCard } from './achievementCard';
import { AchievementShareScreen } from './AchievementShareScreen';

// Cartao de compartilhamento e replay do trajeto (21/11/2026, Elton): qualquer treino com percurso (gravado no Panzeri Run ou vindo de um relogio) vira um cartao com a marca do Panzeri Run para a aluna
// postar onde quiser. O mapa mostra o percurso do inicio ao fim, exatamente como foi (nenhum trecho e' escondido). Credito do fabricante so' onde ele exige (Garmin: "Garmin [modelo]"; Polar), em toda imagem.
// O "video" do trajeto e' o replay animado: a aluna grava a tela do celular para postar. Compartilhar e' um ato dela; nada e' publicado pelo Panzeri Run.

// Linha de fonte do cartao de treino: "FONTE: GARMIN FORERUNNER 265" (a Garmin exige "Garmin [modelo]" em toda imagem), "FONTE: POLAR", "FONTE: PANZERI RUN"... Futuros cartoes de Evolucao (varias fontes) nao usam esta linha.
export const sourceLine = (route: Pick<RouteData, 'sourceLabel' | 'attribution'>): string | null => {
  const label = route.sourceLabel?.trim() || route.attribution?.trim();
  return label ? `FONTE: ${label.toUpperCase()}` : null;
};

export type ShareSource = { activityLogId: string; route?: undefined } | { route: RouteData; activityLogId?: undefined };
type Variant = 'map' | 'clear';
// Modelos de cartao (01/12/2026, ordem de Elton: varios modelos ORIGINAIS do Panzeri Run). 'map' = mapa do percurso; 'pace' = ritmo de cada km; 'plan' = prescrito x realizado (so' quando o treino esta ligado a um prescrito).
type Template = 'map' | 'pace' | 'plan' | 'chart' | 'report' | 'graphFull' | 'graphMedium' | 'graphMini' | 'graphBlocks' | RunCardTemplate;
type PlanSummary = {
  distance?: { prescribedKm: number | null; realizedKm: number | null; deltaKm: number | null };
  duration?: { prescribedSec: number | null; realizedSec: number | null; deltaSec: number | null };
  pace?: { prescribedFastSecondsKm: number | null; prescribedSlowSecondsKm: number | null; realizedSecondsKm: number | null };
  // Blocos do programa (24/12/2026): quando o treino tem mais de um bloco, a faixa unica de ritmo vem vazia de proposito; a figurinha lista a faixa de cada bloco.
  segments?: Array<{ prescribedPaceFastSecondsKm: number | null; prescribedPaceSlowSecondsKm: number | null }>;
};
type ActivityDetailLite = Pick<ActivityDetail, 'chart' | 'chartAxis' | 'prescribedSegments' | 'paceSource'> & { prescribed?: { title: string } | null } & { executionSummary: PlanSummary | null; report: { lines: string[] } | null; summary?: { caloriesKcal: number | null; avgHeartRateBpm: number | null; maxHeartRateBpm: number | null } | null };
const paceText = (sec: number | null | undefined) => (sec == null || !Number.isFinite(sec) ? '--' : `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`);
const CARD_WIDTH = 340;
// Modelos que desenham o percurso: sem GPS (esteira, treino sem rota) ficam de fora; os demais funcionam so' com os numeros do treino.
const NEEDS_PATH = new Set<Template>(['map', 'pace', 'routeNums', 'bigDist', 'routeOnly', 'vertical']);
// Bicicleta: a figurinha do tipo e os modelos que nao falam de corrida (sem ritmo por km). Mountain bike tem percurso: tambem "so o trajeto".
const SPORT_TEMPLATES: Record<SportArt, Template[]> = {
  road: ['cycling', 'sportSymbol', 'sportSymbolNumbers', 'routeOnly', 'photo', 'photoEffort'],
  indoor: ['bikeIndoor', 'sportSymbol', 'sportSymbolNumbers', 'photo', 'photoEffort'],
  mountain: ['mountainBike', 'sportSymbol', 'sportSymbolNumbers', 'routeOnly', 'photo', 'photoEffort'],
  swim: ['swimming', 'sportSymbol', 'sportSymbolNumbers', 'routeOnly', 'photo', 'photoEffort'],
  crossfit: ['crossfit', 'athleteOnly', 'sportSymbol', 'sportSymbolNumbers', 'photo'],
  beach: ['beachTennis', 'athleteOnly', 'sportSymbol', 'sportSymbolNumbers', 'photo'],
};
const EXPORT_WIDTH = 1080;

export function ShareActivityScreen({ apiUrl, accessToken, source, onClose }: { apiUrl: string; accessToken: string; source: ShareSource; onClose: () => void }) {
  const [route, setRoute] = useState<RouteData | null>(source.route ?? null);
  const [loading, setLoading] = useState(!source.route);
  const [variant, setVariant] = useState<Variant>('map');
  const [template, setTemplate] = useState<Template>('map');
  // Tipo de bicicleta escolhido pela aluna (15/12/2026): vale quando o relogio so' diz "bike" ou quando o treino foi digitado a mao.
  const [bikePick, setBikePick] = useState<'road' | 'indoor' | 'mountain' | null>(null);
  const [detail, setDetail] = useState<ActivityDetailLite | null>(null);
  const [detailLoading, setDetailLoading] = useState(Boolean(source.activityLogId));
  const [showEffort, setShowEffort] = useState(true);
  const [mapReady, setMapReady] = useState(false);
  // Recorde pessoal (18/12/2026): so' aparece no treino que fez a melhor marca de alguma distancia.
  const [records, setRecords] = useState<RecordMedal[]>([]);
  const [recordOpen, setRecordOpen] = useState<AchievementCard | null>(null);
  const recordActivityId = source.activityLogId ?? null;
  useEffect(() => {
    if (!recordActivityId) return undefined;
    let alive = true;
    void fetchJsonAuth<BestMarksResponse>('/me/best-marks', accessToken).then((value) => { if (alive) setRecords(recordMedalsOfActivity(recordMedalsFrom(value), recordActivityId)); });
    return () => { alive = false; };
  }, [accessToken, recordActivityId]);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [place, setPlace] = useState<string | null>(null);
  const [showPlace, setShowPlace] = useState(true);
  const [showSymbol, setShowSymbol] = useState(true);
  // Atleta das figurinhas de CrossFit e beach tennis: comeca pelo sexo do perfil; a pessoa pode trocar.
  const profileSex = React.useContext(BodySexContext);
  const [athlete, setAthlete] = useState<'male' | 'female'>(profileSex);
  const [mode, setMode] = useState<'card' | 'replay'>('card');
  const [canShare, setCanShare] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const cardRef = useRef<View>(null);
  const insets = useSafeAreaInsets();

  // Garantia (28/11/2026): se o mapa nativo nao avisar que terminou de carregar (o aviso falhou no iPhone), o botao Compartilhar libera sozinho depois de alguns segundos em vez de ficar "Carregando" para sempre.
  useEffect(() => {
    if (!route || route.points.length < 2) return undefined;
    const timer = setTimeout(() => setMapReady(true), 5000);
    return () => clearTimeout(timer);
  }, [route]);
  // Cidade do treino (02/12/2026, ordem de Elton): nome da cidade/UF do ponto de partida do percurso, pelo geocodificador do aparelho. A aluna escolhe mostrar ou nao no cartao. Sem percurso (esteira) ou sem resposta, nao ha cidade.
  const firstPoint = route?.points?.[0] ?? null;
  useEffect(() => {
    if (!firstPoint) return undefined;
    let alive = true;
    void (async () => {
      try {
        const found = await Promise.race([Location.reverseGeocodeAsync({ latitude: firstPoint.lat, longitude: firstPoint.lon }), new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 6000))]);
        if (alive) setPlace(formatPlace(found[0] ?? null));
      } catch { /* sem cidade: o cartao fica sem o local */ }
    })();
    return () => { alive = false; };
  }, [firstPoint?.lat, firstPoint?.lon]);
  useEffect(() => { void Sharing.isAvailableAsync().then(setCanShare).catch(() => setCanShare(false)); }, []);
  useEffect(() => {
    if (source.route || !source.activityLogId) return undefined;
    let alive = true;
    void (async () => {
      try {
        const response = await fetch(`${apiUrl}/me/activity-reconciliation/${source.activityLogId}/route`, { headers: { Authorization: `Bearer ${accessToken}` } });
        if (!alive) return;
        if (response.ok) setRoute((await response.json()) as RouteData);
        else setMessage('Não consegui abrir este treino agora.');
      } catch { if (alive) setMessage('Sem conexão. Tente de novo.'); } finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, [accessToken, apiUrl, source.activityLogId, source.route]);

  // Prescrito x realizado e a faixa de ritmo vem do detalhe do treino; so' existe para treino que ja esta no servidor e ligado a um prescrito. Falha aqui nunca impede os demais modelos.
  useEffect(() => {
    if (!source.activityLogId) return undefined;
    let alive = true;
    void (async () => {
      try {
        const response = await fetch(`${apiUrl}/me/activity-reconciliation/${source.activityLogId}/detail`, { headers: { Authorization: `Bearer ${accessToken}` } });
        if (alive && response.ok) setDetail((await response.json()) as ActivityDetailLite);
      } catch { /* sem o detalhe, o modelo "Prescrito x realizado" fica indisponivel */ } finally { if (alive) setDetailLoading(false); }
    })();
    return () => { alive = false; };
  }, [accessToken, apiUrl, source.activityLogId]);
  const onMapReady = useCallback(() => setMapReady(true), []);
  // Cartao "Foto + numeros": a aluna escolhe a foto na galeria (seletor do sistema; o Panzeri Run nao le o resto da galeria nem envia a foto a lugar nenhum: ela so' entra na imagem que a aluna compartilha).
  const pickPhoto = async () => {
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1, exif: false });
      if (!picked.canceled && picked.assets[0]?.uri) setPhotoUri(picked.assets[0].uri);
    } catch { setMessage('Não consegui abrir suas fotos agora.'); }
  };
  // Hook antes de qualquer retorno antecipado. Com foto, so' prepara depois que a aluna escolheu a foto.
  const webCard = useWebCardFile(cardRef, Boolean(route) && !loading && !detailLoading && mode === 'card', [template, variant, showEffort, photoUri, showPlace, showSymbol, athlete, place, detail, route, mapReady], route && sportArt(route) ? EXPORT_WIDTH : undefined);
  const share = async () => {
    if (!cardRef.current || busy) return;
    setBusy(true); setMessage(null);
    try {
      if (IS_WEB) {
        // Navegador (PWA do iPhone): usa o arquivo ja' preparado; sem ele, tenta gerar na hora.
        const file = webCard.file ?? await makeCardFile(cardRef.current, route && sportArt(route) ? EXPORT_WIDTH : undefined);
        const outcome = await shareCardFile(file, 'Compartilhar treino');
        if (outcome === 'downloaded') setMessage('A imagem foi baixada. Procure em Arquivos / Fotos e compartilhe de lá.');
      } else {
        await shareCardNative(cardRef.current, route && sportArt(route) ? EXPORT_WIDTH : undefined);
      }
    } catch { setMessage('Não consegui gerar a imagem agora. Tente de novo.'); } finally { setBusy(false); }
  };

  if (loading) return <View style={styles.center}><ActivityIndicator color="#FFFFFF" /></View>;
  if (!route) {
    return (
      <View style={styles.center}>
        <Text style={styles.white}>Não consegui abrir este treino agora.</Text>
        {message ? <Text style={styles.hint}>{message}</Text> : null}
        <Pressable style={styles.secondary} onPress={onClose}><Text style={styles.secondaryText}>Fechar</Text></Pressable>
      </View>
    );
  }
  // Um unico botao Compartilhar para qualquer atividade (ordem de Elton, 02/12/2026): treino sem percurso (esteira, relogio sem GPS) abre os modelos que nao usam mapa.
  const hasPath = route.points.length >= 2;
  if (mode === 'replay' && hasPath) return <Replay route={route} calories={runEffort(detail?.summary, route.points)?.caloriesKcal ?? null} onClose={() => setMode('card')} top={insets.top} bottom={insets.bottom} />;

  const planAvailable = Boolean(detail?.executionSummary);
  // Cartoes "Grafico" e "Relatorio" (10/12/2026, Elton): so' quando o treino tem faixa prescrita no grafico / relatorio.
  const chart = detail?.chart ? paceChartData(detail) : null;
  const chartAvailable = Boolean(chart?.bands?.some((band) => band.yFast != null && band.ySlow != null) && chart.points.some((p) => p.y != null));
  const reportAvailable = Boolean(detail?.report?.lines?.length);
  // Sem percurso (esteira): o modelo "Esteira" e' o padrao; com percurso ele nao aparece.
  const detectedArt = sportArt(route);
  const isBike = detectedArt === 'road' || detectedArt === 'indoor' || detectedArt === 'mountain';
  const art: SportArt | null = isBike && bikePick ? bikePick : detectedArt;
  const cardRoute = isBike && bikePick ? { ...route, bikeKind: bikePick } : route;
  const sportTemplates = art ? SPORT_TEMPLATES[art].filter((id) => hasPath || !NEEDS_PATH.has(id)) : null;
  const tpl: Template = sportTemplates ? (sportTemplates.includes(template) ? template : sportTemplates[0]) : !hasPath && NEEDS_PATH.has(template) ? 'treadmill' : template;
  // Calorias e FC (relogio; sem isso, FC dos pontos gravados). A aluna escolhe mostrar ou nao.
  const effort = runEffort(detail?.summary, route.points);
  const hasEffort = bodyEffortStats(effort).length > 0;
  const effortOnly = EFFORT_ONLY_TEMPLATES.includes(tpl as RunCardTemplate);
  const effortOptional = tpl === 'map' || tpl === 'pace' || tpl === 'plan' || EFFORT_OPTIONAL_TEMPLATES.includes(tpl as RunCardTemplate);
  const shownEffort = effortOnly || showEffort ? effort : null;
  const isPhoto = tpl === 'photo' || tpl === 'photoEffort';
  const mapPending = tpl === 'map' && variant !== 'clear' && !mapReady;
  const baseReady = !detailLoading && !mapPending;
  // useWebCardFile e' um Hook: precisa rodar em toda renderizacao, por isso fica aqui (os retornos antecipados estao acima, entao ele e' chamado antes deles no codigo abaixo).
  const ready = baseReady && (!IS_WEB || webCard.file !== null || webCard.failed);
  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.pageContent, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.row}>
        <Pressable style={[styles.chip, variant === 'map' && styles.chipOn]} onPress={() => setVariant('map')}><Text style={[styles.chipText, variant === 'map' && styles.chipTextOn]}>COM FUNDO</Text></Pressable>
        <Pressable style={[styles.chip, variant === 'clear' && styles.chipOn]} onPress={() => setVariant('clear')}><Text style={[styles.chipText, variant === 'clear' && styles.chipTextOn]}>SEM FUNDO</Text></Pressable>
      </View>
      {isBike ? (
        <View style={[styles.row, styles.wrap]}>
          {([['road', 'CICLISMO'], ['indoor', 'BIKE INDOOR'], ['mountain', 'MOUNTAIN BIKE']] as const).map(([id, label]) => (
            <Pressable key={id} style={[styles.chip, art === id && styles.chipOn]} onPress={() => setBikePick(id)}><Text style={[styles.chipText, art === id && styles.chipTextOn]}>{label}</Text></Pressable>
          ))}
        </View>
      ) : null}
      {/* Todos os modelos visiveis de uma vez, em linhas (10/12/2026, Elton: nada de rolar para o lado e perder cartao). */}
      <View style={[styles.row, styles.wrap]}>
        {hasPath && !sportTemplates ? <Pressable style={[styles.chip, tpl === 'map' && styles.chipOn]} onPress={() => setTemplate('map')}><Text style={[styles.chipText, tpl === 'map' && styles.chipTextOn]}>MAPA</Text></Pressable> : null}
        {hasPath && !sportTemplates ? <Pressable style={[styles.chip, tpl === 'pace' && styles.chipOn]} onPress={() => setTemplate('pace')}><Text style={[styles.chipText, tpl === 'pace' && styles.chipTextOn]}>RITMO POR KM</Text></Pressable> : null}
        {sportTemplates ? null : <Pressable style={[styles.chip, tpl === 'plan' && styles.chipOn, !planAvailable && styles.disabled]} disabled={!planAvailable} onPress={() => setTemplate('plan')}><Text style={[styles.chipText, tpl === 'plan' && styles.chipTextOn]}>PRESCRITO × REALIZADO</Text></Pressable>}
        {chartAvailable && !sportTemplates ? <Pressable style={[styles.chip, tpl === 'chart' && styles.chipOn]} onPress={() => setTemplate('chart')}><Text style={[styles.chipText, tpl === 'chart' && styles.chipTextOn]}>GRÁFICO DO RITMO</Text></Pressable> : null}
        {chartAvailable && !sportTemplates ? ([['graphFull', 'GRÁFICO COMPLETO'], ['graphMedium', 'GRÁFICO MÉDIO'], ['graphMini', 'GRÁFICO MINI'], ['graphBlocks', 'FEITO × PRESCRITO EM BARRAS']] as const).map(([id, label]) => (
          <Pressable key={id} style={[styles.chip, tpl === id && styles.chipOn]} onPress={() => setTemplate(id)}><Text style={[styles.chipText, tpl === id && styles.chipTextOn]}>{label}</Text></Pressable>
        )) : null}
        {reportAvailable && !sportTemplates ? <Pressable style={[styles.chip, tpl === 'report' && styles.chipOn]} onPress={() => setTemplate('report')}><Text style={[styles.chipText, tpl === 'report' && styles.chipTextOn]}>RELATÓRIO DO TREINO</Text></Pressable> : null}
        {RUN_CARD_TEMPLATES.filter((item) => (sportTemplates ? sportTemplates.includes(item.id) : !SPORT_ONLY_TEMPLATES.includes(item.id) && (hasPath ? item.id !== 'treadmill' : !NEEDS_PATH.has(item.id))) && (hasEffort || !EFFORT_ONLY_TEMPLATES.includes(item.id))).map((item) => (
          <Pressable key={item.id} style={[styles.chip, tpl === item.id && styles.chipOn]} onPress={() => setTemplate(item.id)}><Text style={[styles.chipText, tpl === item.id && styles.chipTextOn]}>{item.label}</Text></Pressable>
        ))}
      </View>
      {!hasPath && !sportTemplates ? <Text style={styles.hint}>Este treino não tem percurso (esteira ou gravado sem GPS): os modelos com mapa não aparecem.</Text> : null}
      {!planAvailable && !sportTemplates ? <Text style={styles.hint}>“Prescrito × realizado” aparece quando o treino está ligado a um treino prescrito.</Text> : null}
      {hasEffort && effortOptional ? (
        <View style={styles.row}>
          <Pressable style={[styles.chip, showEffort && styles.chipOn]} onPress={() => setShowEffort(true)}><Text style={[styles.chipText, showEffort && styles.chipTextOn]}>COM CALORIAS E FC</Text></Pressable>
          <Pressable style={[styles.chip, !showEffort && styles.chipOn]} onPress={() => setShowEffort(false)}><Text style={[styles.chipText, !showEffort && styles.chipTextOn]}>SEM</Text></Pressable>
        </View>
      ) : null}
      <View style={variant === 'clear' ? styles.checker : undefined}>
        {tpl === 'map' ? <ShareCard ref={cardRef} route={route} variant={variant} effort={shownEffort} onMapReady={onMapReady} /> : null}
        {tpl === 'pace' ? <PaceCard ref={cardRef} route={route} variant={variant} effort={shownEffort} band={detail?.executionSummary?.pace ?? null} /> : null}
        {tpl === 'plan' && detail?.executionSummary ? <PlanCard ref={cardRef} route={route} variant={variant} effort={shownEffort} summary={detail.executionSummary} report={detail.report?.lines?.[0] ?? null} /> : null}
        {tpl === 'chart' && chart && chartAvailable ? <ChartCard ref={cardRef} route={route} variant={variant} chart={chart} estimated={detail?.paceSource === 'gps_estimated'} /> : null}
        {(tpl === 'graphFull' || tpl === 'graphMedium' || tpl === 'graphMini' || tpl === 'graphBlocks') && chart && chartAvailable ? (
          <PaceGraphCard
            ref={cardRef}
            level={({ graphFull: 'full', graphMedium: 'medium', graphMini: 'mini', graphBlocks: 'blocks' } as Record<string, PaceGraphLevel>)[tpl]}
            clear={variant === 'clear'}
            data={{ chart, segments: detail?.prescribedSegments ?? [], title: detail?.prescribed?.title ?? null, distanceKm: route.distanceKm, durationSec: route.durationSec, avgPaceSec: route.avgPaceSecondsKm, avgHeartRate: effort?.avgHeartRateBpm ?? null, estimated: detail?.paceSource === 'gps_estimated' }}
          />
        ) : null}
        {tpl === 'report' && detail?.report ? <ReportCard ref={cardRef} route={route} variant={variant} lines={detail.report.lines} /> : null}
        {RUN_CARD_TEMPLATES.some((item) => item.id === tpl) ? <ExtraRunCard ref={cardRef} template={tpl as RunCardTemplate} route={cardRoute} clear={variant === 'clear'} photoUri={photoUri} place={showPlace ? place : null} effort={shownEffort} symbol={showSymbol} athlete={athlete} /> : null}
      </View>
      {tpl === 'cycling' || tpl === 'crossfit' || tpl === 'beachTennis' || tpl === 'athleteOnly' ? (
        <View style={styles.row}>
          <Pressable style={[styles.chip, athlete === 'female' && styles.chipOn]} onPress={() => setAthlete('female')}><Text style={[styles.chipText, athlete === 'female' && styles.chipTextOn]}>FEMININO</Text></Pressable>
          <Pressable style={[styles.chip, athlete === 'male' && styles.chipOn]} onPress={() => setAthlete('male')}><Text style={[styles.chipText, athlete === 'male' && styles.chipTextOn]}>MASCULINO</Text></Pressable>
        </View>
      ) : null}
      {isPhoto && art ? (
        <View style={styles.row}>
          <Pressable style={[styles.chip, showSymbol && styles.chipOn]} onPress={() => setShowSymbol(true)}><Text style={[styles.chipText, showSymbol && styles.chipTextOn]}>COM SÍMBOLO</Text></Pressable>
          <Pressable style={[styles.chip, !showSymbol && styles.chipOn]} onPress={() => setShowSymbol(false)}><Text style={[styles.chipText, !showSymbol && styles.chipTextOn]}>SEM SÍMBOLO</Text></Pressable>
        </View>
      ) : null}
      {isPhoto && place ? (
        <View style={styles.row}>
          <Pressable style={[styles.chip, showPlace && styles.chipOn]} onPress={() => setShowPlace(true)}><Text style={[styles.chipText, showPlace && styles.chipTextOn]}>COM CIDADE</Text></Pressable>
          <Pressable style={[styles.chip, !showPlace && styles.chipOn]} onPress={() => setShowPlace(false)}><Text style={[styles.chipText, !showPlace && styles.chipTextOn]}>SEM CIDADE</Text></Pressable>
        </View>
      ) : null}
      {isPhoto ? <Pressable style={styles.secondary} onPress={() => void pickPhoto()} accessibilityRole="button"><Text style={styles.secondaryText}>{photoUri ? 'Trocar a foto' : 'Escolher foto da galeria (opcional)'}</Text></Pressable> : null}
      {canShare || IS_WEB ? (
        <Pressable style={[styles.primary, (!ready || busy) && styles.disabled]} disabled={!ready || busy} onPress={() => void share()} accessibilityRole="button">
          {busy || detailLoading || mapPending || (baseReady && !ready) ? <ActivityIndicator color="#0B3D5C" /> : null}
          <Text style={styles.primaryText}>{ready ? 'Compartilhar' : detailLoading ? 'Carregando os dados…' : mapPending ? 'Carregando o mapa…' : baseReady ? 'Preparando a imagem…' : 'Escolha uma foto'}</Text>
        </Pressable>
      ) : null}
      {records.map((record) => (
        <Pressable key={record.code} style={styles.secondary} onPress={() => setRecordOpen(recordCard(record))} accessibilityRole="button" accessibilityLabel={`Compartilhar recorde de ${record.label}`}>
          <Text style={styles.secondaryText}>🏆 Compartilhar recorde · {record.label} em {formatMarkTime(record.seconds)}</Text>
        </Pressable>
      ))}
      {recordOpen ? <AchievementShareScreen card={recordOpen} title="Compartilhar recorde" onClose={() => setRecordOpen(null)} /> : null}
      {hasPath ? <Pressable style={styles.secondary} onPress={() => setMode('replay')} accessibilityRole="button"><Text style={styles.secondaryText}>▶ Replay do trajeto</Text></Pressable> : null}
      {message ? <Text style={styles.hint}>{message}</Text> : null}
      <Pressable style={styles.link} onPress={onClose}><Text style={styles.linkText}>Fechar</Text></Pressable>
    </ScrollView>
  );
}

// O cartao em si (a imagem que e' compartilhada). Tamanho fixo na proporcao de um story; "sem fundo" e' transparente, com o trajeto desenhado (sem mapa) para servir de adesivo.
const ShareCard = React.forwardRef<View, { route: RouteData; variant: Variant; effort: WatchNumbers | null; onMapReady: () => void }>(function ShareCard({ route, variant, effort, onMapReady }, ref) {
  const stats = cardStats(route);
  const clear = variant === 'clear';
  return (
    <View ref={ref} collapsable={false} style={[styles.card, clear ? styles.cardClear : styles.cardDark]}>
      <View style={styles.cardHead}>
        <View style={styles.brand}>
          <Image source={require('../../assets/brand/icone-panzeri-run-para-cartao.webp')} style={styles.logo} />
          <Text style={[styles.brandText, clear && styles.onClearShadow]}>PANZERI RUN</Text>
        </View>
        <Text style={[styles.cardDate, clear && styles.onClearMuted]}>{stats.date}</Text>
      </View>
      <Text style={[styles.bigNumber, clear && styles.onClearShadow]}>{stats.distance}<Text style={[styles.bigUnit, clear && styles.onClearMuted]}> km</Text></Text>
      <View style={styles.mapWrap}>
        <RouteMap points={route.points} height={260} forceSketch={clear} lineColor={ROUTE_COLOR} onReady={onMapReady} />
      </View>
      <View style={styles.stats}>
        <View><Text style={[styles.statValue, clear && styles.onClearShadow]}>{stats.time}</Text><Text style={[styles.statLabel, clear && styles.onClearMuted]}>TEMPO</Text></View>
        <View><Text style={[styles.statValue, clear && styles.onClearShadow]}>{stats.pace}</Text><Text style={[styles.statLabel, clear && styles.onClearMuted]}>RITMO</Text></View>
        <View><Text style={[styles.statValue, clear && styles.onClearShadow]}>{stats.elevation}</Text><Text style={[styles.statLabel, clear && styles.onClearMuted]}>ELEVAÇÃO</Text></View>
      </View>
      <EffortRow effort={effort} clear={clear} />
      {sourceLine(route) ? <Text style={[styles.attribution, clear && styles.onClearMuted]}>{sourceLine(route)}</Text> : null}
    </View>
  );
});

// Cabecalho comum dos cartoes novos: marca, data e o numero grande.
function CardHeader({ route, clear }: { route: RouteData; clear: boolean }) {
  const stats = cardStats(route);
  return (
    <>
      <View style={styles.cardHead}>
        <View style={styles.brand}>
          <Image source={require('../../assets/brand/icone-panzeri-run-para-cartao.webp')} style={styles.logo} />
          <Text style={[styles.brandText, clear && styles.onClearShadow]}>PANZERI RUN</Text>
        </View>
        <Text style={[styles.cardDate, clear && styles.onClearMuted]}>{stats.date}</Text>
      </View>
      <Text style={[styles.bigNumber, clear && styles.onClearShadow]}>{stats.distance}<Text style={[styles.bigUnit, clear && styles.onClearMuted]}> km</Text></Text>
    </>
  );
}

// Modelo "Ritmo por km": uma barra por quilometro (barra maior = ritmo mais rapido). Com faixa prescrita (treino ligado a um prescrito com um unico ritmo), km dentro da faixa fica verde-agua e fora fica ambar; sem faixa, tudo verde-agua.
const PaceCard = React.forwardRef<View, { route: RouteData; variant: Variant; effort: WatchNumbers | null; band: PlanSummary['pace'] | null }>(function PaceCard({ route, variant, effort, band }, ref) {
  const clear = variant === 'clear';
  const splits: RouteSplit[] = splitsFromRoute(route);
  // Treino longo (13/12/2026, relato de Elton): TODOS os quilometros aparecem, em 2 ou 3 colunas, lidas de cima para baixo.
  const columns = splits.length <= 18 ? 1 : splits.length <= 44 ? 2 : 3;
  const perColumn = Math.ceil(splits.length / columns);
  const compact = columns > 1;
  const paces = splits.map((split) => split.paceSecPerKm).filter((value): value is number => value != null);
  const fastest = paces.length > 0 ? Math.min(...paces) : 0;
  const slowest = paces.length > 0 ? Math.max(...paces) : 0;
  const widthOf = (pace: number | null) => (pace == null || slowest === fastest ? 100 : 45 + ((slowest - pace) / (slowest - fastest)) * 55);
  const hasBand = band?.prescribedFastSecondsKm != null && band.prescribedSlowSecondsKm != null;
  const stats = cardStats(route);
  return (
    <View ref={ref} collapsable={false} style={[styles.card, clear ? styles.cardClear : styles.cardDark]}>
      <CardHeader route={route} clear={clear} />
      <Text style={[styles.statLabel, clear && styles.onClearMuted]}>RITMO DE CADA KM{hasBand ? ` · FAIXA ${paceText(band!.prescribedFastSecondsKm)}–${paceText(band!.prescribedSlowSecondsKm)}/KM` : ''}</Text>
      {splits.length === 0 ? <Text style={[styles.statValue, clear && styles.onClearShadow]}>Percurso curto demais para as parciais.</Text> : (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {Array.from({ length: columns }, (_, column) => (
            <View key={column} style={{ flex: 1, gap: compact ? 3 : 6 }}>
              {splits.slice(column * perColumn, (column + 1) * perColumn).map((split) => {
                const outside = hasBand && split.paceSecPerKm != null && (split.paceSecPerKm < (band!.prescribedFastSecondsKm as number) || split.paceSecPerKm > (band!.prescribedSlowSecondsKm as number));
                return (
                  <View key={split.index} style={[styles.splitRow, compact && { gap: 4 }]}>
                    <Text style={[styles.splitKm, compact && styles.splitKmCompact, clear && styles.onClearMuted]}>{split.partial ? `${split.km.toFixed(1).replace('.', ',')}` : split.index}</Text>
                    <View style={[styles.splitTrack, compact && styles.splitTrackCompact]}><View style={[styles.splitBar, compact && styles.splitBarCompact, { width: `${widthOf(split.paceSecPerKm)}%`, backgroundColor: outside ? '#F59E0B' : ROUTE_COLOR }]} /></View>
                    <Text style={[styles.splitPace, compact && styles.splitPaceCompact, clear && styles.onClearShadow]}>{paceText(split.paceSecPerKm)}</Text>
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      )}
      <View style={styles.stats}>
        <View><Text style={[styles.statValue, clear && styles.onClearShadow]}>{stats.time}</Text><Text style={[styles.statLabel, clear && styles.onClearMuted]}>TEMPO</Text></View>
        <View><Text style={[styles.statValue, clear && styles.onClearShadow]}>{stats.pace}</Text><Text style={[styles.statLabel, clear && styles.onClearMuted]}>RITMO MÉDIO</Text></View>
      </View>
      <EffortRow effort={effort} clear={clear} />
      {sourceLine(route) ? <Text style={[styles.attribution, clear && styles.onClearMuted]}>{sourceLine(route)}</Text> : null}
    </View>
  );
});

// Modelo "Prescrito × realizado": o que o treino pedia e o que foi feito, lado a lado (distancia, tempo e ritmo), mais a primeira frase do relatorio do treino quando existe. Sem julgamento: so' mostra os dois numeros e a diferenca.
const PlanCard = React.forwardRef<View, { route: RouteData; variant: Variant; effort: WatchNumbers | null; summary: PlanSummary; report: string | null }>(function PlanCard({ route, variant, effort, summary, report }, ref) {
  const clear = variant === 'clear';
  const km = (value: number | null | undefined) => (value == null ? '--' : `${value.toFixed(2).replace('.', ',')} km`);
  const dur = (value: number | null | undefined) => (value == null ? '--' : formatDurationSec(value));
  const signed = (value: number | null | undefined, unit: string, format: (n: number) => string) => (value == null || Math.abs(value) < 0.005 ? '' : ` (${value > 0 ? '+' : '−'}${format(Math.abs(value))}${unit})`);
  // Ritmo pedido: faixa unica quando o treino tem um bloco so'; com varios blocos, a faixa de cada bloco (sem repetir iguais), nunca uma faixa combinada inventada.
  const blockPaces = Array.from(new Set((summary.segments ?? []).filter((seg) => seg.prescribedPaceFastSecondsKm != null && seg.prescribedPaceSlowSecondsKm != null).map((seg) => `${paceText(seg.prescribedPaceFastSecondsKm)}–${paceText(seg.prescribedPaceSlowSecondsKm)}`)));
  const prescribedPace = summary.pace?.prescribedFastSecondsKm != null && summary.pace?.prescribedSlowSecondsKm != null
    ? `${paceText(summary.pace.prescribedFastSecondsKm)}–${paceText(summary.pace.prescribedSlowSecondsKm)}/km`
    : blockPaces.length > 0 ? `${blockPaces.slice(0, 2).join(' · ')}${blockPaces.length > 2 ? ` +${blockPaces.length - 2}` : ''}/km` : null;
  const rows: Array<{ label: string; asked: string; done: string }> = [
    { label: 'DISTÂNCIA', asked: km(summary.distance?.prescribedKm), done: `${km(summary.distance?.realizedKm)}${signed(summary.distance?.deltaKm, ' km', (n) => n.toFixed(2).replace('.', ','))}` },
    { label: 'TEMPO', asked: dur(summary.duration?.prescribedSec), done: `${dur(summary.duration?.realizedSec)}${signed(summary.duration?.deltaSec, '', (n) => formatDurationSec(n))}` },
    { label: 'RITMO', asked: prescribedPace ?? '--', done: `${paceText(summary.pace?.realizedSecondsKm)}/km` },
  ];
  return (
    <View ref={ref} collapsable={false} style={[styles.card, clear ? styles.cardClear : styles.cardDark]}>
      <CardHeader route={route} clear={clear} />
      <View style={{ gap: 10 }}>
        {rows.map((row) => (
          <View key={row.label} style={{ gap: 2 }}>
            <Text style={[styles.statLabel, clear && styles.onClearMuted]}>{row.label}</Text>
            <View style={[styles.row, { justifyContent: 'space-between' }]}>
              <Text style={[styles.planAsked, clear && styles.onClearMuted]}>pedido {row.asked}</Text>
              <Text style={[styles.statValue, clear && styles.onClearShadow]}>{row.done}</Text>
            </View>
          </View>
        ))}
      </View>
      <EffortRow effort={effort} clear={clear} />
      {report ? <Text style={[styles.planReport, clear && styles.onClearMuted]}>{report}</Text> : null}
      {sourceLine(route) ? <Text style={[styles.attribution, clear && styles.onClearMuted]}>{sourceLine(route)}</Text> : null}
    </View>
  );
});

// Modelo "Grafico do ritmo": o mesmo grafico da tela do treino (realizado em azul, faixa prescrita em laranja), parado, sobre um quadro claro para ler.
const ChartCard = React.forwardRef<View, { route: RouteData; variant: Variant; chart: ReturnType<typeof paceChartData>; estimated: boolean }>(function ChartCard({ route, variant, chart, estimated }, ref) {
  const clear = variant === 'clear';
  return (
    <View ref={ref} collapsable={false} style={[styles.card, clear ? styles.cardClear : styles.cardDark]}>
      <CardHeader route={route} clear={clear} />
      <View style={styles.chartBox}>
        <DetailChart still estimated={estimated} title="RITMO: PRESCRITO × REALIZADO" unit="min/km (mais rápido no alto)" points={chart.points} xLabel={chart.xLabel} formatY={formatPace} higherIsUp={false} bands={chart.bands} boundaries={chart.boundaries} />
      </View>
      {sourceLine(route) ? <Text style={[styles.attribution, clear && styles.onClearMuted]}>{sourceLine(route)}</Text> : null}
    </View>
  );
});

// Modelo "Relatorio do treino": as mesmas frases do relatorio da tela do treino.
const ReportCard = React.forwardRef<View, { route: RouteData; variant: Variant; lines: string[] }>(function ReportCard({ route, variant, lines }, ref) {
  const clear = variant === 'clear';
  return (
    <View ref={ref} collapsable={false} style={[styles.card, clear ? styles.cardClear : styles.cardDark]}>
      <CardHeader route={route} clear={clear} />
      <Text style={[styles.statLabel, clear && styles.onClearMuted]}>RELATÓRIO DO TREINO</Text>
      <View style={{ gap: 6 }}>
        {lines.map((line, i) => <Text key={i} style={[styles.planReport, clear && styles.onClearMuted]}>{line}</Text>)}
      </View>
      {sourceLine(route) ? <Text style={[styles.attribution, clear && styles.onClearMuted]}>{sourceLine(route)}</Text> : null}
    </View>
  );
});

// Replay: o trajeto se desenha do inicio ao fim em 15 ou 30 segundos, com a posicao andando. A aluna grava a tela para postar como video. O credito do fabricante fica sempre visivel.
function Replay({ route, calories, onClose, top, bottom }: { route: RouteData; calories: number | null; onClose: () => void; top: number; bottom: number }) {
  const [seconds, setSeconds] = useState<15 | 30>(15);
  const [fraction, setFraction] = useState(0);
  const [running, setRunning] = useState(false);
  // Vista 3D (01/12/2026): so' onde ha' mapa nativo (iPhone; no Android depende da chave do Google Maps). Satelite com relevo: so' iPhone. Padrao: de cima.
  const [view, setView] = useState<'top' | '3d' | 'satellite' | 'relief'>('top');
  // Botoes durante o replay (08/12/2026, Elton): aparecem ao tocar na tela e somem sozinhos, para nao sujar a gravacao da tela.
  const [controlsShown, setControlsShown] = useState(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastHeading = useRef(0);
  const fractionRef = useRef(0);
  const { height: windowHeight } = useWindowDimensions();
  const stats = cardStats(route);
  const altitude = useMemo(() => replayCameraAltitude(route.points, seconds), [route, seconds]);

  const reveal = () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    setControlsShown(true);
    hideTimer.current = setTimeout(() => setControlsShown(false), 3000);
  };
  useEffect(() => () => { if (hideTimer.current) clearTimeout(hideTimer.current); }, []);

  useEffect(() => {
    if (!running) return undefined;
    const startedAt = Date.now() - fractionRef.current * seconds * 1000; // continua de onde parou
    const timer = setInterval(() => {
      const f = Math.min(1, (Date.now() - startedAt) / (seconds * 1000));
      fractionRef.current = f;
      setFraction(f);
      if (f >= 1) { clearInterval(timer); setRunning(false); }
    }, 50);
    return () => clearInterval(timer);
  }, [running, seconds]);

  const restart = () => { fractionRef.current = 0; setFraction(0); setRunning(true); setControlsShown(false); };
  const paused = !running && fraction > 0 && fraction < 1;

  const position = replayPosition(route.points, fraction);
  // Relogio ao vivo: enquanto o replay anda, tempo, distancia, ritmo do momento e frequencia cardiaca acompanham a posicao no trajeto. Parado no inicio ou no fim, mostra o resumo do treino.
  const live = replayStats(route, fraction);
  // camera atualizada a cada ~0,4 s (nao a cada 50 ms): mais suave e mais leve no aparelho. Mira onde o corredor ESTARA' ao fim do movimento.
  const steps = seconds * 2.5;
  const steppedFraction = Math.min(1, (Math.floor(fraction * steps) + 1) / steps);
  const camera = view !== 'top' && (running || paused) ? replayCamera(route.points, steppedFraction) : null;
  if (camera?.heading != null) lastHeading.current = camera.heading;
  const camera3d = useMemo(
    () => (camera ? { lat: camera.lat, lon: camera.lon, heading: lastHeading.current, altitude } : null),
    [camera?.lat, camera?.lon, altitude], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // De cima, o boneco vira para o lado em que esta' indo; em 3D a camera ja' acompanha a direcao.
  const heading = view === 'top' ? replayCamera(route.points, fraction)?.heading : null;
  const runner = position && fraction > 0 && fraction < 1 ? { lat: position.lat, lon: position.lon, frame: fraction * seconds * 8, flip: heading != null && heading > 180 } : null;
  const showLive = fraction > 0 && fraction < 1;
  const mapHeight = Math.max(240, Math.min(420, windowHeight - top - bottom - 500));
  const paceText = (sec: number | null) => (sec == null ? '--' : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}/km`);
  const hrValues = route.points.filter((p) => typeof p.hr === 'number').map((p) => p.hr as number);
  const avgHr = hrValues.length > 0 ? Math.round(hrValues.reduce((x, y) => x + y, 0) / hrValues.length) : null;
  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.replay, { paddingTop: top + 8, paddingBottom: bottom + 16 }]} onTouchEnd={running ? reveal : undefined}>
      {/* Parado: Voltar sempre no alto. Rodando: so' com os botoes, para o video ficar limpo. */}
      <Pressable style={[styles.back, running && !controlsShown && styles.hidden]} disabled={running && !controlsShown} onPress={onClose} accessibilityRole="button"><Text style={styles.linkText}>← Voltar</Text></Pressable>
      <View style={styles.cardHead}>
        <View style={styles.brand}>
          <Image source={require('../../assets/brand/icone-panzeri-run-para-cartao.webp')} style={styles.logo} />
          <Text style={styles.brandText}>PANZERI RUN</Text>
        </View>
        <Text style={styles.cardDate}>{stats.date}</Text>
      </View>
      <Text style={[styles.bigNumber, styles.tabular]}>{showLive ? (live.distanceKm ?? 0).toFixed(2).replace('.', ',') : stats.distance}<Text style={styles.bigUnit}> km</Text></Text>
      {view === 'relief' ? (
        <TerrainMap points={route.points} drawn={route.points.slice(0, Math.max(2, Math.ceil(route.points.length * fraction)))} marker={runner} camera={camera3d} height={mapHeight} lineColor={ROUTE_COLOR} />
      ) : (
        <RouteMap points={route.points} height={mapHeight} camera3d={camera3d} satellite={view === 'satellite'} upTo={fraction} marker={runner} />
      )}
      <View style={styles.stats}>
        <View><Text style={[styles.statValue, styles.tabular]}>{showLive ? formatDurationSec(live.elapsedSec) : stats.time}</Text><Text style={styles.statLabel}>TEMPO</Text></View>
        <View><Text style={[styles.statValue, styles.tabular]}>{showLive ? paceText(live.paceSecondsKm) : stats.pace}</Text><Text style={styles.statLabel}>RITMO</Text></View>
        <View><Text style={[styles.statValue, styles.tabular]}>{showLive ? (live.heartRate != null ? `${live.heartRate} bpm` : '--') : avgHr != null ? `${avgHr} bpm` : '--'}</Text><Text style={styles.statLabel}>FC</Text></View>
        {calories != null && !showLive ? <View><Text style={[styles.statValue, styles.tabular]}>{calories}</Text><Text style={styles.statLabel}>CALORIAS</Text></View> : null}
      </View>
      {sourceLine(route) ? <Text style={styles.attribution}>{sourceLine(route)}</Text> : null}
      {running ? (
        controlsShown ? (
          <View style={styles.row}>
            <Pressable style={styles.chip} onPress={() => setRunning(false)} accessibilityRole="button"><Text style={styles.chipText}>PAUSAR</Text></Pressable>
            <Pressable style={styles.chip} onPress={restart} accessibilityRole="button"><Text style={styles.chipText}>REINICIAR</Text></Pressable>
          </View>
        ) : null
      ) : (
        <View style={styles.controls}>
          {paused ? (
            <View style={styles.row}>
              <Pressable style={[styles.chip, styles.chipOn]} onPress={() => { setRunning(true); setControlsShown(false); }} accessibilityRole="button"><Text style={[styles.chipText, styles.chipTextOn]}>CONTINUAR</Text></Pressable>
              <Pressable style={styles.chip} onPress={restart} accessibilityRole="button"><Text style={styles.chipText}>REINICIAR</Text></Pressable>
            </View>
          ) : null}
          {hasNativeMap || terrainMapReady ? (
            <View style={styles.row}>
              <Pressable style={[styles.chip, view === 'top' && styles.chipOn]} onPress={() => setView('top')}><Text style={[styles.chipText, view === 'top' && styles.chipTextOn]}>DE CIMA</Text></Pressable>
              <Pressable style={[styles.chip, view === '3d' && styles.chipOn]} onPress={() => setView('3d')}><Text style={[styles.chipText, view === '3d' && styles.chipTextOn]}>VISTA 3D</Text></Pressable>
              {Platform.OS === 'ios' ? <Pressable style={[styles.chip, view === 'satellite' && styles.chipOn]} onPress={() => setView('satellite')}><Text style={[styles.chipText, view === 'satellite' && styles.chipTextOn]}>SATÉLITE 3D</Text></Pressable> : null}
              {terrainMapReady ? <Pressable style={[styles.chip, view === 'relief' && styles.chipOn]} onPress={() => setView('relief')}><Text style={[styles.chipText, view === 'relief' && styles.chipTextOn]}>RELEVO 3D</Text></Pressable> : null}
            </View>
          ) : null}
          {!paused ? (
            <>
              <View style={styles.row}>
                <Pressable style={[styles.chip, seconds === 15 && styles.chipOn]} onPress={() => setSeconds(15)}><Text style={[styles.chipText, seconds === 15 && styles.chipTextOn]}>15 SEG</Text></Pressable>
                <Pressable style={[styles.chip, seconds === 30 && styles.chipOn]} onPress={() => setSeconds(30)}><Text style={[styles.chipText, seconds === 30 && styles.chipTextOn]}>30 SEG</Text></Pressable>
              </View>
              <Pressable style={styles.primary} onPress={restart}><Text style={styles.primaryText}>{fraction >= 1 ? 'Ver de novo' : 'Iniciar replay'}</Text></Pressable>
              <Text style={styles.hint}>Para postar como vídeo, grave a tela do celular e toque em Iniciar replay. Durante o replay, toque na tela para pausar, reiniciar ou voltar.</Text>
            </>
          ) : null}
        </View>
      )}
    </ScrollView>
  );
}

const NAVY = '#071827';
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: NAVY },
  pageContent: { padding: 16, gap: 14, alignItems: 'center' },
  center: { flex: 1, backgroundColor: NAVY, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  white: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', textAlign: 'center' },
  hint: { color: '#94A3B8', fontSize: 12, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 10, justifyContent: 'center' },
  wrap: { flexWrap: 'wrap', gap: 8, alignSelf: 'stretch' },
  chartBox: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 8 },
  chip: { borderWidth: 1, borderColor: '#475569', borderRadius: 20, paddingVertical: 8, paddingHorizontal: 16 },
  chipOn: { backgroundColor: ROUTE_COLOR, borderColor: ROUTE_COLOR },
  chipText: { color: '#CBD5E1', fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  chipTextOn: { color: '#06122B' },
  primary: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: ROUTE_COLOR, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 32, alignSelf: 'stretch' },
  primaryText: { color: '#06122B', fontWeight: '800', fontSize: 16 },
  secondary: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#64748B', borderRadius: 14, paddingVertical: 12, alignSelf: 'stretch' },
  secondaryText: { color: '#E2E8F0', fontWeight: '700', fontSize: 15 },
  link: { paddingVertical: 8 },
  linkText: { color: '#93C5FD', fontWeight: '700', fontSize: 15 },
  disabled: { opacity: 0.5 },
  checker: { backgroundColor: '#475569', borderRadius: 24, padding: 6 },
  card: { width: CARD_WIDTH, borderRadius: 24, padding: 22, gap: 12 },
  cardDark: { backgroundColor: NAVY, borderWidth: 1, borderColor: '#1E3A5F' },
  cardClear: { backgroundColor: 'transparent' },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 26, height: 26, borderRadius: 7 },
  brandText: { color: ROUTE_COLOR, fontSize: 14, fontWeight: '800', letterSpacing: 3 },
  cardDate: { color: '#CBD5E1', fontSize: 13, fontWeight: '700' },
  bigNumber: { color: '#FFFFFF', fontSize: 64, fontWeight: '800' },
  bigUnit: { fontSize: 28, color: '#CBD5E1' },
  mapWrap: { borderRadius: 16, overflow: 'hidden' },
  stats: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  statValue: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  tabular: { fontVariant: ['tabular-nums'] },
  splitRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  splitKm: { width: 26, color: '#CBD5E1', fontSize: 12, fontWeight: '800', textAlign: 'right' },
  splitTrack: { flex: 1, height: 14, justifyContent: 'center' },
  splitBar: { height: 14, borderRadius: 7 },
  splitPace: { width: 44, color: '#FFFFFF', fontSize: 13, fontWeight: '800', textAlign: 'right' },
  splitKmCompact: { width: 20, fontSize: 10 },
  splitTrackCompact: { height: 10 },
  splitBarCompact: { height: 10, borderRadius: 5 },
  splitPaceCompact: { width: 32, fontSize: 11 },
  planAsked: { color: '#CBD5E1', fontSize: 13, fontWeight: '700' },
  planReport: { color: '#E2E8F0', fontSize: 13, fontWeight: '600', lineHeight: 18 },
  statLabel: { color: '#CBD5E1', fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  // figurinha SEM FUNDO (28/11/2026): vai sobre qualquer foto ou video, entao os textos cinzas ficam claros e com contorno de sombra
  onClearMuted: { color: '#F1F5F9', textShadowColor: 'rgba(0,0,0,0.85)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  onClearShadow: { textShadowColor: 'rgba(0,0,0,0.85)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  attribution: { color: '#E2E8F0', fontSize: 11, fontWeight: '700', letterSpacing: 1, marginTop: 2 },
  replay: { paddingHorizontal: 22, gap: 12 },
  back: { alignSelf: 'flex-start', paddingVertical: 4 },
  hidden: { opacity: 0 },
  controls: { gap: 12, alignItems: 'center' },
});
