import { FeatureRoom } from '../room/RoomScaffold';
import { ExchangeNav } from './ExchangeNav';

/**
 * The route element The Exchange loads on demand: the room frame plus the nav
 * strip that switches between its screens. The screens themselves are child
 * routes, so the frame renders them through its own `<Outlet />`.
 */
export default function ExchangeRoute() {
  return <FeatureRoom nav={<ExchangeNav />} roomId="exchange" />;
}
