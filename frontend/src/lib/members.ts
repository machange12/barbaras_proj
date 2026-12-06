/* ---------------------------------------------------------------------------
   The members' latch for the Members' Library (`/members-library`).

   The site is static: every member-only piece ships in the bundle, so this is
   a latch on the door rather than security — it keeps the library out of
   ordinary reading until the passphrase is given, which is what "members
   only" can mean without a server. The passphrase is read from the build
   environment (`VITE_MEMBER_PASSPHRASE`); unlocking lasts for the tab's
   session and nothing more. With no passphrase configured the gate fails
   closed.
   --------------------------------------------------------------------------- */

const STORAGE_KEY = 'barbie:members';

/** Set when sessionStorage is unavailable, so a previously unlocked tab still works. */
let memoryUnlocked = false;

/**
 * The passphrase baked into this build, or `''` when none was configured.
 * Read on each call so a test (or a future reload path) never sees a stale
 * module-level snapshot.
 */
function configuredPassphrase(): string {
  const value = import.meta.env.VITE_MEMBER_PASSPHRASE;
  return typeof value === 'string' ? value : '';
}

/** True when this build has a members' passphrase at all. */
export function isMemberPassphraseConfigured(): boolean {
  return configuredPassphrase().length > 0;
}

function storage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** True once the passphrase has been accepted in this tab. */
export function isMemberUnlocked(): boolean {
  if (memoryUnlocked) return true;
  try {
    return storage()?.getItem(STORAGE_KEY) === 'unlocked';
  } catch {
    return false;
  }
}

/** Accept or reject a passphrase; a match unlocks the library for this tab. */
export function unlockMember(passphrase: string): boolean {
  if (!matchesPassphrase(passphrase)) return false;
  memoryUnlocked = true;
  try {
    storage()?.setItem(STORAGE_KEY, 'unlocked');
  } catch {
    /* storage unavailable — the in-memory latch above still holds */
  }
  return true;
}

/** Close the library again (the gate's own control). */
export function lockMember(): void {
  memoryUnlocked = false;
  try {
    storage()?.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable — nothing to clear */
  }
}

/** Length-independent comparison, so a wrong guess leaks nothing extra. */
function matchesPassphrase(value: string): boolean {
  const expected = configuredPassphrase();
  if (expected === '') return false;
  const given = value.trim();
  let diff = given.length ^ expected.length;
  const limit = Math.max(given.length, expected.length);
  for (let i = 0; i < limit; i += 1) {
    diff |= (given.charCodeAt(i) || 0) ^ (expected.charCodeAt(i) || 0);
  }
  return diff === 0;
}
