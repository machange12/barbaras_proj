import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/editorial/EmptyState';
import { allConcepts, allItems, getConcepts, isPublicPiece, isPublished } from '../../content';
import { getRoom, pathForSlug } from '../../content/rooms';
import { FeatureRoom } from '../room/RoomScaffold';

const room = getRoom('index');

function matches(haystack: string, needle: string): boolean {
  return haystack.toLowerCase().includes(needle);
}

/**
 * The Index — every concept and theme in the archive, searchable, with what
 * connects to each. Reads the same catalogue and relationship data as
 * Genealogy and the Red Thread; the filter runs entirely in the browser.
 */
export function ConceptIndexPage() {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<'all' | 'concepts' | 'pieces'>('all');

  const concepts = useMemo(() => getConcepts(allConcepts), []);
  const pieces = useMemo(() => allItems.filter(isPublicPiece), []);

  const needle = query.trim().toLowerCase();

  const filteredConcepts = useMemo(() => {
    if (!needle) return concepts;
    return concepts.filter(
      (concept) =>
        matches(concept.name, needle) || matches(concept.description, needle),
    );
  }, [concepts, needle]);

  const filteredPieces = useMemo(() => {
    if (!needle) return pieces;
    return pieces.filter(
      (piece) =>
        matches(piece.title, needle) ||
        matches(piece.summary ?? '', needle) ||
        piece.tags.some((tag) => matches(tag, needle)) ||
        piece.categories.some((category) => matches(category, needle)),
    );
  }, [pieces, needle]);

  const themes = useMemo(() => {
    const byTheme = new Map<string, typeof pieces>();
    for (const piece of filteredPieces) {
      for (const theme of [...piece.tags, ...piece.categories]) {
        const list = byTheme.get(theme) ?? [];
        list.push(piece);
        byTheme.set(theme, list);
      }
    }
    return [...byTheme.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [filteredPieces]);

  if (!room) return null;

  const total = filteredConcepts.length + filteredPieces.length;

  return (
    <div className="feature">
      <div className="index-controls">
        <label className="index-controls__label" htmlFor="index-search">
          Search concepts and themes
        </label>
        <input
          autoComplete="off"
          className="index-controls__input"
          id="index-search"
          onChange={(event) => setQuery(event.target.value)}
          placeholder="A word, a name, a tag…"
          type="search"
          value={query}
        />
        <div className="index-controls__scopes" role="group" aria-label="Limit the index to">
          {(['all', 'concepts', 'pieces'] as const).map((value) => (
            <button
              aria-pressed={scope === value}
              className="chip"
              key={value}
              onClick={() => setScope(value)}
              type="button"
            >
              {value === 'all' ? 'Everything' : value === 'concepts' ? 'Concepts' : 'Pieces'}
            </button>
          ))}
        </div>
      </div>

      {total === 0 ? (
        <EmptyState
          message={
            needle
              ? `Nothing in the archive matches “${query.trim()}”.`
              : room.emptyMessage
          }
          title={needle ? 'No match.' : room.emptyTitle}
        />
      ) : (
        <>
          {scope !== 'pieces' && filteredConcepts.length > 0 ? (
            <section className="index-section" id="concepts">
              <h2 className="room__section-title">
                Concepts ({filteredConcepts.length})
              </h2>
              <ul className="index-list">
                {filteredConcepts.map((concept) => (
                  <li id={`concept-${concept.slug}`} key={concept.id}>
                    <Link className="index-list__title" to={`/index#concept-${concept.slug}`}>
                      {concept.name}
                    </Link>
                    <p className="index-list__note">{concept.description}</p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {scope !== 'concepts' && (themes.length > 0 || filteredPieces.length > 0) ? (
            <section className="index-section" id="themes">
              <h2 className="room__section-title">
                Themes and pieces ({filteredPieces.length})
              </h2>

              {themes.length > 0 ? (
                <ul className="index-themes">
                  {themes.map(([theme, list]) => (
                    <li key={theme}>
                      <span className="index-themes__name">{theme}</span>
                      <span className="index-themes__count">{list.length}</span>
                    </li>
                  ))}
                </ul>
              ) : null}

              <ul className="index-list">
                {filteredPieces.map((piece) => (
                  <li key={piece.id}>
                    <Link
                      className="index-list__title"
                      to={pathForSlug(piece.room, piece.slug)}
                    >
                      {piece.title}
                    </Link>
                    <p className="index-list__note">
                      {[...piece.categories, ...piece.tags].join(' · ')}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}

      <p className="meta mt-10 text-ink/80">
        {allConcepts.length} concepts · {pieces.length} published pieces ·{' '}
        {allItems.filter((item) => !isPublished(item)).length} unfinished
      </p>
      <p className="meta mt-3 text-ink/80">
        Every concept also appears in Intellectual Genealogy and The Red Thread.
      </p>
    </div>
  );
}

/** The route element the router loads on demand: the frame around the feature. */
export default function ConceptIndexRoute() {
  return (
    <FeatureRoom roomId="index">
      <ConceptIndexPage />
    </FeatureRoom>
  );
}
