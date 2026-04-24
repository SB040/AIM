import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { Request } from 'express';

/**
 * Standard API response envelope.
 * All successful responses are wrapped in this shape.
 *
 * Errors are NOT wrapped here — the AllExceptionsFilter handles those
 * with RFC 7807 Problem Details format.
 */
export interface ApiResponse<T> {
  data: T;
  meta: {
    timestamp: string;
    correlation_id: string | undefined;
    version: string;
  };
  error: null;
}

@Injectable()
export class TransformInterceptor<T>
  implements NestInterceptor<T, ApiResponse<T>>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiResponse<T>> {
    const request = context.switchToHttp().getRequest<Request>();
    const correlationId = request.headers['x-correlation-id'] as
      | string
      | undefined;

    return next.handle().pipe(
      map((data) => ({
        data,
        meta: {
          timestamp: new Date().toISOString(),
          correlation_id: correlationId,
          version: '1',
        },
        error: null,
      })),
    );
  }
}
