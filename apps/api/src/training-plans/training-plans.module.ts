import { MessagingModule } from '../messaging/messaging.module';
import { AiGovernanceModule } from '../ai-governance/ai-governance.module';
import { PhysiologyModule } from '../physiology/physiology.module';
import { Module, forwardRef } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AiQueueModule } from '../common/ai-queue.module';
import { WeekReadyOptOutController } from './week-ready-optout.controller';
import { WeekReadyEmailService } from './week-ready-email.service';
import { TrainingPlansController } from './training-plans.controller';
import { TrainingPlansService } from './training-plans.service';
import { WeeklyCheckInService } from './weekly-checkin.service';
import { PrescriptionAgentService } from './prescription-agent.service';
import { PrescriptionTraceService } from './prescription-trace.service';
import { PrescriptionTraceController } from './prescription-trace.controller';
import { StudentProfileModule } from './student-profile.module';
import { WeeklyPlanSchedulerService } from './weekly-plan-scheduler.service';
import { DirectiveExpiryNotifierService } from './directive-expiry-notifier.service';
import { PainReportsModule } from '../pain-reports/pain-reports.module';
import { TargetRacesModule } from '../target-races/target-races.module';
import { BillingModule } from '../billing/billing.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { MenstrualCycleModule } from '../menstrual-cycle/menstrual-cycle.module';
import { TrainingIntelligenceModule } from '../training-intelligence/training-intelligence.module';
import { ReassessmentModule } from '../reassessment/reassessment.module';
import { ReporterModule } from '../reporter/reporter.module';
import { MedalsModule } from '../medals/medals.module';
import { ActivityExecutionModule } from '../activity-execution/activity-execution.module';
import { TrainingAnalystService } from './training-analyst.service';
import { TrainingAnalysisController } from './training-analysis.controller';
import { ShoesModule } from '../shoes/shoes.module';

import { HistorySummaryModule } from '../history-summary/history-summary.module';

@Module({
  imports: [HistorySummaryModule, PrismaModule, AiQueueModule, PainReportsModule, TargetRacesModule, forwardRef(() => BillingModule), StudentProfileModule, NotificationsModule, MenstrualCycleModule, TrainingIntelligenceModule, ReassessmentModule, ReporterModule, MedalsModule, ActivityExecutionModule, ShoesModule, AiGovernanceModule, PhysiologyModule, MessagingModule],
  controllers: [TrainingPlansController, PrescriptionTraceController, TrainingAnalysisController, WeekReadyOptOutController],
  providers: [TrainingPlansService, PrescriptionAgentService, PrescriptionTraceService, TrainingAnalystService, WeeklyPlanSchedulerService, DirectiveExpiryNotifierService, WeeklyCheckInService, WeekReadyEmailService],
  exports: [TrainingPlansService, StudentProfileModule, WeeklyPlanSchedulerService],
})
export class TrainingPlansModule {}
