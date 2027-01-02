import { NextResponse } from 'next/server'
import crypto from 'crypto'
import { UserRepository } from '@/server/repositories/userRepository'
import fs from 'fs/promises'
import path from 'path'
import { emailService } from '@/server/services/emailService'
import { clientKey, rateLimit, tooMany } from '@/server/lib/rateLimit'

const userRepository = new UserRepository()
const tokensFilePath = path.resolve(process.cwd(), 'data', 'reset_tokens.json')

// 32 random bytes from the operating system, not Math.random: a token nobody
// can predict from the last one they were given.
function generateResetToken(): { token: string; hash: string } {
  const token = crypto.randomBytes(32).toString('base64url')
  return { token, hash: hashToken(token) }
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export async function POST(request: Request) {
  try {
    const body = await request
      .clone()
      .json()
      .catch(() => ({}) as { email?: unknown })
    const email = typeof body?.email === 'string' ? body.email : ''

    // A reset link costs an email every time it is asked for, so this door is
    // held to three tries per client every quarter of an hour.
    const perClient = rateLimit(clientKey(request, 'forgot'), 3, 15 * 60 * 1000)
    if (!perClient.ok) return tooMany(perClient.retryAfter)
    if (email) {
      const perEmail = rateLimit(clientKey(request, 'forgot-email', email), 3, 15 * 60 * 1000)
      if (!perEmail.ok) return tooMany(perEmail.retryAfter)
    }

    const { email: rawEmail } = await request.json()
    if (!rawEmail) {
      return NextResponse.json({ error: 'البريد الإلكتروني مطلوب' }, { status: 400 })
    }

    const user = await userRepository.findByEmail(rawEmail)

    // Always return success to prevent email enumeration attacks
    if (!user) {
      return NextResponse.json({ message: 'إذا كان البريد مسجلاً، سيتم إرسال رابط التعيين له' })
    }

    const { token, hash } = generateResetToken()

    // Save Token to Local JSON
    let tokens: Record<string, { email: string; expires: number }> = {}
    try {
      const raw = await fs.readFile(tokensFilePath, 'utf-8')
      tokens = JSON.parse(raw)
    } catch (e) {
      // File doesn't exist yet, it's fine
    }

    // The file holds the hash, not the code that was emailed, so a copy of the
    // file cannot be used to take an account over.
    tokens[hash] = {
      email: user.email,
      expires: Date.now() + 1000 * 60 * 60, // 1 hour expiry
    }

    // Drop anything that has already expired while we are here.
    const now = Date.now()
    Object.keys(tokens).forEach((key) => {
      const value = tokens[key]
      if (!value || value.expires < now) delete tokens[key]
    })

    await fs.mkdir(path.dirname(tokensFilePath), { recursive: true })
    await fs.writeFile(tokensFilePath, JSON.stringify(tokens, null, 2))

    // Send real email via our service
    const emailSent = await emailService.sendPasswordResetEmail(user.email, user.name, token)

    if (!emailSent) {
      return NextResponse.json({ error: 'تعذر إرسال الإيميل' }, { status: 500 })
    }

    return NextResponse.json({ message: 'تم إرسال الإيميل بنجاح' })
  } catch (error) {
    console.error('[ForgotPasswordRoute] Error:', error)
    return NextResponse.json({ error: 'خطأ داخلي في الخادم' }, { status: 500 })
  }
}
