import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Request, Response } from 'express';

/**
 * Logs every HTTP request with:
 *   METHOD PATH STATUS DURATION | IP | CorrelationID | UserAgent
 *
 * 5xx responses are logged at error level.
 * 4xx responses are logged at warn level.
 * 2xx/3xx responses are logged at log level.
 */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const ctx = context.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    const { method, url } = request;
    const ip = this.getClientIp(request);
    const correlationId = request.headers['x-correlation-id'] ?? '-';
    const userAgent = request.get('user-agent') ?? '-';
    const startTime = Date.now();

    return next.handle().pipe(
      tap({
        next: () => {
          const duration = Date.now() - startTime;
          const { statusCode } = response;
          const message = `${method} ${url} ${statusCode} ${duration}ms | ${ip} | ${correlationId} | ${userAgent}`;

          if (statusCode >= 500) {
            this.logger.error(message);
          } else if (statusCode >= 400) {
            this.logger.warn(message);
          } else {
            this.logger.log(message);
          }
        },
        error: (err: Error & { status?: number }) => {
          const duration = Date.now() - startTime;
          const status = err.status ?? 500;
          this.logger.error(
            `${method} ${url} ${status} ${duration}ms | ${ip} | ${correlationId} | ${err.message}`,
          );
        },
      }),
    );
  }

  private getClientIp(request: Request): string {
    const forwarded = request.headers['x-forwarded-for'];
    if (typeof forwarded === 'string') {
      return forwarded.split(',')[0].trim();
    }
    return request.ip ?? 'unknown';
  }
}
