import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Server-only env keys loaded into Node during local dev (never given a VITE_ prefix).
const SERVER_ENV_KEYS = [
  'GEMINI_API_KEY',
  'GROQ_API_KEY',
  'GEMINI_MODEL',
  'GROQ_MODEL',
];

function readRequestBody(req, maxBytes = 200 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;

    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      resolve(Buffer.concat(chunks).toString('utf8'));
    });

    req.on('error', reject);
  });
}

function localApiPlugin() {
  return {
    name: 'briefready-local-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url || '').split('?')[0];
        if (pathname !== '/api/analyze') {
          return next();
        }

        // Attach Vercel-style res.status().json() helpers
        res.status = (code) => {
          res.statusCode = code;
          return res;
        };
        res.json = (data) => {
          if (!res.headersSent) {
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
          }
          res.end(JSON.stringify(data));
          return res;
        };

        try {
          const rawBody = await readRequestBody(req);
          if (rawBody.trim()) {
            try {
              req.body = JSON.parse(rawBody);
            } catch {
              return res.status(400).json({
                error: {
                  code: 'EMPTY_INPUT',
                  message: 'Request body is not valid JSON.',
                },
              });
            }
          } else {
            req.body = null;
          }

          const { default: handler } = await import('./api/analyze.js');
          await handler(req, res);
        } catch (err) {
          if (err?.message === 'PAYLOAD_TOO_LARGE') {
            return res.status(413).json({
              error: {
                code: 'TOO_LONG',
                message: 'Request payload is too large.',
              },
            });
          }
          return res.status(500).json({
            error: {
              code: 'INTERNAL_ERROR',
              message: 'Local API middleware failed. Check your terminal for errors.',
            },
          });
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // Load .env into server-side process.env only; Vite will NOT expose these to browser code.
  const env = loadEnv(mode, process.cwd(), '');
  for (const key of SERVER_ENV_KEYS) {
    if (env[key] && !process.env[key]) {
      process.env[key] = env[key];
    }
  }

  return {
    plugins: [react(), localApiPlugin()],
  };
});