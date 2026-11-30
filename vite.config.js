import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/@firebase/firestore/')) return 'firebase-database';
          if (id.includes('/node_modules/@firebase/auth/')) return 'firebase-auth';
        },
      },
    },
  },
  test: { environment: 'jsdom', setupFiles: ['./tests/setup.js'] },
});
