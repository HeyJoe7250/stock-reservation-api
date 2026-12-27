import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// The browser only talks to this server, which passes requests on. No CORS setup needed.
const api = 'http://127.0.0.1:8080';
const keycloak = 'http://127.0.0.1:8081';

export default defineConfig({
  plugins: [react()],
  // "@/" is the src folder, as in tsconfig.json.
  resolve: { tsconfigPaths: true },
  server: {
    // Not the default 5173: browsers can keep serving another project's old page from there.
    port: 5180,
    strictPort: true,
    proxy: { '/inventory': api, '/reservations': api, '/fulfillment': api, '/picking': api, '/realms': keycloak },
  },
  // Each test is a whole story with many clicks, which takes long on a busy computer.
  test: { environment: 'jsdom', testTimeout: 15_000 },
});
