import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { EntranceCover } from './EntranceCover';

const STORAGE_KEY = 'barbie:entered';

function hasEntered(): boolean {
  try {
    return sessionStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function rememberEntry() {
  try {
    sessionStorage.setItem(STORAGE_KEY, '1');
  } catch {
    return;
  }
}

/**
 * Keeps the book closed until the reader opens it. The shell underneath is
 * mounted from the first frame — inert, silent and ignoring the pointer, but
 * already laid out — so the cover's page-curl has a real floor to reveal and
 * the foyer never waits on a chunk after Enter.
 */
export function EntranceGate({ children }: { children: ReactNode }) {
  const [entered, setEntered] = useState(hasEntered);

  useEffect(() => {
    if (entered) {
      return;
    }

    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previous;
    };
  }, [entered]);

  const handleEnter = useCallback(() => {
    rememberEntry();
    setEntered(true);
    /* the cover was a modal: hand focus to the room the reader has opened */
    window.requestAnimationFrame(() => {
      document.getElementById('main-content')?.focus();
    });
  }, []);

  return (
    <>
      <div
        aria-hidden={entered ? undefined : true}
        className="gate__shell"
        inert={!entered}
      >
        {children}
      </div>
      {!entered ? <EntranceCover onEnter={handleEnter} /> : null}
    </>
  );
}
