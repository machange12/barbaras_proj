import { Link } from 'react-router-dom';
import { rooms, type Room } from '../../content/rooms';
import { site } from '../../content/site';

/** Forget the session's entrance memory and open the book again. */
function replayEntrance() {
  try {
    sessionStorage.removeItem('barbie:entered');
  } catch {
    /* storage unavailable — the memory simply stays as it is */
  }
  window.location.reload();
}

/** Compact colophon strip: every room, correspondence, and the copyright line. */
export function ShellFooter({ room }: { room: Room | undefined }) {
  const year = new Date().getFullYear();
  const links = rooms.filter((entry) => entry.id !== 'foyer');

  return (
    <footer className="shell__footer">
      <nav aria-label="Rooms" className="shell__footer-nav">
        <Link aria-current={room?.id === 'foyer' ? 'page' : undefined} to="/">
          Foyer
        </Link>
        {links.map((entry) => (
          <Link
            aria-current={room?.id === entry.id ? 'page' : undefined}
            key={entry.id}
            to={entry.path}
          >
            {entry.navLabel}
          </Link>
        ))}
      </nav>

      <span className="shell__footer-spacer" />

      <button
        aria-label="Replay the entrance"
        className="shell__footer-replay"
        onClick={replayEntrance}
        type="button"
      >
        Enter again
      </button>

      <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>
      <span className="shell__footer-note">
        Set in Playfair Display and EB Garamond · © {year} {site.masthead}
      </span>
    </footer>
  );
}
