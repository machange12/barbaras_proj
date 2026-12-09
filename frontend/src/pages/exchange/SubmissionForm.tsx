import { useRef, useState, type FormEvent } from 'react';
import { ExchangeApiError, ExchangeUnavailableError, submitSubmission } from '../../lib/exchangeApi';
import {
  LIMITS,
  validateSubmissionInput,
  type RuleIssue,
  type SubmissionKind,
} from '../../lib/exchangeRules';
import { probeExchange, useExchangeStatus } from '../../lib/exchangeStatus';
import { site } from '../../content/site';

export type FormTarget = {
  id: string;
  room: string;
  slug: string;
  title: string;
};

const KIND_LABELS: Record<SubmissionKind, string> = {
  response: 'Response',
  interpretation: 'Interpretation',
  counterargument: 'Counterargument',
  passage: 'Response to a passage',
  'question-response': 'Reasoning',
  correspondence: 'Private correspondence',
};

const DEFAULT_KINDS: SubmissionKind[] = [
  'response',
  'interpretation',
  'counterargument',
  'passage',
];

/**
 * The single submission form used by every response and letter.
 *
 * It validates what the reader wrote, sends it, and reports only what came
 * back. When nothing is listening, it says so in one line and offers the
 * author's address instead — never a technical explanation.
 */
export function SubmissionForm({
  fixedKind,
  kinds = DEFAULT_KINDS,
  target,
  showTarget = true,
  heading,
}: {
  /** lock the kind (Correspondence, per-piece responses) */
  fixedKind?: SubmissionKind;
  kinds?: SubmissionKind[];
  target?: FormTarget;
  showTarget?: boolean;
  heading?: string;
}) {
  const status = useExchangeStatus();
  const [connectionLost, setConnectionLost] = useState(false);
  const [kind, setKind] = useState<SubmissionKind>(fixedKind ?? kinds[0]);
  const [body, setBody] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [passage, setPassage] = useState('');
  const [consent, setConsent] = useState(false);
  const [nameConsent, setNameConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [issues, setIssues] = useState<RuleIssue[]>([]);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const startedAtRef = useRef<number>(Date.now());

  const connected = status === 'available' && !connectionLost;
  const checking = status === 'unknown' && !connectionLost;
  const unavailable = status === 'unavailable' || connectionLost;

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (checking || busy) return;

    /* Nothing is listening: hand the same note to the reader's own mail app
       rather than swallowing it behind a disabled button. */
    if (!connected) {
      if (!body.trim()) {
        setIssues([{ field: 'body', message: 'Write your note first.' }]);
        return;
      }
      const lines: string[] = [];
      if (passage.trim()) lines.push(`> ${passage.trim()}`, '');
      lines.push(body.trim());
      if (name.trim()) lines.push('', `From ${name.trim()}`);
      if (email.trim()) lines.push(`Reply to ${email.trim()}`);
      const subject = target ? `${KIND_LABELS[kind]} — ${target.title}` : KIND_LABELS[kind];
      setIssues([]);
      window.location.href = `mailto:${site.contactEmail}?subject=${encodeURIComponent(
        subject,
      )}&body=${encodeURIComponent(lines.join('\n'))}`;
      return;
    }

    const payload = {
      kind,
      body,
      name: name || undefined,
      email: email || undefined,
      consent,
      nameConsent: name ? nameConsent : undefined,
      targetId: target?.id,
      targetRoom: target?.room,
      targetSlug: target?.slug,
      targetTitle: target?.title,
      passage: passage || undefined,
      website: honeypot,
      startedAt: startedAtRef.current,
    };

    const found = validateSubmissionInput(payload);
    if (found.length > 0) {
      setIssues(found);
      setSent(false);
      return;
    }

    setBusy(true);
    setIssues([]);
    setSent(false);
    try {
      await submitSubmission(payload as Parameters<typeof submitSubmission>[0]);
      setSent(true);
      setBody('');
      setPassage('');
      setConsent(false);
      setNameConsent(false);
      setIssues([]);
      startedAtRef.current = Date.now();
    } catch (error) {
      if (error instanceof ExchangeUnavailableError) {
        setConnectionLost(true);
        void probeExchange(true);
      }
      const message =
        error instanceof ExchangeApiError || error instanceof ExchangeUnavailableError
          ? error.message
          : 'Something went wrong sending that. Nothing was stored.';
      setIssues([{ field: 'form', message }]);
    } finally {
      setBusy(false);
    }
  }

  const fieldIssue = (field: string): string | undefined =>
    issues.find((issue) => issue.field === field)?.message;

  return (
    <div className="submission">
      {heading ? <h2 className="room__section-title">{heading}</h2> : null}

      {unavailable ? (
        <p className="notice notice--warn" role="status">
          <strong>This form is not connected here.</strong> Send your note by email
          instead — <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a> —
          and it will reach the author just the same.
        </p>
      ) : null}

      {checking ? (
        <p className="notice" role="status">
          One moment…
        </p>
      ) : null}

      <form className="form" onSubmit={handleSubmit}>
        {target && showTarget ? (
          <p className="form__target">
            In reply to <strong>{target.title}</strong>
          </p>
        ) : null}

        {!fixedKind && kinds.length > 1 ? (
          <div className="form__field">
            <label className="form__label" htmlFor="submission-kind">
              What is this
            </label>
            <select
              className="form__input"
              disabled={checking}
              id="submission-kind"
              onChange={(event) => setKind(event.target.value as SubmissionKind)}
              value={kind}
            >
              {kinds.map((option) => (
                <option key={option} value={option}>
                  {KIND_LABELS[option]}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <input name="kind" type="hidden" value={kind} />
        )}

        {kind === 'passage' ? (
          <div className="form__field">
            <label className="form__label" htmlFor="submission-passage">
              The passage you are answering
            </label>
            <textarea
              className="form__input"
              disabled={checking}
              id="submission-passage"
              maxLength={LIMITS.passage}
              onChange={(event) => setPassage(event.target.value)}
              placeholder="Quote the lines you are responding to"
              rows={3}
              value={passage}
            />
            {fieldIssue('passage') ? (
              <p className="form__error" role="alert">
                {fieldIssue('passage')}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="form__field">
          <label className="form__label" htmlFor="submission-body">
            Your {kind === 'correspondence' ? 'letter' : 'response'}
          </label>
          <textarea
            className="form__input form__input--tall"
            disabled={checking}
            id="submission-body"
            maxLength={LIMITS.body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Write as much or as little as you like"
            rows={8}
            value={body}
          />
          <p className="form__hint">{LIMITS.body - body.length} characters left</p>
          {fieldIssue('body') ? (
            <p className="form__error" role="alert">
              {fieldIssue('body')}
            </p>
          ) : null}
        </div>

        <div className="form__row">
          <div className="form__field">
            <label className="form__label" htmlFor="submission-name">
              Name <span className="form__optional">(optional)</span>
            </label>
            <input
              autoComplete="name"
              className="form__input"
              disabled={checking}
              id="submission-name"
              maxLength={LIMITS.name}
              onChange={(event) => setName(event.target.value)}
              value={name}
            />
            {fieldIssue('name') ? (
              <p className="form__error" role="alert">
                {fieldIssue('name')}
              </p>
            ) : null}
          </div>

          <div className="form__field">
            <label className="form__label" htmlFor="submission-email">
              Email <span className="form__optional">(optional, never published)</span>
            </label>
            <input
              autoComplete="email"
              className="form__input"
              disabled={checking}
              id="submission-email"
              maxLength={LIMITS.email}
              onChange={(event) => setEmail(event.target.value)}
              type="email"
              value={email}
            />
            {fieldIssue('email') ? (
              <p className="form__error" role="alert">
                {fieldIssue('email')}
              </p>
            ) : null}
          </div>
        </div>

        <div className="form__field form__check">
          <input
            checked={consent}
            disabled={checking}
            id="submission-consent"
            onChange={(event) => setConsent(event.target.checked)}
            type="checkbox"
          />
          <label htmlFor="submission-consent">
            I consent to this being held for review, and published only if it is
            approved. I understand nothing appears until then.
          </label>
        </div>
        {fieldIssue('consent') ? (
          <p className="form__error" role="alert">
            {fieldIssue('consent')}
          </p>
        ) : null}

        {name.trim() ? (
          <div className="form__field form__check">
            <input
              checked={nameConsent}
              disabled={checking}
              id="submission-name-consent"
              onChange={(event) => setNameConsent(event.target.checked)}
              type="checkbox"
            />
            <label htmlFor="submission-name-consent">
              I consent to my name being published alongside this.
            </label>
          </div>
        ) : null}

        {/* honeypot: hidden from people, tempting to bots */}
        <div aria-hidden="true" className="form__honeypot">
          <label htmlFor="submission-website">Leave this field empty</label>
          <input
            autoComplete="off"
            id="submission-website"
            onChange={(event) => setHoneypot(event.target.value)}
            tabIndex={-1}
            value={honeypot}
          />
        </div>

        {fieldIssue('form') ? (
          <p className="form__error" role="alert">
            {fieldIssue('form')}
          </p>
        ) : null}
        {fieldIssue('website') ? (
          <p className="form__error" role="alert">
            {fieldIssue('website')}
          </p>
        ) : null}
        {fieldIssue('startedAt') ? (
          <p className="form__error" role="alert">
            {fieldIssue('startedAt')}
          </p>
        ) : null}

        <div className="form__actions">
          <button
            className="form__submit"
            disabled={checking || busy}
            type="submit"
          >
            {busy ? 'Sending…' : connected ? 'Send for review' : 'Open a letter'}
          </button>
          <p className="form__hint">
            {connected
              ? 'Held for approval. Nothing appears until it is approved.'
              : 'Opens your mail app with what you have written.'}
          </p>
        </div>

        <p aria-live="polite" className="form__success" role="status">
          {sent ? 'Received. It is held for approval and appears only once it is approved.' : ''}
        </p>
      </form>

      <p className="notice notice--privacy">
        <strong>Privacy.</strong> Writing anonymously is fine. An email address, if
        you give one, is used only to reply and is never published. Correspondence
        is kept apart from public responses and is never listed.
      </p>
    </div>
  );
}
