import { extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi'
import { z } from 'zod'

// Import `z` from here (not from 'zod') so `.openapi()` is available
// on every schema that feeds the Swagger docs.
extendZodWithOpenApi(z)

export { z }
