# Pitwall — F1 Live Timing (v2)

Browser-based real-time F1 race companion. React + TypeScript rewrite of [Pitwall v1](https://github.com/AnkanSwain/Pitwall), which was a single static `index.html`.

Live timing comes from F1's official SignalR stream via a Cloudflare Worker proxy (`worker/`), which adds the `BestHTTP` User-Agent F1's server requires and bridges the WebSocket — see `worker/worker.js`. Position/car telemetry data (`Position.z`, `CarData.z`) arrives deflate-compressed + base64-encoded and is decoded client-side.

## Develop

```bash
npm install
npm run dev
```

## Test

```bash
npm run test
```

## Build

```bash
npm run build
```

## Deploy the site

Pushing to `main` runs `.github/workflows/deploy.yml` (test → build → publish `dist/`). In the repo's **Settings → Pages**, set Source to **GitHub Actions** (not "Deploy from a branch").

## Deploy the Worker

```bash
cd worker
npx wrangler login
npx wrangler deploy
```

Set the resulting Worker URL in the frontend's `WORKER_URL` config before connecting.
