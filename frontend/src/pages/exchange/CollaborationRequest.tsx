import { useState, type FormEvent } from 'react';
import { site } from '../../content/site';

const SUBJECT = 'Collaboration request';

/**
 * The way to propose something new: a short letter, opened in the reader's
 * own mail app and addressed to the author. No account, no storage, no
 * pipeline to explain — the archive simply receives a letter.
 */
export function CollaborationRequest() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [issue, setIssue] = useState<string | null>(null);

  const lines = [message.trim()];
  if (name.trim()) lines.push('', `From ${name.trim()}`);
  if (email.trim()) lines.push(`Reply to ${email.trim()}`);

  const href = `mailto:${site.contactEmail}?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(
    lines.join('\n'),
  )}`;

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!message.trim()) {
      setIssue('Write a line or two about what you have in mind.');
      return;
    }
    setIssue(null);
    window.location.href = href;
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      <div className="form__row">
        <div className="form__field">
          <label className="form__label" htmlFor="collaboration-name">
            Name <span className="form__optional">(optional)</span>
          </label>
          <input
            autoComplete="name"
            className="form__input"
            id="collaboration-name"
            maxLength={80}
            onChange={(event) => setName(event.target.value)}
            value={name}
          />
        </div>

        <div className="form__field">
          <label className="form__label" htmlFor="collaboration-email">
            Email <span className="form__optional">(optional)</span>
          </label>
          <input
            autoComplete="email"
            className="form__input"
            id="collaboration-email"
            maxLength={120}
            onChange={(event) => setEmail(event.target.value)}
            type="email"
            value={email}
          />
        </div>
      </div>

      <div className="form__field">
        <label className="form__label" htmlFor="collaboration-message">
          What you have in mind
        </label>
        <textarea
          className="form__input form__input--tall"
          id="collaboration-message"
          maxLength={4000}
          onChange={(event) => {
            setMessage(event.target.value);
            if (issue) setIssue(null);
          }}
          placeholder="A piece, a conversation, a question worth working through together"
          rows={7}
          value={message}
        />
        {issue ? (
          <p className="form__error" role="alert">
            {issue}
          </p>
        ) : null}
      </div>

      <div className="form__actions">
        <button className="form__submit" type="submit">
          Open a letter
        </button>
        <p className="form__hint">
          Opens your mail app, addressed to {site.contactEmail}.
        </p>
      </div>
    </form>
  );
}
