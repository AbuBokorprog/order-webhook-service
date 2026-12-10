import { RequestHandler } from 'express'
import httpStatus from 'http-status'
import type { z } from 'zod'
import { AppError, TErrorDetail } from './AppError'
import CatchAsync from './CatchAsync'

type TSchemas = { body?: z.ZodType; params?: z.ZodType }

const toDetails = (error: z.ZodError): TErrorDetail[] =>
  error.issues.map(issue => ({
    path: issue.path.join('.'),
    message: issue.message,
  }))

// Validates the request and returns every problem in one 400 response
const ValidationRequest = (schemas: TSchemas): RequestHandler => {
  return CatchAsync(async (req, _res, next) => {
    const details: TErrorDetail[] = []

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body)
      if (result.success) req.body = result.data
      else details.push(...toDetails(result.error))
    }

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params)
      if (!result.success) details.push(...toDetails(result.error))
    }

    if (details.length > 0) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        'VALIDATION_ERROR',
        'Request validation failed',
        details,
      )
    }

    next()
  })
}

export default ValidationRequest
