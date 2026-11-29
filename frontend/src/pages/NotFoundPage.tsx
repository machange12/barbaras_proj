import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { rooms } from '../content/rooms';

/** 404, in the voice of the book. */
export function NotFoundPage() {
  const links = rooms.filter((room) => room.id !== 'foyer');

  return (
    <div className="room" data-room="missing">
      <div className="room__scroll">
        <div className="room__inner">
          <p className="kicker">404 · Missing page</p>
          <h1 className="room__title mt-5">This page has slipped from the binding.</h1>
          <p className="room__lede mt-6">
            The page you asked for is not part of the archive. Return to the beginning
            or choose a room below.
          </p>

          <hr className="room__rule" />

          <div className="room-index">
            <Link className="room-index__item" to="/">
              <span aria-hidden="true" className="room-index__number">
                00
              </span>
              <span className="room-index__body">
                <span className="room-index__title">Foyer</span>
                <span className="room-index__meta">The entrance hall — every room, and what it holds.</span>
              </span>
              <span aria-hidden="true" className="room-index__mark">
                →
              </span>
            </Link>

            {links.map((room) => (
              <Link className="room-index__item" key={room.id} to={room.path}>
                <span aria-hidden="true" className="room-index__number">
                  {String(room.index).padStart(2, '0')}
                </span>
                <span className="room-index__body">
                  <span className="room-index__title">{room.title}</span>
                  <span className="room-index__meta">{room.description}</span>
                </span>
                <span aria-hidden="true" className="room-index__mark">
                  →
                </span>
              </Link>
            ))}
          </div>

          <nav aria-label="Return" className="room__turns">
            <Link className="room__turn" to="/">
              <ArrowLeft aria-hidden="true" size={14} strokeWidth={1.5} />
              Return to the beginning
            </Link>
          </nav>
        </div>
      </div>
    </div>
  );
}
