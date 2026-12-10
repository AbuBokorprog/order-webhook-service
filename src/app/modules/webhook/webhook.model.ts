import { boolean, index, pgTable, uuid, varchar } from 'drizzle-orm/pg-core'
import { instant, orders, orderStatus } from '../order/order.model'

// Every accepted event: the idempotency record and the order's history
export const processedEvents = pgTable(
  'processed_events',
  {
    // The primary key is the UNIQUE constraint that enforces idempotency
    eventId: uuid('event_id').primaryKey(),
    orderId: varchar('order_id', { length: 128 })
      .notNull()
      .references(() => orders.orderId),
    status: orderStatus('status').notNull(),
    occurredAt: instant('occurred_at').notNull(),
    // false: arrived out of order, so it did not change the order
    applied: boolean('applied').notNull(),
    receivedAt: instant('received_at').notNull().defaultNow(),
  },
  table => [
    index('processed_events_order_id_occurred_at_idx').on(
      table.orderId,
      table.occurredAt,
    ),
  ],
)

export type TProcessedEventRow = typeof processedEvents.$inferSelect
