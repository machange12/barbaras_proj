import { site } from '../../content/site';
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
        <strong>Private.</strong> A letter goes straight to the author and is never
        published, never listed, and never shown to other readers. If you would
        rather have a public exchange, respond from the foot of a piece instead.
      </p>

      <SubmissionForm fixedKind="correspondence" heading="Write to the author" />

      <p className="meta text-ink/80">
        Prefer your own mail app?{' '}
        <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>
      </p>
    </div>
  );
}
