import { useEffect, useSyncExternalStore } from 'react';

/* ---------------------------------------------------------------------------
   Safe storage: localStorage can throw (private mode, blocked cookies).
   Every read/write falls back to a defaults-only in-memory shim.
   --------------------------------------------------------------------------- */

export type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

const memory = new Map<string, string>();
const memoryStorage: StorageLike = {
  getItem: (key) => (memory.has(key) ? (memory.get(key) as string) : null),
  setItem: (key, value) => {
    memory.set(key, value);
  },
  removeItem: (key) => {
    memory.delete(key);
  },
};

let resolved: StorageLike | null | undefined;

export function getStorage(): StorageLike | null {
  if (resolved !== undefined) return resolved;
  try {
    const probe = '__barbie_probe__';
    const ls = globalThis.localStorage;
    if (!ls) {
      resolved = null;
      return resolved;
    }
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    resolved = ls;
  } catch {
    resolved = null;
  }
  return resolved;
}

/** Read a persisted value; never throws, never returns a bad value. */
export function readStored(key: string, fallback: string): string {
  try {
    const store = getStorage() ?? memoryStorage;
    return store.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

export function writeStored(key: string, value: string): void {
  try {
    (getStorage() ?? memoryStorage).setItem(key, value);
  } catch {
    /* preference simply does not persist */
  }
}

/* ---------------------------------------------------------------------------
   Preferences store
   --------------------------------------------------------------------------- */

export const PREF_KEYS = {
  motion: 'barbie:motion',
  textSize: 'barbie:text-size',
  theme: 'barbie:theme',
} as const;

/** 'system' follows the OS setting; 'off' forces reduced motion on. */
export type MotionPref = 'system' | 'on' | 'off';
/** 'light' | 'dark' | 'system' follows prefers-color-scheme. */
export type ThemePref = 'light' | 'dark' | 'system';

export type Prefs = {
  motion: MotionPref;
  textSize: number;
  theme: ThemePref;
};

export const DEFAULT_PREFS: Prefs = { motion: 'system', textSize: 1, theme: 'system' };

function parseMotion(value: string): MotionPref {
  return value === 'on' || value === 'off' ? value : 'system';
}

function parseTheme(value: string): ThemePref {
  return value === 'light' || value === 'dark' ? value : 'system';
}

function parseTextSize(value: string): number {
  const size = Number(value);
  if (!Number.isFinite(size)) return 1;
  return Math.min(2, Math.max(0.8, size));
}

function load(): Prefs {
  return {
    motion: parseMotion(readStored(PREF_KEYS.motion, 'system')),
    textSize: parseTextSize(readStored(PREF_KEYS.textSize, '1')),
    theme: parseTheme(readStored(PREF_KEYS.theme, 'system')),
  };
}

let prefs: Prefs = load();
const listeners = new Set<() => void>();

function setPrefs(next: Prefs): void {
  prefs = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): Prefs {
  return prefs;
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** Non-hook snapshot of the current preferences (for tests and tooling). */
export function getPrefs(): Prefs {
  return prefs;
}

export function setMotionPref(next: MotionPref): void {
  writeStored(PREF_KEYS.motion, next);
  setPrefs({ ...prefs, motion: next });
}

export function setTextSize(size: number): void {
  const clamped = parseTextSize(String(size));
  writeStored(PREF_KEYS.textSize, String(clamped));
  setPrefs({ ...prefs, textSize: clamped });
}

export function setThemePref(next: ThemePref): void {
  writeStored(PREF_KEYS.theme, next);
  setPrefs({ ...prefs, theme: next });
}

const DARK_QUERY = '(prefers-color-scheme: dark)';

function subscribeSystemTheme(listener: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const query = window.matchMedia(DARK_QUERY);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

function systemDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(DARK_QUERY).matches;
}

export function useSystemDark(): boolean {
  return useSyncExternalStore(subscribeSystemTheme, systemDark, () => false);
}

/** Effective theme: explicit pref, else the OS preference. */
export function effectiveTheme(theme: ThemePref, systemIsDark: boolean): 'light' | 'dark' {
  if (theme === 'light') return 'light';
  if (theme === 'dark') return 'dark';
  return systemIsDark ? 'dark' : 'light';
}

export function useThemePref(): 'light' | 'dark' {
  return effectiveTheme(usePrefs().theme, useSystemDark());
}

/** Flip between light and dark (an explicit choice; stops following the OS). */
export function toggleTheme(): void {
  const current =
    prefs.theme === 'system' ? (systemDark() ? 'dark' : 'light') : prefs.theme;
  setThemePref(current === 'dark' ? 'light' : 'dark');
}

/* ---------------------------------------------------------------------------
   Reduced motion: OS setting ∨ in-app override
   --------------------------------------------------------------------------- */

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

function subscribeSystemReduced(listener: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const query = window.matchMedia(REDUCED_QUERY);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

function systemReduced(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(REDUCED_QUERY).matches;
}

export function useSystemReducedMotion(): boolean {
  return useSyncExternalStore(subscribeSystemReduced, systemReduced, () => false);
}

export function useReducedMotionPref(): boolean {
  const { motion } = usePrefs();
  const system = useSystemReducedMotion();
  if (motion === 'off') return true;
  if (motion === 'on') return false;
  return system;
}

/** Toggle the in-app override so the effective state flips. */
export function toggleReducedMotion(effectiveReduced: boolean): void {
  setMotionPref(effectiveReduced ? 'on' : 'off');
}

/* ---------------------------------------------------------------------------
   Environment flags written to <html> so CSS can respond
   --------------------------------------------------------------------------- */

export function useDocumentPrefs(): { reduced: boolean; textSize: number; theme: 'light' | 'dark' } {
  const prefsValue = usePrefs();
  const reduced = useReducedMotionPref();
  const theme = useThemePref();

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.motion = reduced ? 'reduced' : 'full';
  }, [reduced]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#1a1216' : '#f6f0e3');
  }, [theme]);

  useEffect(() => {
    document.documentElement.style.setProperty('--reading-scale', String(prefsValue.textSize));
  }, [prefsValue.textSize]);

  useEffect(() => {
    const sync = () => {
      document.documentElement.dataset.hidden = document.hidden ? 'true' : 'false';
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);

  return { reduced, textSize: prefsValue.textSize, theme };
}
