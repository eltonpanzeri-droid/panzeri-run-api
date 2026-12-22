import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TelegramService, formatStudentCode } from '../billing/telegram.service';
import { MessagingService } from '../messaging/messaging.service';
import { PhysiologyService, type TestRecordedEvent } from './physiology.service';
import { METHOD_LABELS } from './physiology-input';
import { studentTestEmail, testRegisteredTelegramText, type TestSummary } from './physical-test-notices';

// 22/12/2026: quando a aluna REGISTRA um teste fisico (qualquer metodo), o treinador recebe o aviso no Telegram (teste usado, tempo, frequencia cardiaca e zonas) e a aluna recebe
// um e-mail com as zonas. Registra-se como ouvinte do PhysiologyService (modulo folha: o PhysiologyModule nao pode importar Billing/Messaging sem ciclo).
// Tudo roda DEPOIS da transacao do registro, sem await no fluxo da aluna; qualquer falha aqui so' vai para o log e nunca desfaz o teste. Edicao de teste nao dispara aviso.
const dateBr = (d: Date) => `${d.toISOString().slice(8, 10)}/${d.toISOString().slice(5, 7)}/${d.toISOString().slice(0, 4)}`;
const finite = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null);

@Injectable()
export class PhysicalTestNoticesService implements OnModuleInit {
  private readonly logger = new Logger(PhysicalTestNoticesService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly physiology: PhysiologyService,
    private readonly telegram: TelegramService,
    private readonly messaging: MessagingService,
  ) {}

  onModuleInit() {
    this.physiology.onRecorded((event) => this.handle(event));
  }

  async handle(event: TestRecordedEvent): Promise<void> {
    if (event.source !== 'student') return; // teste lancado pelo treinador nao gera "a aluna registrou"
    const assessment = await this.prisma.physiologicalAssessment.findFirst({
      where: event.assessmentId ? { id: event.assessmentId, userId: event.userId } : { fitnessTestId: event.fitnessTestId ?? '__none__', userId: event.userId },
    });
    if (!assessment) return;
    const user = await this.prisma.user.findUnique({ where: { id: event.userId }, select: { name: true, studentCode: true, accountStatus: true } });
    if (!user || user.accountStatus === 'deleted') return;

    const raw = (assessment.rawResults && typeof assessment.rawResults === 'object' && !Array.isArray(assessment.rawResults) ? assessment.rawResults : {}) as Record<string, unknown>;
    const methodLabel = assessment.method === 'other' && assessment.methodLabel ? `Outro método: ${assessment.methodLabel}` : assessment.methodLabel ?? METHOD_LABELS[assessment.method] ?? assessment.method;
    const test: TestSummary = {
      methodLabel,
      performedAtLabel: dateBr(assessment.performedAt),
      totalSeconds: finite(raw.totalSeconds),
      distanceMeters: assessment.method === 'three_km' ? 3000 : finite(raw.distanceMeters),
      avgHeartRate: finite(raw.avgHeartRate),
      maxHeartRate: finite(raw.maxHeartRate) ?? finite(raw.hrmax_bpm),
    };

    const profile = await this.physiology.profile(event.userId);
    const zones = profile.zones ?? null;
    const referenceLabel = profile.reference ? `${profile.reference.methodLabel} | ${profile.reference.performedAt.slice(8, 10)}/${profile.reference.performedAt.slice(5, 7)}/${profile.reference.performedAt.slice(0, 4)}` : null;
    const isReference = profile.reference?.assessmentId === assessment.id;

    await this.telegram
      .notifyCoach(testRegisteredTelegramText({ studentName: user.name, studentCode: formatStudentCode(user.studentCode), test, zones, referenceLabel, isReference }))
      .catch((error) => this.logger.warn(`Aviso do teste ao treinador falhou (nao bloqueia): ${(error as Error).message?.slice(0, 120)}`));

    if (!zones) return; // sem zonas calculadas nao ha o que explicar no e-mail
    const email = studentTestEmail({ firstName: user.name.trim().split(/\s+/)[0] || 'aluno', test, zones });
    await this.messaging
      .sendEmail(event.userId, { trigger: 'physical_test_registered', subject: email.subject, content: email.text, html: email.html })
      .catch((error) => this.logger.warn(`E-mail do teste para a aluna falhou (nao bloqueia): ${(error as Error).message?.slice(0, 120)}`));
  }
}
