import express from 'express'
import ValidationRequest from '../../utils/ValidationRequest'
import { orderControllers } from './order.controller'
import { orderValidation } from './order.validation'

const router = express.Router()

router.get(
  '/:orderId',
  ValidationRequest({ params: orderValidation.orderParams }),
  orderControllers.getOrder,
)

export const orderRouter = router
