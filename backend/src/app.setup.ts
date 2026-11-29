import { INestApplication, ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import * as cookieParser from 'cookie-parser';
import { config } from './kernel/config/config';
import { correlationMiddleware } from './kernel/http/correlation';
import { RedisIoAdapter } from './kernel/live/redis-io.adapter';
import { ProblemFilter } from './kernel/http/problem.filter';
import { enableCors, securityHeaders } from './kernel/http/security-headers';
import { httpMetrics } from './kernel/metrics/metrics';

// What every running backend gets on top of AppModule. Shared by main.ts and the API tests
// (test/support/app.ts), so the tests exercise the same pipeline as production.
export function configureApp(app: INestApplication): INestApplication {
  const express = app as NestExpressApplication;

  // One proxy hop: the web container's nginx sets X-Forwarded-For to one address, the visitor's (behind a TLS front it
  // takes it from the front's header, tb/real-ip-front.conf; U9-08), and drops whatever the client sent, so request.ip
  // cannot be forged (per-address rate limits).
  express.set('trust proxy', 1);

  // All paths are under /api/v1 (DC-3).
  app.setGlobalPrefix('api/v1');

  // A correlation id on every request and response (SEC-INP-06).
  app.use(correlationMiddleware);

  // Request rate, errors and latency by route (NFR-OBS-03, K-06).
  app.use(httpMetrics);

  // Security headers on every API response and the CORS allow-list (DC-11, SEC-WEB-01 to SEC-WEB-03).
  app.use(securityHeaders(config().environment === 'production'));
  enableCors(app, config().publicOrigin);

  // Cookies carry the session (Unit 1 section 7.1); no token is read from anywhere else (SEC-SES-03).
  app.use(cookieParser());

  // DTOs with class-validator; unknown fields are rejected, not stripped (BUILDING.md section 4).
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));

  // Every error is an RFC 9457 problem document (DC-3).
  app.useGlobalFilters(new ProblemFilter());

  // The live connection at /socket.io: WebSocket only, our origin only, rooms across instances (K-07).
  app.useWebSocketAdapter(new RedisIoAdapter(app, config().publicOrigin));

  return app;
}
