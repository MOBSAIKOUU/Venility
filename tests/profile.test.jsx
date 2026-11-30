import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ProfileSection from '../src/features/users/ProfileSection';

const mocks = vi.hoisted(() => ({
  saveProfile: vi.fn().mockResolvedValue(),
  changeCredentials: vi.fn().mockResolvedValue({ verificationSent: true }),
}));
vi.mock('../src/auth/AuthProvider', () => ({
  useAuth: () => ({
    user: { email: 'old@example.com' },
    profile: { id: 'student', fullName: 'Student', role: 'student' },
  }),
}));
vi.mock('../src/features/users/userService', () => ({ saveProfile: mocks.saveProfile }));
vi.mock('../src/auth/authService', () => ({ changeCredentials: mocks.changeCredentials }));

it('accepts an email change and explains verification before switching login email', async () => {
  render(<ProfileSection />);
  fireEvent.change(screen.getByLabelText('Email address'), {
    target: { value: 'new@example.com' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  expect(await screen.findByRole('status')).toHaveTextContent('verification link');
  expect(mocks.changeCredentials).toHaveBeenCalledWith({ email: 'new@example.com', password: '' });
});
