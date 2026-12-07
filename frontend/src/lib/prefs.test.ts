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
  vi.restoreAllMocks();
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
    expect(prefs.readStored('barbie:motion', 'system')).toBe('system');
    expect(() => prefs.writeStored('barbie:motion', 'on')).not.toThrow();
    expect(prefs.readStored('barbie:motion', 'system')).toBe('on');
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

/** Point matchMedia at a fixed prefers-color-scheme (jsdom may lack it). */
function stubMatchMedia(dark: boolean): void {
  const impl = (query: string) =>
    ({
      matches: query === '(prefers-color-scheme: dark)' ? dark : false,
      media: query,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      onchange: null,
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList;
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: impl,
  });
}

describe('theme preference', () => {
  it('defaults to system and persists an explicit choice', async () => {
    const prefs = await freshPrefs();
    expect(prefs.DEFAULT_PREFS.theme).toBe('system');
    expect(localStorage.getItem('barbie:theme')).toBeNull();

    prefs.setThemePref('dark');
    expect(localStorage.getItem('barbie:theme')).toBe('dark');
    expect(prefs.getPrefs().theme).toBe('dark');

    prefs.setThemePref('light');
    expect(localStorage.getItem('barbie:theme')).toBe('light');
  });

  it('treats an unknown stored value as system', async () => {
    localStorage.setItem('barbie:theme', 'sepia');
    const prefs = await freshPrefs();
    expect(prefs.getPrefs().theme).toBe('system');
  });

  it('resolves system against prefers-color-scheme until you choose', async () => {
    const prefs = await freshPrefs();
    expect(prefs.effectiveTheme('system', true)).toBe('dark');
    expect(prefs.effectiveTheme('system', false)).toBe('light');
    expect(prefs.effectiveTheme('light', true)).toBe('light');
    expect(prefs.effectiveTheme('dark', false)).toBe('dark');
  });

  it('toggleTheme flips between light and dark and stops following the OS', async () => {
    stubMatchMedia(true);
    const prefs = await freshPrefs();
    expect(prefs.effectiveTheme(prefs.getPrefs().theme, true)).toBe('dark');

    prefs.toggleTheme();
    expect(localStorage.getItem('barbie:theme')).toBe('light');
    expect(prefs.getPrefs().theme).toBe('light');
    expect(prefs.effectiveTheme(prefs.getPrefs().theme, true)).toBe('light');

    prefs.toggleTheme();
    expect(localStorage.getItem('barbie:theme')).toBe('dark');
    expect(prefs.getPrefs().theme).toBe('dark');
  });
});
