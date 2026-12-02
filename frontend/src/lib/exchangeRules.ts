/**
 * The Exchange — submission rules.
 *
 * One module, used on both sides of the wire: the browser runs
 * `validateSubmissionInput` before it sends anything, and the server runs it
 * again as the authority (`scripts/exchange-server.ts`), because client-side
 * validation is a courtesy, never a control.
 *
 * Nothing here touches storage, the network or the DOM, so it is plain to
 * test and safe to bundle.
 */

export const SUBMISSION_KINDS = [
  'response',
  'interpretation',
  'counterargument',
  'passage',
  'question-response',
  'correspondence',
] as const;

export type SubmissionKind = (typeof SUBMISSION_KINDS)[number];

export const SUBMISSION_STATUSES = ['pending', 'approved', 'rejected', 'published'] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export const MODERATION_ACTIONS = ['approve', 'reject', 'publish', 'unpublish'] as const;
export type ModerationAction = (typeof MODERATION_ACTIONS)[number];

export const LIMITS = {
  body: 4000,
  name: 80,
  email: 200,
  passage: 600,
  targetTitle: 200,
  /** a submission must sit in the form for at least this long */
  minSeconds: 3,
  /** submissions per IP per window */
  rateMax: 5,
  rateWindowMs: 10 * 60 * 1000,
  /** admin login attempts per IP per window */
  loginRateMax: 10,
  loginWindowMs: 15 * 60 * 1000,
} as const;

/** What the reader sends. */
export type SubmissionInput = {
  kind: SubmissionKind;
  body: string;
  name?: string;
  email?: string;
  /** explicit consent for the submission to be published at all */
  consent: boolean;
  /** explicit consent for the display name to be published with it */
  nameConsent?: boolean;
  /** the piece, question or concept being answered (not required for correspondence) */
  targetId?: string;
  targetRoom?: string;
  targetSlug?: string;
  targetTitle?: string;
  /** the passage being responded to, when the response is to a passage */
  passage?: string;
  /** honeypot — must be left empty */
  website?: string;
  /** when the form was mounted, for the minimum-time check */
  startedAt?: number;
};

/** What the server stores. */
export type SubmissionRecord = SubmissionInput & {
  id: string;
  status: SubmissionStatus;
  createdAt: string;
  updatedAt: string;
};

/** What the public may ever see. No correspondence, ever. */
export type PublicSubmission = {
  id: string;
  kind: SubmissionKind;
  body: string;
  /** present only when the writer explicitly consented to publish it */
  displayName?: string;
  date: string;
  targetId?: string;
  targetSlug?: string;
  targetRoom?: string;
  passage?: string;
};

export type RuleIssue = { field: string; message: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/* control characters except tab and newline, written as escapes so the
   source file stays plain ASCII */
/* oxlint-disable-next-line no-control-regex -- stripping control characters is the point */
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const TAGS = /<[^>]*>/g;
const BLANK_LINES = /\n{3,}/g;

export function isSubmissionKind(value: unknown): value is SubmissionKind {
  return typeof value === 'string' && (SUBMISSION_KINDS as readonly string[]).includes(value);
}

export function isModerationAction(value: unknown): value is ModerationAction {
  return typeof value === 'string' && (MODERATION_ACTIONS as readonly string[]).includes(value);
}

/**
 * Strip markup and control characters, normalise line endings, collapse runs
 * of blank lines and clamp to `max` characters. Applied to every free-text
 * field before it is stored or rendered.
 */
export function sanitise(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\r\n?/g, '\n')
    .replace(TAGS, '')
    .replace(CONTROL_CHARS, '')
    .replace(BLANK_LINES, '\n\n')
    .trim()
    .slice(0, max);
}

/** Honeypot field: any content at all means a bot filled it in. */
export function honeypotTriggered(input: Partial<SubmissionInput>): boolean {
  return typeof input.website === 'string' && input.website.trim() !== '';
}

/** Minimum time in the form — a human cannot fill it in this fast. */
export function tooFast(input: Partial<SubmissionInput>, now: number): boolean {
  if (typeof input.startedAt !== 'number' || !Number.isFinite(input.startedAt)) {
    return false;
  }
  return now - input.startedAt < LIMITS.minSeconds * 1000;
}

/** Sliding-window rate limit over timestamps (ms) of recent attempts. */
export function rateLimitAllows(
  now: number,
  recent: readonly number[],
  max: number = LIMITS.rateMax,
  windowMs: number = LIMITS.rateWindowMs,
): boolean {
  const windowStart = now - windowMs;
  return recent.filter((at) => at >= windowStart).length < max;
}

/**
 * Structural validation of one submission. Runs on the client for a friendly
 * error list and again on the server, which is the only one that counts.
 */
export function validateSubmissionInput(
  input: Partial<SubmissionInput>,
  now: number = Date.now(),
): RuleIssue[] {
  const issues: RuleIssue[] = [];

  if (!isSubmissionKind(input.kind)) {
    issues.push({ field: 'kind', message: 'Choose what kind of contribution this is.' });
  }

  if (honeypotTriggered(input)) {
    issues.push({ field: 'website', message: 'This submission could not be accepted.' });
  }

  if (tooFast(input, now)) {
    issues.push({
      field: 'startedAt',
      message: `Please take a moment before sending — at least ${LIMITS.minSeconds} seconds.`,
    });
  }

  const body = sanitise(input.body, LIMITS.body);
  if (!body) {
    issues.push({ field: 'body', message: 'Write something before sending.' });
  } else if (sanitise(input.body, Number.MAX_SAFE_INTEGER).length > LIMITS.body) {
    issues.push({ field: 'body', message: `Keep it under ${LIMITS.body} characters.` });
  }

  const name = sanitise(input.name, LIMITS.name);
  if (input.name !== undefined && input.name !== '' && !name) {
    issues.push({ field: 'name', message: 'That name could not be read.' });
  }

  const email = sanitise(input.email, LIMITS.email);
  if (email && !EMAIL_PATTERN.test(email)) {
    issues.push({ field: 'email', message: 'That email address is not complete.' });
  }

  if (input.consent !== true) {
    issues.push({
      field: 'consent',
      message: 'Consent is required. Nothing is published without it.',
    });
  }

  const passage = sanitise(input.passage, LIMITS.passage);
  if (input.kind === 'passage' && !passage) {
    issues.push({ field: 'passage', message: 'Quote the passage you are responding to.' });
  }

  if (input.kind !== 'correspondence') {
    if (!input.targetId) {
      issues.push({ field: 'targetId', message: 'This response has nothing to attach to.' });
    }
    if (!input.targetRoom || !SLUG_PATTERN.test(input.targetRoom)) {
      issues.push({ field: 'targetRoom', message: 'Unknown room for this response.' });
    }
    if (!input.targetSlug || !SLUG_PATTERN.test(input.targetSlug)) {
      issues.push({ field: 'targetSlug', message: 'Unknown piece for this response.' });
    }
  }

  return issues;
}

/** True when a record may be shown to a reader. Correspondence never qualifies. */
export function isPubliclyVisible(record: SubmissionRecord): boolean {
  return (
    record.status === 'published' &&
    record.kind !== 'correspondence' &&
    record.consent === true
  );
}

/** The public projection — strips identity unless the writer consented to it. */
export function toPublicSubmission(record: SubmissionRecord): PublicSubmission | null {
  if (!isPubliclyVisible(record)) return null;

  const publicView: PublicSubmission = {
    id: record.id,
    kind: record.kind,
    body: sanitise(record.body, LIMITS.body),
    date: record.createdAt,
  };
  if (record.targetId) publicView.targetId = record.targetId;
  if (record.targetSlug) publicView.targetSlug = record.targetSlug;
  if (record.targetRoom) publicView.targetRoom = record.targetRoom;
  const passage = sanitise(record.passage, LIMITS.passage);
  if (passage) publicView.passage = passage;
  if (record.nameConsent === true) {
    const displayName = sanitise(record.name, LIMITS.name);
    if (displayName) publicView.displayName = displayName;
  }
  return publicView;
}

/** Which moderation moves are legal from a given status. */
export function allowedActions(status: SubmissionStatus): ModerationAction[] {
  switch (status) {
    case 'pending':
      return ['approve', 'reject'];
    case 'approved':
      return ['reject', 'publish'];
    case 'published':
      return ['unpublish', 'reject'];
    case 'rejected':
      return ['approve'];
    default:
      return [];
  }
}

export function canModerate(status: SubmissionStatus, action: ModerationAction): boolean {
  return allowedActions(status).includes(action);
}

/** Apply a moderation move. Publishing requires consent, checked by the caller. */
export function applyModeration(
  record: SubmissionRecord,
  action: ModerationAction,
  now: number = Date.now(),
): SubmissionRecord {
  const status: SubmissionStatus =
    action === 'approve'
      ? 'approved'
      : action === 'reject'
        ? 'rejected'
        : action === 'publish'
          ? 'published'
          : 'approved';

  return {
    ...record,
    status,
    updatedAt: new Date(now).toISOString(),
  };
}
