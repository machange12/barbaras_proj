import { RESERVED_EXCHANGE_SLUGS, getRoom, rooms } from './rooms';
import type { ArchiveItem, Concept, RelatedRef } from './types';

/* ---------------------------------------------------------------------------
   Content validation.

   The archive is hand-authored TypeScript, so nothing enforces the invariants
   the reading experience depends on: unique ids, unique slugs per room,
   parseable dates, a known room, a title to render — and, above all, that
   every `related[]` / `connections` link resolves to something that exists.
   This module checks them and is called from two places:

   * `reportContentIssues` — dev-only, at load time from `content/index.ts`,
     so a mistake shows up in the console the moment the app starts;
   * the test suite, which runs the same checks against good and bad fixtures.

   Nothing here invents or rejects content on the basis of style — only of
   structure. A dangling link is an error: Intellectual Genealogy, The Red
   Thread, the Index and the reading view's connections block all render from
   the same relationship data, so one broken ref would show as a dead end in
   all four.
   --------------------------------------------------------------------------- */

export type ContentIssue = {
  severity: 'error' | 'warning';
  /** `room/slug`, `concept/<slug>` or `item #n` of the offending record */
  ref: string;
  message: string;
};

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const REF_KINDS = new Set(['item', 'concept']);
const ITEM_TYPES = new Set([
  'essay',
  'note',
  'creative',
  'book',
  'collection',
  'work-in-progress',
  'question',
  'reader-response',
]);

/** Re-exported from the registry so tests and callers have one home for it. */
export { RESERVED_EXCHANGE_SLUGS } from './rooms';

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string');
}

/** Every id that exists: items first, then concepts. */
export function buildKnownIds(
  items: readonly ArchiveItem[],
  concepts: readonly Concept[] = [],
): Set<string> {
  return new Set<string>([...items.map((item) => item.id), ...concepts.map((c) => c.id)]);
}

/**
 * One shared ref check, used by `related[]` and `connections`. Pushes into
 * `issues` and returns true when the ref resolved cleanly.
 */
function checkRef(
  raw: unknown,
  index: number,
  label: string,
  ownerRef: string,
  ownerId: string | undefined,
  known: Set<string>,
  seen: Set<string>,
  issues: ContentIssue[],
): void {
  const at = `${label}[${index}]`;
  if (!raw || typeof raw !== 'object') {
    issues.push({
      severity: 'error',
      ref: ownerRef,
      message: `${at} must be an object with kind and id`,
    });
    return;
  }
  const ref = raw as RelatedRef;
  if (!REF_KINDS.has(ref.kind)) {
    issues.push({
      severity: 'error',
      ref: ownerRef,
      message: `${at} has unknown kind "${text(ref.kind)}" (expected item or concept)`,
    });
    return;
  }
  const id = text(ref.id).trim();
  if (!id) {
    issues.push({ severity: 'error', ref: ownerRef, message: `${at} is missing an id` });
    return;
  }
  if (!known.has(id)) {
    issues.push({
      severity: 'error',
      ref: ownerRef,
      message: `${at} points at "${id}", which is not in the archive`,
    });
    return;
  }
  if (ownerId && id === ownerId) {
    issues.push({ severity: 'warning', ref: ownerRef, message: `${at} points at itself` });
    return;
  }
  const key = `${ref.kind}:${id}`;
  if (seen.has(key)) {
    issues.push({ severity: 'warning', ref: ownerRef, message: `duplicate ${at}` });
    return;
  }
  seen.add(key);
}

function checkRefList(
  refs: unknown,
  kindLabel: 'related' | 'connections',
  ownerRef: string,
  ownerId: string | undefined,
  known: Set<string>,
  issues: ContentIssue[],
): void {
  if (!Array.isArray(refs)) {
    issues.push({
      severity: 'error',
      ref: ownerRef,
      message: `${kindLabel} must be an array`,
    });
    return;
  }
  const seen = new Set<string>();
  refs.forEach((raw, index) => {
    checkRef(raw, index, kindLabel, ownerRef, ownerId, known, seen, issues);
  });
}

/**
 * Marginalia: every note needs an anchor and a text, and the anchor must
 * actually occur in the body — the reading view can only hang a note on a
 * phrase the piece really contains.
 */
function checkMarginalia(
  marginalia: unknown,
  body: string,
  ownerRef: string,
  issues: ContentIssue[],
): void {
  if (marginalia === undefined) return;

  if (!Array.isArray(marginalia)) {
    issues.push({
      severity: 'error',
      ref: ownerRef,
      message: 'marginalia must be an array',
    });
    return;
  }

  const seenAnchors = new Set<string>();
  marginalia.forEach((raw, index) => {
    const at = `marginalia[${index}]`;
    if (!raw || typeof raw !== 'object') {
      issues.push({
        severity: 'error',
        ref: ownerRef,
        message: `${at} must be an object with anchor and note`,
      });
      return;
    }

    const anchor = text((raw as { anchor?: unknown }).anchor).trim();
    const note = text((raw as { note?: unknown }).note).trim();

    if (!anchor) {
      issues.push({ severity: 'error', ref: ownerRef, message: `${at} is missing an anchor` });
    }
    if (!note) {
      issues.push({ severity: 'error', ref: ownerRef, message: `${at} is missing note text` });
    }
    if (!anchor) return;

    if (seenAnchors.has(anchor)) {
      issues.push({
        severity: 'warning',
        ref: ownerRef,
        message: `${at} repeats the anchor "${anchor}"`,
      });
      return;
    }
    seenAnchors.add(anchor);

    const occurrences = body.split(anchor).length - 1;
    if (occurrences === 0) {
      issues.push({
        severity: 'error',
        ref: ownerRef,
        message: `${at} anchors on "${anchor}", which does not appear in the body`,
      });
    } else if (occurrences > 1) {
      issues.push({
        severity: 'warning',
        ref: ownerRef,
        message: `${at} anchors on "${anchor}", which appears ${occurrences} times — the note shows on each`,
      });
    }
  });
}

export function validateItems(
  items: readonly ArchiveItem[],
  concepts: readonly Concept[] = [],
): ContentIssue[] {
  const issues: ContentIssue[] = [];
  const known = buildKnownIds(items, concepts);
  const seenIds = new Set<string>();
  const seenSlugInRoom = new Set<string>();
  const slugRooms = new Map<string, string>();
  let featuredCount = 0;

  items.forEach((item, index) => {
    const fallbackRef = `item #${index + 1}`;
    const id = text(item?.id).trim();
    const slug = text(item?.slug).trim();
    const room = getRoom(text(item?.room));
    const ref = id || slug ? `${item?.room ?? '?'}/${slug || id}` : fallbackRef;

    if (!id) {
      issues.push({ severity: 'error', ref: fallbackRef, message: 'missing id' });
    } else {
      if (!ID_PATTERN.test(id)) {
        issues.push({
          severity: 'error',
          ref,
          message: 'id must be lower-case words joined by hyphens',
        });
      }
      if (seenIds.has(id)) {
        issues.push({ severity: 'error', ref, message: `duplicate id "${id}"` });
      }
      seenIds.add(id);
    }

    if (!slug) {
      issues.push({ severity: 'error', ref: fallbackRef, message: 'missing slug' });
    } else if (!ID_PATTERN.test(slug)) {
      issues.push({
        severity: 'error',
        ref,
        message: 'slug must be lower-case words joined by hyphens',
      });
    }

    if (!text(item?.title).trim()) {
      issues.push({ severity: 'error', ref, message: 'missing title' });
    }

    if (!room) {
      issues.push({ severity: 'error', ref, message: `unknown room "${text(item?.room)}"` });
    }

    if (!ITEM_TYPES.has(item?.type)) {
      issues.push({ severity: 'error', ref, message: `unknown type "${text(item?.type)}"` });
    }

    if (item?.status !== 'draft' && item?.status !== 'published') {
      issues.push({
        severity: 'error',
        ref,
        message: `status must be "draft" or "published" (got "${text(item?.status)}")`,
      });
    }

    if (room && item?.type && !room.contentTypes.includes(item.type)) {
      issues.push({
        severity: 'error',
        ref,
        message: `type "${item.type}" does not belong in ${room.title}`,
      });
    }

    if (
      slug &&
      room?.id === 'exchange' &&
      (RESERVED_EXCHANGE_SLUGS as readonly string[]).includes(slug)
    ) {
      issues.push({
        severity: 'error',
        ref,
        message: `"${slug}" is a reserved sub-path of ${room.title}`,
      });
    }

    if (!text(item?.date).trim() || Number.isNaN(Date.parse(text(item?.date)))) {
      issues.push({ severity: 'error', ref, message: 'date must be a parseable date string' });
    }
    if (item?.updated && Number.isNaN(Date.parse(item.updated))) {
      issues.push({ severity: 'error', ref, message: 'updated must be a parseable date string' });
    }

    if (slug && room) {
      const key = `${room.id}/${slug}`;
      if (seenSlugInRoom.has(key)) {
        issues.push({ severity: 'error', ref, message: 'duplicate slug in the same room' });
      }
      seenSlugInRoom.add(key);

      const owner = slugRooms.get(slug);
      if (owner === undefined) slugRooms.set(slug, room.id);
      else if (owner !== room.id) {
        issues.push({
          severity: 'warning',
          ref,
          message: `slug already used in room "${owner}"`,
        });
      }
    }

    if (!isStringArray(item?.categories)) {
      issues.push({ severity: 'error', ref, message: 'categories must be an array of strings' });
    }
    if (!isStringArray(item?.tags)) {
      issues.push({ severity: 'error', ref, message: 'tags must be an array of strings' });
    }

    checkRefList(item?.related, 'related', ref, item?.id, known, issues);

    if (item?.featured) featuredCount += 1;

    if (!text(item?.body).trim()) {
      issues.push({
        severity: 'warning',
        ref,
        message: 'empty body — the reading view shows a placeholder',
      });
    }

    checkMarginalia(item?.marginalia, text(item?.body), ref, issues);
  });

  if (featuredCount > 1) {
    issues.push({
      severity: 'warning',
      ref: 'archive',
      message: `${featuredCount} featured entries — only the most recent is chosen`,
    });
  }

  return issues;
}

export function validateConcepts(
  concepts: readonly Concept[],
  items: readonly ArchiveItem[] = [],
): ContentIssue[] {
  const issues: ContentIssue[] = [];
  const known = buildKnownIds(items, concepts);
  const seenIds = new Set<string>();
  const seenSlugs = new Set<string>();

  concepts.forEach((concept, index) => {
    const fallbackRef = `concept #${index + 1}`;
    const id = text(concept?.id).trim();
    const slug = text(concept?.slug).trim();
    const ref = id || slug ? `concept/${slug || id}` : fallbackRef;

    if (!id) {
      issues.push({ severity: 'error', ref: fallbackRef, message: 'missing id' });
    } else {
      if (!ID_PATTERN.test(id)) {
        issues.push({
          severity: 'error',
          ref,
          message: 'id must be lower-case words joined by hyphens',
        });
      }
      if (seenIds.has(id)) {
        issues.push({ severity: 'error', ref, message: `duplicate concept id "${id}"` });
      }
      seenIds.add(id);
    }

    if (!text(concept?.name).trim()) {
      issues.push({ severity: 'error', ref, message: 'missing name' });
    }

    if (!slug) {
      issues.push({ severity: 'error', ref: fallbackRef, message: 'missing slug' });
    } else if (!ID_PATTERN.test(slug)) {
      issues.push({
        severity: 'error',
        ref,
        message: 'slug must be lower-case words joined by hyphens',
      });
    } else if (seenSlugs.has(slug)) {
      issues.push({ severity: 'error', ref, message: `duplicate concept slug "${slug}"` });
    } else {
      seenSlugs.add(slug);
    }

    if (!text(concept?.description).trim()) {
      issues.push({ severity: 'warning', ref, message: 'empty description' });
    }

    checkRefList(concept?.connections, 'connections', ref, concept?.id, known, issues);
  });

  return issues;
}

/** Everything, in one pass — the dev report and the test suite both use this. */
export function validateContent(
  items: readonly ArchiveItem[],
  concepts: readonly Concept[] = [],
): ContentIssue[] {
  return [...validateItems(items, concepts), ...validateConcepts(concepts, items)];
}

export function formatIssues(issues: readonly ContentIssue[]): string {
  return issues
    .map((issue) => `  [${issue.severity}] ${issue.ref}: ${issue.message}`)
    .join('\n');
}

/** Dev-time console report. Returns the issues so callers can act on them. */
export function reportContentIssues(
  items: readonly ArchiveItem[],
  concepts: readonly Concept[] = [],
): ContentIssue[] {
  const issues = validateContent(items, concepts);
  if (issues.length > 0) {
    console.warn(`[content] ${issues.length} issue(s) found:\n${formatIssues(issues)}`);
  }
  return issues;
}

/** Kept so the registry is referenced from validation's public surface. */
export const roomCount = rooms.length;
