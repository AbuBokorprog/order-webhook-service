import { Server } from 'http'
import app from './app'
import config from './app/config'
import { pool } from './app/db'
import { logger } from './app/utils/Logger'

// An idle connection dropping must not crash the process
pool.on('error', err => logger.error({ err }, 'Database pool error'))

if (!config.webhook_secret) {
  logger.warn('WEBHOOK_SECRET is not set: webhook signatures are NOT verified')
}

const server: Server = app.listen(config.port, () => {
  logger.info({ port: config.port }, 'Server listening')
})

server.on('error', err => {
  logger.fatal({ err }, 'Failed to start')
  process.exit(1)
})

const shutdown = (signal: string) => {
  logger.info({ signal }, 'Shutting down')
  server.close(async () => {
    await pool.end()
    process.exit(0)
  })
}

process.once('SIGINT', () => shutdown('SIGINT'))
process.once('SIGTERM', () => shutdown('SIGTERM'))
