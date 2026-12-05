# Stillwater

A phone-first practice studio. Count backward, sip water, or play a one-move chess puzzle. A one-tap craving log or a practice earns a permanent token. Craving entries include the time and appear in the collection history. Set a personal reward threshold and view the seven-day window starting from the first practice. Dates use America/New_York.

## Run

Use Node 22 or newer. From this directory run `npm ci` and `npm start`. The default port is 3000. The studio works locally without database credentials.

## Optional cloud backup

Apply `schema.sql` once in a dedicated Postgres database. For an existing v1 database, apply `migrations/002_craving_log.sql` before deploying the updated server. Provide `DATABASE_URL` to the server through the host's secret settings. The runtime role needs SELECT and INSERT on all three tables and UPDATE on practice_rewards. Use TLS. Never put the connection string in browser assets.

Backup is off by default. The browser generates a 256-bit recovery key when the user enables backup. Possession of the key grants access to the collection. The server stores its SHA-256 digest. Practice IDs make retrying uploads and merging devices idempotent. Rewards use the most recent edit timestamp. Device data is stored in this browser's local storage. The offline cache contains only static app assets.

## Deployment

Render free Node web service, build with `cd stillwater && npm ci --omit=dev` and start with `node stillwater/server.mjs`. The health endpoint is `/health`.
