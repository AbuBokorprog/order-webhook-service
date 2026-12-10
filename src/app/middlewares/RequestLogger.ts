import { randomUUID } from 'node:crypto'
import pinoHttp from 'pino-http'
import { logger } from '../utils/Logger'

const RequestLogger = pinoHttp({
  logger,
  genReqId: (_req, res) => {
    const id = randomUUID()
    res.setHeader('X-Request-Id', id)
    return id
  },
  // Log only what is useful: no headers, no bodies, no signatures
  serializers: {
    req: req => ({ id: req.id, method: req.method, url: req.url }),
    res: res => ({ statusCode: res.statusCode }),
  },
})

export default RequestLogger
