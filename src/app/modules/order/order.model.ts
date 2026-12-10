import { pgEnum, pgTable, timestamp, varchar } from 'drizzle-orm/pg-core'
import { ORDER_STATUSES } from './order.constants'

export const orderStatus = pgEnum('order_status', ORDER_STATUSES)

// precision 3 matches JavaScript's millisecond Date
export const instant = (name: string) =>
  timestamp(name, { withTimezone: true, precision: 3 })

export const orders = pgTable('orders', {
  orderId: varchar('order_id', { length: 128 }).primaryKey(),
  status: orderStatus('status').notNull(),
  lastOccurredAt: instant('last_occurred_at').notNull(),
  createdAt: instant('created_at').notNull().defaultNow(),
  updatedAt: instant('updated_at').notNull().defaultNow(),
})

export type TOrderRow = typeof orders.$inferSelect
