'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { formatPrice } from '@/lib/format'
import qrcode from '@/vendor/qrcode'

interface SlipItem {
  product_name?: string
  name?: string
  quantity: number
  unit_price?: number
  price?: number
  total?: number
}

interface SlipOrder {
  id: string
  created_at?: string
  phone?: string
  address?: string
  payment_method?: string
  total_amount?: number
  status?: string
  items?: SlipItem[]
}

const statusLabels: Record<string, string> = {
  pending: 'قيد التنفيذ',
  confirmed: 'تم تأكيد الطلب',
  delivered: 'تم التسليم',
}

const paymentLabels: Record<string, string> = {
  cod: 'الدفع عند الاستلام',
  instapay: 'إنستا باي',
  card: 'بطاقة',
}

// Same digits as the rest of the site: western numerals, Arabic month wording,
// 24-hour clock. ar-EG alone prints Arabic-Indic digits.
function slipDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const year = date.getFullYear()
  const hours = date.getHours()
  const minutes = String(date.getMinutes()).padStart(2, '0')
  const period = hours < 12 ? 'ص' : 'م'
  const hour12 = hours % 12 === 0 ? 12 : hours % 12
  return `${day}/${month}/${year}، ${hour12}:${minutes} ${period}`
}

export default function OrderSlipPage() {
  const params = useParams()
  const id = String(params.id)
  const [order, setOrder] = useState<SlipOrder | null>(null)
  const [loading, setLoading] = useState(true)
  const [qrSvg, setQrSvg] = useState('')

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`/api/orders/${id}/slip`)
        if (res.ok) setOrder(await res.json())
      } catch (error) {
        console.error('Failed to load slip', error)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [id])

  useEffect(() => {
    if (!order) return
    try {
      const url = `${window.location.origin}/orders/${order.id}/slip`
      const qr = qrcode(0, 'M')
      qr.addData(url)
      qr.make()
      setQrSvg(qr.createSvgTag({ cellSize: 4, margin: 2 }))
    } catch (error) {
      console.error('Failed to build QR', error)
    }
  }, [order])

  if (loading) {
    return <div className="p-10 text-center text-gray-500">جاري التحميل...</div>
  }

  if (!order) {
    return <div className="p-10 text-center text-gray-500">لم يتم العثور على الطلب</div>
  }

  const orderUrl = typeof window === 'undefined' ? '' : window.location.href
  const items = order.items || []
  const total = order.total_amount || items.reduce((sum, i) => sum + (i.total || 0), 0)

  return (
    <div className="max-w-md mx-auto p-6 bg-white text-gray-900">
      <div className="text-center border-b border-dashed border-gray-300 pb-4">
        <h1 className="text-lg font-bold">صيدلية عبد الكريم</h1>
        <p className="text-xs text-gray-500 mt-1">فاتورة طلب</p>
        <p className="text-xs text-gray-500 mt-1">
          رقم الطلب: {order.id.slice(0, 8).toUpperCase()}
        </p>
        {order.created_at && <p className="text-xs text-gray-500">{slipDate(order.created_at)}</p>}
      </div>

      <div className="py-4 text-sm space-y-1 border-b border-dashed border-gray-300">
        {order.phone && <p>الهاتف: {order.phone}</p>}
        {order.address && <p>العنوان: {order.address}</p>}
        <p>طريقة الدفع: {paymentLabels[order.payment_method || 'cod'] || 'الدفع عند الاستلام'}</p>
        {order.status && <p>حالة الطلب: {statusLabels[order.status] || statusLabels.pending}</p>}
      </div>

      <table className="w-full text-sm my-4">
        <thead>
          <tr className="text-xs text-gray-500">
            <th className="text-right font-medium pb-2">المنتج</th>
            <th className="text-center font-medium pb-2">الكمية</th>
            <th className="text-left font-medium pb-2">الإجمالي</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => (
            <tr key={index} className="border-t border-gray-100">
              <td className="py-2 text-right">{item.product_name || item.name}</td>
              <td className="py-2 text-center">{item.quantity}</td>
              <td className="py-2 text-left">
                {formatPrice(item.total ?? (item.unit_price || item.price || 0) * item.quantity)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex items-center justify-between border-t border-dashed border-gray-300 pt-3">
        <span className="font-bold">الإجمالي</span>
        <span className="font-bold">{formatPrice(total)}</span>
      </div>

      <div className="mt-6 flex flex-col items-center gap-2">
        {qrSvg ? (
          <div className="[&_svg]:h-40 [&_svg]:w-40" dangerouslySetInnerHTML={{ __html: qrSvg }} />
        ) : (
          <p className="text-[10px] text-gray-500">{orderUrl}</p>
        )}
        <p className="text-[10px] text-gray-500 text-center">امسح الرمز لعرض الطلب</p>
      </div>

      <button
        onClick={() => window.print()}
        className="mt-6 w-full rounded-xl bg-primary py-3 text-white font-bold print:hidden"
      >
        طباعة
      </button>
    </div>
  )
}
