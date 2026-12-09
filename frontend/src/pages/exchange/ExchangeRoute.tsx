import { FeatureRoom } from '../room/RoomScaffold';

/**
 * Collaborations' route element: the room frame around a single page. The
 * screens are gone — what remains is the list of published work, the request
 * form, and the private letter on its own route.
 */
export default function ExchangeRoute() {
  return <FeatureRoom roomId="exchange" />;
}
