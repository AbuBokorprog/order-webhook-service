import { sql } from 'drizzle-orm'
import httpStatus from 'http-status'
import db from '../../db'
import CatchAsync from '../../utils/CatchAsync'

const checkHealth = CatchAsync(async (req, res) => {
  try {
    await db.execute(sql`select 1`)
    res.status(httpStatus.OK).json({ status: 'ok' })
  } catch (error) {
    req.log.error({ err: error }, 'Health check failed')
    res.status(httpStatus.SERVICE_UNAVAILABLE).json({ status: 'unavailable' })
  }
})

export const healthControllers = { checkHealth }
