import { createHmac, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage } from 'node:http'

// The signature covers the exact bytes sent, so keep them before JSON parsing
const rawBodies = new WeakMap<IncomingMessage, Buffer>()

export const keepRawBody = (
  req: IncomingMessage,
  _res: unknown,
  body: Buffer,
) => {
  rawBodies.set(req, body)
}

export const getRawBody = (req: IncomingMessage) =>
  rawBodies.get(req) ?? Buffer.alloc(0)

export const sign = (body: string | Buffer, secret: string) =>
  `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`

export const isValidSignature = (
  received: string | undefined,
  body: Buffer,
  secret: string,
) => {
  const a = Buffer.from(received ?? '')
  const b = Buffer.from(sign(body, secret))
  // timingSafeEqual needs equal lengths
  return a.length === b.length && timingSafeEqual(a, b)
}
