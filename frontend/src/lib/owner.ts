/* ---------------------------------------------------------------------------
   The owner gate for the private archive (`/unfinished`) and the author's
   private view switch.

   The site is static: every draft ships in the bundle, so this is a latch on
   the door rather than security — it keeps the archive out of ordinary
   navigation and out of casual deep links, which is what "owner-only" can
   mean without a server.

   Two ways in, both fail closed when unset at build time:
   - Email + password (`VITE_OWNER_EMAIL` / `VITE_OWNER_PASSWORD`) — the
     owner's private login.
   - Passphrase (`VITE_OWNER_PASSPHRASE`) — the existing gate phrase.

   Unlocking lasts for the tab's session. Once unlocked, the owner may switch
   between Reader's View and Author's View without leaving the site; both
   views keep the same design, rooms and navigation.
   --------------------------------------------------------------------------- */

const STORAGE_KEY = 'barbie:owner';
const VIEW_KEY = 'barbie:owner-view';

export type OwnerView = 'reader' | 'author';

/** Set when sessionStorage is unavailable, so a previously unlocked tab still works. */
let memoryUnlocked = false;
let memoryView: OwnerView = 'reader';

/* Subscribers (chrome, document flag) re-render when the latch or view flips. */
const listeners = new Set<() => void>();

/** Subscribe to owner unlock/view changes; returns an unsubscribe function. */
export function subscribeOwner(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyOwner(): void {
  for (const listener of listeners) listener();
}

function envString(name: string): string {
  const value = (import.meta.env as Record<string, unknown>)[name];
  return typeof value === 'string' ? value : '';
}

/**
 * The passphrase baked into this build, or `''` when none was configured.
 * Read on each call so a test (or a future reload path) never sees a stale
 * module-level snapshot.
 */
function configuredPassphrase(): string {
  return envString('VITE_OWNER_PASSPHRASE');
}

function configuredEmail(): string {
  return envString('VITE_OWNER_EMAIL');
}

function configuredPassword(): string {
  return envString('VITE_OWNER_PASSWORD');
}

/** True when this build has an owner passphrase at all. */
export function isOwnerPassphraseConfigured(): boolean {
  return configuredPassphrase().length > 0;
}

/** True when this build has the owner's email + password. */
export function isOwnerLoginConfigured(): boolean {
  return configuredEmail().length > 0 && configuredPassword().length > 0;
}

/** True when any owner credential exists in this build. */
export function isOwnerCredentialConfigured(): boolean {
  return isOwnerLoginConfigured() || isOwnerPassphraseConfigured();
}

function storage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** True once an owner credential has been accepted in this tab. */
export function isOwnerUnlocked(): boolean {
  if (memoryUnlocked) return true;
  try {
    return storage()?.getItem(STORAGE_KEY) === 'unlocked';
  } catch {
    return false;
  }
}

function markUnlocked(): void {
  memoryUnlocked = true;
  try {
    storage()?.setItem(STORAGE_KEY, 'unlocked');
  } catch {
    /* storage unavailable — the in-memory latch above still holds */
  }
  notifyOwner();
}

/** Accept or reject a passphrase; a match unlocks the archive for this tab. */
export function unlockOwner(passphrase: string): boolean {
  if (!matchesPassphrase(passphrase)) return false;
  markUnlocked();
  return true;
}

/**
 * Private owner login: email + password, both required and both compared
 * against the build-time values. Wrong either way → false, nothing stored.
 */
export function loginOwner(email: string, password: string): boolean {
  if (!isOwnerLoginConfigured()) return false;
  const okEmail = constantTimeEquals(email.trim(), configuredEmail().trim());
  const okPassword = constantTimeEquals(password, configuredPassword());
  if (!okEmail || !okPassword) return false;
  markUnlocked();
  return true;
}

/** Close the archive again (the gate's own control) and return to Reader's View. */
export function lockOwner(): void {
  const wasOpen = memoryUnlocked || isOwnerUnlocked();
  memoryUnlocked = false;
  memoryView = 'reader';
  try {
    storage()?.removeItem(STORAGE_KEY);
    storage()?.removeItem(VIEW_KEY);
  } catch {
    /* storage unavailable — nothing to clear */
  }
  if (wasOpen) notifyOwner();
}

/** Which view the unlocked owner is using. Readers always start as `reader`. */
export function getOwnerView(): OwnerView {
  if (!isOwnerUnlocked()) return 'reader';
  try {
    const stored = storage()?.getItem(VIEW_KEY);
    if (stored === 'author') return 'author';
    if (stored === 'reader') return 'reader';
  } catch {
    /* fall through to memory */
  }
  return memoryView === 'author' ? 'author' : 'reader';
}

/** Switch between Reader's View and Author's View (owner only). */
export function setOwnerView(view: OwnerView): void {
  if (!isOwnerUnlocked()) return;
  const next: OwnerView = view === 'author' ? 'author' : 'reader';
  if (getOwnerView() === next) return;
  memoryView = next;
  try {
    storage()?.setItem(VIEW_KEY, memoryView);
  } catch {
    /* in-memory view still holds for this tab */
  }
  notifyOwner();
}

export function isAuthorView(): boolean {
  return getOwnerView() === 'author';
}

/** Length-independent comparison, so a wrong guess leaks nothing extra. */
function matchesPassphrase(value: string): boolean {
  const expected = configuredPassphrase();
  if (expected === '') return false;
  return constantTimeEquals(value.trim(), expected);
}

function constantTimeEquals(given: string, expected: string): boolean {
  if (expected === '') return false;
  let diff = given.length ^ expected.length;
  const limit = Math.max(given.length, expected.length);
  for (let i = 0; i < limit; i += 1) {
    diff |= (given.charCodeAt(i) || 0) ^ (expected.charCodeAt(i) || 0);
  }
  return diff === 0;
}
