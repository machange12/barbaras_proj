import { List, Volume2, VolumeX, Waves } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Room } from '../../content/rooms';
import { toggleReducedMotion, usePrefs, useReducedMotionPref } from '../../lib/prefs';
import { sound } from '../../lib/sound';
import { Seal } from '../ui/Seal';

/**
 * Room chrome: brand, the room you are standing in, and the three persistent
 * controls the brief asks for — room index, sound, motion.
 */
export function RoomChrome({ room, onIndex }: { room: Room | undefined; onIndex: () => void }) {
  const prefs = usePrefs();
  const reduced = useReducedMotionPref();

  return (
    <header className="chrome">
      <Link aria-label={`${room ? `${room.title} · ` : ''}BARBIE, go to the Foyer`} className="chrome__brand" to="/">
        <Seal size="sm" />
        <span aria-hidden="true">BARBIE</span>
      </Link>

      <div className="chrome__room">
        <span className="chrome__room-kicker">{room?.kicker ?? '404 · Missing page'}</span>
        <span className="chrome__room-title">{room?.title ?? 'Not found'}</span>
      </div>

      <div className="chrome__actions">
        <button
          aria-label="Open the room index"
          className="chrome__btn"
          onClick={onIndex}
          type="button"
        >
          <List aria-hidden="true" size={14} strokeWidth={1.5} />
          <span className="chrome__btn-label">Index</span>
        </button>

        <button
          aria-label={prefs.sound ? 'Turn sound off' : 'Turn sound on'}
          aria-pressed={prefs.sound}
          className="chrome__btn"
          onClick={() => sound.setEnabled(!prefs.sound)}
          type="button"
        >
          {prefs.sound ? (
            <Volume2 aria-hidden="true" size={14} strokeWidth={1.5} />
          ) : (
            <VolumeX aria-hidden="true" size={14} strokeWidth={1.5} />
          )}
          <span className="chrome__btn-label">Sound</span>
        </button>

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
      </div>
    </header>
  );
}
