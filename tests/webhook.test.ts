import { sql } from 'drizzle-orm'
import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { app, db, event, pool, reset } from './helpers'

const send = (body: object) =>
  request(app).post('/webhooks/order-status').send(body)
const getOrder = () => request(app).get('/orders/ORD-1')

beforeEach(async () => {
  await reset()
})
afterAll(() => pool.end())

describe('POST /webhooks/order-status', () => {
  it('processes a valid event', async () => {
    const body = event()

    const res = await send(body)

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ duplicate: false, applied: true })
    const order = await getOrder()
    expect(order.body).toMatchObject({ orderId: 'ORD-1', status: 'received' })
    expect(order.body.history).toHaveLength(1)
    expect(order.body.history[0]).toMatchObject({
      eventId: body.eventId,
      applied: true,
    })
  })

  it('rejects an invalid payload with a list of errors', async () => {
    const res = await send({ eventId: 'nope', status: 'lost' })

    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
    expect(
      res.body.error.details.map((d: { path: string }) => d.path).sort(),
    ).toEqual(['eventId', 'occurredAt', 'orderId', 'status'])
  })

  it('rejects malformed JSON', async () => {
    const res = await request(app)
      .post('/webhooks/order-status')
      .set('Content-Type', 'application/json')
      .send('{"eventId":')

    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('INVALID_JSON')
  })

  it('does not process the same event twice', async () => {
    const body = event()
    await send(body)

    const res = await send(body)

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ duplicate: true })
    expect((await getOrder()).body.history).toHaveLength(1)
  })

  it('returns 409 when an eventId is reused with another payload', async () => {
    const body = event()
    await send(body)

    const res = await send({ ...body, orderId: 'ORD-2', status: 'shipped' })

    expect(res.status).toBe(409)
    expect(res.body.error.code).toBe('EVENT_ID_CONFLICT')
    // the rejected request left nothing behind
    expect((await request(app).get('/orders/ORD-2')).status).toBe(404)
  })

  it('records an out-of-order event without changing the status', async () => {
    await send(
      event({ status: 'shipped', occurredAt: '2026-01-15T12:00:00Z' }),
    )

    const res = await send(
      event({ status: 'approved', occurredAt: '2026-01-15T11:00:00Z' }),
    )

    expect(res.body).toEqual({ duplicate: false, applied: false })
    const order = await getOrder()
    expect(order.body.status).toBe('shipped')
    expect(order.body.lastOccurredAt).toBe('2026-01-15T12:00:00.000Z')
    expect(order.body.history).toMatchObject([
      { status: 'approved', applied: false },
      { status: 'shipped', applied: true },
    ])
  })

  it('rolls everything back when processing fails, so a retry works', async () => {
    await send(event())
    const next = event({
      status: 'approved',
      occurredAt: '2026-01-15T11:00:00Z',
    })

    // Make the order update fail after the event row has been inserted
    await db.execute(sql`
      create function fail_update() returns trigger language plpgsql
      as $$ begin raise exception 'secret internal detail'; end $$`)
    await db.execute(sql`
      create trigger fail_update before update on orders
      for each row execute function fail_update()`)

    try {
      const res = await send(next)

      expect(res.status).toBe(500)
      expect(res.body.error).toMatchObject({
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      })
      expect(res.text).not.toMatch(/secret internal detail|node_modules/)
      expect((await getOrder()).body.history).toHaveLength(1)
    } finally {
      await db.execute(sql`drop function fail_update cascade`)
    }

    const retry = await send(next)
    expect(retry.body).toEqual({ duplicate: false, applied: true })
  })
})
