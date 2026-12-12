import { bikeKind, isCrossfit, isBeachTennis } from '../common/bike-kind';
import { Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { ESTIMATED_PACE_STUDENT_NOTE, loadRunPoints } from './run-points-loader';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityTimeSeriesService, NORMALIZATION_VERSION } from '../activity-timeseries/activity-timeseries.service';
import { buildSplits } from './activity-splits';
import { buildChartSeries } from './activity-chart';
import { extractPrescribedSegments } from './prescribed-segments';
import { assignSegments, summarizeSegments } from './activity-segments';
import { buildExecutionSummary } from './execution-summary';
import { ExecutionAnalysisService } from './execution-analysis.service';
import { renderSessionReport } from './execution-report';
import { sourceIdOf } from './physical-canonical';
import { recordingLabel } from './recording-choices';
import { simplifyRoute } from './route-points';

// Credito que o fabricante exige onde o dado dele aparece (tela do treino, cartao de compartilhamento): Garmin pede "Garmin [modelo do aparelho]" (so' "Garmin" se o modelo nao veio); Polar, o credito da Polar Flow.
export function attributionFor(provider: string, providerMetrics: unknown): string | null {
  if (provider === 'garmin') return recordingLabel('garmin', providerMetrics);
  if (provider === 'polar') return 'Dados fornecidos pela Polar (Polar Flow)';
  return null;
}

// "Ver treino completo" (03/10/2026): leitura de modelos canonicos apenas — ActivityLog, vinculo
// ativo e ActivityTimeSeriesPoint. Provider aparece so' como origem. Pace e' derivado de
// distancia+duracao na leitura, nunca persistido. Grafico: media por balde dos pontos reais
// (agregacao, sem interpolacao). Nenhuma chamada ao provedor.

@Injectable()
export class ActivityDetailService {
  private readonly logger = new Logger(ActivityDetailService.name);
  // Dedupe por atividade: duas aberturas simultaneas do mesmo treino compartilham o mesmo reprocessamento.
  private readonly rebuilds = new Map<string, Promise<void>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly timeSeries: ActivityTimeSeriesService,
    // Etapa 2.1: relatorio pos-treino. Opcional so' para os testes antigos; em producao e' sempre injetado.
    @Optional() private readonly executionAnalysis?: ExecutionAnalysisService,
  ) {}

  // 13/11/2026: devolve o medido; so' sem distancia/ritmo medidos, e com o cliente pedindo (allowEstimate), o ritmo ESTIMADO pelo GPS (calculado na leitura, nunca gravado).
  private readSeries(activityLogId: string, measuredTotalMeters: number | null, allowEstimate: boolean) {
    return loadRunPoints(this.prisma, activityLogId, NORMALIZATION_VERSION, measuredTotalMeters, { allowEstimate });
  }

  // Causa dos graficos/parciais ausentes (Bloco 1, 04/10/2026): normalizeFromRawSamples so' era
  // chamado na ingestao de exercicio NOVO. Atividade persistida antes da serie canonica existir (ou
  // cuja normalizacao falhou) ficava com RawActivitySample e zero ActivityTimeSeriesPoint para sempre.
  // Aqui a serie e' reconstruida a partir do raw ja' persistido — idempotente, sem consultar o provedor.
  private async rebuildSeriesFromRaw(log: { id: string; provider: string }): Promise<void> {
    const inFlight = this.rebuilds.get(log.id);
    if (inFlight) return inFlight;
    const job = (async () => {
      try {
        const rawCount = await this.prisma.rawActivitySample.count({ where: { activityLogId: log.id, provider: log.provider } });
        if (rawCount === 0) return;
        await this.timeSeries.normalizeFromRawSamples(log.id, log.provider);
      } catch (error) {
        this.logger.warn(`Falha ao reconstruir serie temporal da atividade ${log.id}: ${error instanceof Error ? error.message : String(error)}`);
      } finally {
        this.rebuilds.delete(log.id);
      }
    })();
    this.rebuilds.set(log.id, job);
    return job;
  }

  // Percurso + resumo para o mapa e o cartao de compartilhamento (21/11/2026): qualquer atividade da PROPRIA aluna que tenha percurso (Panzeri Run ou relogio). O percurso so' existe se ela autorizou o grupo
  // "Percurso GPS" da fonte (o servidor so' guarda coordenada autorizada). `attribution` e' o credito que o cartao precisa mostrar quando o fabricante exige (Garmin: "Garmin [modelo]"; Polar), senao null.
  async getRoute(userId: string, activityLogId: string) {
    const log = await this.prisma.activityLog.findFirst({ where: { id: activityLogId, userId } });
    if (!log) throw new NotFoundException('Atividade nao encontrada.');
    const rows = log.hasRoute
      ? await this.prisma.activityTimeSeriesPoint.findMany({
          where: { activityLogId, normalizationVersion: NORMALIZATION_VERSION, latitude: { not: null }, longitude: { not: null } },
          orderBy: { offsetSec: 'asc' },
          select: { offsetSec: true, latitude: true, longitude: true, elevationMeters: true, heartRateBpm: true, distanceMeters: true },
        })
      : [];
    const distanceKm = log.distanceMeters != null ? log.distanceMeters / 1000 : null;
    return {
      activityLogId: log.id,
      provider: log.provider,
      startedAt: log.startedAt,
      utcOffsetMinutes: log.utcOffsetMinutes,
      sport: log.sport,
      bikeKind: bikeKind(log),
      crossfit: isCrossfit(log),
      beachTennis: isBeachTennis(log),
      powerAvgWatts: log.powerAvgWatts,
      cadenceAvg: log.cadenceAvg,
      distanceKm,
      durationSec: log.durationSec ?? null,
      avgPaceSecondsKm: distanceKm && distanceKm > 0 && log.durationSec != null ? Math.round(log.durationSec / distanceKm) : null,
      elevationGainMeters: log.elevationGainMeters,
      attribution: attributionFor(log.provider, log.providerMetrics),
      // Fonte da coleta do dado, mostrada em TODO cartao de treino que a aluna pode publicar ("FONTE: GARMIN FORERUNNER 265"; decisao de Elton, 21/11/2026). Garmin leva o modelo (exigencia da Garmin).
      sourceLabel: recordingLabel(log.provider, log.providerMetrics),
      points: simplifyRoute(rows),
    };
  }

  async getDetail(userId: string, activityLogId: string, options: { allowEstimatedPace?: boolean } = {}) {
    const log = await this.prisma.activityLog.findFirst({ where: { id: activityLogId, userId } });
    if (!log) throw new NotFoundException('Atividade nao encontrada.');

    const [link, firstRead] = await Promise.all([
      this.prisma.sessionExecutionLink.findFirst({
        where: { activityLogId, status: 'active' },
        include: {
          trainingSession: { select: { id: true, title: true, modality: true, distanceKm: true, durationMin: true, scheduledDate: true, structure: true } },
        },
      }),
      this.readSeries(activityLogId, log.distanceMeters ?? null, options.allowEstimatedPace === true),
    ]);
    let points = firstRead.points;
    let paceSource = firstRead.paceSource;
    let cadenceAvg = log.cadenceAvg;
    if (points.length === 0) {
      await this.rebuildSeriesFromRaw(log);
      const reloaded = await this.readSeries(activityLogId, log.distanceMeters ?? null, options.allowEstimatedPace === true);
      points = reloaded.points;
      paceSource = reloaded.paceSource;
      // cadenceAvg e' derivado da serie: acabou de ser (re)calculado, o log lido acima esta' defasado.
      if (points.length > 0) {
        cadenceAvg = (await this.prisma.activityLog.findFirst({ where: { id: activityLogId, userId }, select: { cadenceAvg: true } }))?.cadenceAvg ?? cadenceAvg;
      }
    }

    const segments = link ? extractPrescribedSegments(link.trainingSession.structure) : null;
    const splits = assignSegments(buildSplits(points), segments);
    const chartSeries = buildChartSeries(points);

    const distanceKm = log.distanceMeters != null ? log.distanceMeters / 1000 : null;
    const durationSec = log.durationSec ?? null;
    const avgPaceSecondsKm =
      distanceKm && distanceKm > 0 && durationSec != null ? Math.round(durationSec / distanceKm) : null;

    // Melhorias pos-Blocos 1/3/4 (04/10/2026): summarizeSegments agora le a serie diretamente
    // (nao mais os splits de 1 km), entao funciona igual para blocos >=1 km e para intervalados
    // sub-km (10x400m/200m etc.) sem hardcode de distancia.
    const prescribedSegments = summarizeSegments(points, segments);
    const executionSummary = link
      ? buildExecutionSummary({
          prescribedDistanceKm: link.trainingSession.distanceKm,
          prescribedDurationMin: link.trainingSession.durationMin,
          realizedDistanceKm: distanceKm,
          realizedDurationSec: durationSec,
          realizedPaceSecondsKm: avgPaceSecondsKm,
          segments: prescribedSegments,
        })
      : null;

    // Etapa 2.1: analise deterministica da execucao (serie COMPLETA, nao a versao reduzida do grafico) e relatorio curto. Recalcula se a fonte mudou
    // (sincronizacao tardia, feedback corrigido). Falha aqui nunca derruba o detalhe do treino.
    let report: { lines: string[]; analysis: unknown } | null = null;
    if (link && this.executionAnalysis) {
      try {
        const result = await this.executionAnalysis.analyzeSession(userId, link.trainingSession.id);
        if (result && result.analysis.kind !== 'not_done') report = { lines: renderSessionReport(result.analysis), analysis: result.analysis };
      } catch (error) {
        this.logger.warn(`Analise de execucao indisponivel para a atividade ${activityLogId}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    return {
      activityLogId: log.id,
      provider: log.provider,
      startedAt: log.startedAt,
      utcOffsetMinutes: log.utcOffsetMinutes,
      sport: log.sport,
      attribution: attributionFor(log.provider, log.providerMetrics),
      summary: {
        distanceKm,
        durationSec,
        avgPaceSecondsKm,
        avgHeartRateBpm: log.avgHeartRateBpm,
        maxHeartRateBpm: log.maxHeartRateBpm,
        cadenceAvg,
        caloriesKcal: log.caloriesKcal,
        powerAvgWatts: log.powerAvgWatts,
        elevationGainMeters: log.elevationGainMeters,
      },
      // Aviso por EVIDENCIA, valido para qualquer marca: se a frequencia cardiaca deste treino chegou (o grupo de sensores esta autorizado) mas cadencia, potencia ou ganho de elevacao nao, foi o aparelho
      // ou aplicativo de origem que nao os enviou. Sem a FC nao ha como distinguir de "nao autorizado", entao nada e' afirmado.
      deviceNote: (() => {
        const missing = [cadenceAvg == null ? 'a cadência' : null, log.powerAvgWatts == null ? 'a potência' : null, log.elevationGainMeters == null ? 'o ganho de elevação' : null].filter(Boolean);
        const fromDevice = log.avgHeartRateBpm != null && missing.length > 0 ? `O seu aparelho ou aplicativo de origem enviou a frequência cardíaca deste treino, mas não enviou ${missing.join(', ')}; por isso não aparece aqui.` : null;
        // 05/11/2026: treino vindo do Apple Saude sem curva: o Panzeri Run recebe so' o RESUMO do treino pelo Apple Saude (fato do nosso lado, nao do relogio), entao nao ha grafico de ritmo, FC e cadencia
        // ao longo do treino. Quando o treino foi copiado de outro app (ex.: Garmin Connect) o Apple Saude guarda ainda menos do que o app de origem tem.
        if (log.provider !== 'apple_health' || chartSeries.points.length > 0) return fromDevice;
        const via = sourceIdOf(log.providerMetrics);
        const copied = via != null && !via.startsWith('com.apple.') ? ' Este treino foi copiado de outro aplicativo para o Apple Saúde, que guarda menos detalhes do que o aplicativo de origem.' : '';
        return `${fromDevice ? `${fromDevice} ` : ''}O Panzeri Run recebe do Apple Saúde apenas o resumo do treino: o gráfico de ritmo, frequência cardíaca e cadência ao longo do treino ainda não está disponível para treinos do Apple Saúde.${copied}`;
      })(),
      prescribed: link
        ? {
            trainingSessionId: link.trainingSession.id,
            title: link.trainingSession.title,
            modality: link.trainingSession.modality,
            distanceKm: link.trainingSession.distanceKm,
            durationMin: link.trainingSession.durationMin,
            scheduledDate: link.trainingSession.scheduledDate,
          }
        : null,
      // Segmentos so' existem quando a prescricao tem estrutura por distancia (km); senao as
      // parciais saem sem agrupamento (segmentIndex null em todas).
      prescribedSegments,
      executionSummary,
      report,
      splits,
      chart: chartSeries.points,
      chartAxis: chartSeries.xAxis,
      // 13/11/2026: de onde veio o ritmo do grafico/parciais ('gps_estimated' = estimado pelo GPS, com aviso; null = nao ha' serie de ritmo).
      paceSource,
      paceNote: paceSource === 'gps_estimated' ? ESTIMATED_PACE_STUDENT_NOTE : null,
    };
  }
}
