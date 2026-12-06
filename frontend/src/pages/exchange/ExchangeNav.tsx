import { NavLink } from 'react-router-dom';
import { pathForRoom } from '../../content/rooms';

const root = pathForRoom('exchange');

const screens = [
  { to: root, label: 'Collaborations', end: true },
  { to: `${root}/questions`, label: 'Question Room', end: false },
  { to: `${root}/counterarguments`, label: 'Counterargument Archive', end: false },
  { to: `${root}/correspondence`, label: 'Correspondence', end: false },
];

/** Screens of Collaborations, shown under the room's lede. */
export function ExchangeNav() {
  return (
    <nav aria-label="Collaborations" className="exchange-nav">
      {screens.map((screen) => (
        <NavLink
          className="exchange-nav__link"
          end={screen.end}
          key={screen.to}
          to={screen.to}
        >
          {screen.label}
        </NavLink>
      ))}
    </nav>
  );
}
