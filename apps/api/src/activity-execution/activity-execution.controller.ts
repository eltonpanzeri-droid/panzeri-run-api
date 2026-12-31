import { Body, Controller, Get, Param, Post, UseGuards, Query } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser, CurrentUserPayload } from '../common/current-user';
import { SessionExecutionLinkService } from './session-execution-link.service';
import { ActivityDetailService } from './activity-detail.service';
import { IdentityConfirmationService } from './identity-confirmation.service';
import { StudentActivityMarkService } from './student-activity-mark.service';
import type { ExclusionMode, ExclusionReason } from './activity-exclusion';

// Visualizacao Prescrito x Realizado (02/10/2026) — endpoints do aluno sobre reconciliacao. Nunca
// redecide classificacao/correspondencia aqui, so' delega pro service (ja testado) com checagem de
// posse. O read model Prescrito x Realizado em si vem embutido em GET /training-plans/current e
// /training-plans/week-by-offset (ver TrainingPlansService.presentPlan), nao por endpoint separado.
@UseGuards(AuthGuard('jwt'))
@Controller('me/activity-reconciliation')
export class ActivityExecutionController {
  constructor(
    private readonly sessionExecutionLinkService: SessionExecutionLinkService,
    private readonly activityDetailService: ActivityDetailService,
    private readonly identityConfirmation: IdentityConfirmationService,
    private readonly studentMarks: StudentActivityMarkService,
  ) {}

  // Atividades para confirmar (10/2026): so' o que o sistema NAO conseguiu decidir sozinho (identidade ambigua), pares recentes que o aluno pode
  // esclarecer. Somente leitura; "responder depois" nao chama a API.
  @Get('pending-identity')
  pendingIdentity(@CurrentUser() user: CurrentUserPayload) {
    return this.identityConfirmation.pendingForStudent(user.sub);
  }

  // O aluno responde: { activityLogIds: [a, b], decision: 'same' | 'distinct' }. A decisao e' aplicada no servidor (identidade, canonica,
  // reconciliacao); resposta repetida/concorrente/ja resolvida recebe 409; atividade de outra conta recebe 404.
  @Post('pending-identity/resolve')
  resolvePendingIdentity(@CurrentUser() user: CurrentUserPayload, @Body() body: unknown) {
    return this.identityConfirmation.resolveAsStudent(user.sub, body);
  }

  // Percurso + resumo para o mapa e o cartao de compartilhamento (21/11/2026). Somente leitura; atividade de outra conta = 404.
  @Get(':activityLogId/route')
  route(@CurrentUser() user: CurrentUserPayload, @Param('activityLogId') activityLogId: string) {
    return this.activityDetailService.getRoute(user.sub, activityLogId);
  }

  // "Ver treino completo" (03/10/2026): detalhe canonico da execucao — resumo, Prescrito x Realizado,
  // parciais por km e serie amostrada pra grafico. Somente leitura, sempre com checagem de posse.
  @Get(':activityLogId/detail')
  detail(@CurrentUser() user: CurrentUserPayload, @Param('activityLogId') activityLogId: string, @Query('pace') pace?: string) {
    return this.activityDetailService.getDetail(user.sub, activityLogId, { allowEstimatedPace: pace === 'estimated' });
  }

  @Post(':linkId/confirm')
  confirm(@CurrentUser() user: CurrentUserPayload, @Param('linkId') linkId: string, @Body('note') note?: string) {
    return this.sessionExecutionLinkService.answerPendingActivityAsStudent(user.sub, linkId, note ?? null);
  }

  // Correcao pelo aluno (10/2026): "Vincular a treino prescrito" (tambem corrige um vinculo existente) e "Desfazer vinculo".
  @Get(':activityLogId/linkable-sessions')
  linkableSessions(@CurrentUser() user: CurrentUserPayload, @Param('activityLogId') activityLogId: string) {
    return this.sessionExecutionLinkService.linkableSessionsAsStudent(user.sub, activityLogId);
  }

  // Conciliacao (30/10/2026): body { trainingSessionId, confirmIncompatible?, role?: 'primary'|'part', keepFeedback?: 'session'|'activity' }.
  // 400 com code 'needs_confirmation' (dados parecem diferentes: o app mostra os motivos e reenvia com confirmIncompatible), 'feedback_choice_required' ou 'date_conflict'
  // (ja' existe treino da mesma modalidade no dia da execucao: o app pergunta e reenvia com confirmMove).
  @Post(':activityLogId/link')
  link(
    @CurrentUser() user: CurrentUserPayload, @Param('activityLogId') activityLogId: string, @Body('trainingSessionId') trainingSessionId: string,
    @Body('confirmIncompatible') confirmIncompatible?: boolean, @Body('role') role?: string, @Body('keepFeedback') keepFeedback?: string, @Body('confirmMove') confirmMove?: boolean,
  ) {
    return this.sessionExecutionLinkService.linkActivityToSessionAsStudent(user.sub, activityLogId, String(trainingSessionId ?? ''), {
      confirmIncompatible: confirmIncompatible === true,
      role: role === 'part' ? 'part' : 'primary',
      keepFeedback: keepFeedback === 'session' || keepFeedback === 'activity' ? keepFeedback : undefined,
      confirmMove: confirmMove === true,
    });
  }

  // "Treino extra" ou "Rotina cotidiana": body { kind: 'extra' | 'daily' }. Ambas contam como exercicio extra; desfaz o vinculo (historico e feedback preservados).
  @Post(':activityLogId/classify')
  classify(@CurrentUser() user: CurrentUserPayload, @Param('activityLogId') activityLogId: string, @Body('kind') kind: string) {
    return this.sessionExecutionLinkService.classifyActivityAsStudent(user.sub, activityLogId, kind === 'daily' ? 'daily' : 'extra');
  }

  // "Qual treino vale?" (21/11/2026): body { choose: boolean }. Quando o treino tem uma gravacao do proprio Panzeri Run e outra de outra fonte (ex.: o relogio), a do Panzeri Run vale por padrao;
  // choose=true escolhe ESTA atividade (a do relogio) no lugar, choose=false volta ao padrao. Nada e' apagado nem alterado nas gravacoes. 404 = atividade de outra conta; 400 = sem gravacao do Panzeri Run no evento.
  @Post(':activityLogId/canonical-choice')
  canonicalChoice(@CurrentUser() user: CurrentUserPayload, @Param('activityLogId') activityLogId: string, @Body('choose') choose: unknown) {
    return this.identityConfirmation.chooseCanonicalAsStudent(user.sub, activityLogId, choose === true);
  }

  // "Registro duplicado": body { otherActivityLogId }. A execucao passa a contar uma vez (decisao humana de identidade); nada e' apagado.
  @Post(':activityLogId/duplicate')
  duplicate(@CurrentUser() user: CurrentUserPayload, @Param('activityLogId') activityLogId: string, @Body('otherActivityLogId') otherActivityLogId: string) {
    return this.identityConfirmation.declareSameAsStudent(user.sub, [activityLogId, String(otherActivityLogId ?? '')]);
  }

  // Excluir/ignorar (01/11/2026): body { mode: 'ignored' | 'deleted', reason }. A aluna so' mexe nas proprias atividades (404 para a de outra conta). As duas retiram os dados da
  // atividade de toda analise; 'ignored' pode ser desfeita (POST :id/restore), 'deleted' apaga os detalhes e nao volta.
  @Post(':activityLogId/exclude')
  exclude(@CurrentUser() user: CurrentUserPayload, @Param('activityLogId') activityLogId: string, @Body() body: { mode?: unknown; reason?: unknown }) {
    return this.sessionExecutionLinkService.excludeActivity({ userId: user.sub, activityLogId, mode: body?.mode as ExclusionMode, reason: body?.reason as ExclusionReason, actor: { role: 'student', id: user.sub } });
  }

  // Escolher qual esporte foi a atividade (31/12/2026): body { sport: 'strength' | ... | null }; null volta ao que a plataforma mandou. So' as proprias atividades.
  @Post(':activityLogId/sport')
  setSport(@CurrentUser() user: CurrentUserPayload, @Param('activityLogId') activityLogId: string, @Body('sport') sport: unknown) {
    return this.studentMarks.setSport(user.sub, activityLogId, sport ?? null);
  }

  // "Confirmar atividade" (31/12/2026): a aluna diz que o card esta certo. So' guarda a data; nao muda nenhuma conta.
  @Post(':activityLogId/confirm')
  confirmActivity(@CurrentUser() user: CurrentUserPayload, @Param('activityLogId') activityLogId: string) {
    return this.studentMarks.confirm(user.sub, activityLogId);
  }

  @Post(':activityLogId/restore')
  restore(@CurrentUser() user: CurrentUserPayload, @Param('activityLogId') activityLogId: string) {
    return this.sessionExecutionLinkService.restoreActivity({ userId: user.sub, activityLogId, actor: { role: 'student', id: user.sub } });
  }

  // Atividades que a propria aluna (ou o treinador) ignorou, para ela poder desfazer. So' leitura; as excluidas nao aparecem (nao ha como recuperar).
  @Get('ignored')
  ignored(@CurrentUser() user: CurrentUserPayload) {
    return this.sessionExecutionLinkService.listIgnoredForStudent(user.sub);
  }

  @Post(':activityLogId/unlink')
  unlink(@CurrentUser() user: CurrentUserPayload, @Param('activityLogId') activityLogId: string, @Body('note') note?: string) {
    return this.sessionExecutionLinkService.unlinkActivityAsStudent(user.sub, activityLogId, note ?? null);
  }

  // Feedback de Atividade Alternativa (02/10/2026) — materializa (idempotente) a TrainingSession +
  // WorkoutCompletion sinteticas pra' uma ActivityLog 'alternative', devolvendo o sessionId pro
  // mobile abrir o MESMO formulario de feedback (POST /workout-completions) ja' usado pra sessoes
  // normais. Nunca cria um segundo sistema de feedback.
  @Post(':activityLogId/materialize')
  materialize(@CurrentUser() user: CurrentUserPayload, @Param('activityLogId') activityLogId: string, @Body('force') force?: boolean) {
    // Sem 'force', se ha' treino prescrito plausivel no mesmo dia a resposta e' { needsLinkQuestion, candidates }: o app pergunta 'Esta atividade foi o treino X?' antes de criar um segundo feedback.
    return this.sessionExecutionLinkService.materializeExtraActivityAsStudent(user.sub, activityLogId, { force: force === true });
  }
}
