import { useState, type FormEvent } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';
import { EmptyState } from '../../components/editorial/EmptyState';
import { getRoom, pathForSlug } from '../../content/rooms';
import { getUnfinishedItems } from '../../content';
import { formatDate } from '../../lib/format';
import {
  isOwnerCredentialConfigured,
  isOwnerLoginConfigured,
  isOwnerUnlocked,
  lockOwner,
  loginOwner,
  unlockOwner,
} from '../../lib/owner';
import { RoomScaffold } from '../room/RoomScaffold';

const room = getRoom('unfinished');

/**
 * The passphrase / login on the door. The archive itself ships in the bundle
 * (see `lib/owner.ts`), so this is a latch: it keeps drafts out of ordinary
 * navigation and out of casual deep links, and it opens for this tab only.
 * Prefers the owner's email + password when the build has them; falls back
 * to the gate passphrase. With neither configured the gate fails closed.
 */
function OwnerGate({ onUnlock }: { onUnlock: () => void }) {
  const configuredLogin = isOwnerLoginConfigured();
  const configured = isOwnerCredentialConfigured();
  const [email, setEmail] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [password, setPassword] = useState('');
  const [wrong, setWrong] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const ok = configuredLogin
      ? loginOwner(email, password)
      : unlockOwner(passphrase);
    if (ok) {
      setWrong(false);
      onUnlock();
      return;
    }
    setWrong(true);
  };

  return (
    <form className="form" onSubmit={submit}>
      <p className="form__target">Owner only · private login</p>
      <p className="room__lede">
        This room holds the drafts and unfinished work. It stays out of the
        book's navigation until the owner signs in.
      </p>
      {configured ? (
        configuredLogin ? (
          <>
            <div className="form__field">
              <label className="form__label" htmlFor="owner-email">
                Email
              </label>
              <input
                autoComplete="username"
                className="form__input"
                id="owner-email"
                onChange={(event) => {
                  setEmail(event.target.value);
                  setWrong(false);
                }}
                type="email"
                value={email}
              />
            </div>
            <div className="form__field">
              <label className="form__label" htmlFor="owner-password">
                Password
              </label>
              <input
                autoComplete="current-password"
                className="form__input"
                id="owner-password"
                onChange={(event) => {
                  setPassword(event.target.value);
                  setWrong(false);
                }}
                type="password"
                value={password}
              />
            </div>
          </>
        ) : (
          <div className="form__field">
            <label className="form__label" htmlFor="owner-passphrase">
              Passphrase
            </label>
            <input
              autoComplete="current-password"
              className="form__input"
              id="owner-passphrase"
              onChange={(event) => {
                setPassphrase(event.target.value);
                setWrong(false);
              }}
              type="password"
              value={passphrase}
            />
          </div>
        )
      ) : (
        <p className="form__error" role="status">
          This build has no owner credentials configured. Set VITE_OWNER_EMAIL
          and VITE_OWNER_PASSWORD (or VITE_OWNER_PASSPHRASE) before building.
        </p>
      )}
      {wrong ? (
        <p className="form__error" role="alert">
          Those details do not open the archive.
        </p>
      ) : null}
      <div className="form__actions">
        <button className="form__submit" disabled={!configured} type="submit">
          Open the archive
        </button>
      </div>
    </form>
  );
}

/**
 * The Unfinished Archive — drafts and works in progress, kept as they are.
 * Anything with `status: draft` appears here wherever else it is catalogued,
 * which is the one place a draft can be read, and only once the owner has
 * signed in during this tab.
 */
export function UnfinishedArchivePage() {
  const [unlocked, setUnlocked] = useState(() => isOwnerUnlocked());

  if (!room) return null;

  const items = unlocked ? getUnfinishedItems() : [];

  const close = () => {
    lockOwner();
    setUnlocked(false);
  };

  return (
    <>
      <RoomScaffold
        count={unlocked ? items.length : undefined}
        room={room}
        wrap={false}
      >
        {!unlocked ? (
          <OwnerGate onUnlock={() => setUnlocked(true)} />
        ) : (
          <>
            <div className="form__actions mt-6">
              <button className="chunk-boundary__action" onClick={close} type="button">
                Close the archive
              </button>
            </div>
            {items.length === 0 ? (
              <EmptyState message={room.emptyMessage} title={room.emptyTitle} />
            ) : (
              <ul className="unfinished-grid">
                {items.map((item) => (
                  <li className="unfinished-card" key={item.id}>
                    <div className="unfinished-card__meta">
                      <span className="unfinished-card__status">
                        {item.status === 'draft' ? 'Draft' : 'In progress'}
                      </span>
                      <time dateTime={item.date}>{formatDate(item.date)}</time>
                    </div>
                    <h2 className="unfinished-card__title">
                      <Link data-entry-slug={item.slug} to={pathForSlug('unfinished', item.slug)}>
                        {item.title}
                      </Link>
                    </h2>
                    {item.summary ? (
                      <p className="unfinished-card__summary">{item.summary}</p>
                    ) : null}
                    <span aria-hidden="true" className="unfinished-card__mark">
                      <ArrowUpRight size={16} strokeWidth={1.4} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </RoomScaffold>
      {unlocked ? <Outlet /> : null}
    </>
  );
}
