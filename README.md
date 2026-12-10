# Order Webhook Service

Receives order status updates by webhook, applies each event exactly once and
keeps the history. Express 5, PostgreSQL, Drizzle ORM, Zod, TypeScript (strict).

## Setup

Needs Node.js 20+ and PostgreSQL (Docker, or a local server).

```bash
npm install
cp .env.example .env
```

| Variable | Required | Meaning |
| --- | --- | --- |
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `PORT` | no (3000) | HTTP port |
| `LOG_LEVEL` | no (info) | pino log level |
| `NODE_ENV` | no (development) | `development`, `test` or `production` |
| `WEBHOOK_SECRET` | in production | HMAC secret for `X-Signature` |
| `TEST_DATABASE_URL` | no | Defaults to `DATABASE_URL` + `_test` |

## Run

```bash
docker compose up -d --wait   # start Postgres (skip if you have your own)
npm run db:migrate            # apply migrations from drizzle/
npm run dev                   # http://localhost:3000
```

Production build: `npm run build && npm start`.
API docs (Swagger UI): http://localhost:3000/docs

If port 5432 is taken, set `POSTGRES_PORT=5433` and use the same port in
`DATABASE_URL`. Without Docker, create the `webhook` database yourself.

## Tests

```bash
npm test
npm run typecheck
```

Tests use a real PostgreSQL. They create the `_test` database if needed, migrate
it, and **delete its rows**. They refuse any database not ending in `_test`.

## Project structure (MVC)

Same layout as the Express + Drizzle starter kit: each feature is a module with
its own model, validation, service, controller and route.

```
src/
├── app.ts                  # express app (middleware order)
├── server.ts               # listen and graceful shutdown
└── app/
    ├── config/             # env vars, validated with Zod
    ├── db/                 # pool + drizzle client, schema.ts collects all models
    ├── docs/openapi.ts     # Swagger document built from the Zod schemas
    ├── helpers/            # Signature (HMAC)
    ├── middlewares/        # VerifySignature, RequestLogger, GlobalErrorHandler, NotFoundErrorHandler
    ├── modules/
    │   ├── order/          # order.model / .validation / .service / .controller / .route
    │   ├── webhook/        # webhook.model (processed_events) and the idempotent service
    │   └── health/
    ├── routers/index.ts    # mounts every module router
    └── utils/              # AppError, CatchAsync, ValidationRequest, Logger
tests/  drizzle/  scripts/
```

Add a feature: create `modules/<name>/`, export its model from
`db/schema.ts`, and mount its router in `routers/index.ts`.

## Examples

```bash
curl http://localhost:3000/health

curl -X POST http://localhost:3000/webhooks/order-status \
  -H 'Content-Type: application/json' \
  -d '{"eventId":"3f1c2a9e-8b7d-4c6a-9e2f-1a2b3c4d5e6f","orderId":"ORD-1001","status":"received","occurredAt":"2026-01-15T10:30:00Z"}'
# {"duplicate":false,"applied":true}   (send it again: {"duplicate":true})

curl http://localhost:3000/orders/ORD-1001
```

With `WEBHOOK_SECRET` set, sign the exact bytes you send. Quick way:
`npm run sign -- '<exact body>'` prints the `X-Signature` value. Or by hand:

```bash
SECRET='the-same-value-as-WEBHOOK_SECRET'
BODY='{"eventId":"7a9d4b1c-2e3f-4a5b-8c6d-0e1f2a3b4c5d","orderId":"ORD-1001","status":"approved","occurredAt":"2026-01-15T11:00:00Z"}'
SIG=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$SECRET" | awk '{print $NF}')

curl -X POST http://localhost:3000/webhooks/order-status \
  -H 'Content-Type: application/json' \
  -H "X-Signature: sha256=$SIG" \
  -d "$BODY"
```

## Errors

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [{ "path": "eventId", "message": "..." }], "requestId": "..." } }
```

| Status | When |
| --- | --- |
| 400 | Invalid body, params or JSON |
| 401 | Missing or wrong signature |
| 404 | Unknown order or route |
| 409 | `eventId` reused with a different payload |
| 413 | Body over 16 KB |
| 500 | Unexpected error (details are only in the logs) |

`/health` returns 503 when the database is unreachable.

## Design decisions

**Idempotency.** `processed_events.event_id` is the primary key. Each request
runs one transaction: ensure the order exists, insert the event with
`ON CONFLICT DO NOTHING`, then update the order. The database decides who wins:
a concurrent duplicate blocks on the insert until the first transaction ends,
then finds the row (duplicate) or, if the first rolled back, processes it. There
is no "check then insert" race and no application lock, so it also holds with
several server instances. A crash cannot save the event without the update.

**Out-of-order events.** The order changes only through
`UPDATE ... WHERE last_occurred_at <= :occurredAt`, so the check and the write
are one atomic step. Older events are kept in history with `applied: false`.

**One table for idempotency and history.** Each accepted event is exactly one
history entry, so a second table would duplicate it. Trade-off: the table grows
forever, and pruning it would also prune history and idempotency protection.

**Other trade-offs**
- Processing is synchronous. This is simple and consistent, but slow downstream
  work would need a queue.
- The signature has no timestamp. A replayed request is harmless here because
  `eventId` is deduplicated.

## Assumptions (to confirm against the real spec)

1. A webhook for an unknown order creates it (there is no create-order API).
2. The same `eventId` with a different payload is a 409, not a silent duplicate.
3. Any status may follow any status; only `occurredAt` decides.
4. Equal `occurredAt` is not "older", so the later arrival wins.
5. `X-Signature` is `sha256=<hex HMAC-SHA256 of the raw body>`.
6. `GET /orders/:orderId` and `/docs` have no authentication.

## What I would add next

- Authentication and rate limiting on the read and docs endpoints
- Allowed status transitions, once the business rules are known
- A signed timestamp and secret rotation
- An outbox table for notifying other systems
- History pagination, metrics, a Dockerfile and CI
