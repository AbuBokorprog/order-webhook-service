import express from 'express'
import { keepRawBody } from '../../helpers/Signature'
import VerifySignature from '../../middlewares/VerifySignature'
import ValidationRequest from '../../utils/ValidationRequest'
import { webhookControllers } from './webhook.controller'
import { webhookValidation } from './webhook.validation'

const router = express.Router()

// The raw body is kept because the signature covers the exact bytes sent
router.post(
  '/order-status',
  express.json({ limit: '16kb', verify: keepRawBody }),
  VerifySignature,
  ValidationRequest({ body: webhookValidation.orderStatusEvent }),
  webhookControllers.receiveOrderStatus,
)

export const webhookRouter = router
