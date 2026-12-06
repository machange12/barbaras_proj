import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { EmptyState } from '../../components/editorial/EmptyState';
import { EntryList } from '../../components/editorial/EntryList';
import { PassphraseGate } from '../../components/gate/PassphraseGate';
import { getItemsByRoom } from '../../content';
import type { Room } from '../../content/rooms';
import {
  isMemberPassphraseConfigured,
  isMemberUnlocked,
  lockMember,
  unlockMember,
} from '../../lib/members';
import { RoomScaffold } from './RoomScaffold';

/**
 * A catalogue room: its frame, its entries, and the reading view that opens
 * over it at `/:room/:slug`.
 *
 * A members-only room (the Members' Library) shows the passphrase gate until
 * it has been opened in this tab — its entries and its reading views stay
 * behind it, the same way the Unfinished Archive keeps its drafts.
 */
export function RoomPage({ room }: { room: Room }) {
  const gated = room.membersOnly === true;
  const [unlocked, setUnlocked] = useState(() => isMemberUnlocked());
  const open = !gated || unlocked;
  const entries = open && room.contentTypes.length > 0 ? getItemsByRoom(room.id) : [];

  const close = () => {
    lockMember();
    setUnlocked(false);
  };

  return (
    <>
      <RoomScaffold count={open ? entries.length : undefined} room={room}>
        {!open ? (
          <PassphraseGate
            configured={isMemberPassphraseConfigured()}
            copy="This room holds members' reading. It opens with the passphrase the author gives members."
            notConfiguredMessage="This build has no members' passphrase configured. Set VITE_MEMBER_PASSPHRASE before building."
            onUnlock={() => setUnlocked(true)}
            submitLabel="Open the library"
            target="Members only · passphrase required"
            unlock={unlockMember}
          />
        ) : (
          <>
            {gated ? (
              <div className="form__actions mt-6">
                <button className="chunk-boundary__action" onClick={close} type="button">
                  Close the library
                </button>
              </div>
            ) : null}
            {entries.length > 0 ? (
              <EntryList entries={entries} />
            ) : (
              <EmptyState message={room.emptyMessage} title={room.emptyTitle} />
            )}
          </>
        )}
      </RoomScaffold>
      {open ? <Outlet /> : null}
    </>
  );
}
