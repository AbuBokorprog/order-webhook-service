import 'dotenv/config'

// TEST_DATABASE_URL, or DATABASE_URL with "_test" added to the database name
export function testDatabaseUrl(): string {
  const explicit = process.env.TEST_DATABASE_URL
  const base = explicit ?? process.env.DATABASE_URL
  if (!base) throw new Error('Set DATABASE_URL (or TEST_DATABASE_URL) in .env')

  const url = new URL(base)
  if (!explicit) url.pathname = `${url.pathname}_test`

  // The tests delete all rows, so never run them against a real database
  if (!/^\/\w+_test$/.test(url.pathname)) {
    throw new Error('The test database name must end in _test')
  }
  return url.toString()
}
