import { Module } from '@nestjs/common';
import { ActivityExecutionModule } from '../activity-execution/activity-execution.module';
import { MedalsModule } from '../medals/medals.module';
import { FileImportConsentService } from './file-import-consent.service';
import { FileImportController } from './file-import.controller';
import { FileImportService } from './file-import.service';

// Importar historico por arquivo (13/12/2026). Nao registra conector na Central (nao ha servico de terceiro): o consentimento entra na elegibilidade de IA por DEVICE_CONSENT_PROVIDERS.
@Module({
  imports: [ActivityExecutionModule, MedalsModule],
  controllers: [FileImportController],
  providers: [FileImportConsentService, FileImportService],
})
export class FileImportModule {}
