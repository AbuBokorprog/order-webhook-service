import { z } from '../../utils/OpenApiZod'
import {
  orderIdSchema,
  orderStatusSchema,
  timestampSchema,
} from '../order/order.validation'

const orderStatusEvent = z
  .object({
    eventId: z.uuid().openapi({ example: '3f1c2a9e-8b7d-4c6a-9e2f-1a2b3c4d5e6f' }),
    orderId: orderIdSchema,
    status: orderStatusSchema,
    occurredAt: timestampSchema,
  })
  .openapi('OrderStatusEvent')

// Response shape: used for the Swagger docs
const webhookResult = z
  .object({
    duplicate: z.boolean(),
    applied: z.boolean().optional().openapi({
      description: 'false when the event is older than the current status',
    }),
  })
  .openapi('WebhookResult')

export const webhookValidation = { orderStatusEvent, webhookResult }
