import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Client, Pool } from 'pg'
import { testDatabaseUrl } from './databaseUrl'

export default async function setup() {
  const target = new URL(testDatabaseUrl())
  const name = target.pathname.slice(1)

  const admin = new URL(target)
  admin.pathname = '/postgres'
  const client = new Client({ connectionString: admin.toString() })
  await client.connect()
  const existing = await client.query(
    'select 1 from pg_database where datname = $1',
    [name],
  )
  if (!existing.rowCount) await client.query(`create database "${name}"`)
  await client.end()

  const pool = new Pool({ connectionString: target.toString() })
  await migrate(drizzle(pool), { migrationsFolder: 'drizzle' })
  await pool.end()
}
