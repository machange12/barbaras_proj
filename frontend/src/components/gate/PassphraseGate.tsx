import { useId, useState, type FormEvent } from 'react';

/**
 * The passphrase on a door: one field, one control, and an error that says
 * nothing about what is behind it. Used by the members' gate; the owner's
 * gate at `/unfinished` keeps its own copy of the same form.
 *
 * When `configured` is false the build has no passphrase in its environment
 * and the gate fails closed with an explicit notice — it never accepts a
 * guess.
 */
export function PassphraseGate({
  target,
  copy,
  submitLabel,
  unlock,
  onUnlock,
  configured = true,
  notConfiguredMessage = 'This build has no passphrase configured. Set it in the environment before building.',
}: {
  /** the line above the field, e.g. "Members only · passphrase required" */
  target: string;
  /** one sentence about what the passphrase opens */
  copy: string;
  submitLabel: string;
  /** returns true when the passphrase is accepted */
  unlock: (value: string) => boolean;
  onUnlock: () => void;
  /** false when the build was made without a passphrase — fail closed */
  configured?: boolean;
  /** shown instead of the field when `configured` is false */
  notConfiguredMessage?: string;
}) {
  const id = useId();
  const [guess, setGuess] = useState('');
  const [wrong, setWrong] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (unlock(guess)) {
      setWrong(false);
      onUnlock();
      return;
    }
    setWrong(true);
  };

  return (
    <form className="form" onSubmit={submit}>
      <p className="form__target">{target}</p>
      <p className="room__lede">{copy}</p>
      {configured ? (
        <div className="form__field">
          <label className="form__label" htmlFor={id}>
            Passphrase
          </label>
          <input
            autoComplete="current-password"
            className="form__input"
            id={id}
            onChange={(event) => {
              setGuess(event.target.value);
              setWrong(false);
            }}
            type="password"
            value={guess}
          />
          {wrong ? (
            <p className="form__error" role="alert">
              That passphrase does not open the library.
            </p>
          ) : null}
        </div>
      ) : (
        <p className="form__error" role="status">
          {notConfiguredMessage}
        </p>
      )}
      <div className="form__actions">
        <button className="form__submit" disabled={!configured} type="submit">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
