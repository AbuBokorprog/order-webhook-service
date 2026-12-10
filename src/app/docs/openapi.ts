import {
  OpenAPIRegistry,
  OpenApiGeneratorV3,
} from '@asteasolutions/zod-to-openapi'
import { orderValidation } from '../modules/order/order.validation'
import { webhookValidation } from '../modules/webhook/webhook.validation'
import { z } from '../utils/OpenApiZod'

const errorResponse = z
  .object({
    error: z.object({
      code: z.string().openapi({ example: 'VALIDATION_ERROR' }),
      message: z.string(),
      details: z
        .array(z.object({ path: z.string(), message: z.string() }))
        .optional(),
      requestId: z.string(),
    }),
  })
  .openapi('Error')

const json = (schema: z.ZodType) => ({ 'application/json': { schema } })
const error = (description: string) => ({
  description,
  content: json(errorResponse),
})
const health = json(z.object({ status: z.string() }))

export function buildOpenApiDocument() {
  const registry = new OpenAPIRegistry()

  registry.registerPath({
    method: 'post',
    path: '/webhooks/order-status',
    summary: 'Receive an order status update',
    request: {
      headers: z.object({
        'X-Signature': z.string().optional().openapi({
          description:
            'Format: sha256=HEX, where HEX is the HMAC-SHA256 of the raw request body, keyed with WEBHOOK_SECRET. Required only when the server has WEBHOOK_SECRET set.',
        }),
      }),
      body: { required: true, content: json(webhookValidation.orderStatusEvent) },
    },
    responses: {
      200: {
        description: 'Processed, or a duplicate that was ignored',
        content: json(webhookValidation.webhookResult),
      },
      400: error('Invalid payload'),
      401: error('Invalid signature'),
      409: error('eventId reused with a different payload'),
      413: error('Payload too large'),
      500: error('Internal error'),
    },
  })

  registry.registerPath({
    method: 'get',
    path: '/orders/{orderId}',
    summary: 'Current status and history of an order',
    request: { params: orderValidation.orderParams },
    responses: {
      200: {
        description: 'The order',
        content: json(orderValidation.orderResponse),
      },
      400: error('Invalid orderId'),
      404: error('Unknown order'),
      500: error('Internal error'),
    },
  })

  registry.registerPath({
    method: 'get',
    path: '/health',
    summary: 'Service and database health',
    responses: {
      200: { description: 'Healthy', content: health },
      503: { description: 'Database unreachable', content: health },
    },
  })

  return new OpenApiGeneratorV3(registry.definitions).generateDocument({
    openapi: '3.0.3',
    info: { title: 'Order Webhook Service', version: '1.0.0' },
  })
}
