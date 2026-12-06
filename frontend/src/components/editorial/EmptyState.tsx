export function EmptyState({
  title,
  message,
  tone = 'dark',
}: {
  title: string;
  message: string;
  tone?: 'dark' | 'paper';
}) {
  const paper = tone === 'paper';

  return (
    <div className={`empty-state ${paper ? 'empty-state--paper' : ''}`}>
      <span aria-hidden="true" className="empty-state__rule" />
      <h2 className="mt-4 font-display text-2xl text-wine sm:text-3xl">{title}</h2>
      <p className="mt-3 max-w-xl text-base leading-relaxed text-ink/75">{message}</p>
    </div>
  );
}
