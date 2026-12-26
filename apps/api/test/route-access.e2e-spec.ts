/**
 * Finds every route the API has and checks who can reach it. A new route that
 * is public by accident, or on purpose but not listed here, fails this test.
 */
import { type INestApplication, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants.js';
import { DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { IS_PUBLIC } from '../src/common/auth/public.decorator.js';
import { FakePrisma } from './support/fake-prisma.js';
import { startApp } from './support/start-app.js';

const APPROVED_PUBLIC_ROUTES = [
  'GET /health/live',
  'GET /health/ready',
  'POST /auth/forgot-password',
  'POST /auth/login',
  'POST /auth/register',
  'POST /auth/resend-verification',
  'POST /auth/reset-password',
  'POST /auth/verify-email',
];

describe('Route access', () => {
  let app: INestApplication<App>;
  let routes: { method: string; path: string; isPublic: boolean }[];

  beforeAll(async () => {
    ({ app } = await startApp({ fakePrisma: new FakePrisma() }));
    const reflector = app.get(Reflector);
    const scanner = new MetadataScanner();
    routes = app
      .get(DiscoveryService)
      .getControllers()
      .flatMap(({ metatype }) => {
        if (typeof metatype !== 'function') return [];
        const prototype = metatype.prototype as Record<string, () => unknown>;
        return scanner.getAllMethodNames(prototype).flatMap((name) => {
          const handler = prototype[name];
          if (!handler) return [];
          const method = Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod | undefined;
          if (method === undefined) return [];
          const parts = [metatype, handler].map((target) =>
            String(Reflect.getMetadata(PATH_METADATA, target)).replace(/^\/|\/$/g, ''),
          );
          return {
            method: RequestMethod[method],
            path: `/${parts.filter(Boolean).join('/')}`,
            isPublic:
              reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC, [handler, metatype]) ===
              true,
          };
        });
      });
  });

  afterAll(async () => {
    await app?.close();
  });

  it('has only the approved public routes', () => {
    const open = routes.filter(({ isPublic }) => isPublic);
    expect(open.map(({ method, path }) => `${method} ${path}`).toSorted()).toEqual(
      APPROVED_PUBLIC_ROUTES,
    );
  });

  it('answers 401 to anonymous callers on every other route', async () => {
    const closed = routes.filter(({ isPublic }) => !isPublic);
    expect(closed.length).toBeGreaterThanOrEqual(2);
    for (const { method, path } of closed) {
      const verb = method.toLowerCase() as 'get' | 'post' | 'put' | 'patch' | 'delete';
      const res = await request(app.getHttpServer())[verb](`/api${path}`);
      expect({ route: `${method} ${path}`, status: res.status }).toEqual({
        route: `${method} ${path}`,
        status: 401,
      });
      expect(res.body.code).toBe('UNAUTHENTICATED');
    }
  });
});
