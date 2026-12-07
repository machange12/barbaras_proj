import { describe, expect, it } from 'vitest';
import {
  preloadAdjacentPaths,
  preloadPath,
  registerPatternLoader,
  registerReadingLoader,
  registerRoomLoader,
  registerScreenLoader,
} from './preload';

/**
 * The preloader keeps module-level state (the loader registry and the set of
 * loaders already started), and `run` dedupes by loader identity — so every
 * case registers fresh loader functions and asserts against those.
 */

function tracker() {
  const calls: string[] = [];
  const loader = (name: string) => () => {
    calls.push(name);
    return Promise.resolve();
  };
  return { calls, loader };
}

describe('preloadPath', () => {
  it('warms a room from its canonical path', () => {
    const { calls, loader } = tracker();
    registerRoomLoader(['/articles'], loader('articles'));
    preloadPath('/articles');
    expect(calls).toEqual(['articles']);
  });

  it('warms the canonical loader from an alias path', () => {
    const { calls, loader } = tracker();
    registerRoomLoader(['/books', '/library'], loader('books'));
    preloadPath('/library');
    expect(calls).toEqual(['books']);
  });

  it('ignores a path with no registered room', () => {
    const { calls, loader } = tracker();
    registerRoomLoader(['/articles'], loader('articles'));
    preloadPath('/nope');
    expect(calls).toEqual([]);
  });

  it('runs a loader at most once until it fails', () => {
    const { calls, loader } = tracker();
    registerRoomLoader(['/notes'], loader('notes'));
    preloadPath('/notes');
    preloadPath('/notes');
    expect(calls).toEqual(['notes']);
  });

  it('drops a loader that rejects so a later attempt can retry', async () => {
    const calls: string[] = [];
    let fail = true;
    const flaky = () => {
      calls.push('flaky');
      return fail ? Promise.reject(new Error('offline')) : Promise.resolve();
    };
    registerRoomLoader(['/collections'], flaky);
    preloadPath('/collections');
    await Promise.resolve();
    await Promise.resolve();
    fail = false;
    preloadPath('/collections');
    await Promise.resolve();
    expect(calls).toEqual(['flaky', 'flaky']);
  });

  it('warms the room and the reading view for a deep link', () => {
    const { calls, loader } = tracker();
    registerRoomLoader(['/articles'], loader('articles'));
    registerReadingLoader(loader('reading'));
    preloadPath('/articles/some-slug');
    expect(calls).toEqual(['articles', 'reading']);
  });

  it('warms a Collaborations screen and its room frame, never the reading view', () => {
    const { calls, loader } = tracker();
    registerRoomLoader(['/collaborations'], loader('collaborations'));
    registerScreenLoader('/collaborations/questions', loader('questions'));
    registerReadingLoader(loader('reading'));
    preloadPath('/collaborations/questions');
    expect(calls).toEqual(['questions', 'collaborations']);
  });

  it('warms a pattern screen such as the respond form', () => {
    const { calls, loader } = tracker();
    registerPatternLoader((path) => path.startsWith('/collaborations/respond/'), loader('respond'));
    preloadPath('/collaborations/respond/articles/some-slug');
    expect(calls).toEqual(['respond']);
  });
});

describe('preloadAdjacentPaths', () => {
  it('warms both neighbours of a room', () => {
    const { calls, loader } = tracker();
    registerRoomLoader(['/'], loader('foyer'));
    registerRoomLoader(['/study-of-self'], loader('study'));
    preloadAdjacentPaths('/articles');
    expect(calls).toEqual(['foyer', 'study']);
  });

  it('warms the next room from the Foyer (zero path segments)', () => {
    const { calls, loader } = tracker();
    registerRoomLoader(['/articles'], loader('articles'));
    preloadAdjacentPaths('/');
    expect(calls).toEqual(['articles']);
  });

  it('warms from a reading-view deep link', () => {
    const { calls, loader } = tracker();
    registerRoomLoader(['/'], loader('foyer'));
    registerRoomLoader(['/study-of-self'], loader('study'));
    preloadAdjacentPaths('/articles/some-slug');
    expect(calls).toEqual(['foyer', 'study']);
  });

  it('warms from an alias path', () => {
    const { calls, loader } = tracker();
    registerRoomLoader(['/'], loader('foyer'));
    registerRoomLoader(['/study-of-self'], loader('study'));
    preloadAdjacentPaths('/reading-chamber');
    expect(calls).toEqual(['foyer', 'study']);
  });

  it('warms nothing for an unknown path', () => {
    const { calls, loader } = tracker();
    registerRoomLoader(['/articles'], loader('articles'));
    preloadAdjacentPaths('/nope');
    expect(calls).toEqual([]);
  });
});
