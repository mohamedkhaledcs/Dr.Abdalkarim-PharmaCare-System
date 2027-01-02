'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { isFullAccess, isStaff, roleLabels } from '@/lib/roles'
import { useUserReady } from '@/lib/useUserReady'
import { categoryLabel } from '@/lib/categoryLabels'
import { Product, User, Order, SaleMode } from '@/types'
import { orderingTier, TIER_LABEL, SALE_MODE_OPTIONS } from '@/lib/orderingTiers'
import api from '@/services/api'
import { useUserStore } from '@/store/userStore'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Card from '@/components/ui/Card'
import { formatDate, formatPrice, formatTime } from '@/lib/format'

interface FormData {
  name: string
  description: string
  usage: string
  dosage: string
  side_effects: string
  warnings: string
  category: string
  price_box: number
  price_strip: number
  strips_per_box: number
  stock: number
  min_stock: number
  cost_box: number
  /** how the pharmacy dispenses it; empty means the shop works it out itself */
  sale_mode: SaleMode | ''
  /** false when the pharmacy does not have the item at all */
  is_active: boolean
  image: string
}

interface UserFormData {
  name: string
  email: string
  phone: string
  role: 'admin' | 'super_admin' | 'developer' | 'cashier' | 'user'
}

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState<
    'products' | 'users' | 'orders' | 'reports' | 'sales' | 'stock' | 'prescriptions'
  >('products')
  const [activeSubTab, setActiveSubTab] = useState<'list' | 'add' | 'edit'>('list')
  const [products, setProducts] = useState<Product[]>([])
  const [lowStock, setLowStock] = useState<Product[]>([])
  const [batches, setBatches] = useState<
    { id: string; batch_no?: string | null; expiry_date?: string | null; quantity: number }[]
  >([])
  const [expiring, setExpiring] = useState<
    {
      id: string
      product_name: string
      batch_no?: string | null
      expiry_date?: string | null
      quantity: number
      days_left: number
    }[]
  >([])
  const [batchForm, setBatchForm] = useState({ batch_no: '', expiry_date: '', quantity: 1 })
  const [pendingOrders, setPendingOrders] = useState(0)
  const [prescriptions, setPrescriptions] = useState<
    {
      id: string
      name?: string | null
      phone: string
      note?: string | null
      status?: string | null
      created_at: string
      image_url?: string | null
      order_id?: string | null
      order_status?: string | null
    }[]
  >([])
  const [totalProducts, setTotalProducts] = useState(0)
  const [users, setUsers] = useState<User[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [sales, setSales] = useState<
    {
      id: string
      total: number
      kind?: string
      items?: { id?: string; name: string; quantity: number; cost?: number | null }[]
      user_name?: string | null
      created_at: string
    }[]
  >([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formData, setFormData] = useState<FormData>({
    name: '',
    description: '',
    usage: '',
    dosage: '',
    side_effects: '',
    warnings: '',
    category: '',
    price_box: 0,
    price_strip: 0,
    strips_per_box: 1,
    stock: 0,
    min_stock: 5,
    cost_box: 0,
    sale_mode: '',
    is_active: true,
    image: '',
  })
  const [userFormData, setUserFormData] = useState<UserFormData>({
    name: '',
    email: '',
    phone: '',
    role: 'user',
  })
  const [submitLoading, setSubmitLoading] = useState(false)
  const { user, logout } = useUserStore()
  const ready = useUserReady()
  const canManageUsers = isFullAccess(user?.role)
  const router = useRouter()

  useEffect(() => {
    if (!ready) return
    if (!user || !isStaff(user.role)) {
      router.push('/login')
    }
  }, [ready, user, router])

  useEffect(() => {
    const loadData = async () => {
      setLoading(true)
      setError(null)
      try {
        if (activeTab === 'products') {
          const res = await api.get('/products?limit=200')
          setProducts(res.data)
          const count = await api.get('/products/count').catch(() => null)
          if (count?.data?.total) setTotalProducts(count.data.total)
        } else if (activeTab === 'users') {
          const res = await api.get('/users')
          setUsers(res.data)
        } else if (activeTab === 'orders') {
          const res = await api.get('/orders')
          setOrders(res.data)
        } else if (activeTab === 'sales') {
          const res = await api.get('/sales')
          setSales(res.data)
        } else if (activeTab === 'prescriptions') {
          const res = await api.get('/prescriptions')
          setPrescriptions(res.data)
        } else if (activeTab === 'stock') {
          const res = await api.get('/products/low-stock')
          setLowStock(res.data)
          const exp = await api.get('/batches/expiring?days=90').catch(() => null)
          if (exp?.data) setExpiring(exp.data)
        }
      } catch (err) {
        console.error(`[Dashboard] Load ${activeTab} error`, err)
        setError(
          `خطأ في تحميل ${activeTab === 'products' ? 'المنتجات' : activeTab === 'users' ? 'المستخدمين' : 'الطلبات'}`
        )
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [activeTab])

  // A new order should not wait for someone to open a tab. This asks the server
  // every minute and puts the count where the eye lands.
  useEffect(() => {
    let alive = true
    const check = async () => {
      try {
        const res = await api.get('/orders')
        if (!alive) return
        const list = Array.isArray(res.data) ? res.data : []
        setPendingOrders(list.filter((order: Order) => order.status === 'pending').length)
      } catch {
        /* a failed check leaves the last known count alone */
      }
    }
    check()
    const timer = setInterval(check, 60000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [])

  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitLoading(true)
    try {
      if (!formData.name || !formData.category) {
        setError('الاسم والفئة مطلوبان')
        return
      }
      if (editingId) {
        await api.put(`/products/${editingId}`, formData)
        setError('تم تحديث المنتج بنجاح')
      } else {
        await api.post('/products', formData)
        setError('تم إضافة المنتج بنجاح')
      }
      setActiveSubTab('list')
      setEditingId(null)
      setFormData({
        name: '',
        description: '',
        usage: '',
        dosage: '',
        side_effects: '',
        warnings: '',
        category: '',
        price_box: 0,
        price_strip: 0,
        strips_per_box: 1,
        stock: 0,
        min_stock: 5,
        cost_box: 0,
        sale_mode: '',
        is_active: true,
        image: '',
      })
      const updated = await api.get('/products?limit=200')
      setProducts(updated.data)
    } catch (err: any) {
      console.error('[Dashboard] Save product error', err)
      setError(err.response?.data?.error || 'خطأ في حفظ المنتج')
    } finally {
      setSubmitLoading(false)
    }
  }

  const handleUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitLoading(true)
    try {
      if (!userFormData.name || !userFormData.email) {
        setError('الاسم والبريد الإلكتروني مطلوبان')
        return
      }
      if (editingId) {
        await api.put(`/users/${editingId}`, userFormData)
        setError('تم تحديث المستخدم بنجاح')
      } else {
        await api.post('/users', userFormData)
        setError('تم إضافة المستخدم بنجاح')
      }
      setActiveSubTab('list')
      setEditingId(null)
      setUserFormData({
        name: '',
        email: '',
        phone: '',
        role: 'user',
      })
      const updated = await api.get('/users')
      setUsers(updated.data)
    } catch (err: any) {
      console.error('[Dashboard] Save user error', err)
      setError(err.response?.data?.error || 'خطأ في حفظ المستخدم')
    } finally {
      setSubmitLoading(false)
    }
  }

  const handleProductEdit = (product: Product) => {
    setFormData({
      name: product.name,
      description: product.description || '',
      usage: product.usage || '',
      dosage: product.dosage || '',
      side_effects: product.side_effects || '',
      warnings: product.warnings || '',
      category: product.category,
      price_box: product.price_box,
      price_strip: product.price_strip,
      strips_per_box: product.strips_per_box,
      stock: product.stock,
      min_stock: product.min_stock ?? 5,
      cost_box: product.cost_box ?? 0,
      sale_mode: product.sale_mode ?? '',
      is_active: product.is_active !== false,
      image: product.image || '',
    })
    setEditingId(product.id)
    setActiveSubTab('edit')
    api
      .get(`/products/${product.id}/batches`)
      .then((res) => setBatches(res.data ?? []))
      .catch(() => setBatches([]))
  }

  const addBatch = async () => {
    if (!editingId || !batchForm.quantity) return
    try {
      await api.post(`/products/${editingId}/batches`, {
        batch_no: batchForm.batch_no,
        expiry_date: batchForm.expiry_date || null,
        quantity: batchForm.quantity,
      })
      const res = await api.get(`/products/${editingId}/batches`)
      setBatches(res.data ?? [])
      setBatchForm({ batch_no: '', expiry_date: '', quantity: 1 })
      setError('تمت إضافة الدفعة وتحديث الكمية')
    } catch (err: any) {
      setError(err.response?.data?.error || 'تعذر إضافة الدفعة')
    }
  }

  const removeBatch = async (batchId: string) => {
    if (!editingId) return
    try {
      await api.delete(`/products/${editingId}/batches?batchId=${batchId}`)
      const res = await api.get(`/products/${editingId}/batches`)
      setBatches(res.data ?? [])
      setError('تم حذف الدفعة وتحديث الكمية')
    } catch (err: any) {
      setError(err.response?.data?.error || 'تعذر حذف الدفعة')
    }
  }

  const handleUserEdit = (userData: User) => {
    setUserFormData({
      name: userData.name,
      email: userData.email,
      phone: userData.phone || '',
      role: userData.role,
    })
    setEditingId(userData.id)
    setActiveSubTab('edit')
  }

  const handleProductDelete = async (id: string) => {
    if (!confirm('هل أنت متأكد من حذف هذا المنتج؟')) return
    try {
      await api.delete(`/products/${id}`)
      setProducts((prev) => prev.filter((p) => p.id !== id))
      setError('تم حذف المنتج بنجاح')
    } catch (err) {
      console.error('[Dashboard] Delete product error', err)
      setError('خطأ في حذف المنتج')
    }
  }

  const handleUserDelete = async (id: string) => {
    if (!confirm('هل أنت متأكد من حذف هذا المستخدم؟')) return
    try {
      await api.delete(`/users/${id}`)
      setUsers((prev) => prev.filter((u) => u.id !== id))
      setError('تم حذف المستخدم بنجاح')
    } catch (err) {
      console.error('[Dashboard] Delete user error', err)
      setError('خطأ في حذف المستخدم')
    }
  }

  const handleOrderStatusUpdate = async (id: string, status: Order['status']) => {
    try {
      await api.put(`/orders/${id}`, { status })
      setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status } : o)))
      setError('تم تحديث حالة الطلب بنجاح')
    } catch (err) {
      console.error('[Dashboard] Update order error', err)
      setError('خطأ في تحديث الطلب')
    }
  }

  // The pharmacist's decision on a prescription photo. An order that carries one
  // waits for this before it goes out.
  const setPrescriptionStatus = async (id: string, status: 'approved' | 'rejected') => {
    try {
      await api.patch(`/prescriptions/${id}`, { status })
      setPrescriptions((prev) => prev.map((p) => (p.id === id ? { ...p, status } : p)))
    } catch (err) {
      console.error('[Dashboard] Update prescription error', err)
      setError('خطأ في تحديث حالة الوصفة')
    }
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          <p className="mt-4">جاري التحميل...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold">لوحة التحكم</h1>
        <Button onClick={logout} variant="secondary">
          تسجيل الخروج
        </Button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6">
          {error}
        </div>
      )}

      {/* Main Tabs */}
      <div className="mb-6 overflow-x-auto border-b">
        <div className="flex w-max space-x-1">
          <button
            onClick={() => setActiveTab('products')}
            className={`px-4 py-2 border-b-2 font-medium text-sm ${
              activeTab === 'products'
                ? 'border-primary text-primary'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            المنتجات
          </button>
          <button
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2 border-b-2 font-medium text-sm ${
              activeTab === 'users'
                ? 'border-primary text-primary'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            المستخدمون
          </button>
          <button
            onClick={() => setActiveTab('orders')}
            className={`px-4 py-2 border-b-2 font-medium text-sm ${
              activeTab === 'orders'
                ? 'border-primary text-primary'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            الطلبات
            {pendingOrders > 0 && (
              <span className="mr-2 inline-flex items-center justify-center rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white">
                {pendingOrders}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('sales')}
            className={`px-4 py-2 border-b-2 font-medium text-sm ${
              activeTab === 'sales'
                ? 'border-primary text-primary'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            المبيعات والمرتجعات
          </button>
          <button
            onClick={() => setActiveTab('prescriptions')}
            className={`px-4 py-2 border-b-2 font-medium text-sm ${
              activeTab === 'prescriptions'
                ? 'border-primary text-primary'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            الوصفات
          </button>
          <button
            onClick={() => setActiveTab('stock')}
            className={`px-4 py-2 border-b-2 font-medium text-sm ${
              activeTab === 'stock'
                ? 'border-primary text-primary'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            المخزون
          </button>
          <button
            onClick={() => setActiveTab('reports')}
            className={`px-4 py-2 border-b-2 font-medium text-sm ${
              activeTab === 'reports'
                ? 'border-primary text-primary'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            التقارير
          </button>
        </div>
      </div>
      {pendingOrders > 0 && (
        <button
          onClick={() => setActiveTab('orders')}
          className="mb-5 flex w-full items-center justify-between rounded-2xl border border-red-100 bg-red-50 px-5 py-3 text-right"
        >
          <span className="text-sm font-bold text-red-700">
            {pendingOrders === 1
              ? 'لديك طلب جديد بانتظار التأكيد'
              : `لديك ${pendingOrders} طلبات بانتظار التأكيد`}
          </span>
          <span className="text-xs font-semibold text-red-700 underline">اعرض الطلبات</span>
        </button>
      )}

      {/* Tab Content */}
      {activeTab === 'products' && (
        <div>
          {/* Sub Tabs for Products */}
          <div className="flex gap-2 mb-6">
            <Button
              onClick={() => {
                setActiveSubTab('list')
                setEditingId(null)
              }}
              variant={activeSubTab === 'list' ? 'primary' : 'secondary'}
            >
              عرض المنتجات
            </Button>
            <Button
              onClick={() => {
                setActiveSubTab('add')
                setEditingId(null)
                setFormData({
                  name: '',
                  description: '',
                  usage: '',
                  dosage: '',
                  side_effects: '',
                  warnings: '',
                  category: '',
                  price_box: 0,
                  price_strip: 0,
                  strips_per_box: 1,
                  stock: 0,
                  min_stock: 5,
                  cost_box: 0,
                  sale_mode: '',
                  is_active: true,
                  image: '',
                })
              }}
              variant={activeSubTab === 'add' ? 'primary' : 'secondary'}
            >
              إضافة منتج
            </Button>
          </div>

          <p className="text-xs text-gray-500 mb-4">
            تعرض القائمة أحدث 200 منتج. استخدم البحث للوصول إلى بقية المخزون.
          </p>

          {activeSubTab === 'list' && (
            <div className="bg-white rounded-3xl shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-gray-100 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-right text-sm">
                  <thead className="bg-[#fbfcff] text-gray-500 font-bold border-b border-gray-100">
                    <tr>
                      <th className="px-6 py-5 whitespace-nowrap">المنتج</th>
                      <th className="px-6 py-5 whitespace-nowrap">الفئة</th>
                      <th className="px-6 py-5 whitespace-nowrap">السعر</th>
                      <th className="px-6 py-5 whitespace-nowrap">المخزون المتوفر</th>
                      <th className="px-6 py-5 text-center whitespace-nowrap">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {products.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-6 py-12 text-center text-gray-500 font-medium"
                        >
                          لا توجد منتجات متوفرة حالياً
                        </td>
                      </tr>
                    ) : (
                      products.map((product) => (
                        <tr key={product.id} className="hover:bg-primary/5 transition-colors group">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-4">
                              <div className="w-12 h-12 rounded-xl bg-gray-50/80 border border-gray-100 flex items-center justify-center shrink-0 overflow-hidden relative shadow-sm">
                                {product.image ? (
                                  <img
                                    src={product.image}
                                    alt={product.name}
                                    className="w-full h-full object-contain p-1"
                                  />
                                ) : (
                                  <span className="text-xl text-gray-300">Rx</span>
                                )}
                              </div>
                              <div>
                                <p className="font-bold text-gray-900 text-sm group-hover:text-primary transition-colors max-w-[200px] truncate">
                                  {product.name}
                                </p>
                                <p className="text-xs text-gray-400 mt-0.5 max-w-[200px] truncate">
                                  {product.usage || 'بدون وصف'}
                                </p>
                                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                  {orderingTier(product) !== 'normal' && (
                                    <span className="inline-flex items-center rounded-full border border-amber-100 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                      {TIER_LABEL[orderingTier(product)]}
                                    </span>
                                  )}
                                  {product.is_active === false && (
                                    <span className="inline-flex items-center rounded-full border border-gray-200 bg-gray-100 px-2 py-0.5 text-[10px] font-bold text-gray-500">
                                      موقوف
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold bg-gray-100 text-gray-600 whitespace-nowrap">
                              {product.category ? categoryLabel(product.category) : 'غير مصنف'}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex flex-col">
                              <div className="font-extrabold text-gray-900 text-base">
                                {product.price_box}{' '}
                                <span className="text-[10px] text-gray-400 font-medium">
                                  ج.م/علبة
                                </span>
                              </div>
                              <div className="font-medium text-gray-400 text-xs">
                                {product.price_strip} <span className="text-[9px]">ج.م/شريط</span>
                              </div>
                              {product.cost_box ? (
                                <div className="text-[11px] text-gray-500">
                                  الربح{' '}
                                  <span className="font-semibold text-green-700">
                                    {formatPrice(
                                      Number(product.price_box) - Number(product.cost_box)
                                    )}
                                  </span>
                                </div>
                              ) : null}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span
                              className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-extrabold ${
                                product.stock_known === false
                                  ? 'bg-gray-100 text-gray-600 border border-gray-200'
                                  : product.stock > 10
                                    ? 'bg-green-50 text-green-600 border border-green-100'
                                    : product.stock > 0
                                      ? 'bg-orange-50 text-orange-600 border border-orange-100'
                                      : 'bg-red-50 text-red-600 border border-red-100'
                              }`}
                            >
                              {product.stock_known === false
                                ? 'الكمية غير مسجلة'
                                : `${product.stock} وحدة`}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center justify-center gap-2 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                              <button
                                onClick={() => handleProductEdit(product)}
                                className="p-2.5 bg-white text-primary border border-gray-100 hover:bg-primary hover:text-white rounded-xl shadow-sm transition-all focus:ring-2 focus:ring-primary/20"
                                title="تعديل البيانات"
                              >
                                <svg
                                  className="w-4 h-4"
                                  fill="none"
                                  stroke="currentColor"
                                  viewBox="0 0 24 24"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2.5}
                                    d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                                  />
                                </svg>
                              </button>
                              <button
                                onClick={() => handleProductDelete(product.id)}
                                className="p-2.5 bg-white text-red-500 border border-gray-100 hover:bg-red-500 hover:text-white rounded-xl shadow-sm transition-all focus:ring-2 focus:ring-red-500/20"
                                title="حذف المنتج"
                              >
                                <svg
                                  className="w-4 h-4"
                                  fill="none"
                                  stroke="currentColor"
                                  viewBox="0 0 24 24"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2.5}
                                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                  />
                                </svg>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {(activeSubTab === 'add' || activeSubTab === 'edit') && (
            <Card className="p-6">
              <h2 className="text-xl font-bold mb-4">
                {editingId ? 'تعديل المنتج' : 'إضافة منتج جديد'}
              </h2>
              <form
                onSubmit={handleProductSubmit}
                className="grid grid-cols-1 md:grid-cols-2 gap-4"
              >
                <Input
                  label="اسم المنتج"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
                <Input
                  label="الفئة"
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  required
                />
                <Input
                  label="سعر الصندوق"
                  type="number"
                  value={formData.price_box}
                  onChange={(e) => setFormData({ ...formData, price_box: Number(e.target.value) })}
                  required
                />
                <Input
                  label="سعر الشريط"
                  type="number"
                  value={formData.price_strip}
                  onChange={(e) =>
                    setFormData({ ...formData, price_strip: Number(e.target.value) })
                  }
                  required
                />
                <Input
                  label="عدد الشرائط في الصندوق"
                  type="number"
                  value={formData.strips_per_box}
                  onChange={(e) =>
                    setFormData({ ...formData, strips_per_box: Number(e.target.value) })
                  }
                  required
                />
                <Input
                  label="الكمية المتاحة (بالعلبة)"
                  type="number"
                  value={formData.stock}
                  onChange={(e) => setFormData({ ...formData, stock: Number(e.target.value) })}
                  required
                />
                <div className="md:col-span-2 rounded-2xl border border-gray-100 bg-gray-50/60 p-4">
                  <h3 className="text-sm font-bold text-gray-900 mb-3">طريقة الصرف والتوفر</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                        نوع الصرف
                      </label>
                      <select
                        value={formData.sale_mode}
                        onChange={(e) =>
                          setFormData({ ...formData, sale_mode: e.target.value as SaleMode | '' })
                        }
                        className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-primary focus:outline-none"
                      >
                        {SALE_MODE_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-gray-500">
                        {SALE_MODE_OPTIONS.find((option) => option.value === formData.sale_mode)?.note}
                      </p>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                        موجود في الصيدلية؟
                      </label>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, is_active: !formData.is_active })}
                        className={`w-full rounded-xl border px-3 py-2.5 text-sm font-bold transition-colors ${
                          formData.is_active
                            ? 'border-green-200 bg-green-50 text-green-700'
                            : 'border-gray-200 bg-white text-gray-500'
                        }`}
                      >
                        {formData.is_active ? 'موجود · بيظهر في الموقع' : 'غير موجود · مخفي من الموقع'}
                      </button>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-gray-500">
                        لو وقفته، الصنف يختفي من المتجر والبحث ومش يتقبل عليه طلب، ويفضل ظاهر في لوحة
                        التحكم وفي الكاشير.
                      </p>
                    </div>
                  </div>
                  {formData.sale_mode === 'schedule' && (
                    <p className="mt-3 rounded-xl border border-gray-100 bg-white px-3 py-2 text-[11px] font-semibold leading-relaxed text-gray-600">
                      الجدول بيتعرض في الموقع للتعريف بس: من غير سعر ومن غير سلة، ويتصرف من داخل
                      الصيدلية بوصفة. الأدوية المسجلة في جداول قانون المخدرات تفضل جدول حتى لو
                      اخترت غير كده.
                    </p>
                  )}
                </div>
                <Input
                  label="الحد الأدنى قبل التنبيه"
                  type="number"
                  value={formData.min_stock}
                  onChange={(e) => setFormData({ ...formData, min_stock: Number(e.target.value) })}
                />
                <Input
                  label="سعر التكلفة للعلبة (اختياري)"
                  type="number"
                  value={formData.cost_box}
                  onChange={(e) => setFormData({ ...formData, cost_box: Number(e.target.value) })}
                />
                <div className="md:col-span-2">
                  <Input
                    label="الوصف"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  />
                </div>
                <div className="md:col-span-2">
                  <Input
                    label="الاستخدام"
                    value={formData.usage}
                    onChange={(e) => setFormData({ ...formData, usage: e.target.value })}
                  />
                </div>
                <div className="md:col-span-2">
                  <Input
                    label="الجرعة"
                    value={formData.dosage}
                    onChange={(e) => setFormData({ ...formData, dosage: e.target.value })}
                  />
                </div>
                <div className="md:col-span-2">
                  <Input
                    label="الآثار الجانبية"
                    value={formData.side_effects}
                    onChange={(e) => setFormData({ ...formData, side_effects: e.target.value })}
                  />
                </div>
                <div className="md:col-span-2">
                  <Input
                    label="التحذيرات"
                    value={formData.warnings}
                    onChange={(e) => setFormData({ ...formData, warnings: e.target.value })}
                  />
                </div>
                <Input
                  label="رابط الصورة"
                  value={formData.image}
                  onChange={(e) => setFormData({ ...formData, image: e.target.value })}
                />
                <div className="md:col-span-2 border-t border-gray-100 pt-4">
                  <h3 className="text-sm font-bold text-gray-900 mb-2">الدفعات وتواريخ الصلاحية</h3>
                  {batches.length === 0 ? (
                    <p className="text-xs text-gray-500 mb-3">لا توجد دفعات مسجلة لهذا الصنف</p>
                  ) : (
                    <div className="space-y-2 mb-3">
                      {batches.map((batch) => (
                        <div
                          key={batch.id}
                          className="flex items-center justify-between rounded-xl border border-gray-100 bg-gray-50 px-3 py-2 text-xs"
                        >
                          <span className="font-semibold text-gray-800">
                            {batch.batch_no || 'بدون رقم'} · {batch.expiry_date || 'بدون تاريخ'} ·{' '}
                            {batch.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeBatch(batch.id)}
                            className="text-red-600 font-semibold"
                          >
                            حذف
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
                    <Input
                      label="رقم الدفعة"
                      value={batchForm.batch_no}
                      onChange={(e) => setBatchForm({ ...batchForm, batch_no: e.target.value })}
                    />
                    <Input
                      label="تاريخ الانتهاء"
                      type="date"
                      value={batchForm.expiry_date}
                      onChange={(e) => setBatchForm({ ...batchForm, expiry_date: e.target.value })}
                    />
                    <Input
                      label="الكمية"
                      type="number"
                      value={batchForm.quantity}
                      onChange={(e) =>
                        setBatchForm({ ...batchForm, quantity: Number(e.target.value) })
                      }
                    />
                    <Button type="button" onClick={addBatch}>
                      إضافة دفعة
                    </Button>
                  </div>
                </div>

                <div className="md:col-span-2 flex gap-2">
                  <Button type="submit" disabled={submitLoading}>
                    {submitLoading ? 'جاري الحفظ...' : 'حفظ'}
                  </Button>
                  <Button
                    type="button"
                    onClick={() => {
                      setActiveSubTab('list')
                      setEditingId(null)
                    }}
                    variant="secondary"
                  >
                    إلغاء
                  </Button>
                </div>
              </form>
            </Card>
          )}
        </div>
      )}

      {activeTab === 'users' && (
        <div>
          {/* Sub Tabs for Users */}
          <div className="flex gap-2 mb-6">
            <Button
              onClick={() => {
                setActiveSubTab('list')
                setEditingId(null)
              }}
              variant={activeSubTab === 'list' ? 'primary' : 'secondary'}
            >
              عرض المستخدمين
            </Button>
            {canManageUsers && (
              <Button
                onClick={() => {
                  setActiveSubTab('add')
                  setEditingId(null)
                  setUserFormData({ name: '', email: '', phone: '', role: 'user' })
                }}
                variant={activeSubTab === 'add' ? 'primary' : 'secondary'}
              >
                إضافة مستخدم
              </Button>
            )}
          </div>

          {activeSubTab === 'list' && (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {users.length === 0 ? (
                <Card>لا يوجد مستخدمون</Card>
              ) : (
                users.map((userData) => (
                  <Card key={userData.id}>
                    <h3 className="font-bold">{userData.name}</h3>
                    <p className="text-sm">{userData.email}</p>
                    <p className="text-sm">الدور: {roleLabels[userData.role] ?? userData.role}</p>
                    {canManageUsers && (
                      <div className="mt-2 flex gap-2">
                        <Button onClick={() => handleUserEdit(userData)}>تعديل</Button>
                        <Button onClick={() => handleUserDelete(userData.id)} variant="danger">
                          حذف
                        </Button>
                      </div>
                    )}
                  </Card>
                ))
              )}
            </div>
          )}

          {(activeSubTab === 'add' || activeSubTab === 'edit') && (
            <Card className="p-6">
              <h2 className="text-xl font-bold mb-4">
                {editingId ? 'تعديل المستخدم' : 'إضافة مستخدم جديد'}
              </h2>
              <form onSubmit={handleUserSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="الاسم"
                  value={userFormData.name}
                  onChange={(e) => setUserFormData({ ...userFormData, name: e.target.value })}
                  required
                />
                <Input
                  label="البريد الإلكتروني"
                  type="email"
                  value={userFormData.email}
                  onChange={(e) => setUserFormData({ ...userFormData, email: e.target.value })}
                  required
                />
                <Input
                  label="الهاتف"
                  value={userFormData.phone}
                  onChange={(e) => setUserFormData({ ...userFormData, phone: e.target.value })}
                />
                <div>
                  <label className="block text-sm font-medium mb-1">الدور</label>
                  <select
                    value={userFormData.role}
                    onChange={(e) =>
                      setUserFormData({ ...userFormData, role: e.target.value as User['role'] })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  >
                    <option value="user">{roleLabels.user}</option>
                    <option value="cashier">{roleLabels.cashier}</option>
                    <option value="admin">{roleLabels.admin}</option>
                    <option value="super_admin">{roleLabels.super_admin}</option>
                    <option value="developer">{roleLabels.developer}</option>
                  </select>
                </div>
                <div className="md:col-span-2 flex gap-2">
                  <Button type="submit" disabled={submitLoading}>
                    {submitLoading ? 'جاري الحفظ...' : 'حفظ'}
                  </Button>
                  <Button
                    type="button"
                    onClick={() => {
                      setActiveSubTab('list')
                      setEditingId(null)
                    }}
                    variant="secondary"
                  >
                    إلغاء
                  </Button>
                </div>
              </form>
            </Card>
          )}
        </div>
      )}

      {activeTab === 'orders' && (
        <div>
          <h2 className="text-xl font-bold mb-4">إدارة الطلبات</h2>
          <div className="space-y-4">
            {orders.length === 0 ? (
              <Card>لا توجد طلبات</Card>
            ) : (
              orders.map((order) => (
                <Card key={order.id} className="p-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-bold">
                        طلب{' '}
                        <span dir="ltr" className="font-mono">
                          {order.invoice_number || order.id.slice(-8)}
                        </span>
                      </h3>
                      <p className="text-sm">
                        النوع: {order.type === 'whatsapp' ? 'واتساب' : 'نظام'}
                      </p>
                      <p className="text-sm">
                        التاريخ: {formatDate(order.created_at)} - {formatTime(order.created_at)}
                      </p>
                    </div>
                    <div className="text-left">
                      <select
                        value={order.status}
                        onChange={(e) =>
                          handleOrderStatusUpdate(order.id, e.target.value as Order['status'])
                        }
                        className="px-3 py-1 border border-gray-300 rounded-md text-sm"
                      >
                        <option value="pending">في الانتظار</option>
                        <option value="confirmed">مؤكد</option>
                        <option value="delivered">تم التسليم</option>
                      </select>
                    </div>
                  </div>
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'sales' && (
        <div>
          {(() => {
            const today = new Date().toDateString()
            const todaySales = sales.filter(
              (sale) => sale.kind !== 'return' && new Date(sale.created_at).toDateString() === today
            )
            const todayReturns = sales.filter(
              (sale) => sale.kind === 'return' && new Date(sale.created_at).toDateString() === today
            )
            const salesTotal = todaySales.reduce((sum, sale) => sum + Number(sale.total || 0), 0)
            const returnsTotal = todayReturns.reduce(
              (sum, sale) => sum + Number(sale.total || 0),
              0
            )
            return (
              <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="p-4">
                  <p className="text-xs text-gray-500">مبيعات اليوم</p>
                  <p className="mt-1 text-xl font-bold text-gray-900">{formatPrice(salesTotal)}</p>
                  <p className="mt-1 text-xs text-gray-400">{todaySales.length} عملية بيع</p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-gray-500">مرتجعات اليوم</p>
                  <p className="mt-1 text-xl font-bold text-gray-900">
                    {formatPrice(returnsTotal)}
                  </p>
                  <p className="mt-1 text-xs text-gray-400">{todayReturns.length} مرتجع</p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-gray-500">الصافي</p>
                  <p className="mt-1 text-xl font-bold text-gray-900">
                    {formatPrice(salesTotal - returnsTotal)}
                  </p>
                  <p className="mt-1 text-xs text-gray-400">بعد خصم المرتجعات</p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-gray-500">ربح اليوم</p>
                  {(() => {
                    const costOf = (list: typeof sales) =>
                      list.reduce(
                        (sum, sale) =>
                          sum +
                          (sale.items ?? []).reduce(
                            (line, item) =>
                              item.cost === null || item.cost === undefined
                                ? line
                                : line + Number(item.cost) * Number(item.quantity ?? 0),
                            0
                          ),
                        0
                      )
                    const known = sales.some((sale) =>
                      (sale.items ?? []).some(
                        (item) => item.cost !== null && item.cost !== undefined
                      )
                    )
                    if (!known) {
                      return (
                        <p className="mt-1 text-sm font-semibold text-gray-500">غير معروف بعد</p>
                      )
                    }
                    const profit =
                      salesTotal - returnsTotal - costOf(todaySales) + costOf(todayReturns)
                    return (
                      <p className="mt-1 text-xl font-bold text-green-700">{formatPrice(profit)}</p>
                    )
                  })()}
                  <p className="mt-1 text-xs text-gray-400">بعد التكلفة والمرتجعات</p>
                </Card>
              </div>
            )
          })()}

          {sales.length === 0 ? (
            <Card className="p-8 text-center text-sm text-gray-500">لا توجد عمليات مسجلة بعد</Card>
          ) : (
            <Card className="overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-xs text-gray-500">
                  <tr>
                    <th className="px-4 py-3 text-right font-medium">النوع</th>
                    <th className="px-4 py-3 text-right font-medium">الأصناف</th>
                    <th className="px-4 py-3 text-right font-medium">القيمة</th>
                    <th className="px-4 py-3 text-right font-medium">الكاشير</th>
                    <th className="px-4 py-3 text-right font-medium">الوقت</th>
                  </tr>
                </thead>
                <tbody>
                  {sales.map((sale) => {
                    const isReturn = sale.kind === 'return'
                    return (
                      <tr key={sale.id} className="border-t border-gray-100">
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                              isReturn
                                ? 'bg-orange-50 text-orange-600'
                                : 'bg-green-50 text-green-700'
                            }`}
                          >
                            {isReturn ? 'مرتجع' : 'بيع'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          {sale.items?.length
                            ? sale.items.map((item) => `${item.name} × ${item.quantity}`).join('، ')
                            : 'غير مسجل'}
                        </td>
                        <td className="px-4 py-3 font-semibold text-gray-900">
                          {formatPrice(sale.total)}
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-600">
                          {sale.user_name || 'غير مسجل'}
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-500">
                          {formatDate(sale.created_at)} - {formatTime(sale.created_at)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </Card>
          )}
        </div>
      )}

      {activeTab === 'prescriptions' && (
        <div>
          <h2 className="text-xl font-bold mb-2">الوصفات المرسلة</h2>
          <p className="text-sm text-gray-500 mb-4">
            صور الوصفات التي أرسلها العملاء، ومنها الوصفات المرفوعة مع طلب أونلاين. راجع الصورة
            واعتمدها قبل تجهيز الطلب أو تسليمه.
          </p>
          {prescriptions.length === 0 ? (
            <Card>لا توجد وصفات بعد</Card>
          ) : (
            <div className="space-y-3">
              {prescriptions.map((item) => (
                <Card key={item.id} className="p-4">
                  <div className="flex justify-between items-start gap-4">
                    <div>
                      <p className="font-bold text-gray-900">{item.name || 'بدون اسم'}</p>
                      <p dir="ltr" className="text-sm text-gray-700 text-right">
                        {item.phone}
                      </p>
                      {item.note && <p className="text-xs text-gray-600 mt-1">{item.note}</p>}
                      <p className="text-xs text-gray-400 mt-1">
                        {formatDate(item.created_at)} - {formatTime(item.created_at)}
                      </p>
                      {item.order_id && (
                        <p className="mt-2 inline-block rounded-lg bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-800">
                          مرتبطة بطلب أونلاين - راجعها قبل التسليم
                        </p>
                      )}
                    </div>
                    {item.image_url && (
                      <a
                        href={item.image_url}
                        target="_blank"
                        rel="noreferrer"
                        className="shrink-0 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white"
                      >
                        اعرض الصورة
                      </a>
                    )}
                  </div>
                  <div className="mt-3 flex items-center gap-2 border-t border-gray-100 pt-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        item.status === 'approved'
                          ? 'bg-green-50 text-green-700'
                          : item.status === 'rejected'
                            ? 'bg-red-50 text-red-700'
                            : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {item.status === 'approved'
                        ? 'معتمدة'
                        : item.status === 'rejected'
                          ? 'مرفوضة'
                          : 'بانتظار المراجعة'}
                    </span>
                    <button
                      onClick={() => setPrescriptionStatus(item.id, 'approved')}
                      className="rounded-lg bg-green-600 px-3 py-1.5 text-[11px] font-bold text-white"
                    >
                      اعتماد
                    </button>
                    <button
                      onClick={() => setPrescriptionStatus(item.id, 'rejected')}
                      className="rounded-lg border border-red-200 px-3 py-1.5 text-[11px] font-bold text-red-700"
                    >
                      رفض
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'stock' && (
        <div>
          <h2 className="text-xl font-bold mb-2">المخزون</h2>
          <p className="text-sm text-gray-500 mb-4">
            الأصناف التي وصلت إلى حدها الأدنى أو أقل. تظهر هنا فقط الأصناف التي عدّدتها، لأن الباقي
            لم يُعدّ بعد.
          </p>
          {expiring.length > 0 && (
            <div className="mb-8">
              <h3 className="text-lg font-bold mb-3">تنتهي صلاحيتها خلال 90 يومًا</h3>
              <div className="space-y-2">
                {expiring.map((batch) => (
                  <Card key={batch.id} className="p-3">
                    <div className="flex justify-between items-center gap-3">
                      <div>
                        <p className="font-semibold text-sm">{batch.product_name}</p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {batch.batch_no ? `دفعة ${batch.batch_no} · ` : ''}
                          {batch.expiry_date}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-bold shrink-0 ${batch.days_left <= 30 ? 'text-red-600' : 'text-orange-600'}`}
                      >
                        {batch.days_left < 0
                          ? 'منتهية'
                          : batch.days_left === 0
                            ? 'تنتهي اليوم'
                            : `باقي ${batch.days_left} يوم`}
                      </span>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {lowStock.length === 0 ? (
            <Card>لا يوجد صنف عند الحد الأدنى</Card>
          ) : (
            <div className="space-y-3">
              {lowStock.map((product) => (
                <Card key={product.id} className="p-4">
                  <div className="flex justify-between items-start gap-4">
                    <div>
                      <h3 className="font-bold">{product.name}</h3>
                      <p className="text-xs text-gray-500 mt-1">
                        {categoryLabel(product.category)}
                      </p>
                    </div>
                    <div className="text-left shrink-0">
                      <p
                        className={`text-sm font-bold ${product.stock <= 0 ? 'text-red-600' : 'text-orange-600'}`}
                      >
                        {product.stock <= 0 ? 'نفذ' : `باقي ${product.stock} علبة`}
                      </p>
                      <p className="text-xs text-gray-500">الحد الأدنى {product.min_stock}</p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'reports' && (
        <div>
          <h2 className="text-xl font-bold mb-4">التقارير</h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4 text-center">
              <h3 className="text-2xl font-bold text-primary">
                {totalProducts || products.length}
              </h3>
              <p>إجمالي المنتجات</p>
            </Card>
            <Card className="p-4 text-center">
              <h3 className="text-2xl font-bold text-primary">{users.length}</h3>
              <p>إجمالي المستخدمين</p>
            </Card>
            <Card className="p-4 text-center">
              <h3 className="text-2xl font-bold text-primary">{orders.length}</h3>
              <p>إجمالي الطلبات</p>
            </Card>
            <Card className="p-4 text-center">
              <h3 className="text-2xl font-bold text-primary">
                {orders.filter((o) => o.status === 'delivered').length}
              </h3>
              <p>الطلبات المكتملة</p>
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}
