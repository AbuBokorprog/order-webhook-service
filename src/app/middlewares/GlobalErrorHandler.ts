import { ErrorRequestHandler } from 'express'
import httpStatus from 'http-status'
import { AppError } from '../utils/AppError'

// Errors raised by Express's body parser carry a `type` and a 4xx status
const fromBodyParser = (error: unknown): AppError | undefined => {
  const { type, status } = (error ?? {}) as { type?: string; status?: number }
  if (type === 'entity.parse.failed') {
    return new AppError(
      httpStatus.BAD_REQUEST,
      'INVALID_JSON',
      'Request body is not valid JSON',
    )
  }
  if (type === 'entity.too.large') {
    return new AppError(
      httpStatus.REQUEST_ENTITY_TOO_LARGE,
      'PAYLOAD_TOO_LARGE',
      'Request body is too large',
    )
  }
  if (status && status >= 400 && status < 500) {
    return new AppError(status, 'BAD_REQUEST', 'Request could not be read')
  }
  return undefined
}

const GlobalErrorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error)

  let appError = error instanceof AppError ? error : fromBodyParser(error)

  if (!appError) {
    // The details go to the log only, never to the client
    req.log.error({ err: error }, 'Unhandled error')
    appError = new AppError(
      httpStatus.INTERNAL_SERVER_ERROR,
      'INTERNAL_ERROR',
      'Internal server error',
    )
  }

  const { status, code, message, details } = appError
  res.status(status).json({
    error: { code, message, details, requestId: String(req.id) },
  })
}

export default GlobalErrorHandler
