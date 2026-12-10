import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { app, event, pool, reset } from './helpers'

const send = (body: object) =>
  request(app).post('/webhooks/order-status').send(body)

beforeEach(async () => {
  await reset()
})
afterAll(() => pool.end())

describe('concurrent delivery', () => {
  it('processes concurrent duplicates exactly once', async () => {
    const body = event()

    const responses = await Promise.all(
      Array.from({ length: 20 }, () => send(body)),
    )

    expect(responses.every(r => r.status === 200)).toBe(true)
    expect(responses.filter(r => !r.body.duplicate)).toHaveLength(1)
    const order = await request(app).get('/orders/ORD-1')
    expect(order.body.history).toHaveLength(1)
  })

  it('keeps the newest status when events race', async () => {
    const events = Array.from({ length: 20 }, (_, i) =>
      event({
        status: i === 19 ? 'shipped' : 'in_review',
        occurredAt: new Date(Date.UTC(2026, 0, 15, 10, i)).toISOString(),
      }),
    )

    const responses = await Promise.all([...events].reverse().map(send))

    expect(responses.every(r => r.status === 200)).toBe(true)
    const order = await request(app).get('/orders/ORD-1')
    expect(order.body.status).toBe('shipped')
    expect(order.body.history).toHaveLength(20)
  })
})
