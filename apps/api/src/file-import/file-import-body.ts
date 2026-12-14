import { createRequire } from 'node:module';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { MAX_FILE_BYTES } from './activity-file';

// Corpo cru (o proprio arquivo) SO' em POST /me/file-import/activities. Mesmo cuidado do envio do treino gravado (run-body.ts).
export function configureFileImportBodyParser(app: NestExpressApplication): void {
  const bodyParser = createRequire(require.resolve('@nestjs/platform-express'))('body-parser') as { raw: (options: { limit: number; type: () => boolean }) => (req: unknown, res: unknown, next: (error?: unknown) => void) => void };
  const parse = bodyParser.raw({ limit: MAX_FILE_BYTES, type: () => true });
  app.use(function fileImportRawParser(req: { url?: string; method?: string }, res: unknown, next: (error?: unknown) => void) {
    if (req.method !== 'POST' || (req.url ?? '').split('?')[0] !== '/me/file-import/activities' && (req.url ?? '').split('?')[0] !== '/me/file-import/strava-summary') return next();
    return parse(req, res, next);
  });
}
