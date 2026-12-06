import { Link, useParams } from 'react-router-dom';
import { getItem } from '../../content';
import { getRoom, pathForRoom, pathForSlug, type RoomId } from '../../content/rooms';
import { EmptyState } from '../../components/editorial/EmptyState';
import { PublishedResponses } from './PublishedResponses';
import { SubmissionForm } from './SubmissionForm';

/**
 * Respond to one published piece: an interpretation, a counterargument, a
 * plain response, or an answer to a particular passage. Everything sent here
 * is held for moderation before it can appear.
 */
export function RespondPage() {
  const { roomId, slug } = useParams<{ roomId: string; slug: string }>();
  const item = roomId && slug ? getItem(roomId as RoomId, slug) : undefined;

  if (!item) {
    return (
      <div className="feature">
        <EmptyState
          message="Return to the room and choose a published piece to respond to."
          title="Nothing to respond to."
        />
        <Link className="room__turn mt-8" to={pathForRoom('exchange')}>
          Return to Collaborations
        </Link>
      </div>
    );
  }

  const room = getRoom(item.room);

  return (
    <div className="feature">
      <p className="meta text-ink/75">
        {room?.title ?? 'Archive'} ·{' '}
        <Link to={pathForSlug(item.room, item.slug)}>{item.title}</Link>
      </p>

      <SubmissionForm
        heading="Send a response for review"
        kinds={
          item.type === 'question'
            ? ['question-response', 'response', 'interpretation', 'counterargument', 'passage']
            : ['response', 'interpretation', 'counterargument', 'passage']
        }
        target={{ id: item.id, room: item.room, slug: item.slug, title: item.title }}
      />

      <section className="exchange-block mt-12">
        <h2 className="room__section-title">Published responses</h2>
        <PublishedResponses targetId={item.id} />
      </section>

      <Link className="room__turn mt-8" to={pathForRoom('exchange')}>
        Return to Collaborations
      </Link>
    </div>
  );
}
