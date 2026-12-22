# Peachy Acres

A menu-based farming RPG for the browser, in the spirit of Farm RPG and Stardew Valley.
Runs entirely on Cloudflare: one Worker serves the game (frontend) and the API (backend),
with D1 as the database.

## Layout

| Folder      | What lives there                                              |
| ----------- | ------------------------------------------------------------- |
| `docs/`     | Documentation. Start at `docs/INDEX.md`; reference docs are the source of truth. |
| `frontend/` | React + Vite + Tailwind game UI, with tests in `frontend/tests` |
| `backend/`  | Hono Worker, D1 schema and migrations, tests in `backend/tests` |

## Getting started

```bash
npm install
npm run db:migrate:local   # create the local D1 database
npm run dev                # API on :8787, web on :5173
npm test                   # run all tests
npm run test:coverage      # run all tests with coverage thresholds
```

Open http://localhost:5173 during development.

## Deploying

```bash
npx wrangler login
npx wrangler d1 create peachy-acres        # then put the id in backend/wrangler.jsonc
npm run db:migrate:remote
npm run deploy
```

How releases work (a push to `main` deploys): [docs/tech/deploy.md](docs/tech/deploy.md).

## How we work

See [CLAUDE.md](CLAUDE.md). In short: agree a change file first, tests first, high coverage.

## License

[MIT](LICENSE), for the code, the pictures and the words. Use them for anything, as long as you keep the
notice. Peachy Acres is its own game, not connected with Farm RPG or Stardew Valley.
