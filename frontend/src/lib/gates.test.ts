import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isOwnerPassphraseConfigured,
  isOwnerUnlocked,
  lockOwner,
  unlockOwner,
} from './owner';
import {
  isMemberPassphraseConfigured,
  isMemberUnlocked,
  lockMember,
  unlockMember,
} from './members';

/**
 * The gates fail closed when the build has no passphrase, and open only for
 * an exact match when one was configured at build time. No credential is
 * hardcoded in the source — the env stubs below are test fixtures only.
 */

afterEach(() => {
  vi.unstubAllEnvs();
  lockOwner();
  lockMember();
});

describe('owner gate passphrase', () => {
  it('fails closed when VITE_OWNER_PASSPHRASE is unset', () => {
    vi.stubEnv('VITE_OWNER_PASSPHRASE', '');
    expect(isOwnerPassphraseConfigured()).toBe(false);
    expect(unlockOwner('')).toBe(false);
    expect(unlockOwner('anything')).toBe(false);
    expect(isOwnerUnlocked()).toBe(false);
  });

  it('fails closed when the env var is missing entirely', () => {
    vi.stubEnv('VITE_OWNER_PASSPHRASE', undefined as unknown as string);
    expect(isOwnerPassphraseConfigured()).toBe(false);
    expect(unlockOwner('anything')).toBe(false);
  });

  it('unlocks only for the configured phrase, for this tab', () => {
    vi.stubEnv('VITE_OWNER_PASSPHRASE', 'test-owner-phrase');
    expect(isOwnerPassphraseConfigured()).toBe(true);
    expect(unlockOwner('wrong')).toBe(false);
    expect(isOwnerUnlocked()).toBe(false);
    expect(unlockOwner('test-owner-phrase')).toBe(true);
    expect(isOwnerUnlocked()).toBe(true);
    lockOwner();
    expect(isOwnerUnlocked()).toBe(false);
  });
});

describe('members gate passphrase', () => {
  it('fails closed when VITE_MEMBER_PASSPHRASE is unset', () => {
    vi.stubEnv('VITE_MEMBER_PASSPHRASE', '');
    expect(isMemberPassphraseConfigured()).toBe(false);
    expect(unlockMember('')).toBe(false);
    expect(unlockMember('members')).toBe(false);
    expect(isMemberUnlocked()).toBe(false);
  });

  it('unlocks only for the configured phrase, for this tab', () => {
    vi.stubEnv('VITE_MEMBER_PASSPHRASE', 'test-member-phrase');
    expect(isMemberPassphraseConfigured()).toBe(true);
    expect(unlockMember('wrong')).toBe(false);
    expect(unlockMember('test-member-phrase')).toBe(true);
    expect(isMemberUnlocked()).toBe(true);
    lockMember();
    expect(isMemberUnlocked()).toBe(false);
  });
});
