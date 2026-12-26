'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useUserStore } from '@/store/userStore'
import { isStaff } from '@/lib/roles'
import { useUserReady } from '@/lib/useUserReady'
import { Product } from '@/types'
import api from '@/services/api'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import { formatDateTime } from '@/lib/format'
import { loadPending, queueSale, syncPending } from '@/lib/offlineSales'

interface CartItem {
  product: Product
  quantity: number
  type: 'box' | 'strip'
}

export default function CashierPage() {
  const { user } = useUserStore()
  const ready = useUserReady()
  const router = useRouter()
  const [searchTerm, setSearchTerm] = useState('')
  const [bindCandidates, setBindCandidates] = useState<Product[]>([])
  const [suggestions, setSuggestions] = useState<Product[]>([])
  const [cart, setCart] = useState<CartItem[]>([])
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [isReturn, setIsReturn] = useState(false)
  const [pendingBarcode, setPendingBarcode] = useState('')
  const [bindTerm, setBindTerm] = useState('')
  const [bindSaving, setBindSaving] = useState(false)
  const [bindMessage, setBindMessage] = useState('')
  const [pending, setPending] = useState(0)
  const [offline, setOffline] = useState(false)

  useEffect(() => {
    if (!ready) return
    if (!user || !isStaff(user.role)) {
      router.push('/login')
    }
  }, [ready, user, router])

  // The till keeps selling with no connection: unsent sales wait in this browser
  // and are sent the moment the connection is back, with no duplicates.
  useEffect(() => {
    const refresh = () => setPending(loadPending().length)
    refresh()
    setOffline(typeof navigator !== 'undefined' && !navigator.onLine)

    const flush = async () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return
      const result = await syncPending()
      refresh()
      if (result.sent > 0) setBindMessage(`تمت مزامنة ${result.sent} فاتورة`)
    }

    const onOnline = () => {
      setOffline(false)
      void flush()
    }
    const onOffline = () => setOffline(true)

    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    const timer = setInterval(flush, 60000)
    void flush()

    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      clearInterval(timer)
    }
  }, [])

  // Search runs on the server: the catalog holds 25,731 products, far too many
  // to download onto a phone at the counter.
  useEffect(() => {
    const term = searchTerm.trim()
    if (!term) {
      setSuggestions([])
      return
    }

    let active = true
    const timer = setTimeout(async () => {
      try {
        const response = await api.get(`/products/search?q=${encodeURIComponent(term)}`)
        if (!active) return
        const results: Product[] = response.data ?? []

        // A barcode scanner types the code and presses enter. Digits only, six or more.
        if (/^\d{6,}$/.test(term)) {
          const scanned = results.find((product) => product.barcode === term)
          if (scanned) {
            addToCart(scanned, 'box')
            return
          }
          setPendingBarcode(term)
          setBindTerm('')
          setBindMessage('')
          setSuggestions([])
          return
        }

        setSuggestions(results.slice(0, 5))
      } catch (error) {
        console.error('Failed to search products', error)
      }
    }, 250)

    return () => {
      active = false
      clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm])

  const addToCart = (product: Product, type: 'box' | 'strip') => {
    const existing = cart.find((item) => item.product.id === product.id && item.type === type)
    if (existing) {
      existing.quantity += 1
      setCart([...cart])
    } else {
      setCart([...cart, { product, quantity: 1, type }])
    }
    setSearchTerm('')
    setSuggestions([])
  }

  const updateQuantity = (productId: string, type: 'box' | 'strip', quantity: number) => {
    const item = cart.find((item) => item.product.id === productId && item.type === type)
    if (item) {
      item.quantity = quantity
      setCart([...cart])
    }
  }

  const removeFromCart = (productId: string, type: 'box' | 'strip') => {
    setCart(cart.filter((item) => item.product.id !== productId || item.type !== type))
  }

  const getUnitPrice = (item: CartItem) => {
    const computedStripPrice =
      item.product.strips_per_box > 0
        ? Number((item.product.price_box / item.product.strips_per_box).toFixed(2))
        : item.product.price_strip
    return item.type === 'box' ? item.product.price_box : computedStripPrice
  }

  const getTotal = () => {
    return cart.reduce((total, item) => {
      const price = getUnitPrice(item)
      return total + price * item.quantity
    }, 0)
  }

  const printReceipt = () => {
    if (cart.length === 0) return

    const rows = cart
      .map((item) => {
        const unitPrice = getUnitPrice(item)
        const unit = item.type === 'box' ? 'علبة' : 'شريط'
        return `<tr><td>${item.product.name}</td><td>${item.quantity} ${unit}</td><td>${(unitPrice * item.quantity).toFixed(2)}</td></tr>`
      })
      .join('')

    const items = cart.map((item) => ({
      id: item.product.id,
      name: item.product.name,
      quantity: item.quantity,
      type: item.type,
      unit_price: getUnitPrice(item),
      strips_per_box: item.product.strips_per_box,
    }))
    const total = getTotal()
    const receiptTitle = isReturn ? 'إشعار مرتجع' : 'فاتورة'
    const receiptFooter = isReturn ? 'تم استرجاع المبلغ' : 'تشرفنا بزيارتكم'
    const printedAt = new Date()

    // The print window opens on the click itself: a window opened after the
    // network call is treated as a popup and blocked.
    const win = window.open('', '_blank', 'width=360,height=600')

    const render = (invoiceNumber: string) => {
      const numberLine = invoiceNumber
        ? `<p class="number">رقم الفاتورة: <span dir="ltr">${invoiceNumber}</span></p>`
        : `<p class="number">فاتورة بدون اتصال<span dir="ltr"> · ${printedAt
            .toISOString()
            .slice(0, 19)
            .replace('T', ' ')}</span></p>`
      const html = `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>فاتورة</title>
<style>
@page{size:80mm auto;margin:3mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;padding:8px;width:100%;max-width:280px}
h1{font-size:16px;text-align:center;margin:0 0 4px}
p.meta{font-size:11px;text-align:center;color:#555;margin:0 0 12px}
table{width:100%;border-collapse:collapse;font-size:11px}
th,td{padding:4px 2px;border-bottom:1px solid #ddd;text-align:right}
p.total{font-size:13px;font-weight:bold;text-align:right;margin:8px 0 0;white-space:nowrap}
p.number{font-size:12px;font-weight:bold;text-align:center;color:#000;margin:0 0 8px}
</style></head><body>
<h1>صيدلية عبد الكريم</h1><h1 style="font-size:13px">${receiptTitle}</h1>
<p class="meta">${formatDateTime(printedAt)}</p>
${numberLine}
<table><thead><tr><th>الصنف</th><th>الكمية</th><th>المبلغ</th></tr></thead>
<tbody>${rows}</tbody>
</table>
<p class="total">الإجمالي: ${total.toFixed(2)} ج.م</p>
<p class="meta">${receiptFooter}</p>
</body></html>`

      if (!win) return
      win.document.write(html)
      win.document.close()
      win.focus()
      win.print()
    }

    // The sale carries an id made here, once, so it can be sent again safely.
    const payload = {
      client_id:
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      sold_at: printedAt.toISOString(),
      total,
      kind: isReturn ? 'return' : 'sale',
      items,
    }

    // The sale is recorded first, so the number on the paper is the number the
    // record carries. With no connection the sale is kept and the paper says so.
    api
      .post('/sales', payload, { timeout: 10000 })
      .then((response) => {
        render(String(response.data?.invoice_number ?? ''))
      })
      .catch((error) => {
        const status = error?.response?.status
        if (!status) {
          queueSale(payload)
          setPending(loadPending().length)
          setOffline(true)
          render('')
        } else {
          render('')
        }
      })
      .finally(() => setCart([]))
  }

  const bindBarcode = async (product: Product) => {
    if (!pendingBarcode) return
    try {
      setBindSaving(true)
      setBindMessage('')
      const res = await api.post('/products/barcode', {
        productId: product.id,
        barcode: pendingBarcode,
      })
      const updated = res.data as Product
      addToCart(updated, 'box')
      setBindMessage(`تم ربط الباركود ${pendingBarcode} بمنتج ${updated.name}`)
      setPendingBarcode('')
      setBindTerm('')
    } catch (err: any) {
      const status = err?.response?.status
      if (status === 409) {
        const data = err.response.data
        setBindMessage(
          data?.error === 'duplicate'
            ? `هذا الباركود مربوط بالفعل بمنتج ${data?.product?.name ?? ''}`
            : 'هذا المنتج له باركود آخر بالفعل'
        )
      } else {
        setBindMessage('تعذر حفظ الباركود، حاول مرة أخرى')
      }
    } finally {
      setBindSaving(false)
    }
  }

  useEffect(() => {
    const term = bindTerm.trim()
    if (!term) {
      setBindCandidates([])
      return
    }
    let active = true
    const timer = setTimeout(async () => {
      try {
        const response = await api.get(`/products/search?q=${encodeURIComponent(term)}`)
        if (active) setBindCandidates((response.data ?? []).slice(0, 5))
      } catch (error) {
        console.error('Failed to search products for binding', error)
      }
    }, 250)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [bindTerm])

  return (
    <div className="min-h-screen bg-background p-4">
      {(offline || pending > 0) && (
        <div className="max-w-6xl mx-auto mb-4 flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
          <p className="text-sm font-semibold text-amber-900">
            {offline
              ? 'لا يوجد اتصال. البيع يستمر والفواتير محفوظة على الجهاز.'
              : 'فواتير بانتظار المزامنة.'}
            {pending > 0 && ` (${pending})`}
          </p>
          <button
            onClick={async () => {
              const result = await syncPending()
              setPending(result.left)
              setBindMessage(result.sent > 0 ? `تمت مزامنة ${result.sent} فاتورة` : '')
            }}
            className="shrink-0 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white"
          >
            مزامنة الآن
          </button>
        </div>
      )}
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Search and Add Section */}
        <div className="bg-surface p-6 rounded-2xl">
          <h2 className="text-xl font-bold mb-4">البحث والإضافة</h2>

          <p className="text-xs text-gray-500 mb-2">
            امسح الباركود بالماسح الضوئي أو اكتب اسم الدواء، ثم اختر العلبة أو الشريط.
          </p>

          <div className="relative mb-4">
            <Input
              placeholder="ابحث عن الدواء..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />

            {suggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 bg-white border border-gray-200 rounded-2xl shadow-lg mt-1 z-10">
                {suggestions.map((product) => (
                  <div key={product.id} className="p-2 border-b border-gray-100 last:border-b-0">
                    <div className="font-semibold">{product.name}</div>
                    <div className="flex gap-2 mt-1">
                      <Button size="sm" onClick={() => addToCart(product, 'box')}>
                        علبة ({product.price_box} ج.م)
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => addToCart(product, 'strip')}
                      >
                        شريط ({product.price_strip} ج.م)
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {pendingBarcode && (
            <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-sm font-semibold text-amber-900">
                الباركود {pendingBarcode} غير مربوط بأي منتج بعد
              </p>
              <p className="text-xs text-amber-800 mt-1">
                ابحث عن المنتج بالاسم واربطه به. بعد ذلك يكفي مسح الباركود ليضاف المنتج مباشرة.
              </p>
              <div className="mt-3">
                <Input
                  placeholder="اسم المنتج..."
                  value={bindTerm}
                  onChange={(e) => setBindTerm(e.target.value)}
                />
              </div>
              {bindCandidates.length > 0 && (
                <div className="mt-2 space-y-2">
                  {bindCandidates.map((product) => (
                    <div
                      key={product.id}
                      className="flex items-center justify-between gap-3 rounded-xl bg-white p-2"
                    >
                      <span className="text-sm font-semibold">{product.name}</span>
                      <Button size="sm" disabled={bindSaving} onClick={() => bindBarcode(product)}>
                        اربط
                      </Button>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-3 flex items-center gap-2">
                <button
                  onClick={() => {
                    setPendingBarcode('')
                    setBindTerm('')
                  }}
                  className="text-xs text-amber-900 underline"
                >
                  تجاهل هذا الباركود
                </button>
              </div>
            </div>
          )}

          {bindMessage && (
            <p className="mb-4 rounded-xl bg-gray-100 px-3 py-2 text-xs text-gray-700">
              {bindMessage}
            </p>
          )}
        </div>

        {/* Cart Section */}
        <div className="bg-surface p-6 rounded-2xl">
          <h2 className="text-xl font-bold mb-4">السلة</h2>

          {cart.length === 0 ? (
            <p className="text-textSecondary">السلة فارغة</p>
          ) : (
            <div className="space-y-2 mb-4">
              {cart.map((item, index) => (
                <div
                  key={index}
                  className="flex justify-between items-center p-2 bg-background rounded-2xl"
                >
                  <div>
                    <div className="font-semibold">{item.product.name}</div>
                    <div className="text-sm text-textSecondary">
                      {item.type === 'box' ? 'علبة' : 'شريط'} - {getUnitPrice(item)} ج.م (سعر الشريط
                      محسوب من العلبة)
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={(e) =>
                        updateQuantity(item.product.id, item.type, parseInt(e.target.value) || 1)
                      }
                      className="w-16 px-2 py-1 border border-gray-300 rounded-2xl text-center"
                    />
                    <span className="font-semibold">{getUnitPrice(item) * item.quantity} ج.م</span>
                    <button
                      onClick={() => removeFromCart(item.product.id, item.type)}
                      className="text-danger hover:text-danger/80"
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="border-t pt-4">
            <div className="mb-4 flex gap-2">
              <button
                onClick={() => setIsReturn(false)}
                className={`flex-1 rounded-xl border py-2 text-sm font-semibold transition-colors ${
                  isReturn
                    ? 'border-gray-200 bg-white text-gray-600'
                    : 'border-primary bg-primary text-white'
                }`}
              >
                بيع
              </button>
              <button
                onClick={() => setIsReturn(true)}
                className={`flex-1 rounded-xl border py-2 text-sm font-semibold transition-colors ${
                  isReturn
                    ? 'border-orange-500 bg-orange-500 text-white'
                    : 'border-gray-200 bg-white text-gray-600'
                }`}
              >
                مرتجع
              </button>
            </div>
            <div className="text-xl font-bold mb-4">
              {isReturn ? 'قيمة المرتجع: ' : 'الإجمالي: '}
              {getTotal()} ج.م
            </div>
            <Button onClick={printReceipt} className="w-full" disabled={cart.length === 0}>
              {isReturn ? 'طباعة إشعار المرتجع' : 'طباعة الفاتورة'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
