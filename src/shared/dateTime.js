export function asDate(value) {
  return value?.toDate ? value.toDate() : new Date(value);
}

export function fromManilaInput(value) {
  return new Date(`${value}:00+08:00`);
}

export function toManilaInput(value) {
  if (!value) return '';
  const date = asDate(value);
  return new Date(date.getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

export function formatDate(value) {
  if (!value) return 'Not set';
  return new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(asDate(value));
}
