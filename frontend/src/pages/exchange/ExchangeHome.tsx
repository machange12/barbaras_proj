import { Link } from 'react-router-dom';
import { getQuestions } from '../../content';
import { getRoom, pathForRoom, pathForSlug } from '../../content/rooms';

const room = getRoom('exchange');
const root = pathForRoom('exchange');

/**
 * Collaborations — what it is, how it works, and where to go next.
 * The rules live here so every screen can link back to one place.
 */
export function ExchangeHome() {
  const questions = getQuestions();

  return (
    <div className="feature">
      <section className="exchange-block">
        <h2 className="room__section-title">How this works</h2>
        <ol className="exchange-rules">
          <li>
            <strong>No account.</strong> Write under your own name, a name you choose,
            or none at all.
          </li>
          <li>
            <strong>Nothing is public until it is approved.</strong> Every submission
            is held as <em>pending</em>. It is only published after an explicit
            approval, and it can be withdrawn again.
          </li>
          <li>
            <strong>Consent comes first.</strong> Publication requires your consent.
            Your name is only ever shown if you separately consent to that.
          </li>
          <li>
            <strong>Correspondence stays private.</strong> Private correspondence is
            never listed, never published, and never appears in any public view.
          </li>
        </ol>
      </section>

      <section className="exchange-block">
        <h2 className="room__section-title">The screens</h2>
        <ul className="exchange-links">
          <li>
            <Link className="room__turn" to={`${root}/questions`}>
              Question Room — questions put to readers, and where to answer them
            </Link>
          </li>
          <li>
            <Link className="room__turn" to={`${root}/counterarguments`}>
              Counterargument Archive — published disagreements, essay by essay
            </Link>
          </li>
          <li>
            <Link className="room__turn" to={`${root}/correspondence`}>
              Correspondence — private, never published
            </Link>
          </li>
          <li>
            <Link className="room__turn" to={pathForRoom('essays')}>
              Or respond from the foot of any published piece
            </Link>
          </li>
        </ul>
      </section>

      <section className="exchange-block">
        <h2 className="room__section-title">The Question Room</h2>
        {questions.length === 0 ? (
          <p className="room__lede">
            {room?.emptyMessage ?? 'No questions have been published yet.'}
          </p>
        ) : (
          <ul className="room-recent">
            {questions.map((question) => (
              <li key={question.id}>
                <Link
                  className="room-recent__link"
                  data-entry-slug={question.slug}
                  to={pathForSlug('exchange', question.slug)}
                >
                  <span className="room-recent__title">{question.title}</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="meta mt-10 text-ink/80">
        Submissions are stored by a local file-backed service. If that service is
        not running in this deployment, the forms say so instead of accepting
        anything.
      </p>
    </div>
  );
}
