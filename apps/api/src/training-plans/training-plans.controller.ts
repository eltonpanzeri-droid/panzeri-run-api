import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { requestZeppWorkoutSync } from '../zepp/zepp-workout-trigger';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser, CurrentUserPayload } from '../common/current-user';
import { TrainingPlansService } from './training-plans.service';
import { WeeklyCheckInService } from './weekly-checkin.service';
import { SubmitWeeklyCheckInDto } from './dto/submit-weekly-checkin.dto';

@UseGuards(AuthGuard('jwt'))
@Controller('training-plans')
export class TrainingPlansController {
  constructor(
    private readonly trainingPlansService: TrainingPlansService,
    private readonly weeklyCheckIn: WeeklyCheckInService,
  ) {}

  @Post('week')
  // (26/10/2026) O corpo (disponibilidade enviada pelo cliente) e' IGNORADO: a geracao usa somente a rotina vigente gravada pelo comando unico de rotina.
  generateWeek(@CurrentUser() user: CurrentUserPayload, @Body() _dto?: { availability?: WeeklyAvailabilityInput[] }) {
    return this.trainingPlansService.generateWeek(user.sub);
  }

  @Get('current')
  current(@CurrentUser() user: CurrentUserPayload) {
    requestZeppWorkoutSync(user.sub, 'app_open'); // a tela do treino abre ao entrar no app: confere se ha algo a enviar ao relogio (no maximo a cada 5 min por aluna)
    return this.trainingPlansService.current(user.sub);
  }

  // So chamado pelo botao explicito "Gerar treino da semana" no app da aluna — nunca por abrir
  // nenhuma tela. Ver TrainingPlansService.generateCurrentWeekOnDemand.
  // includeToday: undefined (sem Body) ou true = incluir hoje na geracao; false = comecar amanha
  // (aluno escolheu "Nao, a partir de amanha" no dialogo do app — ver generateCurrentWeekNow).
  // useNewRoutine=true (01/11/2026, botao "Gerar de novo com a minha rotina nova"): so' refaz o programa se a rotina mudou depois da geracao E nada foi executado (ver routineAlignment).
  @Post('generate-current-week')
  generateCurrentWeek(@CurrentUser() user: CurrentUserPayload, @Body() dto: { includeToday?: boolean; useNewRoutine?: boolean; includeTest?: boolean }) {
    return this.trainingPlansService.generateCurrentWeekOnDemand(user.sub, dto?.includeToday, dto?.useNewRoutine === true, dto?.includeTest === true);
  }

  @Get('test-offer')
  testOffer(@CurrentUser() user: CurrentUserPayload) {
    return this.trainingPlansService.testOffer(user.sub);
  }

  @Post('sessions/:sessionId/cancel-test')
  cancelTest(@CurrentUser() user: CurrentUserPayload, @Param('sessionId') sessionId: string) {
    return this.trainingPlansService.cancelTestSession(user.sub, sessionId);
  }

  // Leitura pura: o programa desta semana-alvo bate com a rotina atual? A aluna pode refaze-lo? O app usa para mostrar (ou nao) o botao "Gerar de novo com a minha rotina nova".
  @Get('generation-retry')
  generationRetry(@CurrentUser() user: CurrentUserPayload) {
    return this.trainingPlansService.generationRetry(user.sub);
  }

  @Get('routine-alignment')
  routineAlignment(@CurrentUser() user: CurrentUserPayload) {
    return this.trainingPlansService.routineAlignment(user.sub);
  }

  // Consultado pelo app ANTES de tocar em "Gerar treino da semana" — decide se mostra a tela de
  // check-in (confirmacao de registro + as 3 perguntas em escala) antes de seguir. Leitura pura.
  @Get('weekly-checkin/status')
  weeklyCheckInStatus(@CurrentUser() user: CurrentUserPayload) {
    return this.weeklyCheckIn.getStatus(user.sub);
  }

  @Post('weekly-checkin')
  submitWeeklyCheckIn(@CurrentUser() user: CurrentUserPayload, @Body() dto: SubmitWeeklyCheckInDto) {
    return this.weeklyCheckIn.submit(user.sub, dto);
  }

  // 07/09: aluno opta por pular o registro — cria um check-in sentinela (elaborationSatisfaction=0)
  // que desbloqueia a geracao sem dados de autoavaliacao. A IA recebe contexto "sem dados, nao
  // presuma execucao" em vez dos scores normais.
  @Post('weekly-checkin/skip')
  skipWeeklyCheckIn(@CurrentUser() user: CurrentUserPayload) {
    return this.weeklyCheckIn.skip(user.sub);
  }

  @Get('week-by-offset')
  weekByOffset(@CurrentUser() user: CurrentUserPayload, @Query('offset') offset: string) {
    return this.trainingPlansService.getWeekByOffset(user.sub, Number(offset) || 0);
  }

  // Botao "Reagendar" da propria aluna — move um treino ja gerado pra outro dia da mesma semana,
  // sem gerar nada novo. Ver TrainingPlansService.rescheduleSession.
  @Patch('sessions/:sessionId/reschedule')
  rescheduleSession(
    @CurrentUser() user: CurrentUserPayload,
    @Param('sessionId') sessionId: string,
    @Body() dto: { targetWeekday: number },
  ) {
    return this.trainingPlansService.rescheduleSession(user.sub, sessionId, Number(dto?.targetWeekday));
  }

  // Treino de corrida montado pela propria aluna (Estruturar treino extra), hoje ate os proximos 7 dias; pode seguir para o relogio.
  @Post('structured-extra')
  createStructuredExtra(@CurrentUser() user: CurrentUserPayload, @Body() dto: { date: string; title?: string | null; structure: unknown }) {
    return this.trainingPlansService.createStructuredExtraSession(user.sub, dto);
  }

  // Registro de treino extra pelo proprio aluno (corrida alem do plano, etc.).
  // Cria sessao + completion atomicamente. Aceita qualquer data passada, bloqueia futuro.
  @Post('extra-session')
  addExtraSession(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: {
      date: string;
      modality: string;
      reason?: string | null;
      distanceKm?: number | null;
      durationMin?: number | null;
      notes?: string | null;
      perceivedEffort?: number | null;
      preSleepQuality?: number | null;
      prePhysicalFatigue?: number | null;
      preStressLevel?: number | null;
      preMotivation?: number | null;
      satisfactionElaboracao?: string | null;
      satisfactionCapacidade?: string | null;
      postWorkoutFeeling?: number | null;
      postWorkoutMood?: number | null;
      painFlag?: string | null;
      painIntensity?: number | null;
      painTiming?: string | null;
      // Feedback v2 (24/09/2026) — mesmo questionario reestruturado usado no feedback de sessao
      // normal (ver upsert-workout-completion.dto.ts pra semantica completa de cada campo).
      sleepDurationCategory?: string | null;
      sleepScheduleIrregularity?: number | null;
      sleepInterruption?: number | null;
      sleepDifficulty?: number | null;
      preMentalFatigue?: number | null;
      executionVsPrescribed?: number | null;
      postPhysicalFatigue?: number | null;
      postMentalFatigue?: number | null;
      emotionalExperienceDuring?: number | null;
      mentalStateChangePrePost?: number | null;
      shoeId?: string | null;
    },
  ) {
    return this.trainingPlansService.addStudentExtraSession(user.sub, dto);
  }

  // Historico de semanas para o calendario visual do mobile.
  // Mesmo filtro da evolucao: plano ativo + sessoes completadas de planos arquivados.
  @Get('history')
  getHistory(@CurrentUser() user: CurrentUserPayload, @Query('weeks') weeks?: string) {
    // 15/12/2026 (ordem de Elton): o calendario vai ate' a primeira atividade registrada. Os apps ja' publicados pedem 24 semanas; por isso o servidor
    // so' aceita um limite MAIOR que o padrao (600 semanas, ~11 anos) e ignora pedidos menores. So' voltam semanas que tenham treino ou atividade.
    const requested = Number(weeks);
    return this.trainingPlansService.getStudentHistory(user.sub, Number.isFinite(requested) ? Math.min(Math.max(requested, 600), 1200) : 600);
  }
}

interface WeeklyAvailabilityInput {
  weekday: number;
  noTraining: boolean;
  modalities: string[];
  availableMin?: number | null;
  modalityDurations?: Record<string, number>;
}
