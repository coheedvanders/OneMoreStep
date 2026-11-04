# OneMoreStep
a game I dedicate to mychic

## Structure

One repository, npm workspaces (owner, 2026-10-25):

| Folder | What it is |
|---|---|
| `assets/` | The art (never moved or edited; both apps read it from here). |
| `game/` | The game, the only app that is published. Its content JSON is in `game/content/`. |
| `world-builder/` | The World Builder: the World Generator and the live builder. A development tool, never published with the game. It saves climbs into `game/content/`. |
| `admin/` | The owner's report review app: a local PWA at `http://localhost:4175` (`npm run dev:admin`). Never published. |
| `shared/` | Engine-free code both apps use: the content schema, climbs, generation, placement rules, the checker. |
| `api/` | Prepared for a future API (a scaffold; nothing uses it yet). |
| `tests/` | Unit tests for all of it (`npm test`). |

Each world's and each pet's own code has its own folder: `game/src/worlds/<world>/world.ts`, `game/src/pets/<pet>/behavior.ts` and `skills.ts`.

## Development

Requires Node.js `^20.19.0 || >=22.12.0`.

```bash
npm install
```

```bash
npm run dev:game
```

```bash
npm run dev:builder
```

The game runs at `http://localhost:5173`, the World Builder at `http://localhost:5174`.

Checks before reporting work done: `npm run build` (typechecks every package, then builds the game) and `npm test`. The World Builder can be built too (`npm run build:builder`), only to check it; it is never published.

Full details: [TECH_STACK.md](TECH_STACK.md) §3.

## Testing on a phone

Serve on the local network and open the "Network" address the command prints, on the same Wi-Fi:

```bash
npm run build
```

```bash
npx vite preview game --host
```

For a dev server on the network: `npx vite game --host` (the game) or `npx vite world-builder --host` (the World Builder). Use `npx vite <folder>` rather than `npm run … -- --host`: PowerShell drops the `--`, so `--host` never reaches Vite.

What to check on the phone: [PHONE_TEST_CHECKLIST.md](PHONE_TEST_CHECKLIST.md).
