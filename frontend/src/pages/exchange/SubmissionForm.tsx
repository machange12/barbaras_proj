import { useRef, useState, type FormEvent } from 'react';
import { ExchangeApiError, ExchangeUnavailableError, submitSubmission } from '../../lib/exchangeApi';
import {
  LIMITS,
  validateSubmissionInput,
  type RuleIssue,
  type SubmissionKind,
} from '../../lib/exchangeRules';
import { probeExchange, useExchangeStatus } from '../../lib/exchangeStatus';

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
 * The single submission form used by every Exchange screen.
 *
 * It refuses to pretend: with no storage behind it, the fields are disabled
 * and the notice says exactly what is missing. With storage, it validates
 * client-side, then sends and reports only what the server said.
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
    if (!connected || busy) return;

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
          <strong>Submissions are not connected in this deployment.</strong> No
          storage endpoint answered at <code>/api/exchange</code>, so this form
          will not accept anything — sending would only pretend. To enable it,
          run the local API (<code>npm run exchange</code> in <code>frontend/</code>)
          or point the site at a host that serves it.
        </p>
      ) : null}

      {checking ? (
        <p className="notice" role="status">
          Checking whether storage is connected…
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
              disabled={!connected}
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
              disabled={!connected}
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
            disabled={!connected}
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
              disabled={!connected}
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
              disabled={!connected}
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
            disabled={!connected}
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
              disabled={!connected}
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
            disabled={!connected || busy}
            type="submit"
          >
            {busy ? 'Sending…' : 'Send for review'}
          </button>
          <p className="form__hint">
            {connected
              ? 'Held for moderation. Nothing is published until it is approved.'
              : 'Disabled until storage is connected.'}
          </p>
        </div>

        <p aria-live="polite" className="form__success" role="status">
          {sent
            ? 'Received. It is held as pending and will not appear publicly unless it is approved.'
            : ''}
        </p>
      </form>

      <p className="notice notice--privacy">
        <strong>Privacy.</strong> Anonymous submissions are allowed. An email
        address, if you give one, is used only if the author needs to reply and
        is never published. Your IP address is not stored — it is used only to
        rate-limit abuse during the request. Correspondence is kept separate from
        public responses and is never listed publicly.
      </p>
    </div>
  );
}
