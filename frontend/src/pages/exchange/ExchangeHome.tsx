import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchPublished } from '../../lib/exchangeApi';
import { useExchangeStatus } from '../../lib/exchangeStatus';
import { formatDate } from '../../lib/format';
import type { PublicSubmission } from '../../lib/exchangeRules';
import { getItemById } from '../../content';
import { getRoom, pathForRoom } from '../../content/rooms';
import { site } from '../../content/site';
import { EmptyState } from '../../components/editorial/EmptyState';
import { TargetLink } from './PublishedResponses';
import { CollaborationRequest } from './CollaborationRequest';

const room = getRoom('exchange');
const root = pathForRoom('exchange');

/**
 * Collaborations — one page. What has already been published together, and
 * how to propose something new. The private letter form keeps its own screen
 * so a letter never sits beside a public list.
 */
export function ExchangeHome() {
  const status = useExchangeStatus();
  const [items, setItems] = useState<PublicSubmission[] | null>(null);

  useEffect(() => {
    if (status !== 'available') {
      setItems(null);
      return;
    }
    let alive = true;
    fetchPublished()
      .then((next) => {
        if (alive) setItems(next.filter((item) => item.kind !== 'correspondence'));
      })
      .catch(() => {
        if (alive) setItems(null);
      });
    return () => {
      alive = false;
    };
  }, [status]);

  const groups = useMemo(() => {
    if (!items) return [];
    const byTarget = new Map<string, PublicSubmission[]>();
    for (const item of items) {
      const key = item.targetId ?? 'unattached';
      const list = byTarget.get(key) ?? [];
      list.push(item);
      byTarget.set(key, list);
    }
    return [...byTarget.entries()];
  }, [items]);

  return (
    <div className="feature">
      <section className="exchange-block">
        <h2 className="room__section-title">Existing collaborations</h2>

        {status === 'unknown' ? null : status === 'unavailable' ? (
          <p className="notice" role="status">
            Published collaborations cannot be listed right now. Everything else on
            this page still works.
          </p>
        ) : items === null ? null : items.length === 0 ? (
          <EmptyState
            message={
              room?.emptyMessage ??
              'Responses sent from the foot of a piece are held until they are approved. When any are published, they will be listed here.'
            }
            title={room?.emptyTitle ?? 'Nothing published together yet.'}
          />
        ) : (
          <>
            <p className="meta text-ink/75">
              {items.length} published {items.length === 1 ? 'collaboration' : 'collaborations'}
            </p>
            {groups.map(([targetId, list]) => {
              const target = targetId === 'unattached' ? undefined : getItemById(targetId);
              return (
                <section className="exchange-block" key={targetId}>
                  <h3 className="room__section-title">
                    {target ? (
                      <TargetLink
                        roomId={target.room}
                        slug={target.slug}
                        title={target.title}
                      />
                    ) : (
                      'A piece no longer in the archive'
                    )}
                  </h3>
                  <ul className="responses">
                    {list.map((item) => (
                      <li className="response" key={item.id}>
                        <p className="response__meta">
                          <time dateTime={item.date}>{formatDate(item.date)}</time>
                          {item.displayName ? (
                            <span>· {item.displayName}</span>
                          ) : (
                            <span>· Anonymous</span>
                          )}
                        </p>
                        <p className="response__body">{item.body}</p>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </>
        )}
      </section>

      <section className="exchange-block">
        <h2 className="room__section-title">Request a collaboration</h2>
        <p className="room__lede">
          Something worth writing together? Say what you have in mind and it goes
          straight to the author — {site.contactEmail}. Nothing is published
          without everyone involved agreeing to it first.
        </p>
        <CollaborationRequest />
      </section>

      <section className="exchange-block">
        <h2 className="room__section-title">Or write privately</h2>
        <p className="room__lede">
          A letter that is yours and the author's alone — never listed, never
          published.
        </p>
        <Link className="room__turn" to={`${root}/correspondence`}>
          Open a private letter
        </Link>
      </section>
    </div>
  );
}
