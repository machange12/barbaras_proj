import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { RootLayout } from '../components/layout/RootLayout';
import { ReadingView } from '../components/reading/ReadingView';
import { rooms } from '../content/rooms';
import { AboutPage } from '../pages/about/AboutPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { FoyerPage } from '../pages/foyer/FoyerPage';
import { RoomPage } from '../pages/room/RoomPage';

/* Room URLs come straight from the registry: the four legacy slugs stay
   canonical, the room names are aliases that redirect (audit A1), and only the
   four rooms that hold entries grow a `/:room/:slug` reading view. */

const roomsWithEntries = rooms.filter((room) => room.section !== null);
const roomsWithoutEntries = rooms.filter(
  (room) => room.section === null && room.id !== 'foyer',
);
const aliases = rooms.flatMap((room) =>
  room.aliases.map((alias) => ({ alias, to: room.path })),
);

const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    children: [
      { index: true, element: <FoyerPage /> },

      ...roomsWithEntries.map((room) => ({
        path: room.path.slice(1),
        element: <RoomPage room={room} />,
        children: [{ path: ':slug', element: <ReadingView /> }],
      })),

      ...roomsWithoutEntries.map((room) => ({
        path: room.path.slice(1),
        element: room.id === 'about' ? <AboutPage /> : <RoomPage room={room} />,
      })),

      ...aliases.map(({ alias, to }) => ({
        path: alias.slice(1),
        element: <Navigate replace to={to} />,
      })),

      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
