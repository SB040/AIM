import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';

/**
 * Stamps every incoming request with a correlation ID.
 *
 * - If the client provides X-Correlation-ID, it is accepted and echoed back.
 * - If not provided, a new UUIDv4 is generated.
 *
 * The correlation ID is:
 *   1. Written to req.headers so downstream code can read it.
 *   2. Written to the response header so clients can trace their requests.
 *   3. Included in every log line via LoggingInterceptor.
 *   4. Included in every error response via AllExceptionsFilter.
 *   5. Written to every audit log record for end-to-end traceability.
 */
@Injectable()
export class CorrelationIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const existing = req.headers['x-correlation-id'];
    const correlationId =
      typeof existing === 'string' && existing.length > 0
        ? existing
        : randomUUID();

    req.headers['x-correlation-id'] = correlationId;
    res.setHeader('X-Correlation-ID', correlationId);

    next();
  }
}
