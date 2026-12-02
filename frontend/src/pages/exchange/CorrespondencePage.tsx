import { SubmissionForm } from './SubmissionForm';

/**
 * Correspondence — private letters to the author. There is no public list on
 * this page (or anywhere): correspondence is stored for the author's eyes
 * only and never enters the public projection.
 */
export function CorrespondencePage() {
  return (
    <div className="feature">
      <p className="notice">
        <strong>Private.</strong> Correspondence goes straight to the author and is
        never published, never listed, and never shown to other readers. If you
        would rather have a public exchange, use the response form on a piece
        instead.
      </p>

      <SubmissionForm
        fixedKind="correspondence"
        heading="Write to the author"
      />
    </div>
  );
}
