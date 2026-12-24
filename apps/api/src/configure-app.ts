import { type INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import type { Env } from './config/env.schema.js';

export const API_PREFIX = 'api';

/**
 * Cross-cutting HTTP setup shared by main.ts and the e2e tests, so tests
 * exercise the same pipeline as production.
 */
export function configureApp(app: INestApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  app.use(helmet());
  app.setGlobalPrefix(API_PREFIX);

  const origins = config.get('CORS_ORIGINS', { infer: true });
  if (origins.length > 0) {
    app.enableCors({ origin: origins, credentials: true });
  }

  // Validates every parameter that declares a schema, e.g.
  // `@Body({ schema: createThingSchema }) dto: CreateThingDto`.
  app.useGlobalPipes(new StandardSchemaValidationPipe());

  app.enableShutdownHooks();
}
