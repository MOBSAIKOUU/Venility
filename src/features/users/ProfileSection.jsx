import { useState } from 'react';
import { useAuth } from '../../auth/AuthProvider';
import { changeCredentials } from '../../auth/authService';
import { saveProfile } from './userService';
import Section from '../../components/Section';
import Field from '../../components/Field';
import ErrorMessage from '../../components/ErrorMessage';
import { readableError } from '../../shared/errors';

export default function ProfileSection() {
  const { user, profile } = useAuth();
  const [fullName, setFullName] = useState(profile.fullName);
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState(user.email);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await saveProfile(profile.id, fullName);
      const result = await changeCredentials({ email, password });
      setPassword('');
      setMessage(
        result.verificationSent
          ? 'Profile saved. Check your new email for a verification link, then sign out and sign in with the new email to finish the change.'
          : 'Your profile has been updated.',
      );
    } catch (reason) {
      setError(readableError(reason));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Section title="My profile" subtitle="Your campus account and personal information.">
      <form className="panel narrow" onSubmit={submit}>
        <ErrorMessage>{error}</ErrorMessage>
        {message && (
          <p className="message success" role="status">
            {message}
          </p>
        )}
        <Field
          label="Full name"
          value={fullName}
          required
          maxLength={120}
          onChange={(event) => setFullName(event.target.value)}
        />
        <Field
          label="Email address"
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <p className="muted">
          Email changes require verification. Role: <strong>{profile.role}</strong>. Role and
          organization assignments are managed by an administrator.
        </p>
        <Field
          label="New password (optional)"
          type="password"
          autoComplete="new-password"
          minLength={6}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <button disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
      </form>
    </Section>
  );
}
