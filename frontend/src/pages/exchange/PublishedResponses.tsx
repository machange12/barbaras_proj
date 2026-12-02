import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchPublished } from '../../lib/exchangeApi';
import { useExchangeStatus } from '../../lib/exchangeStatus';
import { formatDate } from '../../lib/format';
import type { PublicSubmission } from '../../lib/exchangeRules';
import { pathForSlug } from '../../content/rooms';
import type { RoomId } from '../../content/types';

const KIND_LABELS: Record<string, string> = {
  response: 'Response',
  interpretation: 'Interpretation',
  counterargument: 'Counterargument',
  passage: 'Response to a passage',
  'question-response': 'Reasoning',
};

/**
 * Published responses for one piece. Reads only the server's public
 * projection, so a pending or rejected submission can never appear here, and
 * correspondence can never appear anywhere.
 */
export function PublishedResponses({ targetId }: { targetId: string }) {
  const status = useExchangeStatus();
  const [items, setItems] = useState<PublicSubmission[] | null>(null);

  useEffect(() => {
    if (status !== 'available') {
      setItems(null);
      return;
    }
    let alive = true;
    fetchPublished(targetId)
      .then((next) => {
        if (alive) setItems(next);
      })
      .catch(() => {
        if (alive) setItems(null);
      });
    return () => {
      alive = false;
    };
  }, [status, targetId]);

  if (status === 'unknown') return null;

  if (status === 'unavailable') {
    return (
      <p className="notice notice--warn">
        Responses are not connected in this deployment: no storage endpoint
        answered, so nothing can be listed here.
      </p>
    );
  }

  if (items === null) return null;

  if (items.length === 0) {
    return (
      <p className="meta text-ivory/45">
        No published responses yet. Everything sent is held for approval first.
      </p>
    );
  }

  return (
    <ul className="responses">
      {items.map((item) => (
        <li className="response" key={item.id}>
          <p className="response__meta">
            <span className="response__kind">{KIND_LABELS[item.kind] ?? item.kind}</span>
            <time dateTime={item.date}>{formatDate(item.date)}</time>
            {item.displayName ? <span>· {item.displayName}</span> : <span>· Anonymous</span>}
          </p>
          {item.passage ? <blockquote className="response__passage">{item.passage}</blockquote> : null}
          <p className="response__body">{item.body}</p>
        </li>
      ))}
    </ul>
  );
}

/** Target header used by the archive screens. */
export function TargetLink({
  roomId,
  slug,
  title,
}: {
  roomId: RoomId;
  slug: string;
  title: string;
}) {
  return <Link to={pathForSlug(roomId, slug)}>{title}</Link>;
}
