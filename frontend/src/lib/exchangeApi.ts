import type {
  PublicSubmission,
  SubmissionInput,
  SubmissionRecord,
  SubmissionStatus,
} from './exchangeRules';

/**
 * The Exchange — browser side of the API.
 *
 * Every call goes to `${EXCHANGE_API_BASE}/*`. The base defaults to the
 * same-origin `/api/exchange` (dev/preview proxy, or a host rewrite) and can
 * be pointed elsewhere at build time with `VITE_EXCHANGE_API_BASE`. Whether
 * that endpoint exists is a property of the deployment, not of this module:
 * `checkExchange` probes it once, and a network failure throws
 * `ExchangeUnavailableError`, which the forms turn into an explicit "not
 * connected" notice. Nothing here ever reports success it did not get from
 * the server.
 */

const envBase = import.meta.env.VITE_EXCHANGE_API_BASE;

export const EXCHANGE_API_BASE = (
  typeof envBase === 'string' && envBase.trim() !== ''
    ? envBase.trim().replace(/\/+$/, '')
    : '/api/exchange'
);

export class ExchangeUnavailableError extends Error {
  constructor(message = 'The Exchange storage endpoint is not reachable.') {
    super(message);
    this.name = 'ExchangeUnavailableError';
  }
}

export class ExchangeApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ExchangeApiError';
    this.status = status;
  }
}

async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${EXCHANGE_API_BASE}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    });
  } catch {
    throw new ExchangeUnavailableError();
  }

  const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;

  /* A proxy that cannot reach the API answers with a bare 5xx and no JSON
     body — that is "not connected", not a message from the server. */
  if (
    response.status === 502 ||
    response.status === 503 ||
    response.status === 504 ||
    (response.status >= 500 && typeof payload.error !== 'string')
  ) {
    throw new ExchangeUnavailableError();
  }

  if (!response.ok) {
    const message =
      typeof payload.error === 'string'
        ? payload.error
        : `The Exchange rejected that request (${response.status}).`;
    throw new ExchangeApiError(message, response.status);
  }

  return payload as T;
}

export type ExchangeHealth = {
  ok: boolean;
  storage?: string;
  counts?: Record<SubmissionStatus, number>;
};

/** Is there real storage behind this deployment? */
export async function checkExchange(signal?: AbortSignal): Promise<ExchangeHealth> {
  return request<ExchangeHealth>('/health', { method: 'GET', signal });
}

export async function submitSubmission(
  input: SubmissionInput,
): Promise<{ id: string }> {
  return request<{ id: string }>('/submissions', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

/** Published, consented, non-correspondence responses for one target. */
export async function fetchPublished(targetId?: string): Promise<PublicSubmission[]> {
  const query = targetId ? `?target=${encodeURIComponent(targetId)}` : '';
  return request<{ items: PublicSubmission[] }>(`/published${query}`).then(
    (payload) => payload.items,
  );
}

/* --- moderation (server is the only authority) ---------------------------- */

const TOKEN_KEY = 'barbie:exchange-admin';

export function readAdminToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function storeAdminToken(token: string | null): void {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable — the token simply lives for this page load */
  }
}

export async function adminLogin(password: string): Promise<{ token: string }> {
  return request<{ token: string }>('/admin/login', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
}

export async function adminList(
  token: string,
  status?: SubmissionStatus,
): Promise<SubmissionRecord[]> {
  const query = status ? `?status=${status}` : '';
  return request<{ items: SubmissionRecord[] }>(`/admin/submissions${query}`, {
    headers: { Authorization: `Bearer ${token}` },
  }).then((payload) => payload.items);
}

export async function adminModerate(
  token: string,
  id: string,
  action: 'approve' | 'reject' | 'publish' | 'unpublish',
): Promise<SubmissionRecord> {
  return request<{ item: SubmissionRecord }>(`/admin/submissions/${encodeURIComponent(id)}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action }),
  }).then((payload) => payload.item);
}
