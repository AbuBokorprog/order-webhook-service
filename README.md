# Order Webhook Service

A small backend service that receives **order status updates by webhook**,
applies each event **exactly once**, and keeps the full history of an order.

- Node.js, TypeScript (strict), Express 5
- PostgreSQL with Drizzle ORM and `drizzle-kit` migrations
- Zod validation, Swagger UI generated from the same Zod schemas
- Vitest + Supertest tests against a real PostgreSQL

## Table of contents

1. [Quick start](#quick-start)
2. [Configuration](#configuration)
3. [Running the service](#running-the-service)
4. [API reference](#api-reference)
5. [Webhook signature (optional)](#webhook-signature-optional)
6. [Error format](#error-format)
7. [Tests](#tests)
8. [Project structure](#project-structure)
9. [Design decisions](#design-decisions)
10. [Troubleshooting](#troubleshooting)

---

## Quick start

You need **Node.js 22.12+** and **PostgreSQL 14+** (Docker is the easiest way).

```bash
npm install
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env
docker compose up -d --wait   # starts PostgreSQL (skip if you have your own)
npm run db:migrate            # creates the tables
npm run dev                   # http://localhost:3000
```

Then open **http://localhost:3000/docs** for the interactive Swagger UI, or
check that it is alive:

```bash
curl http://localhost:3000/health
# {"status":"ok"}
```

## Configuration

All settings come from environment variables (read from `.env`).
The service stops at startup with a clear message if one is invalid.

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `DATABASE_URL` | yes | – | PostgreSQL connection string |
| `PORT` | no | `3000` | HTTP port |
| `NODE_ENV` | no | `development` | `development`, `test` or `production` |
| `LOG_LEVEL` | no | `info` | `fatal`, `error`, `warn`, `info`, `debug`, `silent` |
| `WEBHOOK_SECRET` | in production | – | Secret used to verify the `X-Signature` header. If empty, signatures are **not** checked (not allowed in production). |
| `TEST_DATABASE_URL` | no | `DATABASE_URL` + `_test` | Database used by the tests |

Generate a secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Running the service

### 1. PostgreSQL

**With Docker** (uses `docker-compose.yml`, local development only):

```bash
docker compose up -d --wait
```

It starts PostgreSQL 16 on `127.0.0.1:5432` with user `postgres`, password
`postgres`, database `webhook`, so the default `.env.example` works as is.
If port 5432 is busy, run `POSTGRES_PORT=5433 docker compose up -d --wait` and
change the port in `DATABASE_URL`.

**Without Docker:** create an empty database yourself and put its connection
string in `DATABASE_URL`.

### 2. Migrations

```bash
npm run db:migrate
```

Migrations live in `drizzle/` and are committed. After changing a model run
`npm run db:generate`, then `npm run db:migrate`.

### 3. Start

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with auto-reload |
| `npm run build && npm start` | Production build and start |
| `npm run typecheck` | TypeScript check |
| `npm test` | Run the tests |
| `npm run sign -- '<body>'` | Print the `X-Signature` value for a body |

## API reference

Base URL: `http://localhost:3000`. All bodies are JSON.
Interactive docs: **`GET /docs`** (Swagger UI).

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/webhooks/order-status` | Receive an order status event |
| `GET` | `/orders/:orderId` | Current status and history of an order |
| `GET` | `/health` | Service and database health |
| `GET` | `/docs` | Swagger UI |

### `POST /webhooks/order-status`

Receives one status update for an order. The order is created by its first event.

**Headers**

| Header | Required | Description |
| --- | --- | --- |
| `Content-Type: application/json` | yes | |
| `X-Signature` | only if `WEBHOOK_SECRET` is set | `sha256=<hex>`, see [Webhook signature](#webhook-signature-optional) |

**Body**

| Field | Type | Rules |
| --- | --- | --- |
| `eventId` | string | UUID, unique per event (used for idempotency) |
| `orderId` | string | 1 to 128 characters, no control characters |
| `status` | string | `received`, `in_review`, `approved`, `shipped` or `cancelled` |
| `occurredAt` | string | ISO 8601 date-time with timezone, e.g. `2026-01-15T10:30:00Z` |

Body limit: 16 KB.

**Example**

```bash
curl -X POST http://localhost:3000/webhooks/order-status \
  -H 'Content-Type: application/json' \
  -d '{
    "eventId": "3f1c2a9e-8b7d-4c6a-9e2f-1a2b3c4d5e6f",
    "orderId": "ORD-1001",
    "status": "received",
    "occurredAt": "2026-01-15T10:00:00Z"
  }'
```

**Responses**

| Status | Body | Meaning |
| --- | --- | --- |
| `200` | `{"duplicate":false,"applied":true}` | New event, the order status was updated |
| `200` | `{"duplicate":false,"applied":false}` | New event, but **older** than the order's latest one. Saved in history only, status unchanged |
| `200` | `{"duplicate":true}` | This `eventId` was already processed. Nothing changed |
| `400` | `VALIDATION_ERROR` / `INVALID_JSON` | Invalid body, with the list of problems |
| `401` | `INVALID_SIGNATURE` | Missing or wrong `X-Signature` |
| `409` | `EVENT_ID_CONFLICT` | Same `eventId` sent again with different data |
| `413` | `PAYLOAD_TOO_LARGE` | Body over 16 KB |
| `500` | `INTERNAL_ERROR` | Unexpected error (details only in the server log) |

### `GET /orders/:orderId`

Returns the current status and the full history, oldest event first.

```bash
curl http://localhost:3000/orders/ORD-1001
```

```json
{
  "orderId": "ORD-1001",
  "status": "shipped",
  "lastOccurredAt": "2026-01-15T12:00:00.000Z",
  "history": [
    {
      "eventId": "3f1c2a9e-8b7d-4c6a-9e2f-1a2b3c4d5e6f",
      "status": "received",
      "occurredAt": "2026-01-15T10:00:00.000Z",
      "receivedAt": "2026-12-10T15:23:50.442Z",
      "applied": true
    },
    {
      "eventId": "0b1c2d3e-4f50-4a6b-9c7d-8e9f0a1b2c3d",
      "status": "approved",
      "occurredAt": "2026-01-15T11:00:00.000Z",
      "receivedAt": "2026-12-10T15:23:50.562Z",
      "applied": false
    },
    {
      "eventId": "7a9d4b1c-2e3f-4a5b-8c6d-0e1f2a3b4c5d",
      "status": "shipped",
      "occurredAt": "2026-01-15T12:00:00.000Z",
      "receivedAt": "2026-12-10T15:23:50.500Z",
      "applied": true
    }
  ]
}
```

- `applied: false` marks an event that arrived late and did not change the status.
- `receivedAt` is when the server stored the event, `occurredAt` is when it happened.

| Status | Meaning |
| --- | --- |
| `200` | The order |
| `400` | Invalid `orderId` |
| `404` | `ORDER_NOT_FOUND`: no event was ever received for it |

### `GET /health`

`200 {"status":"ok"}` when the service can reach the database,
`503 {"status":"unavailable"}` when it cannot.

### Walkthrough: idempotency and out-of-order events

```bash
URL=http://localhost:3000/webhooks/order-status
H='Content-Type: application/json'

# 1. First event: status becomes "received"
curl -X POST $URL -H "$H" -d '{"eventId":"3f1c2a9e-8b7d-4c6a-9e2f-1a2b3c4d5e6f","orderId":"ORD-1001","status":"received","occurredAt":"2026-01-15T10:00:00Z"}'
# {"duplicate":false,"applied":true}

# 2. A newer event: status becomes "shipped"
curl -X POST $URL -H "$H" -d '{"eventId":"7a9d4b1c-2e3f-4a5b-8c6d-0e1f2a3b4c5d","orderId":"ORD-1001","status":"shipped","occurredAt":"2026-01-15T12:00:00Z"}'
# {"duplicate":false,"applied":true}

# 3. An older event arrives late: kept in history, status stays "shipped"
curl -X POST $URL -H "$H" -d '{"eventId":"0b1c2d3e-4f50-4a6b-9c7d-8e9f0a1b2c3d","orderId":"ORD-1001","status":"approved","occurredAt":"2026-01-15T11:00:00Z"}'
# {"duplicate":false,"applied":false}

# 4. Send event 1 again: ignored
curl -X POST $URL -H "$H" -d '{"eventId":"3f1c2a9e-8b7d-4c6a-9e2f-1a2b3c4d5e6f","orderId":"ORD-1001","status":"received","occurredAt":"2026-01-15T10:00:00Z"}'
# {"duplicate":true}
```

## Webhook signature (optional)

When `WEBHOOK_SECRET` is set, every `POST /webhooks/order-status` must carry:

```
X-Signature: sha256=<hex>
```

where `<hex>` is the **HMAC-SHA256 of the exact raw request body**, keyed with
`WEBHOOK_SECRET`. The secret itself is never sent. A missing or wrong signature
returns `401`.

Easiest way to compute it, using the secret from `.env`:

```bash
BODY='{"eventId":"7a9d4b1c-2e3f-4a5b-8c6d-0e1f2a3b4c5d","orderId":"ORD-1001","status":"approved","occurredAt":"2026-01-15T11:00:00Z"}'
SIG=$(npm run -s sign -- "$BODY")      # prints sha256=...

curl -X POST http://localhost:3000/webhooks/order-status \
  -H 'Content-Type: application/json' \
  -H "X-Signature: $SIG" \
  -d "$BODY"
```

Or with `openssl`:

```bash
SIG=sha256=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$WEBHOOK_SECRET" | awk '{print $NF}')
```

Notes:
- The signature covers the exact bytes. Any change, even whitespace, needs a new signature.
- In Swagger UI, paste the body as **one line** and use the value printed by `npm run sign`.
- To test without signatures, leave `WEBHOOK_SECRET` empty and restart.

## Error format

Every error uses the same JSON shape, with no stack traces:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      { "path": "eventId", "message": "Invalid UUID" },
      { "path": "status", "message": "Invalid option: expected one of \"received\"|\"in_review\"|\"approved\"|\"shipped\"|\"cancelled\"" }
    ],
    "requestId": "7f14bbfe-68f1-4684-8d22-28b4fc734c5b"
  }
}
```

- `details` is only present for validation errors.
- `requestId` is also sent in the `X-Request-Id` header and appears in the server
  logs, so you can find the log lines for a failed request.

| Status | `code` |
| --- | --- |
| 400 | `VALIDATION_ERROR`, `INVALID_JSON`, `BAD_REQUEST` |
| 401 | `INVALID_SIGNATURE` |
| 404 | `ORDER_NOT_FOUND`, `NOT_FOUND` (unknown route) |
| 409 | `EVENT_ID_CONFLICT` |
| 413 | `PAYLOAD_TOO_LARGE` |
| 500 | `INTERNAL_ERROR` |

Logs are structured JSON (pino), one line per request, without headers or bodies.

## Tests

```bash
npm test
```

The tests use a **real PostgreSQL**, because idempotency and concurrency depend
on database behaviour. They create a separate `<name>_test` database
(for example `webhook_test`), apply the migrations, and **delete all its rows**
between tests. They refuse to run against any database whose name does not end
in `_test`.

Covered cases: valid event, invalid payload, malformed JSON, duplicate event,
`eventId` reused with other data (409), out-of-order event, unknown order (404),
20 concurrent duplicates processed exactly once, concurrent events keeping the
newest status, rollback when processing fails midway, signature checks, health
and Swagger.

## Project structure

MVC, one folder per module:

```
src/
├── app.ts                  # express app (middleware order)
├── server.ts               # listen and graceful shutdown
└── app/
    ├── config/             # env vars, validated with Zod
    ├── db/                 # pool + drizzle client; schema.ts collects all models
    ├── docs/openapi.ts     # Swagger document built from the Zod schemas
    ├── helpers/            # Signature (HMAC)
    ├── middlewares/        # VerifySignature, RequestLogger, GlobalErrorHandler, NotFoundErrorHandler
    ├── modules/
    │   ├── order/          # model, validation, service, controller, route
    │   ├── webhook/        # model (processed_events) and the idempotent service
    │   └── health/
    ├── routers/index.ts    # mounts every module router
    └── utils/              # AppError, CatchAsync, ValidationRequest, Logger
tests/    drizzle/ (migrations)    scripts/sign.ts
```

To add a feature: create `modules/<name>/`, export its model from `db/schema.ts`,
and mount its router in `routers/index.ts`.

## Design decisions

**Idempotency.** `processed_events.event_id` is the primary key, which is the
UNIQUE constraint. Each request runs in one transaction: make sure the order
exists, insert the event with `ON CONFLICT DO NOTHING`, then update the order.
The database decides who wins: a concurrent duplicate blocks on the insert until
the first transaction ends, then finds the row (duplicate) or, if the first one
rolled back, processes it itself. There is no "check then insert" race and no
application-level lock, so it also holds with several server instances. A crash
cannot save the event without the order update, or the reverse.

**Out-of-order events.** The order is changed only by
`UPDATE ... WHERE last_occurred_at <= :occurredAt`, so the check and the write
are one atomic step. Older events are still stored, with `applied = false`.

**One table for idempotency and history.** Every accepted event is exactly one
history entry, so a second table would store the same data twice.

**Trade-offs**
- `processed_events` grows forever. Deleting old rows would also delete history
  and the duplicate protection for those events.
- Processing is synchronous inside the request. This is simple and consistent,
  but slow downstream work would need a queue.
- The signature has no timestamp, so a captured request could be replayed. This
  is harmless here because `eventId` is deduplicated.

**Assumptions to confirm against the real spec**
1. A webhook for an unknown order creates it (there is no create-order API).
2. The same `eventId` with a different payload returns 409, not a silent duplicate.
3. Any status may follow any status. Only `occurredAt` decides what is newer.
4. An equal `occurredAt` is not "older", so the later arrival wins.
5. `X-Signature` is `sha256=<hex HMAC-SHA256 of the raw body>`.
6. `GET /orders/:orderId` and `/docs` have no authentication.

**What I would add next**
- Authentication and rate limiting on the read and docs endpoints
- Allowed status transitions, once the business rules are known
- A signed timestamp and secret rotation
- An outbox table to notify other systems
- History pagination, metrics, a Dockerfile and CI

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `Invalid environment: DATABASE_URL ...` | Create `.env` from `.env.example` and set `DATABASE_URL` |
| `password authentication failed` | The user or password in `DATABASE_URL` is wrong |
| `database "webhook" does not exist` | Create it, or use the Docker setup |
| `ECONNREFUSED` on port 5432 | PostgreSQL is not running. Start it with `docker compose up -d --wait` |
| `401 INVALID_SIGNATURE` | You sent the secret instead of the signature, or the body changed. Use `npm run sign` on the exact body |
| `409 EVENT_ID_CONFLICT` | That `eventId` was already used with different data. Use a new UUID |
| Always `{"duplicate":true}` | You are re-sending an `eventId`. Use a new UUID for each new event |
| Tests: "database name must end in _test" | Fix `TEST_DATABASE_URL`, or unset it |
