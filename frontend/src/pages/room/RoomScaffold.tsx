import type { ReactNode } from 'react';
import { ArrowRight, ArrowLeft } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';
import { Reveal } from '../../components/ui/Reveal';
import {
  adjacentRoomPath,
  getRoom,
  type Room,
  type RoomId,
} from '../../content/rooms';

/**
 * The shared frame every room is set in: breadcrumb, kicker, title, lede, an
 * optional navigation strip (The Exchange uses it for its screens), the rule,
 * whatever the room holds, and the previous/next room turns.
 *
 * Rooms differ only in what they pass as `children`. The reading view is a
 * portal, so routes that need one simply put `<Outlet />` in the children.
 */
export function RoomScaffold({
  room,
  count,
  nav,
  wrap = true,
  children,
}: {
  room: Room;
  /** number of pieces in the room, when it has a countable catalogue */
  count?: number;
  /** strip under the lede — links to a room's own screens */
  nav?: ReactNode;
  /** false keeps motion (and the Reveal wrapper) out of complex children */
  wrap?: boolean;
  children: ReactNode;
}) {
  const previous = adjacentRoomPath(room.id, -1);
  const next = adjacentRoomPath(room.id, 1);

  return (
    <div className="room" data-room={room.id}>
      <div aria-hidden="true" className="room__ambient" data-ornament={room.ornament} />
      <div className="room__scroll">
        <div className="room__inner">
          <nav aria-label="Breadcrumb" className="meta text-ivory/55">
            <Link className="transition-colors hover:text-gold" to="/">
              The Foyer
            </Link>
            <span aria-hidden="true" className="px-3">
              ·
            </span>
            <span>{room.title}</span>
          </nav>

          <p className="kicker mt-8">{room.kicker}</p>
          <h1 className="room__title mt-4">{room.title}</h1>
          <p className="room__lede mt-6">{room.description}</p>

          {typeof count === 'number' && count > 0 ? (
            <p className="meta mt-6 text-ivory/55">
              {count} {count === 1 ? 'piece' : 'pieces'} in this room
            </p>
          ) : null}

          {nav ? <div className="room__nav mt-6">{nav}</div> : null}

          <hr className="room__rule" />

          {wrap ? <Reveal>{children}</Reveal> : children}

          <nav aria-label="Adjacent rooms" className="room__turns">
            {previous ? (
              <Link className="room__turn" to={previous}>
                <ArrowLeft aria-hidden="true" size={14} strokeWidth={1.5} />
                Previous room
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              <Link className="room__turn room__turn--next" to={next}>
                Next room
                <ArrowRight aria-hidden="true" size={14} strokeWidth={1.5} />
              </Link>
            ) : (
              <span />
            )}
          </nav>
        </div>
      </div>
    </div>
  );
}

/**
 * A room whose content is a feature (Genealogy, Red Thread, Index, Exchange).
 * Pass `children` for the feature itself, or nothing to render the room's own
 * child routes (The Exchange's screens) inside the frame.
 */
export function FeatureRoom({
  roomId,
  nav,
  children,
}: {
  roomId: RoomId;
  nav?: ReactNode;
  children?: ReactNode;
}) {
  const room = getRoom(roomId);
  if (!room) return null;

  return (
    <RoomScaffold nav={nav} room={room} wrap={false}>
      {children ?? <Outlet />}
    </RoomScaffold>
  );
}
