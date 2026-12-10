import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import config from '../config'
import * as schema from './schema'

export const pool = new Pool({
  connectionString: config.database_url,
  connectionTimeoutMillis: 5000,
})

export const db = drizzle(pool, { schema })

export default db
