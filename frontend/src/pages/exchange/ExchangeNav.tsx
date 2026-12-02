import { NavLink } from 'react-router-dom';

const screens = [
  { to: '/exchange', label: 'The Exchange', end: true },
  { to: '/exchange/questions', label: 'Question Room', end: false },
  { to: '/exchange/counterarguments', label: 'Counterargument Archive', end: false },
  { to: '/exchange/correspondence', label: 'Correspondence', end: false },
];

/** Screens of The Exchange, shown under the room's lede. */
export function ExchangeNav() {
  return (
    <nav aria-label="The Exchange" className="exchange-nav">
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
