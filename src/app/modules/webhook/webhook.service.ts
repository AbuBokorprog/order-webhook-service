import { and, eq, lte, sql } from 'drizzle-orm'
import httpStatus from 'http-status'
import db from '../../db'
import { AppError } from '../../utils/AppError'
import { orders } from '../order/order.model'
import { TOrderStatusEvent, TProcessResult } from './webhook.interface'
import { processedEvents } from './webhook.model'

// Thrown inside the transaction so that a duplicate rolls everything back
class DuplicateEvent extends Error {}

const processOrderEvent = async (
  event: TOrderStatusEvent,
): Promise<TProcessResult> => {
  const { eventId, orderId, status } = event
  const occurredAt = new Date(event.occurredAt)

  try {
    return await db.transaction(async tx => {
      // 1. Make sure the order exists (the event row references it)
      await tx
        .insert(orders)
        .values({ orderId, status, lastOccurredAt: occurredAt })
        .onConflictDoNothing()

      // 2. Claim the eventId. A concurrent duplicate waits here until the
      //    first transaction ends, then inserts nothing.
      const claimed = await tx
        .insert(processedEvents)
        .values({ eventId, orderId, status, occurredAt, applied: false })
        .onConflictDoNothing({ target: processedEvents.eventId })
        .returning({ eventId: processedEvents.eventId })

      if (claimed.length === 0) {
        const [existing] = await tx
          .select()
          .from(processedEvents)
          .where(eq(processedEvents.eventId, eventId))

        const sameEvent =
          existing?.orderId === orderId &&
          existing.status === status &&
          existing.occurredAt.getTime() === occurredAt.getTime()

        if (!sameEvent) {
          throw new AppError(
            httpStatus.CONFLICT,
            'EVENT_ID_CONFLICT',
            'eventId was already used with a different payload',
          )
        }
        throw new DuplicateEvent()
      }

      // 3. Move the order forward only if this event is not older. The check
      //    is part of the UPDATE, so concurrent events cannot overwrite a
      //    newer status.
      const updated = await tx
        .update(orders)
        .set({ status, lastOccurredAt: occurredAt, updatedAt: sql`now()` })
        .where(
          and(
            eq(orders.orderId, orderId),
            lte(orders.lastOccurredAt, occurredAt),
          ),
        )
        .returning({ orderId: orders.orderId })

      const applied = updated.length > 0

      // 4. Record the outcome in history
      if (applied) {
        await tx
          .update(processedEvents)
          .set({ applied })
          .where(eq(processedEvents.eventId, eventId))
      }

      return { duplicate: false as const, applied }
    })
  } catch (error) {
    if (error instanceof DuplicateEvent) return { duplicate: true }
    throw error
  }
}

export const webhookServices = { processOrderEvent }
