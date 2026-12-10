import httpStatus from 'http-status'
import CatchAsync from '../../utils/CatchAsync'
import { TOrderStatusEvent } from './webhook.interface'
import { webhookServices } from './webhook.service'

const receiveOrderStatus = CatchAsync(async (req, res) => {
  const event = req.body as TOrderStatusEvent
  const result = await webhookServices.processOrderEvent(event)

  req.log.info(
    { eventId: event.eventId, orderId: event.orderId, ...result },
    'Order event handled',
  )

  // The body is the contract: { duplicate, applied? }
  res.status(httpStatus.OK).json(result)
})

export const webhookControllers = { receiveOrderStatus }
