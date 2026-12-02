import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/* Preferences are module-level singletons: every test re-imports a fresh
   module so storage state, the resolved-storage cache and the snapshot all
   start clean. */

async function freshPrefs() {
  vi.resetModules();
  return await import('./prefs');
}

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('safe storage', () => {
  it('resolves localStorage when it works', async () => {
    const prefs = await freshPrefs();
    expect(prefs.getStorage()).toBe(localStorage);
  });

  it('falls back to an in-memory shim when localStorage is blocked', async () => {
    vi.stubGlobal('localStorage', {
      getItem() {
        throw new Error('blocked');
      },
      setItem() {
        throw new Error('blocked');
      },
      removeItem() {
        throw new Error('blocked');
      },
    });
    const prefs = await freshPrefs();

    expect(prefs.getStorage()).toBeNull();
    expect(prefs.readStored('barbie:sound', 'off')).toBe('off');
    expect(() => prefs.writeStored('barbie:sound', 'on')).not.toThrow();
    expect(prefs.readStored('barbie:sound', 'off')).toBe('on');
  });

  it('handles a missing localStorage without throwing', async () => {
    vi.stubGlobal('localStorage', undefined);
    const prefs = await freshPrefs();

    expect(prefs.getStorage()).toBeNull();
    expect(prefs.readStored('barbie:motion', 'system')).toBe('system');
    expect(() => prefs.writeStored('barbie:motion', 'on')).not.toThrow();
    expect(prefs.readStored('barbie:motion', 'system')).toBe('on');
  });
});

describe('sound preference persistence', () => {
  it('defaults to off when nothing is stored', async () => {
    const prefs = await freshPrefs();
    expect(prefs.readStored(prefs.PREF_KEYS.sound, 'off')).toBe('off');
  });

  it('persists both states under the shared key', async () => {
    const prefs = await freshPrefs();

    prefs.setSoundEnabled(true);
    expect(localStorage.getItem('barbie:sound')).toBe('on');

    prefs.setSoundEnabled(false);
    expect(localStorage.getItem('barbie:sound')).toBe('off');
  });

  it('survives a reload (fresh module reads the stored value)', async () => {
    const first = await freshPrefs();
    first.setSoundEnabled(true);

    const second = await freshPrefs();
    expect(second.readStored(second.PREF_KEYS.sound, 'off')).toBe('on');
  });

  it('still round-trips through the memory shim when storage is blocked', async () => {
    vi.stubGlobal('localStorage', {
      getItem() {
        throw new Error('blocked');
      },
      setItem() {
        throw new Error('blocked');
      },
      removeItem() {
        throw new Error('blocked');
      },
    });
    const prefs = await freshPrefs();

    prefs.setSoundEnabled(true);
    expect(prefs.readStored(prefs.PREF_KEYS.sound, 'off')).toBe('on');
  });
});

describe('text size preference', () => {
  it('clamps out-of-range values on the way to storage', async () => {
    const prefs = await freshPrefs();

    prefs.setTextSize(99);
    expect(localStorage.getItem('barbie:text-size')).toBe('2');

    prefs.setTextSize(0.1);
    expect(localStorage.getItem('barbie:text-size')).toBe('0.8');

    prefs.setTextSize(1.4);
    expect(localStorage.getItem('barbie:text-size')).toBe('1.4');
  });
});
