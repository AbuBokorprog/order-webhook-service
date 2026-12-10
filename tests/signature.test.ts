import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import config from '../src/app/config'
import { sign } from '../src/app/helpers/Signature'
import { app, event, pool, reset } from './helpers'

const secret = 'test-only-secret'

const send = (body: string, signature?: string) => {
  const req = request(app)
    .post('/webhooks/order-status')
    .set('Content-Type', 'application/json')
  if (signature) req.set('X-Signature', signature)
  return req.send(body)
}

// The secret is read per request, so this file can turn the check on
beforeAll(() => {
  config.webhook_secret = secret
})

beforeEach(async () => {
  await reset()
})
afterAll(() => pool.end())

describe('X-Signature', () => {
  const body = JSON.stringify(event())

  it('accepts a correct signature', async () => {
    expect((await send(body, sign(body, secret))).status).toBe(200)
  })

  it.each([
    ['missing', undefined],
    ['made with another secret', sign(body, 'wrong')],
    ['made for another body', sign('{}', secret)],
  ])('rejects a signature that is %s', async (_name, signature) => {
    const res = await send(body, signature)

    expect(res.status).toBe(401)
    expect(res.body.error.code).toBe('INVALID_SIGNATURE')
  })
})
