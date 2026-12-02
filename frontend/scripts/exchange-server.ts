import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { pathToFileURL } from 'node:url';
import {
  LIMITS,
  applyModeration,
  canModerate,
  isModerationAction,
  sanitise,
  toPublicSubmission,
  validateSubmissionInput,
} from '../src/lib/exchangeRules.ts';
import type { SubmissionInput, SubmissionStatus } from '../src/lib/exchangeRules.ts';
import { ExchangeStore } from './exchange-store.ts';

/**
 * The Exchange API — a single-file, zero-dependency Node server.
 *
 *   npm run exchange        # from frontend/ (defaults: 0.0.0.0:8787)
 *   EXCHANGE_ADMIN_PASSWORD=… npm run exchange
 *
 * What it provides:
 *   GET  /api/exchange/health                     is storage reachable?
 *   POST /api/exchange/submissions                reader submission → pending
 *   GET  /api/exchange/published?target=<id>      published responses only
 *   POST /api/exchange/admin/login                password → bearer token
 *   GET  /api/exchange/admin/submissions?status=  the moderation queue
 *   POST /api/exchange/admin/submissions/:id      approve/reject/publish/unpublish
 *
 * Rules enforced here, not in the browser: validation, sanitisation,
 * honeypot, minimum time-in-form, per-IP rate limits, explicit consent
 * before anything becomes public, and correspondence never leaving this
 * process except to the authenticated moderation queue.
 */

const PORT = Number(process.env.EXCHANGE_PORT ?? 8787);
/* Binds every interface by default so a container or host that forwards
   traffic can reach it; set EXCHANGE_HOST to scope it (e.g. 127.0.0.1 when a
   local reverse proxy is the only client). */
const HOST = process.env.EXCHANGE_HOST ?? '0.0.0.0';
/* Only trust X-Forwarded-For when a proxy in front of this server sets it —
   otherwise a client could rotate the header to walk around the rate limits. */
const TRUST_PROXY = process.env.EXCHANGE_TRUST_PROXY === '1';
const ADMIN_PASSWORD = process.env.EXCHANGE_ADMIN_PASSWORD ?? '';
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_BODY_BYTES = 64 * 1024;

const store = new ExchangeStore();

const submissionAttempts = new Map<string, number[]>();
const loginAttempts = new Map<string, number[]>();

function adminKey(): Buffer | null {
  return ADMIN_PASSWORD ? scryptSync(ADMIN_PASSWORD, 'barbie-exchange-admin-v1', 32) : null;
}

function issueToken(key: Buffer, now: number): string {
  const exp = now + TOKEN_TTL_MS;
  const nonce = randomBytes(8).toString('hex');
  const sig = createHmac('sha256', key).update(`${exp}.${nonce}`).digest('hex');
  return `${exp}.${nonce}.${sig}`;
}

function verifyToken(key: Buffer, token: string | undefined, now: number): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [expRaw, nonce, sig] = parts;
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp < now) return false;
  const expected = createHmac('sha256', key).update(`${expRaw}.${nonce}`).digest();
  let given: Buffer;
  try {
    given = Buffer.from(sig, 'hex');
  } catch {
    return false;
  }
  return given.length === expected.length && timingSafeEqual(given, expected);
}

function clientIp(req: IncomingMessage): string {
  if (TRUST_PROXY) {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.length > 0) {
      return forwarded.split(',')[0].trim();
    }
  }
  return req.socket.remoteAddress ?? 'unknown';
}

function send(res: ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  });
  res.end(body);
}

function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
        resolve(parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {});
      } catch {
        reject(new Error('invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function recordAttempt(map: Map<string, number[]>, key: string, now: number): void {
  const list = (map.get(key) ?? []).filter((at) => at >= now - LIMITS.loginWindowMs);
  list.push(now);
  map.set(key, list);
}

function withinLimit(map: Map<string, number[]>, key: string, now: number, max: number, windowMs: number): boolean {
  const list = (map.get(key) ?? []).filter((at) => at >= now - windowMs);
  return list.length < max;
}

function requireAdmin(req: IncomingMessage, now: number): string | null {
  const key = adminKey();
  if (!key) return null;
  const header = req.headers.authorization;
  const token = typeof header === 'string' && header.startsWith('Bearer ')
    ? header.slice(7)
    : undefined;
  return verifyToken(key, token, now) ? token ?? null : null;
}

async function route(req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> {
  const now = Date.now();
  const path = url.pathname;
  const method = req.method ?? 'GET';

  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    });
    res.end();
    return;
  }

  if (method === 'GET' && path === '/api/exchange/health') {
    send(res, 200, {
      ok: true,
      storage: 'file',
      file: store.file,
      adminConfigured: Boolean(ADMIN_PASSWORD),
      counts: store.counts(),
    });
    return;
  }

  if (method === 'POST' && path === '/api/exchange/submissions') {
    const ip = clientIp(req);
    const now2 = now;
    if (!withinLimit(submissionAttempts, ip, now2, LIMITS.rateMax, LIMITS.rateWindowMs)) {
      send(res, 429, { error: 'Too many submissions from this connection. Try again later.' });
      return;
    }

    let body: Record<string, unknown>;
    try {
      body = await readBody(req);
    } catch (error) {
      send(res, 400, { error: error instanceof Error ? error.message : 'Bad request.' });
      return;
    }

    const input = body as unknown as SubmissionInput;
    const issues = validateSubmissionInput(input, now2);
    if (issues.length > 0) {
      send(res, 422, { error: issues[0].message, issues });
      return;
    }

    recordAttempt(submissionAttempts, ip, now2);

    const record = store.add({
      ...input,
      body: sanitise(input.body, LIMITS.body),
      name: input.name ? sanitise(input.name, LIMITS.name) : undefined,
      email: input.email ? sanitise(input.email, LIMITS.email) : undefined,
      passage: input.passage ? sanitise(input.passage, LIMITS.passage) : undefined,
      targetTitle: input.targetTitle
        ? sanitise(input.targetTitle, LIMITS.targetTitle)
        : undefined,
      website: undefined,
      startedAt: undefined,
    });

    send(res, 201, { id: record.id, status: record.status });
    return;
  }

  if (method === 'GET' && path === '/api/exchange/published') {
    const target = url.searchParams.get('target') ?? undefined;
    const items = store
      .published(target)
      .map((record) => toPublicSubmission(record))
      .filter((item): item is NonNullable<typeof item> => item !== null);
    send(res, 200, { items });
    return;
  }

  if (method === 'POST' && path === '/api/exchange/admin/login') {
    const ip = clientIp(req);
    if (!withinLimit(loginAttempts, ip, now, LIMITS.loginRateMax, LIMITS.loginWindowMs)) {
      send(res, 429, { error: 'Too many attempts. Try again later.' });
      return;
    }
    const key = adminKey();
    if (!key) {
      send(res, 503, {
        error:
          'The Exchange admin password is not configured on the server (EXCHANGE_ADMIN_PASSWORD).',
      });
      return;
    }
    let body: Record<string, unknown>;
    try {
      body = await readBody(req);
    } catch {
      send(res, 400, { error: 'Bad request.' });
      return;
    }
    recordAttempt(loginAttempts, ip, now);
    const given = typeof body.password === 'string' ? Buffer.from(body.password) : Buffer.alloc(0);
    const expected = Buffer.from(ADMIN_PASSWORD);
    const ok = given.length === expected.length && timingSafeEqual(given, expected);
    if (!ok) {
      send(res, 401, { error: 'That password is not correct.' });
      return;
    }
    send(res, 200, { token: issueToken(key, now) });
    return;
  }

  if (path.startsWith('/api/exchange/admin/')) {
    const token = requireAdmin(req, now);
    if (!token) {
      const configured = Boolean(ADMIN_PASSWORD);
      send(res, configured ? 401 : 503, {
        error: configured
          ? 'Sign in with the admin password to moderate.'
          : 'The Exchange admin password is not configured on the server (EXCHANGE_ADMIN_PASSWORD).',
      });
      return;
    }

    if (method === 'GET' && path === '/api/exchange/admin/submissions') {
      const status = url.searchParams.get('status');
      const items =
        status && isSubmissionStatus(status)
          ? store.byStatus(status)
          : store.all();
      send(res, 200, { items });
      return;
    }

    const moderationMatch = /^\/api\/exchange\/admin\/submissions\/([^/]+)$/.exec(path);
    if (method === 'POST' && moderationMatch) {
      const id = decodeURIComponent(moderationMatch[1]);
      let body: Record<string, unknown>;
      try {
        body = await readBody(req);
      } catch {
        send(res, 400, { error: 'Bad request.' });
        return;
      }
      const action = body.action;
      if (!isModerationAction(action)) {
        send(res, 400, { error: 'Unknown moderation action.' });
        return;
      }
      const existing = store.get(id);
      if (!existing) {
        send(res, 404, { error: 'No such submission.' });
        return;
      }
      /* the moderation state machine is enforced here, not trusted from the
         browser: approve and publish are two separate steps, and a rejected
         piece can only come back through approve */
      if (!canModerate(existing.status, action)) {
        send(res, 409, {
          error: `This submission is ${existing.status}; it cannot be ${action}ed right now.`,
        });
        return;
      }
      if (action === 'publish' && existing.consent !== true) {
        send(res, 400, { error: 'The writer did not consent to publication.' });
        return;
      }
      if (action === 'publish' && existing.kind === 'correspondence') {
        send(res, 400, { error: 'Correspondence is never published.' });
        return;
      }
      const updated = store.replace(applyModeration(existing, action, now));
      send(res, 200, { item: updated });
      return;
    }

    send(res, 404, { error: 'Not found.' });
    return;
  }

  send(res, 404, { error: 'Not found.' });
}

function isSubmissionStatus(value: string): value is SubmissionStatus {
  return value === 'pending' || value === 'approved' || value === 'rejected' || value === 'published';
}

export function createExchangeServer() {
  return createServer((req, res) => {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    route(req, res, url).catch((error: unknown) => {
      if (!res.headersSent) {
        send(res, 500, { error: error instanceof Error ? error.message : 'Server error.' });
      } else {
        res.end();
      }
    });
  });
}

const isMain =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  const server = createExchangeServer();
  server.listen(PORT, HOST, () => {
    console.log(`[exchange] listening on http://${HOST}:${PORT}/api/exchange`);
    console.log(`[exchange] storage: ${store.file}`);
    console.log(
      ADMIN_PASSWORD
        ? '[exchange] admin password: configured'
        : '[exchange] admin password: NOT CONFIGURED — set EXCHANGE_ADMIN_PASSWORD to moderate',
    );
  });
  server.on('error', (error) => {
    console.error('[exchange] failed to start:', error.message);
    process.exitCode = 1;
  });
}
