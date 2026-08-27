# Render Deployment — Developer A

ReceiptIQ must be deployed as a **Render Web Service**, not a static site, because it has Next.js API routes and server-side Neon access.

## Before Render

Verify locally:

```bash
npm install
npm run build
```

Push the tested commit to GitHub `main`.

## Option A — Dashboard setup

Create a new **Web Service** and connect the GitHub repository.

Use:

```text
Runtime: Node
Branch: main
Build Command: npm install && npm run build
Start Command: npm start
Health Check Path: /api/health
```

Set environment variable:

```text
DATABASE_URL = your real Neon connection string
```

The app does not need a persistent disk because Neon is the durable database.

After B integration also set:

```text
CLOUDFLARE_ACCOUNT_ID
CLOUDFLARE_API_TOKEN
CLOUDFLARE_AI_MODEL
```

## Option B — `render.yaml`

The repository already includes `render.yaml`.

If you create a Render Blueprint from it, Render will prompt for variables marked `sync: false` during initial creation.

For A-only deployment, `DATABASE_URL` is the only functional secret. Cloudflare secret values can be entered later when B is integrated.

## Verify production

After deploy:

1. Open `/api/health` on the Render URL.
2. It must return HTTP 200.
3. Open the homepage.
4. Click **Save demo expense**.
5. Confirm dashboard refreshes.
6. Click again and confirm duplicate detection.
7. Open Render logs and verify there are no repeated database errors.

## Important

Render can auto-deploy the connected branch. Only push to `main` after `npm run build` passes locally.
