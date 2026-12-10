import { RequestHandler } from 'express'
import httpStatus from 'http-status'
import config from '../config'
import { getRawBody, isValidSignature } from '../helpers/Signature'
import { AppError } from '../utils/AppError'

// Skipped when WEBHOOK_SECRET is not set (never allowed in production)
const VerifySignature: RequestHandler = (req, _res, next) => {
  const secret = config.webhook_secret
  if (!secret) return next()

  if (!isValidSignature(req.get('X-Signature'), getRawBody(req), secret)) {
    throw new AppError(
      httpStatus.UNAUTHORIZED,
      'INVALID_SIGNATURE',
      'Invalid or missing signature',
    )
  }
  next()
}

export default VerifySignature
