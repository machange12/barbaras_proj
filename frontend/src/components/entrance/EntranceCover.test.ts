import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { EntranceCover } from './EntranceCover';
import { setMotionPref } from '../../lib/prefs';

/* React 19 requires this flag before `act` is used outside its own harness. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/* ---------------------------------------------------------------------------
   The cover holds exactly one control — the golden star. It must take focus
   the moment the dialog opens (so Escape works before the first Tab) and
   both Escape and a tap must start the page-flip, in reduced motion without
   touching WebGL.
   --------------------------------------------------------------------------- */

let container: HTMLDivElement;
let root: Root | null = null;

function renderCover(onEnter: () => void): HTMLButtonElement {
  act(() => {
    root = createRoot(container);
    root.render(createElement(EntranceCover, { onEnter }));
  });
  const star = container.querySelector<HTMLButtonElement>('button[aria-label="Enter the archive"]');
  if (!star) throw new Error('star button not rendered');
  return star;
}

function pressKey(target: Element, key: string): void {
  act(() => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  });
}

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  /* Reduced motion: the journey parks at rest and opening uses the board
     path, so no rAF loop and no WebGL import are involved. */
  setMotionPref('off');
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  container.remove();
  setMotionPref('system');
});

describe('EntranceCover', () => {
  it('renders the star as the only control — no Enter button', () => {
    renderCover(() => {});
    const buttons = container.querySelectorAll('button');
    expect(buttons).toHaveLength(1);
    expect(container.textContent).not.toMatch(/\bEnter\b/);
  });

  it('takes focus on open so Escape works before any keystroke', () => {
    const star = renderCover(() => {});
    expect(document.activeElement).toBe(star);
  });

  it('opens the book on Escape', () => {
    const onEnter = vi.fn();
    const star = renderCover(onEnter);
    pressKey(star, 'Escape');
    const cover = container.querySelector<HTMLElement>('.entrance');
    expect(cover?.getAttribute('data-stage')).toBe('opening');
  });

  it('opens the book when the star is tapped', () => {
    const onEnter = vi.fn();
    const star = renderCover(onEnter);
    act(() => {
      star.click();
    });
    const cover = container.querySelector<HTMLElement>('.entrance');
    expect(cover?.getAttribute('data-stage')).toBe('opening');
  });

  it('parks the star at rest in reduced motion', () => {
    renderCover(() => {});
    const cover = container.querySelector<HTMLElement>('.entrance');
    expect(cover?.getAttribute('data-star-phase')).toBe('rest');
    expect(cover?.getAttribute('data-motion')).toBe('reduced');
  });
});
