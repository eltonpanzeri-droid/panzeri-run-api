import { Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser, CurrentUserPayload } from '../common/current-user';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { CreateExternalAssessmentDto } from './dto/create-external-assessment.dto';
import { forInstalledApps } from './zone-compat';
import { PhysiologyService } from './physiology.service';
import { OperationalReferenceService } from './operational-reference.service';
import { IntensityDistributionService } from './intensity-distribution.service';

// Aluno: registra e consulta as PRÓPRIAS avaliações (o userId vem sempre do token, nunca do corpo ou da URL).
@UseGuards(AuthGuard('jwt'))
@Controller('physiology')
export class PhysiologyController {
  constructor(private readonly physiology: PhysiologyService, private readonly intensity: IntensityDistributionService) {}

  @Get('intensity')
  intensityDistribution(@CurrentUser() user: CurrentUserPayload) {
    return this.intensity.forStudent(user.sub);
  }

  @Post('assessments')
  create(@CurrentUser() user: CurrentUserPayload, @Body() dto: CreateExternalAssessmentDto) {
    return this.physiology.recordExternal(user.sub, dto, { id: user.sub, role: user.role });
  }

  // 17/12/2026: a aluna edita um teste PRÓPRIO (o userId vem do token); o valor anterior fica guardado.
  @Put('assessments/:assessmentId')
  edit(@CurrentUser() user: CurrentUserPayload, @Param('assessmentId') assessmentId: string, @Body() dto: CreateExternalAssessmentDto) {
    return this.physiology.editAssessment(user.sub, assessmentId, dto, { id: user.sub, role: user.role });
  }

  @Get('profile')
  async profile(@CurrentUser() user: CurrentUserPayload, @Query('zonas') zonas?: string) {
    const data = await this.physiology.profile(user.sub);
    return zonas === '6' ? data : forInstalledApps(data);
  }

  @Post('main-reference')
  mainReference(@CurrentUser() user: CurrentUserPayload, @Body() dto: { assessmentId?: string }) {
    return this.physiology.setMainReference(user.sub, String(dto?.assessmentId ?? ''));
  }

  @Post('test-request')
  testRequest(@CurrentUser() user: CurrentUserPayload, @Body() dto: { requested?: boolean }) {
    return this.physiology.requestThreeKmTest(user.sub, dto?.requested !== false);
  }

  @Get('tables')
  async tables(@CurrentUser() user: CurrentUserPayload, @Query('zonas') zonas?: string) {
    const data = await this.physiology.tables(user.sub);
    return zonas === '6' ? data : forInstalledApps(data);
  }

  @Get('history')
  history(@CurrentUser() user: CurrentUserPayload, @Query('method') method?: string, @Query('indicator') indicator?: string) {
    return this.physiology.history(user.sub, { method, indicator });
  }
}

// Treinador: registra ergoespirometria e outros testes aplicados por ele para um aluno, e consulta o perfil.
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles('coach', 'admin')
@Controller('coach/physiology')
export class CoachPhysiologyController {
  constructor(private readonly physiology: PhysiologyService, private readonly operationalReference: OperationalReferenceService) {}

  // `aiReference` é exatamente o objeto que a IA de prescrição recebe (mesma função), para o painel nunca mostrar outra coisa.
  @Get('students/:studentId/tests')
  async tests(@Param('studentId') studentId: string) {
    const [data, aiReference] = await Promise.all([this.physiology.coachTests(studentId), this.operationalReference.getAgentView(studentId)]);
    return { ...data, aiReference };
  }

  @Post('students/:studentId/assessments')
  create(@CurrentUser() user: CurrentUserPayload, @Param('studentId') studentId: string, @Body() dto: CreateExternalAssessmentDto) {
    return this.physiology.recordExternal(studentId, dto, { id: user.sub, role: user.role });
  }

  // 17/12/2026: o treinador corrige um teste do aluno (inclusive o que o aluno relatou); a origem do registro continua a original e o valor anterior fica guardado.
  @Put('students/:studentId/assessments/:assessmentId')
  edit(@CurrentUser() user: CurrentUserPayload, @Param('studentId') studentId: string, @Param('assessmentId') assessmentId: string, @Body() dto: CreateExternalAssessmentDto) {
    return this.physiology.editAssessment(studentId, assessmentId, dto, { id: user.sub, role: user.role });
  }

  @Get('students/:studentId/profile')
  profile(@Param('studentId') studentId: string) {
    return this.physiology.profile(studentId);
  }

  @Get('students/:studentId/tables')
  tables(@Param('studentId') studentId: string) {
    return this.physiology.tables(studentId);
  }

  @Get('students/:studentId/history')
  history(@Param('studentId') studentId: string, @Query('method') method?: string, @Query('indicator') indicator?: string) {
    return this.physiology.history(studentId, { method, indicator });
  }

  // Recálculo dos testes de 3 km antigos com o modelo vigente. Só admin. dryRun=true (padrão) apenas mostra o que mudaria.
  @Roles('admin')
  @Post('recompute-legacy')
  recompute(@Query('apply') apply?: string) {
    return this.physiology.recomputeLegacy({ dryRun: apply !== 'true' });
  }
}
