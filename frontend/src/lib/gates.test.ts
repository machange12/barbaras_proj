import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getOwnerView,
  isAuthorView,
  isOwnerLoginConfigured,
  isOwnerPassphraseConfigured,
  isOwnerUnlocked,
  lockOwner,
  loginOwner,
  setOwnerView,
  subscribeOwner,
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

describe('owner email + password login', () => {
  it('fails closed when email or password is unset', () => {
    vi.stubEnv('VITE_OWNER_EMAIL', '');
    vi.stubEnv('VITE_OWNER_PASSWORD', '');
    expect(isOwnerLoginConfigured()).toBe(false);
    expect(loginOwner('', '')).toBe(false);
    expect(loginOwner('owner@example.com', 'secret')).toBe(false);
    expect(isOwnerUnlocked()).toBe(false);
  });

  it('requires both email and password to match', () => {
    vi.stubEnv('VITE_OWNER_EMAIL', 'owner@example.com');
    vi.stubEnv('VITE_OWNER_PASSWORD', 'correct-horse');
    expect(isOwnerLoginConfigured()).toBe(true);
    expect(loginOwner('owner@example.com', 'wrong')).toBe(false);
    expect(loginOwner('other@example.com', 'correct-horse')).toBe(false);
    expect(isOwnerUnlocked()).toBe(false);
    expect(loginOwner('owner@example.com', 'correct-horse')).toBe(true);
    expect(isOwnerUnlocked()).toBe(true);
  });

  it('trims the email but not the password', () => {
    vi.stubEnv('VITE_OWNER_EMAIL', ' owner@example.com ');
    vi.stubEnv('VITE_OWNER_PASSWORD', ' spaced-pass ');
    expect(loginOwner('owner@example.com', ' spaced-pass ')).toBe(true);
    lockOwner();
    expect(loginOwner('owner@example.com', 'spaced-pass')).toBe(false);
  });

  it('notifies subscribers on unlock and lock', () => {
    vi.stubEnv('VITE_OWNER_EMAIL', 'owner@example.com');
    vi.stubEnv('VITE_OWNER_PASSWORD', 'secret');
    const seen: string[] = [];
    const off = subscribeOwner(() => seen.push('change'));
    expect(loginOwner('owner@example.com', 'secret')).toBe(true);
    lockOwner();
    off();
    expect(seen).toEqual(['change', 'change']);
  });
});

describe('owner Reader / Author view', () => {
  it('stays in Reader when locked, even if a view is set', () => {
    vi.stubEnv('VITE_OWNER_EMAIL', 'owner@example.com');
    vi.stubEnv('VITE_OWNER_PASSWORD', 'secret');
    lockOwner();
    setOwnerView('author');
    expect(getOwnerView()).toBe('reader');
    expect(isAuthorView()).toBe(false);
  });

  it('switches views only while unlocked, and lock resets to reader', () => {
    vi.stubEnv('VITE_OWNER_EMAIL', 'owner@example.com');
    vi.stubEnv('VITE_OWNER_PASSWORD', 'secret');
    expect(loginOwner('owner@example.com', 'secret')).toBe(true);
    expect(getOwnerView()).toBe('reader');
    setOwnerView('author');
    expect(getOwnerView()).toBe('author');
    expect(isAuthorView()).toBe(true);
    setOwnerView('reader');
    expect(isAuthorView()).toBe(false);
    setOwnerView('author');
    lockOwner();
    expect(getOwnerView()).toBe('reader');
    expect(isAuthorView()).toBe(false);
  });

  it('notifies subscribers when the view flips', () => {
    vi.stubEnv('VITE_OWNER_EMAIL', 'owner@example.com');
    vi.stubEnv('VITE_OWNER_PASSWORD', 'secret');
    loginOwner('owner@example.com', 'secret');
    let count = 0;
    const off = subscribeOwner(() => {
      count += 1;
    });
    setOwnerView('author');
    setOwnerView('author'); // no-op: same view
    off();
    expect(count).toBe(1);
    lockOwner();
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
