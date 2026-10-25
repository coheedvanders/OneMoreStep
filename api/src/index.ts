import { createServer } from 'node:http';

// The ONE MORE STEP API, prepared for later (owner, 2026-10-25): nothing in the game or
// the World Builder uses it yet. For now it only answers GET /health, so the scaffold
// can be started and checked: `npm run dev:api` from the repo root.

const PORT = Number(process.env.PORT ?? 5180);

const server = createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, service: 'one-more-step-api' }));
    return;
  }
  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ ok: false, message: 'not found' }));
});

server.listen(PORT, () => console.log(`ONE MORE STEP API on http://localhost:${PORT} (GET /health)`));
