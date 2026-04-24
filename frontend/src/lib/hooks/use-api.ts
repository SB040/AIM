'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { api, ApiRequestError } from '@/lib/api/client';
import type { ApiResponse, PaginationParams } from '@/types';

interface UseApiState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  meta?: ApiResponse<T>['meta'];
}

/** Fetch data from the API with loading/error state management */
export function useApi<T>(
  path: string,
  params?: Record<string, string | number | boolean | undefined>,
  deps: unknown[] = [],
) {
  const [state, setState] = useState<UseApiState<T>>({
    data: null,
    loading: true,
    error: null,
  });

  const fetchData = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const res = await api.get<T>(path, params);
      setState({ data: res.data, loading: false, error: null, meta: res.meta });
    } catch (err) {
      const message = err instanceof ApiRequestError ? err.message : 'An error occurred';
      setState({ data: null, loading: false, error: message });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, JSON.stringify(params), ...deps]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { ...state, refetch: fetchData };
}

/** Paginated list fetching with filter support */
export function usePaginatedApi<T>(
  path: string,
  initialParams?: PaginationParams & Record<string, string | number | boolean | undefined>,
) {
  const [pagination, setPagination] = useState<PaginationParams>({
    page: initialParams?.page ?? 1,
    limit: initialParams?.limit ?? 25,
    sort_by: initialParams?.sort_by,
    sort_order: initialParams?.sort_order ?? 'desc',
  });

  const [filters, setFilters] = useState<Record<string, string | number | boolean | undefined>>(() => {
    const { page, limit, sort_by, sort_order, ...rest } = initialParams ?? {};
    return rest;
  });

  const allParams = { ...pagination, ...filters };
  const { data, loading, error, meta, refetch } = useApi<T[]>(path, allParams, [
    JSON.stringify(pagination),
    JSON.stringify(filters),
  ]);

  const setPage = useCallback((page: number) => {
    setPagination((p) => ({ ...p, page }));
  }, []);

  const updateFilters = useCallback(
    (newFilters: Record<string, string | number | boolean | undefined>) => {
      setFilters((f) => ({ ...f, ...newFilters }));
      setPagination((p) => ({ ...p, page: 1 })); // Reset to page 1 on filter change
    },
    [],
  );

  return {
    data: data ?? [],
    loading,
    error,
    page: pagination.page ?? 1,
    totalPages: meta?.total_pages ?? 1,
    total: meta?.total ?? 0,
    limit: pagination.limit ?? 25,
    setPage,
    filters,
    updateFilters,
    refetch,
  };
}

/** Mutation helper (POST/PATCH/PUT/DELETE) with loading state */
export function useMutation<TInput, TOutput = unknown>(
  method: 'post' | 'patch' | 'put' | 'delete',
  path: string,
) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mutate = useCallback(
    async (body?: TInput): Promise<TOutput | null> => {
      setLoading(true);
      setError(null);
      try {
        const res = await api[method]<TOutput>(path, body);
        setLoading(false);
        return res.data;
      } catch (err) {
        const message = err instanceof ApiRequestError ? err.message : 'An error occurred';
        setError(message);
        setLoading(false);
        return null;
      }
    },
    [method, path],
  );

  return { mutate, loading, error };
}
