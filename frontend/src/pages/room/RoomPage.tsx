import { ArrowRight, ArrowLeft } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';
import { EmptyState } from '../../components/editorial/EmptyState';
import { EntryList } from '../../components/editorial/EntryList';
import { Reveal } from '../../components/ui/Reveal';
import { getEntriesBySection, getSection } from '../../content';
import { adjacentRoomPath, type Room } from '../../content/rooms';

/**
 * One room of the book: its frame, its contents, and — for the four legacy
 * sections — the reading view that opens over it at `/:room/:slug`.
 */
export function RoomPage({ room }: { room: Room }) {
  const section = room.section ? getSection(room.section) : undefined;
  const entries = section ? getEntriesBySection(section.slug) : [];
  const previous = adjacentRoomPath(room.id, -1);
  const next = adjacentRoomPath(room.id, 1);

  return (
    <div className="room" data-room={room.id}>
      <div className="room__scroll">
        <div className="room__inner">
          <nav aria-label="Breadcrumb" className="meta text-ivory/55">
            <Link className="transition-colors hover:text-gold" to="/">
              Foyer
            </Link>
            <span aria-hidden="true" className="px-3">
              ·
            </span>
            <span>{room.title}</span>
          </nav>

          <p className="kicker mt-8">{room.kicker}</p>
          <h1 className="room__title mt-4">{room.title}</h1>
          <p className="room__lede mt-6">{room.description}</p>

          {section && entries.length > 0 ? (
            <p className="meta mt-6 text-ivory/55">
              {entries.length} {entries.length === 1 ? 'piece' : 'pieces'} in this room
            </p>
          ) : null}

          <hr className="room__rule" />

          {section ? (
            entries.length > 0 ? (
              <EntryList entries={entries} section={section} />
            ) : (
              <Reveal>
                <EmptyState message={room.emptyMessage} title={room.emptyTitle} />
              </Reveal>
            )
          ) : (
            <Reveal>
              <EmptyState message={room.emptyMessage} title={room.emptyTitle} />
            </Reveal>
          )}

          <nav aria-label="Adjacent rooms" className="room__turns">
            {previous ? (
              <Link className="room__turn" to={previous}>
                <ArrowLeft aria-hidden="true" size={14} strokeWidth={1.5} />
                Previous room
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              <Link className="room__turn room__turn--next" to={next}>
                Next room
                <ArrowRight aria-hidden="true" size={14} strokeWidth={1.5} />
              </Link>
            ) : (
              <span />
            )}
          </nav>
        </div>
      </div>

      <Outlet />
    </div>
  );
}
