import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { publicRooms, type Room } from '../../content/rooms';

/**
 * The book's table of contents: every public room, opened from the chrome,
 * closed with Escape, the backdrop, or the close control, and always returned
 * focus to the button that opened it. The owner-only archive joins the list
 * only once its passphrase gate has been opened in this tab.
 */
export function RoomIndexOverlay({
  activeRoom,
  onClose,
}: {
  activeRoom: Room | undefined;
  onClose: () => void;
}) {
  const [closing, setClosing] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const rooms = publicRooms();

  useEffect(() => {
    restoreRef.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => {
      restoreRef.current?.focus();
    };
  }, []);

  const requestClose = () => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(onClose, 180);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      requestClose();
      return;
    }

    if (event.key !== 'Tab') return;
    const panel = event.currentTarget;
    const focusable = Array.from(
      panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;

    if (event.shiftKey && (active === first || !panel.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      aria-label="Room index"
      aria-modal="true"
      className="toc"
      data-state={closing ? 'closing' : 'open'}
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
      onKeyDown={handleKeyDown}
      role="dialog"
    >
      <div className="toc__head">
        <span className="toc__kicker">Table of contents</span>
        <span className="toc__title">The rooms</span>
        <button
          aria-label="Close the room index"
          className="toc__close"
          onClick={requestClose}
          ref={closeRef}
          type="button"
        >
          Close
        </button>
      </div>

      <div className="toc__body">
        <p className="toc__note">
          {rooms.length} rooms in one book. Turn the pages by dragging or swiping
          sideways, or with the arrow keys.
        </p>

        <div className="room-index">
          {rooms.map((room) => (
            <Link
              aria-current={activeRoom?.id === room.id ? 'page' : undefined}
              className="room-index__item"
              key={room.id}
              onClick={onClose}
              to={room.path}
            >
              <span aria-hidden="true" className="room-index__number">
                {String(room.index).padStart(2, '0')}
              </span>
              <span className="room-index__body">
                <span className="room-index__title">{room.title}</span>
                <span className="room-index__meta">{room.description}</span>
              </span>
              <span aria-hidden="true" className="room-index__mark">
                →
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
