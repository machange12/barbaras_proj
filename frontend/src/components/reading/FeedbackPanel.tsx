import { useState } from 'react';
import { isPublished, type ArchiveItem } from '../../content';
import { SubmissionForm } from '../../pages/exchange/SubmissionForm';

/**
 * Per-piece feedback, at the foot of a published work: one line that opens
 * the response form in place. Nothing appears publicly until it is approved,
 * and drafts carry no feedback form at all. Correspondence is on About only.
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
