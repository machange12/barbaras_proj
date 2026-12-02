import { Component, type ReactNode } from 'react';

type Props = {
  children: ReactNode;
};

type State = {
  error: Error | null;
};

/**
 * Guards a lazily-loaded route chunk.
 *
 * A room, screen or reading view is fetched on demand, so a dropped connection
 * can fail the fetch rather than render. React caches a failed chunk and will
 * not retry it, so the honest recovery is a reload — and the shell around the
 * failure stays exactly where it was instead of the page going blank.
 */
export class ChunkBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error): void {
    console.error('A page chunk failed to load.', error);
  }

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="chunk-boundary" role="alert">
        <p className="chunk-boundary__title">This page did not load.</p>
        <p className="chunk-boundary__note">
          The connection dropped before the page arrived. Nothing has been lost —
          reloading will fetch it again.
        </p>
        <button className="chunk-boundary__action" onClick={() => window.location.reload()} type="button">
          Reload the page
        </button>
      </div>
    );
  }
}
