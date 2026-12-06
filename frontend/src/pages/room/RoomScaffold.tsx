import type { ReactNode } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { Reveal } from '../../components/ui/Reveal';
import { getRoom, type Room, type RoomId } from '../../content/rooms';

/**
 * The shared frame every room is set in: breadcrumb, kicker, title, lede, an
 * optional navigation strip (Collaborations uses it for its screens), the
 * rule, and whatever the room holds. Room-to-room movement is the book's own
 * page turn — drag, swipe or arrow keys — rather than a pair of buttons.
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
  return (
    <div className="room" data-room={room.id}>
      <div aria-hidden="true" className="room__ambient" data-ornament={room.ornament} />
      <div className="room__scroll">
        <div className="room__inner">
          <nav aria-label="Breadcrumb" className="meta text-ink/75">
            <Link className="transition-colors hover:text-pink" to="/">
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
            <p className="meta mt-6 text-ink/75">
              {count} {count === 1 ? 'piece' : 'pieces'} in this room
            </p>
          ) : null}

          {nav ? <div className="room__nav mt-6">{nav}</div> : null}

          <hr className="room__rule" />

          {wrap ? <Reveal>{children}</Reveal> : children}
        </div>
      </div>
    </div>
  );
}

/**
 * A room whose content is a feature (Genealogy, Red Thread, Index,
 * Collaborations). Pass `children` for the feature itself, or nothing to
 * render the room's own child routes (Collaborations' screens) inside the
 * frame.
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
