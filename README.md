# OneMoreStep
a game I dedicate to mychic

## Development

Requires Node.js `^20.19.0 || >=22.12.0`.

```bash
npm install
npm run dev
```

Production build: `npm run build`, then `npm run preview`. Full details: [TECH_STACK.md](TECH_STACK.md) §3.

World Generator (dev server only): open `http://localhost:5173/?editor`.

## Testing on a phone

Serve on the local network and open the "Network" address the command prints, on the same Wi-Fi:

```bash
npm run build
npx vite preview --host
```

For the dev server (with the World Generator) use `npx vite --host`. In PowerShell use `npx`: `npm run dev -- --host` loses the `--`, so `--host` never reaches Vite.

What to check on the phone: [PHONE_TEST_CHECKLIST.md](PHONE_TEST_CHECKLIST.md).
