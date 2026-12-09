import { useState } from 'react';
import { isPublished, type ArchiveItem } from '../../content';
import { SubmissionForm } from '../../pages/exchange/SubmissionForm';

/**
 * The response form at the foot of a published piece, sitting inside the
 * piece's Responses section so what has already been said and what can be
 * said live under one heading. Drafts carry no form at all.
 */
export function ResponseComposer({ entry }: { entry: ArchiveItem }) {
  const [open, setOpen] = useState(false);

  if (!isPublished(entry)) return null;

  if (!open) {
    return (
      <p className="reading__respond">
        <button
          aria-expanded={false}
          className="reading__link"
          onClick={() => setOpen(true)}
          type="button"
        >
          Respond to this piece
        </button>
        <span className="reading__connection-kind">
          held for approval before it appears
        </span>
      </p>
    );
  }

  return (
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
  );
}
