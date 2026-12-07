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

/**
 * Compact colophon strip: the entrance replay and the copyright line.
 * Correspondence lives only on the About page.
 */
export function ShellFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="shell__footer">
      <button
        aria-label="Replay the entrance"
        className="shell__footer-replay"
        onClick={replayEntrance}
        type="button"
      >
        Enter again
      </button>

      <span className="shell__footer-spacer" />

      <span className="shell__footer-note">
        Set in Playfair Display and EB Garamond · © {year} {site.masthead}
      </span>
    </footer>
  );
}
