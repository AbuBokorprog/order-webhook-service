import { randomUUID } from 'node:crypto'
import { sql } from 'drizzle-orm'
import app from '../src/app'
import db, { pool } from '../src/app/db'

export { app, db, pool }

export const reset = () =>
  db.execute(sql`truncate table processed_events, orders`)

export const event = (overrides: Record<string, unknown> = {}) => ({
  eventId: randomUUID(),
  orderId: 'ORD-1',
  status: 'received',
  occurredAt: '2026-01-15T10:00:00.000Z',
  ...overrides,
})
