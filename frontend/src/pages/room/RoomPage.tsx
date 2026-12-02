import { Outlet } from 'react-router-dom';
import { EmptyState } from '../../components/editorial/EmptyState';
import { EntryList } from '../../components/editorial/EntryList';
import { getItemsByRoom } from '../../content';
import type { Room } from '../../content/rooms';
import { RoomScaffold } from './RoomScaffold';

/**
 * A catalogue room: its frame, its entries, and the reading view that opens
 * over it at `/:room/:slug`.
 */
export function RoomPage({ room }: { room: Room }) {
  const entries = room.contentTypes.length > 0 ? getItemsByRoom(room.id) : [];

  return (
    <>
      <RoomScaffold count={entries.length} room={room}>
        {entries.length > 0 ? (
          <EntryList entries={entries} />
        ) : (
          <EmptyState message={room.emptyMessage} title={room.emptyTitle} />
        )}
      </RoomScaffold>
      <Outlet />
    </>
  );
}
