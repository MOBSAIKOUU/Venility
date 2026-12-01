import Icon from './Icon';

const sectionIcons = {
  Overview: 'overview',
  Events: 'calendar',
  'My registrations': 'registrations',
  Organizations: 'organization',
  'Rooms & facilities': 'room',
  Reservations: 'reservation',
  'Participants & attendance': 'attendance',
  'Users & permissions': 'users',
  'My profile': 'profile',
};

export default function Navigation({ sections, selected, onSelect }) {
  return (
    <nav aria-label="Dashboard sections">
      {sections.map((section) => (
        <button
          key={section}
          className={`nav-item ${selected === section ? 'selected' : ''}`}
          aria-current={selected === section ? 'page' : undefined}
          onClick={() => onSelect(section)}
        >
          <Icon name={sectionIcons[section]} />
          {section}
        </button>
      ))}
    </nav>
  );
}
