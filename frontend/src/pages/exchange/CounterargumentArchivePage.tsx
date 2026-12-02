import { useEffect, useMemo, useState } from 'react';
import { fetchPublished } from '../../lib/exchangeApi';
import { useExchangeStatus } from '../../lib/exchangeStatus';
import { formatDate } from '../../lib/format';
import type { PublicSubmission } from '../../lib/exchangeRules';
import { getItemById } from '../../content';
import { EmptyState } from '../../components/editorial/EmptyState';
import { TargetLink } from './PublishedResponses';

/**
 * Counterargument Archive — published disagreements, gathered by the piece
 * they answer. Only `published`, consented, non-correspondence records reach
 * this list; the server's public projection is the only source.
 */
export function CounterargumentArchivePage() {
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
        if (alive) setItems(next.filter((item) => item.kind === 'counterargument'));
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

  if (status === 'unavailable') {
    return (
      <div className="feature">
        <p className="notice notice--warn" role="status">
          <strong>The Counterargument Archive is not connected.</strong> No storage
          endpoint answered at <code>/api/exchange</code>, so no approved
          counterarguments can be listed. This is a missing connection, not an
          empty archive.
        </p>
      </div>
    );
  }

  if (status === 'unknown') return null;

  if (items !== null && items.length === 0) {
    return (
      <div className="feature">
        <EmptyState
          message="Counterarguments sent from the foot of an essay are held until they are approved. When any are published, they will be listed here."
          title="No published counterarguments yet."
        />
      </div>
    );
  }

  if (items === null) return null;

  return (
    <div className="feature">
      <p className="meta text-ivory/55">
        {items.length} published {items.length === 1 ? 'counterargument' : 'counterarguments'}
      </p>

      {groups.map(([targetId, list]) => {
        const target = targetId === 'unattached' ? undefined : getItemById(targetId);
        return (
          <section className="exchange-block" key={targetId}>
            <h2 className="room__section-title">
              {target ? (
                <TargetLink
                  roomId={target.room}
                  slug={target.slug}
                  title={target.title}
                />
              ) : (
                'A piece no longer in the archive'
              )}
            </h2>
            <ul className="responses">
              {list.map((item) => (
                <li className="response" key={item.id}>
                  <p className="response__meta">
                    <time dateTime={item.date}>{formatDate(item.date)}</time>
                    {item.displayName ? <span>· {item.displayName}</span> : <span>· Anonymous</span>}
                  </p>
                  <p className="response__body">{item.body}</p>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
