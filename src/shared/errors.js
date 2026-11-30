export function readableError(error) {
  const messages = {
    'auth/invalid-credential': 'The email or password is incorrect.',
    'auth/email-already-in-use': 'An account already uses this email. Sign in instead.',
    'auth/weak-password': 'Use a password with at least six characters.',
    'auth/too-many-requests': 'Too many attempts. Please try again later.',
    'auth/requires-recent-login':
      'Please sign out and sign in again before changing account credentials.',
    'auth/network-request-failed': 'Unable to connect. Check your internet connection.',
    'permission-denied':
      'Firebase denied this action. Check your account permissions and that the project rules have been published.',
    unavailable: 'Firebase is temporarily unavailable. Check your connection and try again.',
  };
  return messages[error?.code] || error?.message || 'Something went wrong. Please try again.';
}
