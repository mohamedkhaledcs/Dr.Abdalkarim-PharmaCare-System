import { login } from '@/server/controllers/authController'
import { clientKey, rateLimit, tooMany } from '@/server/lib/rateLimit'

// A password can be guessed at a script's speed unless the door slows down.
// Twenty tries per client and eight per address every ten minutes leaves a
// person who mistyped their password free to try again.
export async function POST(request: Request) {
  const body = await request
    .clone()
    .json()
    .catch(() => ({}) as { email?: unknown })
  const email = typeof body?.email === 'string' ? body.email : ''

  const perClient = rateLimit(clientKey(request, 'login'), 20, 10 * 60 * 1000)
  if (!perClient.ok) return tooMany(perClient.retryAfter)

  if (email) {
    const perEmail = rateLimit(clientKey(request, 'login-email', email), 8, 10 * 60 * 1000)
    if (!perEmail.ok) return tooMany(perEmail.retryAfter)
  }

  return login(request as any)
}
