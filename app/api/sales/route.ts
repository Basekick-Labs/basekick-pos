import { write } from '@/lib/http'
import { checkout } from '@/lib/pos'

// Checkout: prices catalog items from the database and takes stock in one
// transaction. Payments are simulated.
export function POST(req: Request) {
  return write(req, (body) => checkout(body))
}
