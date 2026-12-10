import { RequestHandler } from 'express'
import httpStatus from 'http-status'
import { AppError } from '../utils/AppError'

const NotFoundErrorHandler: RequestHandler = () => {
  throw new AppError(httpStatus.NOT_FOUND, 'NOT_FOUND', 'Route not found')
}

export default NotFoundErrorHandler
