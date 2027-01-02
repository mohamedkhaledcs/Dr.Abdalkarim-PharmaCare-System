import { NextResponse } from 'next/server'

// A small in-memory limiter for the routes worth guessing at: signing in,
// resetting a password, and uploading a prescription. It counts per client, in
// this process. A deployment that runs several instances keeps a separate
// count per instance, which still stops a script; a shared store (Upstash,
// Redis) would be the next step if that ever matters.

type Bucket = { count: number; resetAt: number }

const buckets = new Map<string, Bucket>()

function sweep(now: number) {
  if (buckets.size < 5000) return
  // forEach rather than for...of: the project compiles with target es5, where
  // iterating a Map directly needs --downlevelIteration.
  buckets.forEach((bucket, key) => {
    if (bucket.resetAt <= now) buckets.delete(key)
  })
}

export function clientKey(request: Request, scope: string, extra?: string): string {
  const forwarded = request.headers.get('x-forwarded-for') ?? ''
  const ip = forwarded.split(',')[0].trim() || request.headers.get('x-real-ip') || 'unknown'
  return extra ? `${scope}:${ip}:${extra.trim().toLowerCase()}` : `${scope}:${ip}`
}

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number
): { ok: boolean; retryAfter: number } {
  const now = Date.now()
  sweep(now)

  const bucket = buckets.get(key)
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true, retryAfter: 0 }
  }

  bucket.count += 1
  if (bucket.count > limit) {
    return { ok: false, retryAfter: Math.ceil((bucket.resetAt - now) / 1000) }
  }
  return { ok: true, retryAfter: 0 }
}

export function tooMany(retryAfter: number) {
  return NextResponse.json(
    { error: 'محاولات كثيرة في وقت قصير، جرّب تاني بعد شوية' },
    { status: 429, headers: { 'Retry-After': String(Math.max(retryAfter, 1)) } }
  )
}
