import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { signIn, registerStudent } from '../auth/authService';
import { firebaseConfigured } from '../firebase/firebase';
import { readableError } from '../shared/errors';
import ErrorMessage from '../components/ErrorMessage';
import Field from '../components/Field';
import LoadingMessage from '../components/LoadingMessage';

export default function LoginPage() {
  const { user, profile, loading } = useAuth();
  const [registering, setRegistering] = useState(false);
  const [values, setValues] = useState({ fullName: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const input = (name) => ({
    value: values[name],
    onChange: (event) => setValues({ ...values, [name]: event.target.value }),
  });
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (registering) await registerStudent(values);
      else await signIn(values.email, values.password);
    } catch (reason) {
      setError(readableError(reason));
    } finally {
      setBusy(false);
    }
  }
  if (loading) return <LoadingMessage />;
  if (user) return <Navigate to={`/${profile?.role || 'student'}`} replace />;
  return (
    <main className="login-page">
      <section className="login-story">
        <a className="brand" href="/login">
          <span className="brand-mark" aria-hidden="true">
            v.
          </span>
          venility<span className="brand-period">.</span>
        </a>
        <div className="story-content">
          <h1>Campus events, in one place</h1>
          <p>Plan events, book rooms, and track attendance</p>
          <div className="campus-illustration" aria-hidden="true">
            <div className="sun" />
            <div className="building building-left" />
            <div className="building building-center">
              <span />
              <span />
              <span />
            </div>
            <div className="building building-right" />
            <div className="ground" />
          </div>
        </div>
        <footer>Campus Event & Facilities Management</footer>
      </section>
      <section className="login-form-area">
        <div className="login-card">
          <h2>{registering ? 'Create an account' : 'Sign in'}</h2>
          <p className="muted">
            {registering ? 'Register as a student' : 'Use your campus account'}
          </p>
          {!firebaseConfigured ? (
            <div className="message setup">
              <h3>Connect your Firebase project</h3>
              <p>
                Copy <code>.env.example</code> to <code>.env.local</code>, add your web app
                configuration, then restart the development server.
              </p>
              <p>
                See <code>docs/firebase-setup.md</code> for the steps.
              </p>
            </div>
          ) : (
            <form onSubmit={submit}>
              <ErrorMessage>{error}</ErrorMessage>
              {registering && (
                <Field
                  label="Full name"
                  autoComplete="name"
                  required
                  maxLength={120}
                  {...input('fullName')}
                />
              )}
              <Field
                label="Email address"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                required
                {...input('email')}
              />
              <Field
                label="Password"
                type="password"
                autoComplete={registering ? 'new-password' : 'current-password'}
                placeholder="Enter your password"
                required
                minLength={6}
                {...input('password')}
              />
              <button className="full-width" disabled={busy}>
                {busy ? 'Please wait…' : registering ? 'Create student account' : 'Sign in'}
              </button>
              <p className="auth-switch">
                {registering ? 'Have an account?' : 'New to Venility?'}{' '}
                <button
                  type="button"
                  className="text-button"
                  disabled={busy}
                  onClick={() => {
                    setRegistering(!registering);
                    setError('');
                  }}
                >
                  {registering ? 'Sign in' : 'Create an account'}
                </button>
              </p>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
