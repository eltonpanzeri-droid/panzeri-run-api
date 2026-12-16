import { BadRequestException, Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser, CurrentUserPayload } from '../common/current-user';
import { EvolutionMetricService } from './evolution-metric.service';

@UseGuards(AuthGuard('jwt'))
@Controller('me/evolution')
export class EvolutionController {
  constructor(private readonly evolutionMetric: EvolutionMetricService) {}

  /**
   * GET /me/evolution/overview
   * Resumo de evolução do aluno autenticado.
   * Usado na tela principal de Evolução do app mobile.
   *
   * Query params:
   *   recentWeeks?: number  — semanas recentes para o gráfico de barras (default: 12)
   */
  @Get('overview')
  getOverview(
    @CurrentUser() user: CurrentUserPayload,
    @Query('recentWeeks') recentWeeks?: string,
  ) {
    const weeks = recentWeeks ? Math.min(Math.max(parseInt(recentWeeks, 10) || 12, 4), 600) : 12;
    return this.evolutionMetric.getOverview(user.sub, weeks);
  }

  /**
   * GET /me/evolution/panel?from=YYYY-MM-DD&to=YYYY-MM-DD
   * Painel de resumo da tela inicial. Sem datas = desde o início. Os itens "sem período" (semanas desde que entrou, semana com mais km, recorde de semanas ativas) ignoram as datas.
   */
  @Get('panel')
  getPanel(@CurrentUser() user: CurrentUserPayload, @Query('from') from?: string, @Query('to') to?: string, @Query('scope') scope?: string) {
    const valid = (value?: string) => !value || (/^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value + 'T12:00:00Z')));
    if (!valid(from) || !valid(to)) throw new BadRequestException('Datas devem estar no formato AAAA-MM-DD.');
    if (from && to && from > to) throw new BadRequestException('A data inicial não pode ser depois da final.');
    return this.evolutionMetric.getPanel(user.sub, { from: from || null, to: to || null }, scope === 'panzeri');
  }

  // Figurinhas do resumo da semana: só os dados do próprio aluno (o id vem do token).
  @Get('week-share')
  async getWeekShare(@CurrentUser() user: CurrentUserPayload, @Query('week') week?: string, @Query('from') from?: string, @Query('to') to?: string) {
    // Resumo de evolucao (15/12/2026): periodo livre por datas. `week` segue valendo para os aplicativos ja' instalados.
    if (from || to) {
      const valid = (value?: string) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(`${value}T12:00:00Z`).getTime());
      if (!valid(from) || !valid(to)) throw new BadRequestException('Informe as datas inicial e final no formato AAAA-MM-DD.');
      if (from! > to!) throw new BadRequestException('A data inicial não pode ser depois da final.');
      try { return await this.evolutionMetric.getPeriodShare(user.sub, from!, to!); } catch (error) {
        if (error instanceof Error && error.message === 'periodo_longo') throw new BadRequestException('Escolha um período de até 13 meses.');
        throw error;
      }
    }
    if (week && week !== 'current' && week !== 'previous') throw new BadRequestException('Semana deve ser current ou previous.');
    return this.evolutionMetric.getWeekShare(user.sub, week === 'previous' ? 'previous' : 'current');
  }

  /**
   * GET /me/evolution/series
   * Série temporal completa (todas as semanas + agregados mensais).
   * Usado para gráficos de tendência de longo prazo.
   */
  @Get('series')
  getSeries(@CurrentUser() user: CurrentUserPayload) {
    return this.evolutionMetric.getSeries(user.sub);
  }
}
