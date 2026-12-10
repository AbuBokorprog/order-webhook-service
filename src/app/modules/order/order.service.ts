import { asc, eq } from 'drizzle-orm'
import httpStatus from 'http-status'
import db from '../../db'
import { AppError } from '../../utils/AppError'
import { processedEvents } from '../webhook/webhook.model'
import { orders } from './order.model'

const getOrder = async (orderId: string) => {
  // One snapshot, so the status and the history always agree
  return db.transaction(
    async tx => {
      const [order] = await tx
        .select()
        .from(orders)
        .where(eq(orders.orderId, orderId))

      if (!order) {
        throw new AppError(
          httpStatus.NOT_FOUND,
          'ORDER_NOT_FOUND',
          'Order not found',
        )
      }

      const history = await tx
        .select({
          eventId: processedEvents.eventId,
          status: processedEvents.status,
          occurredAt: processedEvents.occurredAt,
          receivedAt: processedEvents.receivedAt,
          applied: processedEvents.applied,
        })
        .from(processedEvents)
        .where(eq(processedEvents.orderId, orderId))
        .orderBy(
          asc(processedEvents.occurredAt),
          asc(processedEvents.receivedAt),
        )

      return {
        orderId: order.orderId,
        status: order.status,
        lastOccurredAt: order.lastOccurredAt,
        history,
      }
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  )
}

export const orderServices = { getOrder }
