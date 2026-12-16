import { Module } from '@nestjs/common';
import { CoachController } from './coach.controller';
import { CoachToolingController } from './coach-tooling.controller';
import { TestAccountsService } from './test-accounts.service';
import { TestAccountsController } from './test-accounts.controller';
import { CoachService } from './coach.service';
import { BusinessIntelligenceService } from './business-intelligence.service';
import { StudentIntegrationsService } from './student-integrations.service';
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

import { AiGovernanceModule } from '../ai-governance/ai-governance.module';
import { BestMarksModule } from '../best-marks/best-marks.module';
import { HistorySummaryService } from './history-summary.service';

@Module({
  imports: [TrainingPlansModule, MessagingModule, BackupModule, MeModule, BillingModule, MenstrualCycleModule, TrainingIntelligenceModule, ContextEventsModule, ReassessmentModule, EvolutionModule, ActivityExecutionModule, AccountDeletionModule, AiGovernanceModule, BestMarksModule],
  controllers: [CoachController, CoachToolingController, MeTrainingLoadController, MeEvolutionSummaryController, TestAccountsController],
  providers: [CoachService, BusinessIntelligenceService, StudentIntegrationsService, StudentHealthRecoveryService, StudentTrainingLoadService, TestAccountsService, HistorySummaryService],
})
export class CoachModule {}
