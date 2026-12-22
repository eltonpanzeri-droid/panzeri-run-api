import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module';
import { MessagingModule } from '../messaging/messaging.module';
import { PrismaModule } from '../prisma/prisma.module';
import { PhysicalTestNoticesService } from './physical-test-notices.service';
import { PhysiologyModule } from './physiology.module';

// Modulo folha (22/12/2026): so' o app.module importa. Fica separado do PhysiologyModule porque Billing -> TrainingPlans -> Physiology formaria um ciclo.
@Module({
  imports: [PrismaModule, PhysiologyModule, BillingModule, MessagingModule],
  providers: [PhysicalTestNoticesService],
})
export class PhysicalTestNoticesModule {}
