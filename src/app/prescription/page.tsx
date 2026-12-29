'use client'

import { useState } from 'react'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'

export default function PrescriptionPage() {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [note, setNote] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setMessage('')
    if (!file) {
      setError('أرفق صورة الوصفة')
      return
    }
    setSending(true)
    try {
      const body = new FormData()
      body.append('image', file)
      body.append('name', name)
      body.append('phone', phone)
      body.append('note', note)
      const res = await fetch('/api/prescriptions', { method: 'POST', body })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'تعذر إرسال الوصفة')
      setMessage('وصلت الوصفة إلى الصيدلية. سنتواصل معك على الرقم الذي كتبته.')
      setFile(null)
      setNote('')
    } catch (err: any) {
      setError(err.message || 'تعذر إرسال الوصفة')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="text-2xl font-bold text-gray-900 mb-2">أرسل وصفتك</h1>
      <p className="text-sm text-gray-600 mb-6 leading-relaxed">
        صوّر الوصفة وأرسلها، وسنجهزها لك ونتواصل معك. ولو طلبت من الموقع دواء يحتاج وصفة، ارفع
        صورتها مع الطلب والصيدلي يراجعها قبل التوصيل. أما الأدوية اللي بتتصرف من داخل الصيدلية
        فقط، فبتتجاب بوصفتها من الصيدلية.
      </p>

      <Card className="p-6">
        <form onSubmit={submit} className="space-y-4">
          <Input label="الاسم" value={name} onChange={(e) => setName(e.target.value)} />
          <Input
            label="رقم الهاتف"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="01xxxxxxxxx"
            required
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">صورة الوصفة</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-gray-700 file:mr-3 file:rounded-xl file:border-0 file:bg-primary file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white"
            />
            <p className="mt-1 text-xs text-gray-500">صورة واحدة، حتى 5 ميجابايت</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">ملاحظة (اختياري)</label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
            />
          </div>

          {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
          {message && <p className="text-sm font-semibold text-green-700">{message}</p>}

          <Button type="submit" disabled={sending} className="w-full py-3">
            {sending ? 'جاري الإرسال...' : 'إرسال الوصفة'}
          </Button>
        </form>
      </Card>
    </div>
  )
}
