// Usage: npm run sign -- '<exact request body>'
// Prints the X-Signature header value for the body, using WEBHOOK_SECRET from .env
import 'dotenv/config'
import { sign } from '../src/app/helpers/Signature'

const body = process.argv[2]
const secret = process.env.WEBHOOK_SECRET

if (!body || !secret) {
  console.error("Usage: npm run sign -- '<body>'  (needs WEBHOOK_SECRET in .env)")
  process.exit(1)
}
console.log(sign(body, secret))
