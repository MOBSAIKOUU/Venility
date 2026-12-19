import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import EventSection from '../src/features/events/EventSection';

const mocks = vi.hoisted(() => ({
  profile: { role: 'admin' },
  watch: vi.fn(),
  reservations: [],
  setEventStatus: vi.fn(),
}));
vi.mock('../src/auth/AuthProvider', () => ({ useAuth: () => ({ profile: mocks.profile }) }));
vi.mock('../src/firebase/firebase', () => ({ db: null }));
vi.mock('../src/features/events/eventService', () => ({
  watchManagedEvents: mocks.watch,
  setEventStatus: mocks.setEventStatus,
  watchEventHistory: (receive) => {
    receive([]);
    return () => {};
  },
}));
vi.mock('../src/features/rooms/roomService', () => ({
  watchRooms: (receive) => {
    receive([]);
    return () => {};
  },
}));
vi.mock('../src/features/reservations/reservationService', () => ({
  watchManagedReservations: (_profile, receive) => {
    receive(mocks.reservations);
    return () => {};
  },
  watchSchedules: (receive) => {
    receive([]);
    return () => {};
  },
}));
vi.mock('../src/features/organizations/useOrganizations', () => ({
  default: () => ({ data: [] }),
}));

const at = (minutes) => new Date(Date.now() + minutes * 60_000);
afterEach(() => {
  mocks.reservations = [];
  vi.restoreAllMocks();
  vi.clearAllMocks();
});
const event = (title, status, start, end, updated = -1) => ({
  id: title,
  title,
  status,
  startsAt: at(start),
  endsAt: at(end),
  updatedAt: at(updated),
});
const titles = (name) =>
  within(screen.getByRole('region', { name }))
    .queryAllByRole('heading', { level: 3 })
    .map((heading) => heading.textContent);

it('groups and sorts live management records without losing search, filters or actions', async () => {
  let receive;
  mocks.watch.mockImplementation((_profile, callback) => {
    receive = callback;
    return () => {};
  });
  render(<EventSection />);
  const records = [
    event('Farther approved', 'approved', 60, 90),
    event('Recently cancelled', 'cancelled', -160, -140, -5),
    event('Old completed', 'completed', -90, -60, -30),
    event('Pending review', 'pending', 15, 30),
    event('Older cancelled', 'cancelled', 30, 60, -10),
    event('Ongoing approved', 'approved', -15, 15),
    event('Recent completion', 'completed', -120, -90, -5),
    event('Editable draft', 'draft', 5, 10),
    event('Rejected proposal', 'rejected', 9, 12),
    event('Ready to complete', 'approved', -35, -5),
  ];

  await act(async () => receive(records));
  expect(
    screen
      .getAllByRole('region', {
        name: /^(Current Events|Needs Attention|Completed Events|Cancelled Events)$/,
      })
      .map((section) => section.getAttribute('aria-label')),
  ).toEqual(['Current Events', 'Needs Attention', 'Completed Events', 'Cancelled Events']);
  expect(titles('Current Events')).toEqual([
    'Ongoing approved',
    'Pending review',
    'Farther approved',
  ]);
  expect(titles('Completed Events')).toEqual(['Recent completion', 'Old completed']);
  expect(titles('Cancelled Events')).toEqual(['Recently cancelled', 'Older cancelled']);
  expect(titles('Needs Attention')).toContain('Rejected proposal');
  expect(screen.getByRole('button', { name: 'Mark completed' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Approve event' })).toBeEnabled();

  await act(async () =>
    receive(
      records.map((record) => {
        if (record.title === 'Ready to complete')
          return { ...record, status: 'completed', updatedAt: at(0) };
        if (record.title === 'Pending review')
          return { ...record, status: 'cancelled', updatedAt: at(0) };
        return record;
      }),
    ),
  );
  expect(titles('Completed Events')[0]).toBe('Ready to complete');
  expect(titles('Cancelled Events')[0]).toBe('Pending review');
  expect(screen.getAllByRole('heading', { name: 'Pending review' })).toHaveLength(1);
  expect(screen.getAllByRole('heading', { name: 'Ready to complete' })).toHaveLength(1);

  fireEvent.change(screen.getByRole('combobox', { name: 'Filter by event status' }), {
    target: { value: 'cancelled' },
  });
  expect(titles('Current Events')).toEqual([]);
  expect(screen.getByText('No current events found.')).toBeInTheDocument();
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search events' }), {
    target: { value: 'older' },
  });
  expect(titles('Cancelled Events')).toEqual(['Older cancelled']);
});

function renderPendingEvent(status) {
  const record = event('Workshop', 'pending', 15, 30);
  mocks.watch.mockImplementation((_profile, receive) => {
    receive([record]);
    return () => {};
  });
  mocks.reservations = [{ id: record.id, status, reviewNote: 'Try Lab B' }];
  render(<EventSection />);
  return record;
}

it('passes the displayed version when approving the event and room together', async () => {
  const record = renderPendingEvent('pending');
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Approve event' })));
  expect(mocks.setEventStatus).toHaveBeenCalledWith(
    record.id,
    'approved',
    mocks.profile,
    '',
    record.updatedAt,
  );
});

it('requires revision for an older rejected room request and shows the reason', () => {
  renderPendingEvent('rejected');
  expect(screen.getByText(/Try Lab B/)).toBeVisible();
  expect(screen.getByText(/edit.*resubmit/i)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Edit' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: 'Approve event' })).toBeNull();
});

it('keeps a proposal unchanged when the rejection prompt is dismissed', () => {
  vi.spyOn(window, 'prompt').mockReturnValue(null);
  renderPendingEvent('pending');
  fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
  expect(mocks.setEventStatus).not.toHaveBeenCalled();
});
