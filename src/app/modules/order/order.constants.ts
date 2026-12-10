export const ORDER_STATUSES = [
  'received',
  'in_review',
  'approved',
  'shipped',
  'cancelled',
] as const

export type TOrderStatus = (typeof ORDER_STATUSES)[number]
