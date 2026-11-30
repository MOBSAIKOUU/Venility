const symbols = {
  Overview: '◫',
  Events: '◇',
  'My registrations': '▤',
  Organizations: '◎',
  'Rooms & facilities': '▦',
  Reservations: '▣',
  'Participants & attendance': '☷',
  'Users & permissions': '♙',
  'My profile': '○',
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
          <span aria-hidden="true">{symbols[section] || '◇'}</span>
          {section}
        </button>
      ))}
    </nav>
  );
}
