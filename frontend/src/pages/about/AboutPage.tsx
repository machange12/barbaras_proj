import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Reveal } from '../../components/ui/Reveal';
import { site } from '../../content';
import { getRoom, rooms } from '../../content/rooms';

/** The About room — the archive's own account of itself, kept verbatim. */
export function AboutPage() {
  const links = rooms.filter((room) => room.id !== 'foyer' && room.id !== 'about');

  return (
    <div className="room" data-room="about">
      <div
        aria-hidden="true"
        className="room__ambient"
        data-ornament={getRoom('about')?.ornament ?? 'lamplight'}
      />
      <div className="room__scroll">
        <div className="room__inner">
          <nav aria-label="Breadcrumb" className="meta text-ivory/55">
            <Link className="transition-colors hover:text-gold" to="/">
              Foyer
            </Link>
            <span aria-hidden="true" className="px-3">
              ·
            </span>
            <span>About</span>
          </nav>

          <p className="kicker mt-8">About the archive</p>
          <h1 className="room__title mt-5">
            A personal archive of thought, writing, and creative work.
          </h1>

          <div className="room__lede room__lede--wide mt-8 space-y-5">
            <p>
              BARBIE gathers essays, notes, creative writing, and reading reflections in
              one place. It is arranged for slow reading and return visits rather than
              for the tempo of a feed.
            </p>
            <p className="text-ivory/65">
              This is not a commercial publication. It is a personal record of
              questions, arguments, observations, and imaginative work as they are
              written.
            </p>
          </div>

          <p className="mt-8 max-w-sm font-body text-lg italic text-gold/70">
            {site.epigraph}
          </p>

          <hr className="room__rule" />

          <section>
            <p className="kicker">The author</p>
            <Reveal className="room__placeholder mt-6">
              <span aria-hidden="true" className="font-display text-2xl text-gold-dim">
                ✦
              </span>
              <h2 className="room__section-title mt-3">
                A biographical note will appear here.
              </h2>
              <p className="text-base leading-relaxed text-ivory/65">
                This space is reserved for the author's own account of their work and
                intellectual life. No biography has been invented for it.
              </p>
            </Reveal>
          </section>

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
                    <span className="room-index__meta">{room.description}</span>
                  </span>
                  <span aria-hidden="true" className="room-index__mark">
                    →
                  </span>
                </Link>
              ))}
            </div>
          </section>

          <hr className="room__rule" />

          <section className="grid gap-10 sm:grid-cols-2">
            <div>
              <p className="kicker">Colophon</p>
              <h2 className="room__section-title mt-3">Typography & design</h2>
              <p className="mt-4 max-w-md text-base leading-relaxed text-ivory/65">
                Set in Playfair Display and EB Garamond. Designed as a quiet,
                book-like archive: dark library tones, warm paper, and antique gold.
              </p>
            </div>
            <div>
              <p className="kicker">Correspondence</p>
              <h2 className="room__section-title mt-3">Write to the archive</h2>
              <p className="mt-4 max-w-md text-base leading-relaxed text-ivory/65">
                For correspondence, write to{' '}
                <a
                  className="break-all text-gold underline decoration-gold/40 underline-offset-4 transition-colors hover:text-ivory"
                  href={`mailto:${site.contactEmail}`}
                >
                  {site.contactEmail}
                </a>
                .
              </p>
            </div>
          </section>

          <nav aria-label="Adjacent rooms" className="room__turns">
            <Link className="room__turn" to="/">
              <ArrowLeft aria-hidden="true" size={14} strokeWidth={1.5} />
              Back to the Foyer
            </Link>
          </nav>
        </div>
      </div>
    </div>
  );
}
