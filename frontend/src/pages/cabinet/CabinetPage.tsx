import { useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { EmptyState } from '../../components/editorial/EmptyState';
import { getItemsByRoom } from '../../content';
import { getRoom, pathForSlug } from '../../content/rooms';
import { formatDate } from '../../lib/format';
import { RoomScaffold } from '../room/RoomScaffold';

/**
 * Collections — the cabinet. Each record is a drawer: the face carries its
 * label, pressing it opens the drawer to show what is filed inside and the
 * link to the full record. One drawer open at a time; the whole thing is
 * ordinary buttons, so it works from the keyboard without any custom handling.
 */
export function CabinetPage() {
  const room = getRoom('collections');
  const entries = room ? getItemsByRoom(room.id) : [];
  const [openId, setOpenId] = useState<string | null>(null);

  if (!room) return null;

  return (
    <>
      <RoomScaffold count={entries.length} room={room}>
        {entries.length === 0 ? (
          <EmptyState message={room.emptyMessage} title={room.emptyTitle} />
        ) : (
          <ul className="cabinet">
            {entries.map((entry) => {
              const open = openId === entry.id;
              const panelId = `drawer-${entry.id}`;

              return (
                <li className="cabinet__slot" key={entry.id}>
                  <button
                    aria-controls={panelId}
                    aria-expanded={open}
                    className="cabinet__drawer"
                    onClick={() => setOpenId(open ? null : entry.id)}
                    type="button"
                  >
                    <span className="cabinet__label">{entry.title}</span>
                    <span className="cabinet__meta">
                      <time dateTime={entry.date}>{formatDate(entry.date)}</time>
                      {entry.source ? <span>{entry.source}</span> : null}
                    </span>
                    <span aria-hidden="true" className="cabinet__handle" />
                  </button>

                  <div className="cabinet__panel" hidden={!open} id={panelId}>
                    {entry.summary ? (
                      <p className="cabinet__summary">{entry.summary}</p>
                    ) : (
                      <p className="cabinet__summary">
                        This drawer has no summary yet — the record itself holds the text.
                      </p>
                    )}
                    <p className="cabinet__tags meta">
                      {entry.tags.length > 0 ? entry.tags.join(' · ') : null}
                    </p>
                    <Link
                      className="room__turn"
                      data-entry-slug={entry.slug}
                      to={pathForSlug(entry.room, entry.slug)}
                    >
                      Open the full record
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </RoomScaffold>
      <Outlet />
    </>
  );
}
