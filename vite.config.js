import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { checkUrl } from './shared/ping-core.js';

// Mirrors functions/api/ping.js so `npm run dev` gets real HTTP status codes too.
function devPingApi() {
  return {
    name: 'dev-ping-api',
    configureServer(server) {
      server.middlewares.use('/api/ping', async (req, res) => {
        const params = new URL(req.url, 'http://localhost').searchParams;
        const result = await checkUrl(params.get('url') || '', params.get('timeout'));
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(result));
      });
    },
  };
}

// Everything else under /api (sites, status, test) is served by the Worker:
// run `npm run dev:worker` in a second terminal and `npm run dev` proxies to it.
export default defineConfig({
  plugins: [react(), devPingApi()],
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:8787',
    },
  },
});
