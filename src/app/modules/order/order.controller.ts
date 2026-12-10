import httpStatus from 'http-status'
import CatchAsync from '../../utils/CatchAsync'
import { orderServices } from './order.service'

const getOrder = CatchAsync(async (req, res) => {
  const data = await orderServices.getOrder(String(req.params.orderId))

  res.status(httpStatus.OK).json(data)
})

export const orderControllers = { getOrder }
