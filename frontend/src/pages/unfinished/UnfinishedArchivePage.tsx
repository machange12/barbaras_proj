import { ArrowUpRight } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';
import { EmptyState } from '../../components/editorial/EmptyState';
import { getRoom, pathForSlug } from '../../content/rooms';
import { getUnfinishedItems } from '../../content';
import { formatDate } from '../../lib/format';
import { RoomScaffold } from '../room/RoomScaffold';

const room = getRoom('unfinished');

/**
 * The Unfinished Archive — drafts and works in progress, kept as they are.
 * Anything with `status: draft` appears here wherever else it is catalogued,
 * which is the one place a draft can be read.
 */
export function UnfinishedArchivePage() {
  if (!room) return null;

  const items = getUnfinishedItems();

  return (
    <>
      <RoomScaffold count={items.length} room={room} wrap={false}>
        {items.length === 0 ? (
          <EmptyState message={room.emptyMessage} title={room.emptyTitle} />
        ) : (
          <ul className="unfinished-grid">
            {items.map((item) => (
              <li className="unfinished-card" key={item.id}>
                <div className="unfinished-card__meta">
                  <span className="unfinished-card__status">
                    {item.status === 'draft' ? 'Draft' : 'In progress'}
                  </span>
                  <time dateTime={item.date}>{formatDate(item.date)}</time>
                </div>
                <h2 className="unfinished-card__title">
                  <Link data-entry-slug={item.slug} to={pathForSlug('unfinished', item.slug)}>
                    {item.title}
                  </Link>
                </h2>
                {item.summary ? (
                  <p className="unfinished-card__summary">{item.summary}</p>
                ) : null}
                <span aria-hidden="true" className="unfinished-card__mark">
                  <ArrowUpRight size={16} strokeWidth={1.4} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </RoomScaffold>
      <Outlet />
    </>
  );
}
