import type { z } from 'zod'
import type { webhookValidation } from './webhook.validation'

export type TOrderStatusEvent = z.infer<
  typeof webhookValidation.orderStatusEvent
>

export type TProcessResult =
  | { duplicate: true }
  | { duplicate: false; applied: boolean }
