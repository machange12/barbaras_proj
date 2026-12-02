import type { ReactNode } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/editorial/EmptyState';
import { FeaturedEntry } from '../../components/editorial/FeaturedEntry';
import { Reveal } from '../../components/ui/Reveal';
import { getFeaturedEntry, getRecentEntries, site } from '../../content';
import { getRoom, pathForSlug, rooms } from '../../content/rooms';

function RoomSection({
  kicker,
  title,
  lede,
  children,
}: {
  kicker: string;
  title: string;
  lede?: string;
  children: ReactNode;
}) {
  return (
    <section>
      <p className="kicker">{kicker}</p>
      <h2 className="room__section-title mt-3">{title}</h2>
      {lede ? <p className="room__lede mt-3">{lede}</p> : null}
      <div className="mt-7">{children}</div>
    </section>
  );
}

/** The Foyer: the way in — the masthead, what was chosen, and every room. */
export function FoyerPage() {
  const featured = getFeaturedEntry();
  const foyerOrnament = getRoom('foyer')?.ornament ?? 'lamplight';
  const recent = getRecentEntries(6)
    .filter((entry) => entry.slug !== featured?.slug)
    .slice(0, 4);
  const roomLinks = rooms.filter((room) => room.id !== 'foyer');
  const roomNames = roomLinks.map((room) => room.navLabel).join(' · ');
  const roomCount = roomLinks.length;

  return (
    <div className="room" data-room="foyer">
      <div aria-hidden="true" className="room__ambient" data-ornament={foyerOrnament} />
      <div className="room__scroll">
        <div className="room__inner">
          <header>
            <p className="kicker">{site.tagline}</p>
            <h1 className="room__title room__title--masthead mt-3">{site.masthead}</h1>
            <p className="room__lede mt-6">{site.epigraph}</p>
            <p className="meta mt-6 text-ivory/60">{roomNames}</p>
          </header>

          <hr className="room__rule" />

          <Reveal>
            <RoomSection kicker="Selected writing" title="What is open at the moment.">
              {featured ? (
                <FeaturedEntry entry={featured} />
              ) : (
                <EmptyState message={site.tagline} title="The first page is blank." />
              )}
            </RoomSection>
          </Reveal>

          {recent.length > 0 ? (
            <>
              <hr className="room__rule" />
              <RoomSection kicker="Recent" title="Set down lately.">
                <ul className="room-recent">
                  {recent.map((entry) => (
                    <li key={entry.slug}>
                      <Link
                        className="room-recent__link"
                        data-entry-slug={entry.slug}
                        to={pathForSlug(entry.room, entry.slug)}
                      >
                        <span className="room-recent__title">{entry.title}</span>
                        <ArrowUpRight aria-hidden="true" size={16} strokeWidth={1.4} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </RoomSection>
            </>
          ) : null}

          <hr className="room__rule" />

          <Reveal>
            <RoomSection
              kicker="The rooms"
              title={`${roomCount} rooms of the archive.`}
              lede="Each holds a different kind of attention. Enter where the work asks you to begin."
            >
              <div className="room-index">
                {roomLinks.map((room) => (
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
            </RoomSection>
          </Reveal>

          <hr className="room__rule" />

          <RoomSection kicker="About the archive" title="A record kept for slow attention.">
            <Link className="room__turn" to="/about">
              Read the about page
              <ArrowRight aria-hidden="true" size={14} strokeWidth={1.5} />
            </Link>
          </RoomSection>
        </div>
      </div>
    </div>
  );
}
