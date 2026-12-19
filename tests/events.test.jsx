import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import EventSection from '../src/features/events/EventSection';
import { useAuth } from '../src/auth/AuthProvider';
import { listEvents, setEventStatus } from '../src/features/events/eventService';
import {
  listReservations,
  reviewReservation,
} from '../src/features/reservations/reservationService';
import { listRegistrations } from '../src/features/registrations/registrationService';

vi.mock('../src/firebase/firebase', () => ({ db: null }));
vi.mock('../src/auth/AuthProvider', () => ({ useAuth: vi.fn() }));
vi.mock('../src/features/events/eventService', () => ({
  listEvents: vi.fn(),
  setEventStatus: vi.fn(),
}));
vi.mock('../src/features/reservations/reservationService', () => ({
  listReservations: vi.fn(),
  reviewReservation: vi.fn(),
}));
vi.mock('../src/features/registrations/registrationService', () => ({
  listRegistrations: vi.fn(),
}));
vi.mock('../src/features/rooms/roomService', () => ({ listRooms: () => [] }));
vi.mock('../src/features/organizations/organizationService', () => ({
  listOrganizations: () => [],
}));

const event = {
  id: 'workshop',
  title: 'Workshop',
  status: 'pending',
  updatedAt: new Date(),
  startsAt: new Date('2030-01-01T01:00Z'),
  endsAt: new Date('2030-01-01T02:00Z'),
};
const booking = { eventId: event.id, status: 'pending' };
const admin = { id: 'admin', role: 'admin' };
beforeEach(() => {
  useAuth.mockReturnValue({ profile: admin });
  listEvents.mockResolvedValue([event]);
  listReservations.mockResolvedValue([booking]);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it('offers room approval first and waits for a separate event approval', async () => {
  vi.spyOn(window, 'prompt').mockReturnValue('Looks good');
  render(<EventSection />);
  const approveRoom = await screen.findByRole('button', { name: 'Approve room' });
  expect(screen.queryByRole('button', { name: 'Approve event' })).toBeNull();
  listReservations.mockResolvedValue([{ ...booking, status: 'approved' }]);
  fireEvent.click(approveRoom);
  expect(await screen.findByRole('button', { name: 'Approve event' })).toBeEnabled();
  expect(reviewReservation).toHaveBeenCalledWith(
    event.id,
    'approved',
    'Looks good',
    admin,
    event.updatedAt,
  );
  expect(setEventStatus).not.toHaveBeenCalled();
});

it('shows officers how to revise a rejected room request', async () => {
  useAuth.mockReturnValue({ profile: { role: 'officer', organizationId: 'org' } });
  listReservations.mockResolvedValue([{ ...booking, status: 'rejected', reviewNote: 'Try Lab B' }]);
  render(<EventSection />);
  expect(await screen.findByText(/Try Lab B/)).toBeVisible();
  expect(screen.getByText(/edit.*resubmit/i)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Edit' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: /approve/i })).toBeNull();
});

it('keeps a rejected room from being published by an admin', async () => {
  listReservations.mockResolvedValue([{ ...booking, status: 'rejected' }]);
  render(<EventSection />);
  await screen.findByText('Room request rejected');
  expect(screen.queryByRole('button', { name: /approve/i })).toBeNull();
  expect(screen.getByRole('button', { name: 'Reject event' })).toBeEnabled();
});

it('leaves a proposal unchanged when the reviewer dismisses the prompt', async () => {
  vi.spyOn(window, 'prompt').mockReturnValue(null);
  render(<EventSection />);
  fireEvent.click(await screen.findByRole('button', { name: 'Approve room' }));
  expect(reviewReservation).not.toHaveBeenCalled();
  expect(setEventStatus).not.toHaveBeenCalled();
});

it('refreshes student registration status without reading manager records', async () => {
  useAuth.mockReturnValue({ profile: { role: 'student', id: 'student' } });
  listEvents.mockResolvedValue([{ ...event, status: 'approved' }]);
  listRegistrations.mockResolvedValue([]);
  render(<EventSection />);
  await screen.findByRole('button', { name: 'Register for event' });
  listRegistrations.mockResolvedValue([{ eventId: event.id, status: 'registered' }]);
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  expect(await screen.findByRole('button', { name: 'Registered' })).toBeDisabled();
  expect(listReservations).not.toHaveBeenCalled();
});
