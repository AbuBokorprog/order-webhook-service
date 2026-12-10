import express from 'express'
import { healthControllers } from './health.controller'

const router = express.Router()

router.get('/', healthControllers.checkHealth)

export const healthRouter = router
