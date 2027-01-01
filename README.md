# Housie Fun

Family housie (tambola) on phones, with rooms. Live at https://housiefun.vercel.app

- **App**: React + TypeScript + Vite PWA in `src/`, hosted on Vercel.
- **Game server**: `server/worker.js`, a Cloudflare Worker with one Durable Object per room. It makes the tickets, draws the numbers and checks every claim. It also keeps each room's coin wallets (50 play coins to start, never real money). Rooms are deleted after 48 idle hours.

- **Chat**: `src/Chat.tsx`. The filter runs on the server (`BAD`, `BAD_INSIDE`, `BAD_SCRIPT` in `server/worker.js`), so nobody can skip it.
- **GIFs**: GIPHY search (`src/Gifs.tsx`), shown only when `VITE_GIPHY_KEY` is set at build time. GIPHY needs calls to come from the browser, so this key is visible to visitors.
- **Updates**: each build publishes `/version.json`. Open apps check it every 3 minutes and when reopened, then offer an update (`src/Update.tsx`).
- **Languages**: English and Telugu, chosen on each phone. All text is in `src/i18n.ts`.

## Run it

```sh
npm install
npm run dev:server                              # game server on :8787
VITE_SERVER=http://localhost:8787 npm run dev   # app
```

Without `VITE_SERVER` the app uses `https://housiefun.veen.workers.dev`.

## Ship it

- App: push to `main`.
- Server: `npm run deploy:server`.
