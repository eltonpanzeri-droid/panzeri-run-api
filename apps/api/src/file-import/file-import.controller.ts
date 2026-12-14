import { BadRequestException, Body, Controller, Delete, Get, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, CurrentUserPayload } from '../common/current-user';
import { FileImportConsentService } from './file-import-consent.service';
import { FileImportService } from './file-import.service';

const FALLBACKS = ['corrida', 'caminhada', 'bike', 'outra'];

// Rotas do ALUNO (JWT) para importar arquivos de treino (13/12/2026). O arquivo vai cru no corpo (application/octet-stream), um por chamada.
@UseGuards(AuthGuard('jwt'))
@Controller('me/file-import')
export class FileImportController {
  constructor(private readonly consent: FileImportConsentService, private readonly files: FileImportService) {}

  @Get('consent')
  consentState(@CurrentUser() user: CurrentUserPayload) {
    return this.consent.state(user.sub).then((state) => ({ ...state, document: this.consent.document() }));
  }

  @Put('consent')
  updateConsent(@CurrentUser() user: CurrentUserPayload, @Body() body: { groups?: unknown; ai?: unknown; acknowledged?: unknown; version?: unknown; textHash?: unknown }) {
    return this.consent.update(user.sub, body ?? {});
  }

  @Throttle({ default: { limit: 100, ttl: 60_000 } })
  @Post('activities')
  activity(@CurrentUser() user: CurrentUserPayload, @Req() request: { body?: unknown }, @Query('tz') tz?: string, @Query('fallback') fallback?: string) {
    if (!Buffer.isBuffer(request.body) || request.body.length === 0) throw new BadRequestException('Envie o arquivo do treino.');
    const offset = tz === undefined || tz === '' ? null : Number(tz);
    return this.files.importFile(user.sub, request.body, {
      timezoneOffsetMinutes: offset !== null && Number.isInteger(offset) && Math.abs(offset) <= 14 * 60 ? offset : null,
      fallbackModality: fallback && FALLBACKS.includes(fallback) ? fallback : 'outra',
    });
  }

  // Planilha activities.csv da exportacao do Strava (enviada depois dos arquivos).
  @Post('strava-summary')
  stravaSummary(@CurrentUser() user: CurrentUserPayload, @Req() request: { body?: unknown }) {
    if (!Buffer.isBuffer(request.body) || request.body.length === 0) throw new BadRequestException('Envie a planilha activities.csv.');
    return this.files.importStravaSummary(user.sub, request.body.toString('utf8'));
  }

  @Post('finish')
  finish(@CurrentUser() user: CurrentUserPayload, @Body() body: { dates?: unknown }) {
    return this.files.finish(user.sub, body?.dates);
  }

  // Exclusao dos treinos importados (exige estar sem autorizacao ativa).
  @Delete('data')
  deleteData(@CurrentUser() user: CurrentUserPayload) {
    return this.consent.deleteReceivedData(user.sub);
  }
}
