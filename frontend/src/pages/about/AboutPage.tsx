import { Link } from 'react-router-dom';
import { site } from '../../content';
import { getRoom, publicRooms } from '../../content/rooms';

/** The About room — the archive's own account of itself, kept verbatim. */
export function AboutPage() {
  const links = publicRooms().filter((room) => room.id !== 'about');

  return (
    <div className="room" data-room="about">
      <div
        aria-hidden="true"
        className="room__ambient"
        data-ornament={getRoom('about')?.ornament ?? 'lamplight'}
      />
      <div className="room__scroll">
        <div className="room__inner">
          <h1 className="room__title">About the archive</h1>

          <div className="room__lede room__lede--wide mt-8">
            <p>
              BARBIE gathers essays, notes, creative writing, and reading reflections in
              one place. It is arranged for slow reading and return visits rather than
              for the tempo of a feed.
            </p>
            <p className="mt-5 text-ink/80">
              This is not a commercial publication. It is a personal record of
              questions, arguments, observations, and imaginative work as they are
              written.
            </p>
          </div>

          <hr className="room__rule" />

          <section>
            <p className="kicker">The rooms</p>
            <div className="room-index mt-6">
              {links.map((room) => (
                <Link className="room-index__item" key={room.id} to={room.path}>
                  <span aria-hidden="true" className="room-index__number">
                    {String(room.index).padStart(2, '0')}
                  </span>
                  <span className="room-index__body">
                    <span className="room-index__title">{room.title}</span>
                  </span>
                  <span aria-hidden="true" className="room-index__mark">
                    →
                  </span>
                </Link>
              ))}
            </div>
          </section>

          <hr className="room__rule" />

          <section>
            <p className="kicker">Correspondence</p>
            <h2 className="room__section-title mt-3">Write to the Author</h2>
            <p className="mt-4 max-w-md text-base leading-relaxed text-ink/80">
              For letters, questions and proposals, write to{' '}
              <a
                className="break-all text-burgundy underline decoration-burgundy/40 underline-offset-4 transition-colors hover:text-ink"
                href={`mailto:${site.contactEmail}`}
              >
                {site.contactEmail}
              </a>
              .
            </p>
            <p className="mt-4">
              <a
                className="room__turn"
                href={`mailto:${site.contactEmail}?subject=${encodeURIComponent(
                  'A letter to the author',
                )}`}
              >
                Write to the Author
              </a>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
