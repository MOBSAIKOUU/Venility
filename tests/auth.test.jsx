import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ProtectedRoute from '../src/auth/ProtectedRoute.jsx';

const session = vi.hoisted(() => ({ user: null, profile: null, loading: false, error: '' }));
vi.mock('../src/auth/AuthProvider.jsx', () => ({ useAuth: () => session }));

function view(role, entry = '/admin') {
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/login" element={<p>Login screen</p>} />
        <Route path="/student" element={<p>Student home</p>} />
        <Route path="/officer" element={<p>Officer home</p>} />
        <Route
          path="/admin"
          element={
            <ProtectedRoute role={role}>
              <p>Admin home</p>
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

it('redirects visitors to login', () => {
  Object.assign(session, { user: null, profile: null, loading: false, error: '' });
  view('admin');
  expect(screen.getByText('Login screen')).toBeInTheDocument();
});
it('redirects a student out of the admin dashboard', () => {
  Object.assign(session, { user: { uid: 'student' }, profile: { role: 'student' } });
  view('admin');
  expect(screen.getByText('Student home')).toBeInTheDocument();
});
it('allows the assigned role', () => {
  Object.assign(session, { user: { uid: 'admin' }, profile: { role: 'admin' } });
  view('admin');
  expect(screen.getByText('Admin home')).toBeInTheDocument();
});
it('offers recovery for a missing profile instead of rendering protected content', () => {
  Object.assign(session, { user: { uid: 'missing' }, profile: null });
  view('admin');
  expect(screen.getByText(/profile.*unavailable/i)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /sign out/i })).toBeInTheDocument();
});
