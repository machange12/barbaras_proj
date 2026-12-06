import { useState } from 'react';
import { isPublished, type ArchiveItem } from '../../content';
import { site } from '../../content/site';
import { SubmissionForm } from '../../pages/exchange/SubmissionForm';

/**
 * Per-piece feedback, at the foot of a published work: one line that opens
 * the response form in place, and the archive's own address for anyone who
 * would rather write a letter. Nothing appears publicly until it is approved,
 * and drafts carry no feedback form at all.
 */
export function FeedbackPanel({ entry }: { entry: ArchiveItem }) {
  const [open, setOpen] = useState(false);

  if (!isPublished(entry)) return null;

  return (
    <section aria-labelledby="reading-feedback" className="reading__section">
      <h2 className="reading__section-title" id="reading-feedback">
        Feedback
      </h2>

      {!open ? (
        <>
          <p className="reading__respond">
            <button
              aria-expanded={false}
              className="reading__link"
              onClick={() => setOpen(true)}
              type="button"
            >
              Leave feedback on this piece
            </button>
            <span className="reading__connection-kind">
              held for approval before it appears
            </span>
          </p>
          <p className="reading__feedback-note">
            Or write to the archive at{' '}
            <a className="reading__link reading__link--inline" href={`mailto:${site.contactEmail}`}>
              {site.contactEmail}
            </a>
          </p>
        </>
      ) : (
        <>
          <SubmissionForm
            fixedKind="response"
            showTarget={false}
            target={{
              id: entry.id,
              room: entry.room,
              slug: entry.slug,
              title: entry.title,
            }}
          />
          <p className="reading__respond">
            <button
              aria-expanded
              className="reading__link"
              onClick={() => setOpen(false)}
              type="button"
            >
              Hide the form
            </button>
          </p>
        </>
      )}
    </section>
  );
}
