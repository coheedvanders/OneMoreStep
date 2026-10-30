import { access, mkdir, readdir, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { fallLineProblems } from '../shared/src/levels/fallLines.ts';

// The World Builder (a development tool, never published with the game): the World
// Generator and the live builder. Its output is the game's content: climbs are saved
// into game/content/worlds/<world>/climb/, and worlds into game/content/worlds/<world>/,
// so they ship with the game.
const root = dirname(fileURLToPath(import.meta.url));
const WORLDS_DIR = resolve(root, '../game/content/worlds');
const SAFE_NAME = /^[a-z0-9][a-z0-9-]{0,39}$/;
// Each world has up to 10 climbs of each type, one picked per run (shared/src/levels/climb.ts).
const CLIMBS_PER_WORLD = 10;

// Dev server only: the World Generator saves climbs as JSON files in
// game/content/worlds/<world>/climb/<world>-<type>-<id>.json (owner, 2026-10-26), so they are versioned and ship with the
// game. Accepts only safe world/id names, only for a world that exists (has a
// world.json) and has room (up to 10 climbs of the type), and never writes outside game/content/worlds.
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
            const climb = JSON.parse(body) as { version?: unknown; world?: unknown; id?: unknown; type?: unknown; platforms?: unknown; fallLines?: unknown };
            if (climb.version !== 1 || typeof climb.world !== 'string' || typeof climb.id !== 'string' || !Array.isArray(climb.platforms)) {
              return fail(400, 'not a climb');
            }
            if (climb.fallLines !== undefined && (!Array.isArray(climb.fallLines) || fallLineProblems(climb.fallLines).length)) {
              return fail(400, `falling lines: ${Array.isArray(climb.fallLines) ? fallLineProblems(climb.fallLines).join('; ') : 'should be a list'}`);
            }
            if (!SAFE_NAME.test(climb.world) || !SAFE_NAME.test(climb.id)) return fail(400, 'world and id must be lowercase letters, digits, and dashes');
            const type = climb.type ?? 'endless';
            if (type !== 'atlas' && type !== 'endless') return fail(400, 'type must be atlas or endless');
            const name = `${climb.world}-${type}-${climb.id}.json`;
            const worldDir = resolve(WORLDS_DIR, climb.world);
            const dir = resolve(worldDir, 'climb');
            const file = resolve(dir, name);
            if (!file.startsWith(WORLDS_DIR + sep)) return fail(400, 'bad path');
            try {
              await access(resolve(worldDir, 'world.json'));
            } catch {
              return fail(400, `no world "${climb.world}" (game/content/worlds/${climb.world}/world.json)`);
            }
            const others = (await readdir(dir).catch(() => [] as string[])).filter((f) => f.startsWith(`${climb.world}-${type}-`) && f.endsWith('.json') && f !== name);
            if (others.length >= CLIMBS_PER_WORLD) return fail(400, `${climb.world} already has ${CLIMBS_PER_WORLD} ${type} climbs; open one and save over it`);
            await mkdir(dir, { recursive: true });
            await writeFile(file, formatClimb(climb), 'utf8');
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: true, path: `game/content/worlds/${climb.world}/climb/${name}` }));
          } catch (error) {
            fail(500, String(error));
          }
        });
      });
    },
  };
}

// Dev server only: the world editor saves a world (owner, 2026-10-26) as
// game/content/worlds/<uniqueName>/world.json (version 2), making the folder for a new
// one. The page checks it with the game's validator first; this accepts only a version 2
// file with a safe unique name and never writes outside game/content/worlds.
function worldSaver(): Plugin {
  return {
    name: 'one-more-step-world-saver',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__worlds/save', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end();
          return;
        }
        let body = '';
        req.setEncoding('utf8');
        req.on('data', (chunk: string) => {
          body += chunk;
          if (body.length > 2_000_000) req.destroy();
        });
        req.on('end', async () => {
          const reply = (code: number, out: Record<string, unknown>) => {
            res.statusCode = code;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(out));
          };
          try {
            const world = JSON.parse(body) as { version?: unknown; uniqueName?: unknown };
            if (world.version !== 2 || typeof world.uniqueName !== 'string') return reply(400, { ok: false, message: 'not a version 2 world' });
            if (!SAFE_NAME.test(world.uniqueName)) return reply(400, { ok: false, message: 'the unique name must be lowercase letters, digits, and dashes' });
            const dir = resolve(WORLDS_DIR, world.uniqueName);
            if (!dir.startsWith(WORLDS_DIR + sep)) return reply(400, { ok: false, message: 'bad path' });
            const file = resolve(dir, 'world.json');
            const isNew = !(await access(file).then(() => true, () => false));
            await mkdir(dir, { recursive: true });
            await writeFile(file, formatWorld(world), 'utf8');
            // A new world's folder isn't watched yet: report the file so the content glob
            // (game/src/content/content.ts) takes it in and the page reloads with it.
            if (isNew) server.watcher.emit('add', file);
            reply(200, { ok: true, path: `game/content/worlds/${world.uniqueName}/world.json` });
          } catch (error) {
            reply(500, { ok: false, message: String(error) });
          }
        });
      });
    },
  };
}

// Indented, with each list of numbers (a frame box, a surface) on one line.
function formatWorld(world: unknown): string {
  const text = JSON.stringify(world, null, 2).replace(/\[\s*(-?[\d.]+(?:,\s*-?[\d.]+)*)\s*\]/g, (_, list: string) => `[${list.split(/,\s*/).join(', ')}]`);
  return `${text}\n`;
}

// One platform, wall, or treat per line, so diffs of edited climbs stay readable.
function formatClimb(climb: Record<string, unknown>): string {
  const { platforms, walls, treats, ...head } = climb as { platforms: unknown[]; walls?: unknown[]; treats?: unknown[] };
  const list = (items: unknown[] = []) => (items.length ? `[\n${items.map((i) => `    ${JSON.stringify(i)}`).join(',\n')}\n  ]` : '[]');
  const headLines = Object.entries(head).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`);
  const lists = [`  "walls": ${list(walls)}`, ...(treats ? [`  "treats": ${list(treats)}`] : []), `  "platforms": ${list(platforms)}`];
  return `{\n${[...headLines, ...lists].join(',\n')}\n}\n`;
}

export default defineConfig({
  base: './',
  // Art is imported straight from the repo's assets/ (game/src/content/content.ts).
  publicDir: false,
  plugins: [climbSaver(), worldSaver()],
  server: {
    // Beside the game's dev server (5173).
    port: 5174,
    // The builder reads the game's code and content, the shared code and the art.
    fs: { allow: [resolve(root, '..')] },
  },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 1600,
  },
});
