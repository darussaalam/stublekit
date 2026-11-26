import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

interface SyncPayload {
  type: 'state';
  data: unknown;
  updatedAt: number;
}

function createKineticRelayPlugin(): Plugin {
  let latestPayload: SyncPayload = {
    type: 'state',
    data: null,
    updatedAt: 0,
  };
  const clients = new Set<{ write: (chunk: string) => void; end: () => void }>();

  return {
    name: 'kinetic-subtitle-relay',
    configureServer(server) {
      server.middlewares.use('/api/events', (req, res) => {
        if (req.method !== 'GET') {
          res.statusCode = 405;
          res.end('Method Not Allowed');
          return;
        }
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'Access-Control-Allow-Origin': '*',
        });
        res.write(`data: ${JSON.stringify(latestPayload)}\n\n`);
        clients.add(res);

        const keepAlive = setInterval(() => {
          try {
            res.write(': ping\n\n');
          } catch {
            clearInterval(keepAlive);
          }
        }, 15000);

        req.on('close', () => {
          clearInterval(keepAlive);
          clients.delete(res);
        });
      });

      server.middlewares.use('/api/sync', (req, res) => {
        if (req.method === 'OPTIONS') {
          res.writeHead(204, {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
          });
          res.end();
          return;
        }
        if (req.method === 'GET') {
          res.writeHead(200, {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
          });
          res.end(JSON.stringify(latestPayload));
          return;
        }
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end('Method Not Allowed');
          return;
        }

        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
          if (body.length > 512 * 1024) {
            res.statusCode = 413;
            res.end('Payload Too Large');
            req.destroy();
          }
        });
        req.on('end', () => {
          try {
            const parsed = JSON.parse(body);
            latestPayload = {
              type: 'state',
              data: parsed,
              updatedAt: Date.now(),
            };
            const frame = `data: ${JSON.stringify(latestPayload)}\n\n`;
            for (const client of clients) {
              try {
                client.write(frame);
              } catch {
                clients.delete(client);
              }
            }
            res.writeHead(200, {
              'Content-Type': 'application/json',
              'Access-Control-Allow-Origin': '*',
            });
            res.end('{"ok":true}');
          } catch {
            res.statusCode = 400;
            res.end('Invalid JSON');
          }
        });
      });

      server.middlewares.use('/api/mic-push', (req, res) => {
        if (req.method === 'OPTIONS') {
          res.writeHead(204, {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
          });
          res.end();
          return;
        }
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end('Method Not Allowed');
          return;
        }
        let body = '';
        req.on('data', (chunk) => {
          body += chunk.toString();
        });
        req.on('end', () => {
          try {
            const parsed = JSON.parse(body);
            const micFrame = `data: ${JSON.stringify({
              remoteMic: {
                text: String(parsed.text || ''),
                isFinal: Boolean(parsed.isFinal),
                updatedAt: Date.now(),
              },
            })}\n\n`;
            for (const client of clients) {
              try {
                client.write(micFrame);
              } catch {
                clients.delete(client);
              }
            }
            res.writeHead(200, {
              'Content-Type': 'application/json',
              'Access-Control-Allow-Origin': '*',
            });
            res.end('{"ok":true}');
          } catch {
            res.statusCode = 400;
            res.end('Invalid JSON');
          }
        });
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), createKineticRelayPlugin()],
  server: {
    port: 5173,
    strictPort: false,
  },
});
