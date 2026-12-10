import express, { Router } from 'express'
import { healthRouter } from '../modules/health/health.route'
import { orderRouter } from '../modules/order/order.route'
import { webhookRouter } from '../modules/webhook/webhook.route'

const router = express.Router()

const moduleRoutes: { path: string; route: Router }[] = [
  { path: '/health', route: healthRouter },
  { path: '/webhooks', route: webhookRouter },
  { path: '/orders', route: orderRouter },
]

moduleRoutes.forEach(route => router.use(route.path, route.route))

export default router
