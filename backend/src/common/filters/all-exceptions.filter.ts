import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

/**
 * RFC 7807 Problem Details response shape.
 * https://datatracker.ietf.org/doc/html/rfc7807
 */
interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  correlation_id: string | undefined;
  errors?: Record<string, unknown>;
  timestamp: string;
}

/**
 * Global exception filter — catches ALL exceptions.
 * Returns a consistent RFC 7807 Problem Details envelope.
 * Logs 5xx errors with stack traces; 4xx errors are logged at warn level.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let title = 'Internal Server Error';
    let detail = 'An unexpected error occurred. Please try again later.';
    let errors: Record<string, unknown> | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      title = this.statusToTitle(status);

      const body = exception.getResponse();

      if (typeof body === 'string') {
        detail = body;
      } else if (typeof body === 'object' && body !== null) {
        const b = body as Record<string, unknown>;

        // class-validator returns messages as an array
        if (Array.isArray(b['message'])) {
          detail = 'Validation failed. See errors for details.';
          errors = { validation: b['message'] };
        } else {
          detail = String(b['message'] ?? exception.message);
        }
      }

      if (status >= 500) {
        this.logger.error(
          `${request.method} ${request.url} → ${status}: ${detail}`,
          exception instanceof Error ? exception.stack : undefined,
        );
      } else {
        this.logger.warn(
          `${request.method} ${request.url} → ${status}: ${detail}`,
        );
      }
    } else if (exception instanceof Error) {
      this.logger.error(
        `Unhandled exception on ${request.method} ${request.url}: ${exception.message}`,
        exception.stack,
      );
    }

    const correlationId = request.headers['x-correlation-id'] as
      | string
      | undefined;

    const problemDetails: ProblemDetails = {
      type: `https://httpstatuses.com/${status}`,
      title,
      status,
      detail,
      instance: request.url,
      correlation_id: correlationId,
      ...(errors && { errors }),
      timestamp: new Date().toISOString(),
    };

    response.status(status).json(problemDetails);
  }

  private statusToTitle(status: number): string {
    const map: Record<number, string> = {
      400: 'Bad Request',
      401: 'Unauthorized',
      403: 'Forbidden',
      404: 'Not Found',
      409: 'Conflict',
      422: 'Unprocessable Entity',
      429: 'Too Many Requests',
      500: 'Internal Server Error',
      502: 'Bad Gateway',
      503: 'Service Unavailable',
    };
    return map[status] ?? 'Error';
  }
}
