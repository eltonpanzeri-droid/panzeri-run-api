import { ProviderEventAlertService } from './provider-event-alert.service';
import { Module } from '@nestjs/common';
import { CoachController } from './coach.controller';
import { CoachToolingController } from './coach-tooling.controller';
import { TestAccountsService } from './test-accounts.service';
import { TestAccountsController } from './test-accounts.controller';
import { CoachService } from './coach.service';
import { BusinessIntelligenceService } from './business-intelligence.service';
import { StudentIntegrationsService } from './student-integrations.service';
import { ProviderEventHealthService } from './provider-event-health.service';
import { StudentHealthRecoveryService } from './student-health-recovery.service';
import { StudentTrainingLoadService } from './student-training-load.service';
import { MeTrainingLoadController } from './me-training-load.controller';
import { MeEvolutionSummaryController } from './me-evolution-summary.controller';
import { TrainingPlansModule } from '../training-plans/training-plans.module';
import { MessagingModule } from '../messaging/messaging.module';
import { BackupModule } from '../backup/backup.module';
import { AccountDeletionModule } from '../account-deletion/account-deletion.module';
import { MeModule } from '../me/me.module';
import { BillingModule } from '../billing/billing.module';
import { MenstrualCycleModule } from '../menstrual-cycle/menstrual-cycle.module';
import { TrainingIntelligenceModule } from '../training-intelligence/training-intelligence.module';
import { ContextEventsModule } from '../context-events/context-events.module';
import { ReassessmentModule } from '../reassessment/reassessment.module';
import { EvolutionModule } from '../evolution/evolution.module';
import { ActivityExecutionModule } from '../activity-execution/activity-execution.module';

import { HistorySummaryModule } from '../history-summary/history-summary.module';

@Module({
  imports: [TrainingPlansModule, MessagingModule, BackupModule, MeModule, BillingModule, MenstrualCycleModule, TrainingIntelligenceModule, ContextEventsModule, ReassessmentModule, EvolutionModule, ActivityExecutionModule, AccountDeletionModule, HistorySummaryModule],
  controllers: [CoachController, CoachToolingController, MeTrainingLoadController, MeEvolutionSummaryController, TestAccountsController],
  providers: [CoachService, BusinessIntelligenceService, StudentIntegrationsService, ProviderEventHealthService, ProviderEventAlertService, StudentHealthRecoveryService, StudentTrainingLoadService, TestAccountsService],
})
export class CoachModule {}
