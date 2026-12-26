import { Module } from '@nestjs/common';
import { MessagingModule } from '../messaging/messaging.module';
import { PrismaModule } from '../prisma/prisma.module';
import { ConnectorRegistryModule } from '../provider-hub/connector-registry.module';
import { ProviderConsentService } from '../provider-hub/provider-consent.service';
import { ConsentReviewEmailService } from './consent-review-email.service';
import { MissedWorkoutsEmailService } from './missed-workouts-email.service';
import { PermissionsUpdateEmailService } from './permissions-update-email.service';

// Modulo folha (22/12/2026): so' o app.module importa. Separado do NotificationsModule porque o MessagingModule ja' importa o NotificationsModule (ciclo).
@Module({
  imports: [PrismaModule, MessagingModule, ConnectorRegistryModule],
  providers: [ProviderConsentService, ConsentReviewEmailService, MissedWorkoutsEmailService, PermissionsUpdateEmailService],
})
export class ConsentReviewEmailModule {}
