export default function StatusBadge({ status }) {
  return (
    <span className={`badge badge-${status}`}>
      {String(status || 'not recorded').replaceAll('_', ' ')}
    </span>
  );
}
