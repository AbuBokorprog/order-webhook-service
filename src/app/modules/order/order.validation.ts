import { z } from '../../utils/OpenApiZod'
import { ORDER_STATUSES } from './order.constants'

export const orderIdSchema = z
  .string()
  .min(1)
  .max(128)
  // control characters (including NUL, which Postgres rejects) are not allowed
  .regex(/^[^\u0000-\u001f\u007f]+$/, 'must not contain control characters')
  .openapi({ example: 'ORD-1001' })

export const orderStatusSchema = z.enum(ORDER_STATUSES).openapi('OrderStatus')

export const timestampSchema = z.iso
  .datetime({ offset: true })
  .openapi({ example: '2026-01-15T10:30:00Z' })

const orderParams = z.object({ orderId: orderIdSchema })

// Response shape: used for the Swagger docs
const orderResponse = z
  .object({
    orderId: orderIdSchema,
    status: orderStatusSchema,
    lastOccurredAt: timestampSchema,
    history: z.array(
      z.object({
        eventId: z.uuid(),
        status: orderStatusSchema,
        occurredAt: timestampSchema,
        receivedAt: timestampSchema,
        applied: z.boolean(),
      }),
    ),
  })
  .openapi('Order')

export const orderValidation = { orderParams, orderResponse }
