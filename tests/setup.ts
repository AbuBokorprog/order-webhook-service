// Runs before each test file, before the app (and its config) is imported
import { testDatabaseUrl } from './databaseUrl'

process.env.DATABASE_URL = testDatabaseUrl()
process.env.WEBHOOK_SECRET = '' // empty: signature check off, even if .env sets one
process.env.LOG_LEVEL = 'silent'
