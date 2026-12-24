import {
  BadRequestException,
  type INestApplication,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { API_ERROR_CODES } from '@vmp/shared';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import type { Env } from './config/env.schema.js';

export const API_PREFIX = 'api';

/**
 * Cross-cutting HTTP setup shared by main.ts and the e2e tests, so tests
 * exercise the same pipeline as production.
 */
export function configureApp(app: INestApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  // Whose X-Forwarded-For to believe for `request.ip`. An empty list trusts nobody.
  (app as NestExpressApplication).set('trust proxy', config.get('TRUST_PROXY', { infer: true }));

  app.use(helmet());
  // Responses depend on who is asking, so nothing in between may keep them.
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.setGlobalPrefix(API_PREFIX);

  const origins = config.get('CORS_ORIGINS', { infer: true });
  if (origins.length > 0) {
    // No credentials: the API ignores cookies and only accepts Bearer tokens.
    app.enableCors({ origin: origins });
  }

  // Validates every parameter that declares a schema, e.g.
  // `@Body({ schema: createThingSchema }) dto: CreateThingDto`.
  app.useGlobalPipes(
    new StandardSchemaValidationPipe({
      exceptionFactory: (issues) =>
        new BadRequestException({
          message: issues.map((issue) => {
            const path = (issue.path ?? [])
              .map((part) => String(typeof part === 'object' ? part.key : part))
              .join('.');
            return path ? `${path}: ${issue.message}` : issue.message;
          }),
          code: API_ERROR_CODES.validationFailed,
        }),
    }),
  );

  app.enableShutdownHooks();
}
