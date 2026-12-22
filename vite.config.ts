import react from '@vitejs/plugin-react';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv, type Plugin } from 'vite';

function localVercelApiPlugin(): Plugin {
  return {
    name: 'local-vercel-api',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');
      for (const [key, value] of Object.entries(env)) {
        if (process.env[key] === undefined) {
          process.env[key] = value;
        }
      }

      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
        const urlPath = (req.url ?? '').split('?')[0];
        const routeMap: Record<string, string> = {
          '/api/desk': '/api/desk.ts',
          '/api/auth': '/api/auth.ts',
          '/api/health': '/api/health.ts',
        };

        const modulePath = routeMap[urlPath];
        if (!modulePath) {
          next();
          return;
        }

        try {
          const mod = await server.ssrLoadModule(modulePath);
          if (typeof mod.default === 'function') {
            await mod.default(req, res);
            return;
          }
          next();
        } catch (err) {
          console.error('[local-api]', err);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: false, error: 'Server error' }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localVercelApiPlugin()],
});
