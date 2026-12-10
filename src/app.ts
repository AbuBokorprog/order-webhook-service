import express from 'express'
import swaggerUi from 'swagger-ui-express'
import { buildOpenApiDocument } from './app/docs/openapi'
import GlobalErrorHandler from './app/middlewares/GlobalErrorHandler'
import NotFoundErrorHandler from './app/middlewares/NotFoundErrorHandler'
import RequestLogger from './app/middlewares/RequestLogger'
import router from './app/routers'

const app = express()
app.disable('x-powered-by')

app.use(RequestLogger)
app.use('/docs', swaggerUi.serve, swaggerUi.setup(buildOpenApiDocument()))
app.use(router)

// Order matters: unknown routes become a 404, then every error is formatted
app.use(NotFoundErrorHandler)
app.use(GlobalErrorHandler)

export default app
