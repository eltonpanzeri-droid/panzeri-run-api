import { ChristmasGreetingService } from './christmas-greeting.service';
import { ClicksportCouponNoticeService } from './clicksport-coupon-notice.service';
import { ConsentReviewNoticeService } from './consent-review-notice.service';
import { ConnectorRegistryModule } from '../provider-hub/connector-registry.module';
import { ProviderConsentService } from '../provider-hub/provider-consent.service';
import { Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import { NotificationPreferencesController } from './notification-preferences.controller';
import { NotificationOrchestratorService } from './notification-orchestrator.service';
import { NotificationLogController } from './notification-log.controller';
import { CommunityAnalysisReminderService } from './community-analysis-reminder.service';
import { MarketplaceReminderService } from './marketplace-reminder.service';
import { TelegramService } from '../billing/telegram.service';
import { ProactiveNotificationsService } from './proactive-notifications.service';
import { NotificationsService } from './notifications.service';
import { PushNotificationService } from './push-notification.service';

@Module({
  imports: [ConnectorRegistryModule],
  controllers: [NotificationsController, NotificationPreferencesController, NotificationLogController],
  providers: [NotificationsService, PushNotificationService, NotificationOrchestratorService, ProactiveNotificationsService, CommunityAnalysisReminderService, MarketplaceReminderService, ConsentReviewNoticeService, ChristmasGreetingService, ClicksportCouponNoticeService, ProviderConsentService, TelegramService],
  exports: [NotificationsService, NotificationOrchestratorService],
})
export class NotificationsModule {}
