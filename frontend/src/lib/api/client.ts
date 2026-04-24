import type { ApiResponse, ApiError, PaginationParams } from '@/types';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? '';
const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  private async request<T>(
    method: string,
    path: string,
    options: {
      body?: unknown;
      params?: Record<string, string | number | boolean | undefined>;
      headers?: Record<string, string>;
    } = {},
  ): Promise<ApiResponse<T>> {
    // Demo mode — return mock data without hitting a real backend
    if (DEMO_MODE) {
      const { handleMockRequest } = await import('@/lib/mock/handler');
      const searchParams = new URLSearchParams();
      if (options.params) {
        Object.entries(options.params).forEach(([key, value]) => {
          if (value !== undefined) searchParams.set(key, String(value));
        });
      }
      // Simulate network latency
      await new Promise((r) => setTimeout(r, 150 + Math.random() * 200));
      const result = handleMockRequest(method, `/api/v1${path}`, searchParams, options.body);
      if (result) return result as ApiResponse<T>;
      return { data: null as T };
    }

    const url = new URL(`/api/v1${path}`, this.baseUrl || window.location.origin);

    if (options.params) {
      Object.entries(options.params).forEach(([key, value]) => {
        if (value !== undefined) {
          url.searchParams.set(key, String(value));
        }
      });
    }

    const res = await fetch(url.toString(), {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      credentials: 'include',
    });

    if (!res.ok) {
      const errorBody = (await res.json().catch(() => null)) as ApiError | null;
      throw new ApiRequestError(
        errorBody?.error?.detail ?? res.statusText,
        res.status,
        errorBody?.error,
      );
    }

    return res.json() as Promise<ApiResponse<T>>;
  }

  get<T>(path: string, params?: Record<string, string | number | boolean | undefined>) {
    return this.request<T>('GET', path, { params });
  }

  post<T>(path: string, body?: unknown) {
    return this.request<T>('POST', path, { body });
  }

  patch<T>(path: string, body?: unknown) {
    return this.request<T>('PATCH', path, { body });
  }

  put<T>(path: string, body?: unknown) {
    return this.request<T>('PUT', path, { body });
  }

  delete<T>(path: string) {
    return this.request<T>('DELETE', path);
  }

  /** Convenience: paginated GET */
  list<T>(path: string, pagination?: PaginationParams, filters?: Record<string, string | number | boolean | undefined>) {
    return this.get<T>(path, {
      ...pagination,
      ...filters,
    } as Record<string, string | number | boolean | undefined>);
  }

  /** Upload file via multipart/form-data */
  async upload<T>(path: string, formData: FormData): Promise<ApiResponse<T>> {
    const url = new URL(`/api/v1${path}`, this.baseUrl || window.location.origin);

    const res = await fetch(url.toString(), {
      method: 'POST',
      body: formData,
      credentials: 'include',
    });

    if (!res.ok) {
      const errorBody = (await res.json().catch(() => null)) as ApiError | null;
      throw new ApiRequestError(
        errorBody?.error?.detail ?? res.statusText,
        res.status,
        errorBody?.error,
      );
    }

    return res.json() as Promise<ApiResponse<T>>;
  }
}

export class ApiRequestError extends Error {
  constructor(
    message: string,
    public status: number,
    public detail?: ApiError['error'],
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

export const api = new ApiClient(BASE_URL);
