import { access, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const root = dirname(fileURLToPath(import.meta.url));
const WORLDS_DIR = resolve(root, 'content/worlds');
const SAFE_NAME = /^[a-z0-9][a-z0-9-]{0,39}$/;

// Dev server only: the World Generator saves climbs as JSON files in
// content/worlds/<world>/climbs/<id>.json, so they are versioned and ship with the
// game. Accepts only safe world/id names, only for a world that exists (has a
// world.json), and never writes outside content/worlds.
function climbSaver(): Plugin {
  return {
    name: 'one-more-step-climb-saver',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__climbs/save', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end();
          return;
        }
        let body = '';
        req.setEncoding('utf8');
        req.on('data', (chunk: string) => {
          body += chunk;
          if (body.length > 5_000_000) req.destroy();
        });
        req.on('end', async () => {
          const fail = (code: number, message: string) => {
            res.statusCode = code;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false, message }));
          };
          try {
            const climb = JSON.parse(body) as { version?: unknown; world?: unknown; id?: unknown; platforms?: unknown };
            if (climb.version !== 1 || typeof climb.world !== 'string' || typeof climb.id !== 'string' || !Array.isArray(climb.platforms)) {
              return fail(400, 'not a climb');
            }
            if (!SAFE_NAME.test(climb.world) || !SAFE_NAME.test(climb.id)) return fail(400, 'world and id must be lowercase letters, digits, and dashes');
            const worldDir = resolve(WORLDS_DIR, climb.world);
            const dir = resolve(worldDir, 'climbs');
            const file = resolve(dir, `${climb.id}.json`);
            if (!file.startsWith(WORLDS_DIR + sep)) return fail(400, 'bad path');
            try {
              await access(resolve(worldDir, 'world.json'));
            } catch {
              return fail(400, `no world "${climb.world}" (content/worlds/${climb.world}/world.json)`);
            }
            await mkdir(dir, { recursive: true });
            await writeFile(file, formatClimb(climb), 'utf8');
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: true, path: join('content/worlds', climb.world, 'climbs', `${climb.id}.json`) }));
          } catch (error) {
            fail(500, String(error));
          }
        });
      });
    },
  };
}

// One platform or wall per line, so diffs of edited climbs stay readable.
function formatClimb(climb: Record<string, unknown>): string {
  const { platforms, walls, ...head } = climb as { platforms: unknown[]; walls?: unknown[] };
  const list = (items: unknown[] = []) => (items.length ? `[\n${items.map((i) => `    ${JSON.stringify(i)}`).join(',\n')}\n  ]` : '[]');
  const headLines = Object.entries(head).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`);
  return `{\n${[...headLines, `  "walls": ${list(walls)}`, `  "platforms": ${list(platforms)}`].join(',\n')}\n}\n`;
}

export default defineConfig({
  // Relative URLs so the build works from any static host or a future native wrapper.
  base: './',
  // Art is imported straight from assets/ through src/game/assets.ts; there is no public/ copy.
  publicDir: false,
  plugins: [climbSaver()],
  build: {
    outDir: 'dist',
    // Phaser alone is ~1.2 MB minified; don't warn about it.
    chunkSizeWarningLimit: 1600,
  },
});
