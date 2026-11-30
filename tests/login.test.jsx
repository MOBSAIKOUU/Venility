import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LoginPage from '../src/pages/LoginPage';

const mocks = vi.hoisted(() => ({ signIn: vi.fn(), registerStudent: vi.fn() }));
vi.mock('../src/auth/AuthProvider', () => ({
  useAuth: () => ({ user: null, profile: null, loading: false }),
}));
vi.mock('../src/firebase/firebase', () => ({ firebaseConfigured: true }));
vi.mock('../src/auth/authService', () => mocks);
beforeEach(() => vi.clearAllMocks());
const view = () =>
  render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>,
  );

it('shows invalid credential errors without leaving the login form', async () => {
  mocks.signIn.mockRejectedValue({ code: 'auth/invalid-credential' });
  view();
  fireEvent.change(screen.getByLabelText('Email address'), {
    target: { value: 'student@example.com' },
  });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('email or password is incorrect');
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
});
it('registers with a name and credentials without a public role selector', async () => {
  mocks.registerStudent.mockResolvedValue({ uid: 'new' });
  view();
  fireEvent.click(screen.getByRole('button', { name: 'Create an account' }));
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Juan Cruz' } });
  fireEvent.change(screen.getByLabelText('Email address'), {
    target: { value: 'juan@example.com' },
  });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create student account' }));
  await waitFor(() =>
    expect(mocks.registerStudent).toHaveBeenCalledWith({
      fullName: 'Juan Cruz',
      email: 'juan@example.com',
      password: 'secret123',
    }),
  );
});
