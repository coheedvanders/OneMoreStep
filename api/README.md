# ONE MORE STEP API

Prepared for a future API. Nothing in the game or the World Builder uses it yet: the
game keeps everything on the device (no accounts, no cloud sync; see GAME_DESIGN.md §13),
and any API needs its own approved design first.

For now it is a TypeScript scaffold with no framework or runtime dependencies:
`src/index.ts` starts a Node `http` server that answers `GET /health`.

```bash
npm run dev:api
```

It listens on port 5180 (or `PORT`).
