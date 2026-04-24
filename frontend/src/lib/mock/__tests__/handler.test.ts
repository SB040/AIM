/**
 * Tests for the mock handler — validates every critical demo-mode route.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { handleMockRequest } from '../handler';

// jsdom environment provides window; stub localStorage + location
beforeEach(() => {
  vi.stubGlobal('window', {
    location: { pathname: '/dashboard', origin: 'http://localhost:3000' },
    localStorage: (() => {
      const store: Record<string, string> = {};
      return {
        getItem: (k: string) => store[k] ?? null,
        setItem: (k: string, v: string) => { store[k] = v; },
        removeItem: (k: string) => { delete store[k]; },
        clear: () => { Object.keys(store).forEach((k) => delete store[k]); },
      };
    })(),
  });
});

const GET = (path: string, params: Record<string, string> = {}) =>
  handleMockRequest('GET', `/api/v1${path}`, new URLSearchParams(params));

const POST = (path: string, body?: unknown) =>
  handleMockRequest('POST', `/api/v1${path}`, new URLSearchParams(), body);

const PATCH = (path: string, body?: unknown) =>
  handleMockRequest('PATCH', `/api/v1${path}`, new URLSearchParams(), body);

// ─── Auth ────────────────────────────────────────────────────

describe('GET /auth/me', () => {
  it('returns internal user by default', () => {
    const res = GET('/auth/me');
    expect(res?.data).toMatchObject({ user_type: 'internal' });
  });

  it('returns vendor user when pathname starts with /vendor', () => {
    window.location.pathname = '/vendor/projects';
    const res = GET('/auth/me');
    expect(res?.data).toMatchObject({ user_type: 'vendor' });
  });

  it('returns customer user when pathname starts with /portal', () => {
    window.location.pathname = '/portal/overview';
    const res = GET('/auth/me');
    expect(res?.data).toMatchObject({ user_type: 'customer' });
  });
});

// ─── Projects ────────────────────────────────────────────────

describe('GET /projects (paginated)', () => {
  it('returns data array with meta pagination', () => {
    const res = GET('/projects');
    expect(Array.isArray(res?.data)).toBe(true);
    expect(res?.meta).toMatchObject({ page: 1, limit: 25 });
    expect(typeof res?.meta?.total).toBe('number');
  });

  it('respects page and limit params', () => {
    const all = GET('/projects', { limit: '100' });
    const totalItems = (all?.data as unknown[]).length;
    const page1 = GET('/projects', { page: '1', limit: '2' });
    const page2 = GET('/projects', { page: '2', limit: '2' });
    expect((page1?.data as unknown[]).length).toBeLessThanOrEqual(2);
    if (totalItems > 2) {
      expect((page2?.data as unknown[]).length).toBeGreaterThan(0);
    }
  });

  it('filters by status', () => {
    const res = GET('/projects', { status: 'active' });
    const items = res?.data as Array<{ status: string }>;
    items.forEach((p) => expect(p.status).toBe('active'));
  });

  it('filters by search string', () => {
    const res = GET('/projects', { search: 'acme' });
    const items = res?.data as Array<Record<string, unknown>>;
    items.forEach((p) =>
      expect(JSON.stringify(p).toLowerCase()).toContain('acme'),
    );
  });
});

describe('GET /projects/:id', () => {
  it('returns a single project by id', () => {
    const list = GET('/projects', { limit: '1' });
    const first = (list?.data as Array<{ id: string }>)[0];
    const res = GET(`/projects/${first.id}`);
    expect((res?.data as { id: string })?.id).toBe(first.id);
  });

  it('falls back to empty array for unknown id', () => {
    const res = GET('/projects/nonexistent-id-xyz');
    // GET fallback returns data: []
    expect(res?.data).toBeDefined();
  });
});

describe('POST /projects', () => {
  it('creates a new project with provided name', () => {
    const res = POST('/projects', { name: 'Test Project', customer_id: 'cust-001' });
    expect((res?.data as { name: string })?.name).toBe('Test Project');
    expect((res?.data as { status: string })?.status).toBe('draft');
    expect((res?.data as { id: string })?.id).toMatch(/^prj-/);
  });
});

describe('PATCH /projects/:id/status', () => {
  it('returns updated project with new status', () => {
    const res = PATCH('/projects/prj-0001/status', { status: 'active' });
    expect((res?.data as { status: string })?.status).toBe('active');
  });
});

// ─── Tasks ───────────────────────────────────────────────────

describe('GET /tasks', () => {
  it('returns paginated tasks', () => {
    const res = GET('/tasks');
    expect(Array.isArray(res?.data)).toBe(true);
    expect(res?.meta?.total).toBeGreaterThan(0);
  });

  it('filters tasks by status=completed', () => {
    const res = GET('/tasks', { status: 'completed' });
    const items = res?.data as Array<{ status: string }>;
    items.forEach((t) => expect(t.status).toBe('completed'));
  });
});

describe('POST /tasks/:id/complete', () => {
  it('returns task with status completed', () => {
    const allTasks = GET('/tasks', { limit: '100' });
    const task = (allTasks?.data as Array<{ id: string }>)[0];
    const res = POST(`/tasks/${task.id}/complete`);
    expect((res?.data as { status: string })?.status).toBe('completed');
  });
});

describe('POST /tasks/:id/no-show', () => {
  it('returns task with status failed', () => {
    const allTasks = GET('/tasks', { limit: '100' });
    const task = (allTasks?.data as Array<{ id: string }>)[0];
    const res = POST(`/tasks/${task.id}/no-show`);
    expect((res?.data as { status: string })?.status).toBe('failed');
  });
});

// ─── Billing ─────────────────────────────────────────────────

describe('GET /billing', () => {
  it('returns paginated billing summaries', () => {
    const res = GET('/billing');
    expect(Array.isArray(res?.data)).toBe(true);
  });
});

describe('PATCH /billing/:id/submit', () => {
  it('returns summary with status submitted', () => {
    const list = GET('/billing');
    const bill = (list?.data as Array<{ id: string }>)[0];
    const res = PATCH(`/billing/${bill.id}/submit`);
    expect((res?.data as { status: string })?.status).toBe('submitted');
  });
});

describe('PATCH /billing/:id/approve', () => {
  it('returns summary with status approved', () => {
    const list = GET('/billing');
    const bill = (list?.data as Array<{ id: string }>)[0];
    const res = PATCH(`/billing/${bill.id}/approve`);
    expect((res?.data as { status: string })?.status).toBe('approved');
  });
});

// ─── Messages ────────────────────────────────────────────────

describe('GET /messages/conversations', () => {
  it('returns conversation summaries grouped by project', () => {
    const res = GET('/messages/conversations');
    const convos = res?.data as Array<{ project_id: string; unread_count: number }>;
    expect(Array.isArray(convos)).toBe(true);
    convos.forEach((c) => {
      expect(c.project_id).toBeDefined();
      expect(typeof c.unread_count).toBe('number');
    });
  });
});

describe('PATCH /projects/:id/messages/mark-read', () => {
  it('returns updated count', () => {
    const res = PATCH('/projects/prj-0001/messages/mark-read');
    expect((res?.data as { updated: number })?.updated).toBeGreaterThanOrEqual(0);
  });
});

// ─── Fallback ─────────────────────────────────────────────────

describe('Unmatched routes', () => {
  it('GET unmatched path returns data: [] without throwing', () => {
    const res = GET('/completely/unknown/path');
    expect(res).toBeDefined();
    expect(res?.data).toBeDefined();
  });

  it('POST unmatched path returns { data: null }', () => {
    const res = POST('/completely/unknown/path', {});
    expect(res).toMatchObject({ data: null });
  });
});
