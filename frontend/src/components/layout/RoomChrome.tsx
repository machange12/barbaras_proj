import { List, Moon, Sun, Waves } from 'lucide-react';
import { Link } from 'react-router-dom';
import { site } from '../../content/site';
import {
  toggleReducedMotion,
  toggleTheme,
  useReducedMotionPref,
  useThemePref,
} from '../../lib/prefs';

/**
 * Room chrome: the BARBIE identity on the left with the book's subtitle
 * beside it, one navigation control, and the preferences — motion, then the
 * light/dark switch at the far right. Page titles live in the page beneath,
 * never repeated here.
 */
export function RoomChrome({ onIndex }: { onIndex: () => void }) {
  const theme = useThemePref();
  const reduced = useReducedMotionPref();

  return (
    <header className="chrome">
      <div className="chrome__identity">
        <Link aria-label="BARBIE, go to the Foyer" className="chrome__brand" to="/">
          <span aria-hidden="true">BARBIE</span>
        </Link>
        <span className="chrome__subtitle">{site.subtitle}</span>
      </div>

      <nav aria-label="Rooms" className="chrome__nav">
        <button
          aria-label="Open the room index"
          className="chrome__btn"
          onClick={onIndex}
          type="button"
        >
          <List aria-hidden="true" size={14} strokeWidth={1.5} />
          <span className="chrome__btn-label">Index</span>
        </button>
      </nav>

      <div className="chrome__actions">
        <button
          aria-label="Reduce motion"
          aria-pressed={reduced}
          className="chrome__btn"
          onClick={() => toggleReducedMotion(reduced)}
          type="button"
          title={reduced ? 'Motion is reduced' : 'Motion is full'}
        >
          <Waves aria-hidden="true" size={14} strokeWidth={1.5} />
          <span className="chrome__btn-label">Motion</span>
        </button>

        <button
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="chrome__btn"
          onClick={toggleTheme}
          type="button"
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
        >
          {theme === 'dark' ? (
            <Sun aria-hidden="true" size={14} strokeWidth={1.5} />
          ) : (
            <Moon aria-hidden="true" size={14} strokeWidth={1.5} />
          )}
          <span className="chrome__btn-label">{theme === 'dark' ? 'Light' : 'Dark'}</span>
        </button>
      </div>
    </header>
  );
}
