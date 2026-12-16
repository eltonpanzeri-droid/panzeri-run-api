import { Module } from '@nestjs/common';
import { AiGovernanceModule } from '../ai-governance/ai-governance.module';
import { BestMarksModule } from '../best-marks/best-marks.module';
import { PrismaModule } from '../prisma/prisma.module';
import { HistorySummaryService } from './history-summary.service';

@Module({
  imports: [PrismaModule, AiGovernanceModule, BestMarksModule],
  providers: [HistorySummaryService],
  exports: [HistorySummaryService],
})
export class HistorySummaryModule {}
