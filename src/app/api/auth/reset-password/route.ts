import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import { UserRepository } from '@/server/repositories/userRepository'
import fs from 'fs/promises'
import path from 'path'
import { clientKey, rateLimit, tooMany } from '@/server/lib/rateLimit'

const userRepository = new UserRepository()
const tokensFilePath = path.resolve(process.cwd(), 'data', 'reset_tokens.json')

export async function POST(request: Request) {
  try {
    const perClient = rateLimit(clientKey(request, 'reset'), 10, 15 * 60 * 1000)
    if (!perClient.ok) return tooMany(perClient.retryAfter)

    const { token, newPassword } = await request.json()
    if (!token || !newPassword) {
      return NextResponse.json({ error: 'الكود وكلمة المرور الجديدة مطلوبان' }, { status: 400 })
    }
    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      return NextResponse.json(
        { error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' },
        { status: 400 }
      )
    }

    let tokens: Record<string, { email: string; expires: number }> = {}
    try {
      const raw = await fs.readFile(tokensFilePath, 'utf-8')
      tokens = JSON.parse(raw)
    } catch (e) {
      return NextResponse.json({ error: 'الكود غير صالح أو منتهي الصلاحية' }, { status: 400 })
    }

    // The file keeps the hash of the code, so hash what was typed and look that up.
    const key = crypto.createHash('sha256').update(String(token)).digest('hex')
    const tokenData = tokens[key]
    if (!tokenData || tokenData.expires < Date.now()) {
      return NextResponse.json({ error: 'الكود غير صالح أو منتهي الصلاحية' }, { status: 400 })
    }

    const user = await userRepository.findByEmail(tokenData.email)
    if (!user) {
      return NextResponse.json({ error: 'المستخدم غير موجود' }, { status: 404 })
    }

    // Sign-in compares against a bcrypt hash, so the new password has to be
    // hashed the same way. Storing it as typed would leave the password readable
    // in the database and would stop the account from signing in at all.
    const hashedPassword = await bcrypt.hash(newPassword, 10)
    const updated = await userRepository.update(user.id, { password: hashedPassword })
    if (!updated) {
      return NextResponse.json({ error: 'تعذر تحديث كلمة المرور' }, { status: 500 })
    }

    // Invalidate token
    delete tokens[key]
    await fs.writeFile(tokensFilePath, JSON.stringify(tokens, null, 2))

    return NextResponse.json({ message: 'تم إعادة تعيين كلمة المرور بنجاح' })
  } catch (error) {
    console.error('[ResetPasswordRoute] Error:', error)
    return NextResponse.json({ error: 'خطأ داخلي في الخادم' }, { status: 500 })
  }
}
