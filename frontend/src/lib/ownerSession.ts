import { useCallback, useSyncExternalStore } from 'react';
import {
  getOwnerView,
  isOwnerUnlocked,
  lockOwner,
  setOwnerView,
  subscribeOwner,
  type OwnerView,
} from './owner';

/* ---------------------------------------------------------------------------
   Owner session + Reader/Author view, as a tiny external store so the chrome
   can re-render when the view flips without prop-drilling through the router.
   --------------------------------------------------------------------------- */

function subscribe(listener: () => void): () => void {
  return subscribeOwner(listener);
}

function snapshot(): string {
  return `${isOwnerUnlocked() ? 'in' : 'out'}:${getOwnerView()}`;
}

/** Unlocked owner + which view they are in. */
export function useOwnerSession(): {
  unlocked: boolean;
  view: OwnerView;
  setView: (view: OwnerView) => void;
  lock: () => void;
} {
  const value = useSyncExternalStore(subscribe, snapshot, () => 'out:reader');
  const unlocked = value.startsWith('in:');
  const view: OwnerView = value.endsWith(':author') ? 'author' : 'reader';

  const setView = useCallback((next: OwnerView) => {
    setOwnerView(next);
  }, []);

  const lock = useCallback(() => {
    lockOwner();
  }, []);

  return { unlocked, view, setView, lock };
}

/** True when the document is currently in Author's View. */
export function useAuthorView(): boolean {
  const value = useSyncExternalStore(subscribe, snapshot, () => 'out:reader');
  return value.endsWith(':author');
}
