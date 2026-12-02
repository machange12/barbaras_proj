import { useState, type CSSProperties } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { EmptyState } from '../../components/editorial/EmptyState';
import {
  DEFAULT_BOOK_FILTERS,
  authorsOf,
  filterBooks,
  isFiltered,
  type BookSort,
} from '../../content/catalogue';
import { getItemsByRoom } from '../../content';
import { getRoom, pathForSlug } from '../../content/rooms';
import { RoomScaffold } from '../room/RoomScaffold';

/**
 * Books — the shelf. Records stand as spines on planks; the filters above the
 * shelf narrow what is shown and nothing else. With no records the room falls
 * back to its own labelled empty state and the controls do not appear at all,
 * so the shelf never pretends to hold something it does not.
 */

/** Deterministic spine height from the record's id — the shelf looks organic
 *  but the same book always stands the same height. */
function spineHeight(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  const steps = [0, 1, 2, 1, 3];
  const step = steps[hash % steps.length];
  return `${13 + step * 1.7}rem`;
}

export function BooksShelfPage() {
  const room = getRoom('books');
  const books = room ? getItemsByRoom(room.id) : [];

  const [query, setQuery] = useState(DEFAULT_BOOK_FILTERS.query);
  const [author, setAuthor] = useState<string | null>(DEFAULT_BOOK_FILTERS.author);
  const [sort, setSort] = useState<BookSort>(DEFAULT_BOOK_FILTERS.sort);

  const visible = filterBooks(books, { query, author, sort });
  const authors = authorsOf(books);
  const filtered = isFiltered({ query, author, sort });

  if (!room) return null;

  const clear = () => {
    setQuery(DEFAULT_BOOK_FILTERS.query);
    setAuthor(DEFAULT_BOOK_FILTERS.author);
    setSort(DEFAULT_BOOK_FILTERS.sort);
  };

  return (
    <>
      <RoomScaffold count={books.length} room={room}>
        {books.length === 0 ? (
          <EmptyState message={room.emptyMessage} title={room.emptyTitle} />
        ) : (
          <div className="shelf-room">
            <div className="shelf-filters">
              <div className="shelf-filters__row">
                <label className="shelf-filter" htmlFor="book-search">
                  <span className="shelf-filter__label">Search the shelf</span>
                  <input
                    id="book-search"
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Title, author, tag…"
                    type="search"
                    value={query}
                  />
                </label>

                <label className="shelf-filter" htmlFor="book-sort">
                  <span className="shelf-filter__label">Order</span>
                  <select
                    id="book-sort"
                    onChange={(event) => setSort(event.target.value as BookSort)}
                    value={sort}
                  >
                    <option value="recent">Newest record first</option>
                    <option value="title">Title A–Z</option>
                    <option value="author">Author A–Z</option>
                  </select>
                </label>
              </div>

              {authors.length > 0 ? (
                <div aria-label="Filter by author" className="shelf-chips" role="group">
                  <button
                    aria-pressed={author === null}
                    className="shelf-chip"
                    onClick={() => setAuthor(null)}
                    type="button"
                  >
                    All authors
                  </button>
                  {authors.map((name) => (
                    <button
                      aria-pressed={author === name}
                      className="shelf-chip"
                      key={name}
                      onClick={() => setAuthor(author === name ? null : name)}
                      type="button"
                    >
                      {name}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <p aria-live="polite" className="shelf-count meta">
              {filtered
                ? `Showing ${visible.length} of ${books.length} ${books.length === 1 ? 'book' : 'books'}`
                : `${books.length} ${books.length === 1 ? 'book' : 'books'} on the shelf`}
            </p>

            {visible.length === 0 ? (
              <div className="shelf-none">
                <p className="room__lede">No book on the shelf answers to that.</p>
                <button className="room__turn" onClick={clear} type="button">
                  Clear the filters
                </button>
              </div>
            ) : (
              <ul aria-label="Books on the shelf" className="shelf">
                {visible.map((book) => (
                  <li
                    className="shelf__slot"
                    key={book.id}
                    style={{ '--book-h': spineHeight(book.id) } as CSSProperties}
                  >
                    <Link
                      className="shelf__book"
                      data-entry-slug={book.slug}
                      to={pathForSlug(book.room, book.slug)}
                    >
                      <span className="shelf__spine">
                        <span className="shelf__title">{book.title}</span>
                        {book.author ? (
                          <span aria-hidden="true" className="shelf__author">
                            {book.author}
                          </span>
                        ) : null}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </RoomScaffold>
      <Outlet />
    </>
  );
}
