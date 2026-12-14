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

  constructor(private readonly db: PrismaService, @Optional() providerData?: ProviderDataDeletionService) {
    super(db, providerData);
  }

  // Retirar um grupo apaga o que ele guardava: sem "arquivo original", os arquivos saem (inclusive ao retirar tudo, porque contem o trajeto); desmarcar "detalhes" apaga os detalhes.
  override async update(userId: string, input: Parameters<RunConsentService['update']>[1]) {
    const state = await super.update(userId, input);
    const groups = new Set(input.groups as string[]);
    if (!groups.has('original')) await this.db.importedFile.deleteMany({ where: { userId } });
    if (groups.size > 0 && !groups.has('extras')) await this.db.importedActivityDetail.deleteMany({ where: { userId } });
    return state;
  }
}
