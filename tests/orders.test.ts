import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { app, pool, reset } from './helpers'


beforeEach(async () => {
  await reset()
})
afterAll(() => pool.end())

describe('GET endpoints', () => {
  it('returns 404 for an unknown order', async () => {
    const res = await request(app).get('/orders/unknown')

    expect(res.status).toBe(404)
    expect(res.body.error.code).toBe('ORDER_NOT_FOUND')
  })

  it('returns 400 for an invalid orderId', async () => {
    const res = await request(app).get(`/orders/${'x'.repeat(129)}`)

    expect(res.status).toBe(400)
  })

  it('returns a JSON 404 for an unknown route', async () => {
    const res = await request(app).get('/nope')

    expect(res.status).toBe(404)
    expect(res.body.error.code).toBe('NOT_FOUND')
  })

  it('reports health', async () => {
    const res = await request(app).get('/health')

    expect(res.body).toEqual({ status: 'ok' })
  })

  it('serves Swagger UI', async () => {
    const res = await request(app).get('/docs/')

    expect(res.status).toBe(200)
    expect(res.text).toContain('swagger-ui')
  })
})
