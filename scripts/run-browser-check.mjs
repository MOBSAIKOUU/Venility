import { createServer } from 'vite';

// Override local Firebase settings for the lifetime of this test process only.
Object.assign(process.env, {
  VITE_FIREBASE_API_KEY: 'demo-key',
  VITE_FIREBASE_AUTH_DOMAIN: 'demo-venility.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID: 'demo-venility',
  VITE_FIREBASE_APP_ID: 'demo-app',
  VITE_USE_FIREBASE_EMULATORS: 'true',
});

const server = await createServer({ server: { host: '127.0.0.1', open: false } });
try {
  await server.listen();
  process.env.VENILITY_PREVIEW_URL = server.resolvedUrls.local[0].replace(/\/$/, '');
  await import('./browser-check.mjs');
} finally {
  await server.close();
}
