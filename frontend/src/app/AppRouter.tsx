import { Suspense, lazy } from 'react';
import {
  Navigate,
  RouterProvider,
  createBrowserRouter,
  useParams,
  type RouteObject,
} from 'react-router-dom';
import { RootLayout } from '../components/layout/RootLayout';
import { ChunkBoundary } from '../components/ui/ChunkBoundary';
import {
  aliasRoutePairs,
  pathForRoom,
  rooms,
  type Room,
  type RoomRender,
} from '../content/rooms';
import { NotFoundPage } from '../pages/NotFoundPage';
import {
  registerPatternLoader,
  registerReadingLoader,
  registerRoomLoader,
  registerScreenLoader,
  type PageLoader,
} from './preload';

/* Every route comes from the room registry: the canonical paths, the
   superseded ones as redirects (including their reading views), the feature
   rooms, and `*` → 404. Nothing is hand-listed twice.

   Every route component below is a `React.lazy` module, so the entry chunk
   holds the shell — entrance, chrome, page-turn engine, registry — and each
   room, screen and reading view arrives on its own. The loaders are declared
   once in `load` and shared with the preloader (see `preload.ts`), which warms
   the next room before a turn lands. */

const load = {
  foyer: () => import('../pages/foyer/FoyerPage'),
  room: () => import('../pages/room/RoomPage'),
  shelf: () => import('../pages/shelf/BooksShelfPage'),
  cabinet: () => import('../pages/cabinet/CabinetPage'),
  unfinished: () => import('../pages/unfinished/UnfinishedArchivePage'),
  genealogy: () => import('../pages/genealogy/GenealogyPage'),
  redThread: () => import('../pages/redthread/RedThreadPage'),
  conceptIndex: () => import('../pages/index/ConceptIndexPage'),
  exchangeRoute: () => import('../pages/exchange/ExchangeRoute'),
  exchangeHome: () => import('../pages/exchange/ExchangeHome'),
  questionRoom: () => import('../pages/exchange/QuestionRoomPage'),
  counterarguments: () => import('../pages/exchange/CounterargumentArchivePage'),
  correspondence: () => import('../pages/exchange/CorrespondencePage'),
  respond: () => import('../pages/exchange/RespondPage'),
  about: () => import('../pages/about/AboutPage'),
  reading: () => import('../components/reading/ReadingView'),
  admin: () => import('../pages/exchange/AdminExchangePage'),
};

const FoyerPage = lazy(() => load.foyer().then((m) => ({ default: m.FoyerPage })));
const RoomPage = lazy(() => load.room().then((m) => ({ default: m.RoomPage })));
const BooksShelfPage = lazy(() => load.shelf().then((m) => ({ default: m.BooksShelfPage })));
const CabinetPage = lazy(() => load.cabinet().then((m) => ({ default: m.CabinetPage })));
const UnfinishedArchivePage = lazy(() =>
  load.unfinished().then((m) => ({ default: m.UnfinishedArchivePage })),
);
/* The feature rooms export their route element (the room frame around the
   feature) as the default export, so the frame travels with the feature. */
const GenealogyPage = lazy(() => load.genealogy().then((m) => ({ default: m.default })));
const RedThreadPage = lazy(() => load.redThread().then((m) => ({ default: m.default })));
const ConceptIndexPage = lazy(() =>
  load.conceptIndex().then((m) => ({ default: m.default })),
);
const ExchangeRoute = lazy(() =>
  load.exchangeRoute().then((m) => ({ default: m.default })),
);
const ExchangeHome = lazy(() => load.exchangeHome().then((m) => ({ default: m.ExchangeHome })));
const QuestionRoomPage = lazy(() =>
  load.questionRoom().then((m) => ({ default: m.QuestionRoomPage })),
);
const CounterargumentArchivePage = lazy(() =>
  load.counterarguments().then((m) => ({ default: m.CounterargumentArchivePage })),
);
const CorrespondencePage = lazy(() =>
  load.correspondence().then((m) => ({ default: m.CorrespondencePage })),
);
const RespondPage = lazy(() => load.respond().then((m) => ({ default: m.RespondPage })));
const AboutPage = lazy(() => load.about().then((m) => ({ default: m.AboutPage })));
const ReadingView = lazy(() => load.reading().then((m) => ({ default: m.ReadingView })));
const AdminExchangePage = lazy(() =>
  load.admin().then((m) => ({ default: m.AdminExchangePage })),
);

/* --- preloading: the same loaders, keyed by where they are reached ------- */

const roomRenderLoaders: Record<RoomRender, PageLoader> = {
  foyer: load.foyer,
  list: load.room,
  shelf: load.shelf,
  cabinet: load.cabinet,
  genealogy: load.genealogy,
  'red-thread': load.redThread,
  unfinished: load.unfinished,
  index: load.conceptIndex,
  exchange: load.exchangeRoute,
  about: load.about,
};

for (const room of rooms) {
  registerRoomLoader([room.path, ...room.aliases], roomRenderLoaders[room.render]);
}
/* Collaborations' screens live under the room's canonical path; the pattern
   loader matches the same prefix the canonical path produces. */
const exchangeRoot = pathForRoom('exchange');
registerScreenLoader(exchangeRoot, load.exchangeHome);
registerScreenLoader(`${exchangeRoot}/questions`, load.questionRoom);
registerScreenLoader(`${exchangeRoot}/counterarguments`, load.counterarguments);
registerScreenLoader(`${exchangeRoot}/correspondence`, load.correspondence);
registerPatternLoader((path) => path.startsWith(`${exchangeRoot}/respond/`), load.respond);
registerReadingLoader(load.reading);

/* --- routes -------------------------------------------------------------- */

function routeForRoom(room: Room): RouteObject | null {
  const path = room.path === '/' ? '' : room.path.slice(1);

  switch (room.render) {
    case 'foyer':
      return { index: true, element: <FoyerPage /> };

    case 'list':
      return {
        path,
        element: <RoomPage room={room} />,
        children: [{ path: ':slug', element: <ReadingView /> }],
      };

    case 'shelf':
      return {
        path,
        element: <BooksShelfPage />,
        children: [{ path: ':slug', element: <ReadingView /> }],
      };

    case 'cabinet':
      return {
        path,
        element: <CabinetPage />,
        children: [{ path: ':slug', element: <ReadingView /> }],
      };

    case 'unfinished':
      return {
        path,
        element: <UnfinishedArchivePage />,
        children: [{ path: ':slug', element: <ReadingView /> }],
      };

    case 'genealogy':
      return { path, element: <GenealogyPage /> };

    case 'red-thread':
      return { path, element: <RedThreadPage /> };

    case 'index':
      return { path, element: <ConceptIndexPage /> };

    case 'exchange':
      return {
        path,
        element: <ExchangeRoute />,
        children: [
          { index: true, element: <ExchangeHome /> },
          { path: 'questions', element: <QuestionRoomPage /> },
          { path: 'counterarguments', element: <CounterargumentArchivePage /> },
          { path: 'correspondence', element: <CorrespondencePage /> },
          { path: 'respond/:roomId/:slug', element: <RespondPage /> },
          { path: ':slug', element: <ReadingView /> },
        ],
      };

    case 'about':
      return { path, element: <AboutPage /> };

    default:
      return null;
  }
}

/** A superseded path: `/library` → `/books`, `/library/x` → `/books/x`. */
function AliasRedirect({ to }: { to: string }) {
  const params = useParams();
  const rest = params['*'];
  return <Navigate replace to={rest ? `${to}/${rest}` : to} />;
}

const aliases = aliasRoutePairs();

const aliasRoutes: RouteObject[] = aliases.flatMap(({ alias, to }) => {
  const path = alias.replace(/^\/+|\/+$/g, '');
  return [
    { path, element: <AliasRedirect to={to} /> },
    { path: `${path}/*`, element: <AliasRedirect to={to} /> },
  ];
});

const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    children: [
      ...rooms.map(routeForRoom).filter((route): route is RouteObject => route !== null),
      ...aliasRoutes,
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  /* The moderation console sits outside the book: it is a tool, not a room,
     and it must not inherit the page-turn shell. */
  {
    path: '/admin/exchange',
    element: (
      <ChunkBoundary>
        <Suspense fallback={<p className="meta chunk-pending">Loading the console…</p>}>
          <AdminExchangePage />
        </Suspense>
      </ChunkBoundary>
    ),
  },
  { path: '*', element: <NotFoundPage /> },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
