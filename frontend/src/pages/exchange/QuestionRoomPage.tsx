import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getQuestions } from '../../content';
import { EmptyState } from '../../components/editorial/EmptyState';
import { formatDate } from '../../lib/format';
import { getRoom, pathForRoom, pathForSlug } from '../../content/rooms';

const room = getRoom('exchange');
const root = pathForRoom('exchange');

/**
 * The Question Room — questions the author puts to readers, with the reasoning
 * readers send back. Questions are static, authored content; answers arrive
 * through Collaborations and stay unpublished until approved.
 */
export function QuestionRoomPage() {
  const questions = getQuestions();

  if (questions.length === 0) {
    return (
      <div className="feature">
        <EmptyState message={room?.emptyMessage ?? ''} title={room?.emptyTitle ?? ''} />
      </div>
    );
  }

  return (
    <div className="feature">
      <p className="meta text-ink/75">
        {questions.length} {questions.length === 1 ? 'question' : 'questions'} published ·
        answers are held for approval
      </p>

      <ul className="question-list">
        {questions.map((question) => (
          <li className="question-card" key={question.id}>
            <p className="question-card__meta">
              <time dateTime={question.date}>{formatDate(question.date)}</time>
            </p>
            <h2 className="question-card__title">
              <Link data-entry-slug={question.slug} to={pathForSlug('exchange', question.slug)}>
                {question.title}
              </Link>
            </h2>
            {question.summary ? (
              <p className="question-card__summary">{question.summary}</p>
            ) : null}
            <div className="question-card__actions">
              <Link
                className="room__turn"
                to={`${root}/respond/${question.room}/${question.slug}`}
              >
                Submit your reasoning
                <ArrowUpRight aria-hidden="true" size={14} strokeWidth={1.5} />
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
