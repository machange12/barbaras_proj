import type { ReactNode } from 'react';
import { Outlet } from 'react-router-dom';
import { Reveal } from '../../components/ui/Reveal';
import { getRoom, type Room, type RoomId } from '../../content/rooms';

/**
 * The shared frame every room is set in: one title, an optional navigation
 * strip, the rule, and whatever the room holds. No breadcrumb and no repeated
 * label — a room names itself once. Room-to-room movement is the book's own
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
  /** strip under the title — links to a room's own screens */
  nav?: ReactNode;
  /** false keeps motion (and the Reveal wrapper) out of complex children */
  wrap?: boolean;
  children: ReactNode;
}) {
  /* A kicker that only restates the title is dropped: one prominent title. */
  const kicker = room.kicker.trim();
  const showKicker = kicker.length > 0 && kicker !== room.title;

  return (
    <div className="room" data-room={room.id}>
      <div aria-hidden="true" className="room__ambient" data-ornament={room.ornament} />
      <div className="room__scroll">
        <div className="room__inner">
          {showKicker ? <p className="kicker">{kicker}</p> : null}
          <h1 className={`room__title${showKicker ? ' mt-4' : ''}`}>{room.title}</h1>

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
 * render the room's own child routes inside the frame.
 */
export function FeatureRoom({
  roomId,
  children,
}: {
  roomId: RoomId;
  children?: ReactNode;
}) {
  const room = getRoom(roomId);
  if (!room) return null;

  return (
    <RoomScaffold room={room} wrap={false}>
      {children ?? <Outlet />}
    </RoomScaffold>
  );
}
