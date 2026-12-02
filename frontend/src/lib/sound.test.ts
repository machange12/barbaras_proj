import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/* SoundManager reads the stored preference at construction and creates its
   AudioContext lazily on the first enabled play / setEnabled (a user
   gesture). Each test imports a fresh module so the singleton and the
   preference store both start clean. */

async function freshSound() {
  vi.resetModules();
  return await import('./sound');
}

function audioParam() {
  return {
    value: 0,
    setValueAtTime() {},
    exponentialRampToValueAtTime() {},
    linearRampToValueAtTime() {},
  };
}

class FakeAudioContext {
  state = 'running';
  sampleRate = 44100;
  currentTime = 0;
  destination = { name: 'destination' };

  resume(): Promise<void> {
    return Promise.resolve();
  }

  createBuffer(_channels: number, length: number) {
    return { getChannelData: () => new Float32Array(length) };
  }

  createBufferSource() {
    return {
      buffer: null as unknown,
      loop: false,
      connect: (node: unknown) => node,
      start() {},
      stop() {},
    };
  }

  createBiquadFilter() {
    return {
      type: '',
      Q: audioParam(),
      frequency: audioParam(),
      connect: (node: unknown) => node,
    };
  }

  createGain() {
    return { gain: audioParam(), connect: (node: unknown) => node };
  }

  createOscillator() {
    return {
      type: 'sine',
      frequency: audioParam(),
      connect: (node: unknown) => node,
      start() {},
      stop() {},
    };
  }
}

/** Replaces `window.AudioContext` with a counting fake.
    Vitest 5 requires a `function` implementation for `new` to work. */
function stubAudioContext() {
  const ctor = vi.fn(function AudioContextStub() {
    return new FakeAudioContext();
  });
  vi.stubGlobal('AudioContext', ctor);
  return ctor;
}

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('SoundManager preference', () => {
  it('defaults to disabled when nothing is stored', async () => {
    const { sound } = await freshSound();
    expect(sound.isEnabled).toBe(false);
  });

  it('is enabled when the preference was stored as on', async () => {
    localStorage.setItem('barbie:sound', 'on');
    const { sound } = await freshSound();
    expect(sound.isEnabled).toBe(true);
  });

  it('persists both states through setEnabled', async () => {
    const { sound } = await freshSound();

    sound.setEnabled(true);
    expect(localStorage.getItem('barbie:sound')).toBe('on');
    expect(sound.isEnabled).toBe(true);

    sound.setEnabled(false);
    expect(localStorage.getItem('barbie:sound')).toBe('off');
    expect(sound.isEnabled).toBe(false);
  });

  it('reads back the stored state on the next construction', async () => {
    const first = await freshSound();
    first.sound.setEnabled(true);

    const second = await freshSound();
    expect(second.sound.isEnabled).toBe(true);
  });

  it('exposes persistSoundPreference as the single write path', async () => {
    const { persistSoundPreference } = await freshSound();

    persistSoundPreference(true);
    expect(localStorage.getItem('barbie:sound')).toBe('on');

    persistSoundPreference(false);
    expect(localStorage.getItem('barbie:sound')).toBe('off');
  });
});

describe('AudioContext lifecycle', () => {
  it('never constructs an AudioContext while disabled', async () => {
    const ctor = stubAudioContext();
    const { sound } = await freshSound();

    sound.play('page-turn');
    sound.play('seal-break');
    expect(ctor).not.toHaveBeenCalled();
  });

  it('constructs the context once, on the first gesture', async () => {
    const ctor = stubAudioContext();
    const { sound } = await freshSound();

    sound.setEnabled(true);
    expect(ctor).toHaveBeenCalledTimes(1);

    sound.play('page-turn');
    sound.play('cover-open');
    expect(ctor).toHaveBeenCalledTimes(1);
  });

  it('stays silent without creating a context after being disabled again', async () => {
    const ctor = stubAudioContext();
    const { sound } = await freshSound();

    sound.setEnabled(true);
    sound.setEnabled(false);
    ctor.mockClear();

    sound.play('page-turn');
    expect(ctor).not.toHaveBeenCalled();
  });

  it('plays every effect without throwing when Web Audio is available', async () => {
    stubAudioContext();
    const { sound } = await freshSound();
    sound.setEnabled(true);

    for (const name of [
      'seal-break',
      'cover-open',
      'page-turn',
      'book-open',
      'object-tap',
      'drawer',
    ] as const) {
      expect(() => sound.play(name)).not.toThrow();
    }
  });

  it('degrades to a no-op when Web Audio is unavailable', async () => {
    localStorage.setItem('barbie:sound', 'on');
    const { sound } = await freshSound();
    expect(sound.isEnabled).toBe(true);

    // jsdom has no AudioContext; nothing may throw.
    expect(() => sound.play('page-turn')).not.toThrow();
  });

  it('stays enabled and silent when the AudioContext constructor throws', async () => {
    vi.stubGlobal(
      'AudioContext',
      vi.fn(function AudioContextStub() {
        throw new Error('constructor blocked');
      }),
    );
    const { sound } = await freshSound();

    expect(() => sound.setEnabled(true)).not.toThrow();
    expect(sound.isEnabled).toBe(true);
    expect(() => sound.play('page-turn')).not.toThrow();
  });
});
