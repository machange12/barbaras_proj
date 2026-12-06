import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ExchangeApiError,
  ExchangeUnavailableError,
  adminList,
  adminLogin,
  adminModerate,
  readAdminToken,
  storeAdminToken,
} from '../../lib/exchangeApi';
import {
  LIMITS,
  allowedActions,
  type ModerationAction,
  type SubmissionRecord,
  type SubmissionStatus,
} from '../../lib/exchangeRules';
import { probeExchange, useExchangeStatus } from '../../lib/exchangeStatus';
import { formatDate } from '../../lib/format';
import { pathForRoom } from '../../content/rooms';
import { site } from '../../content/site';
import { useDocumentTitle } from '../../lib/useDocumentTitle';

const TABS: (SubmissionStatus | 'all')[] = ['pending', 'approved', 'published', 'rejected', 'all'];

const ACTION_LABELS: Record<ModerationAction, string> = {
  approve: 'Approve',
  reject: 'Reject',
  publish: 'Publish',
  unpublish: 'Unpublish',
};

/**
 * The moderation console. The password is checked by the server — this page
 * holds a bearer token for as long as the tab lives, and every queue and
 * action call goes back to the API. With no API running it says so instead
 * of showing an empty queue that would look like "nothing to do".
 */
export function AdminExchangePage() {
  useDocumentTitle(`Moderation — ${site.masthead}`);

  const status = useExchangeStatus();
  const [token, setToken] = useState<string | null>(() => readAdminToken());
  const [password, setPassword] = useState('');
  const [items, setItems] = useState<SubmissionRecord[] | null>(null);
  const [tab, setTab] = useState<SubmissionStatus | 'all'>('pending');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(
    async (nextToken: string) => {
      try {
        const list = await adminList(nextToken);
        setItems(list);
        setError(null);
      } catch (err) {
        if (err instanceof ExchangeUnavailableError) {
          setItems(null);
          void probeExchange(true);
          setError(err.message);
          return;
        }
        if (err instanceof ExchangeApiError && err.status === 401) {
          storeAdminToken(null);
          setToken(null);
          setError('That session has expired. Sign in again.');
          return;
        }
        setError(err instanceof Error ? err.message : 'Could not load the queue.');
      }
    },
    [],
  );

  useEffect(() => {
    if (token) void refresh(token);
  }, [token, refresh]);

  async function handleLogin(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await adminLogin(password);
      storeAdminToken(result.token);
      setToken(result.token);
      setPassword('');
    } catch (err) {
      if (err instanceof ExchangeUnavailableError) {
        void probeExchange(true);
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Sign-in failed.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function moderate(id: string, action: ModerationAction): Promise<void> {
    if (!token) return;
    setBusy(true);
    setError(null);
    try {
      await adminModerate(token, id, action);
      await refresh(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That action failed.');
    } finally {
      setBusy(false);
    }
  }

  function signOut(): void {
    storeAdminToken(null);
    setToken(null);
    setItems(null);
  }

  const unavailable = status === 'unavailable';
  const queue = (items ?? []).filter((item) => tab === 'all' || item.status === tab);
  const counts = (items ?? []).reduce<Record<string, number>>((acc, item) => {
    acc[item.status] = (acc[item.status] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="admin">
      <header className="admin__head">
        <p className="kicker">Collaborations</p>
        <h1 className="admin__title">Moderation</h1>
        <p className="admin__lede">
          Nothing is public until it is approved here. Approve accepts a
          submission; Publish is the separate, second step that makes it visible.
        </p>
        <Link className="admin__back" to={pathForRoom('exchange')}>
          Return to Collaborations
        </Link>
      </header>

      {unavailable ? (
        <p className="notice notice--warn" role="status">
          <strong>The storage service is not running.</strong> Nothing can
          be moderated until <code>npm run exchange</code> is serving{' '}
          <code>/api/exchange</code>. This page will not show a fake empty queue.
        </p>
      ) : null}

      {status === 'unknown' && !token ? (
        <p className="notice">Checking whether storage is connected…</p>
      ) : null}

      {token ? (
        <>
          <div className="admin__bar">
            <div className="exchange-nav" role="group" aria-label="Filter by status">
              {TABS.map((value) => (
                <button
                  aria-pressed={tab === value}
                  className="exchange-nav__link"
                  key={value}
                  onClick={() => setTab(value)}
                  type="button"
                >
                  {value}
                  {value !== 'all' && counts[value] ? ` (${counts[value]})` : ''}
                </button>
              ))}
            </div>
            <div className="admin__bar-actions">
              <button
                className="admin__btn"
                disabled={busy}
                onClick={() => token && void refresh(token)}
                type="button"
              >
                Refresh
              </button>
              <button className="admin__btn" onClick={signOut} type="button">
                Sign out
              </button>
            </div>
          </div>

          {error ? (
            <p className="form__error" role="alert">
              {error}
            </p>
          ) : null}

          {items === null ? (
            <p className="notice">Loading the queue…</p>
          ) : queue.length === 0 ? (
            <p className="notice">
              Nothing with status <strong>{tab}</strong>. Switch tabs to see the rest.
            </p>
          ) : (
            <ul className="admin__list">
              {queue.map((item) => (
                <li className="admin-card" key={item.id}>
                  <div className="admin-card__head">
                    <span className={`admin-card__status admin-card__status--${item.status}`}>
                      {item.status}
                    </span>
                    <span className="admin-card__kind">{item.kind}</span>
                    <time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time>
                  </div>

                  {item.targetTitle ? (
                    <p className="admin-card__target">On: {item.targetTitle}</p>
                  ) : item.kind === 'correspondence' ? (
                    <p className="admin-card__target">Private correspondence</p>
                  ) : null}

                  {item.passage ? (
                    <blockquote className="response__passage">{item.passage}</blockquote>
                  ) : null}

                  <p className="admin-card__body">{item.body}</p>

                  <p className="admin-card__meta">
                    {item.name ? (
                      <>
                        From <strong>{item.name}</strong>
                        {item.nameConsent ? ' (consented to be named)' : ' (name withheld)'}
                        {' · '}
                      </>
                    ) : (
                      <>Anonymous · </>
                    )}
                    consent to publish: <strong>{item.consent ? 'yes' : 'NO'}</strong>
                    {item.email ? <> · {item.email}</> : null}
                  </p>

                  <div className="admin-card__actions">
                    {allowedActions(item.status).map((action) => (
                      <button
                        className={`admin__btn admin__btn--${action}`}
                        disabled={busy || (action === 'publish' && item.consent !== true)}
                        key={action}
                        onClick={() => void moderate(item.id, action)}
                        type="button"
                      >
                        {ACTION_LABELS[action]}
                      </button>
                    ))}
                  </div>

                  {item.consent !== true ? (
                    <p className="admin-card__note">
                      Cannot be published: the writer did not consent to publication.
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <form className="form admin__login" onSubmit={handleLogin}>
          <h2 className="room__section-title">Sign in</h2>
          <p className="form__hint">
            The password is set on the server as{' '}
            <code>EXCHANGE_ADMIN_PASSWORD</code>. Without it configured, the API
            refuses moderation entirely.
          </p>
          <div className="form__field">
            <label className="form__label" htmlFor="admin-password">
              Admin password
            </label>
            <input
              autoComplete="current-password"
              className="form__input"
              disabled={unavailable}
              id="admin-password"
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              value={password}
            />
          </div>
          {error ? (
            <p className="form__error" role="alert">
              {error}
            </p>
          ) : null}
          <div className="form__actions">
            <button
              className="form__submit"
              disabled={unavailable || busy || password.length === 0}
              type="submit"
            >
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </div>
        </form>
      )}

      <p className="meta mt-10 text-ink/80">
        Rate limit: {LIMITS.rateMax} submissions per {LIMITS.rateWindowMs / 60000} minutes per
        connection.
      </p>
    </div>
  );
}
