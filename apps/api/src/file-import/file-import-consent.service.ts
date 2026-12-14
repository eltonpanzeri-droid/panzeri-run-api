import { Injectable, Optional } from '@nestjs/common';
import { ProviderDataDeletionService } from '../activity-execution/provider-data-deletion.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConsentCapability } from '../provider-hub/provider-connector';
import { RunConsentService } from '../run-recording/run-consent.service';
import { FILE_IMPORT_CONSENT, FILE_IMPORT_PROVIDER_ID } from './file-import-consent';

// Mesma mecanica de autorizacao do treino gravado no Panzeri Run (texto versionado, grupos, IA, retirada e exclusao), com origem e texto proprios.
@Injectable()
export class FileImportConsentService extends RunConsentService {
  protected override readonly providerId: string = FILE_IMPORT_PROVIDER_ID;
  protected override readonly accountPrefix: string = FILE_IMPORT_PROVIDER_ID;
  protected override readonly consentDocument: ConsentCapability = FILE_IMPORT_CONSENT;

  constructor(prisma: PrismaService, @Optional() providerData?: ProviderDataDeletionService) {
    super(prisma, providerData);
  }
}
