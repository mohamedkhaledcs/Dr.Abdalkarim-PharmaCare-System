'use client'

import { useState, useEffect } from 'react'
import { categoryLabel } from '@/lib/categoryLabels'
import { formatPrice } from '@/lib/format'
import { orderingTier } from '@/lib/orderingTiers'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { Product } from '@/types'
import { productService } from '@/services/productService'
import Button from '@/components/ui/Button'
import ProductCard from '@/components/product/ProductCard'
import { useCartStore } from '@/store/cartStore'

interface ProductPageProps {
  params: { id: string }
}

export default function ProductPage({ params }: ProductPageProps) {
  const [product, setProduct] = useState<Product | null>(null)
  const [loading, setLoading] = useState(true)
  const [quantity, setQuantity] = useState(1)
  const [related, setRelated] = useState<Product[]>([])

  const { addItem } = useCartStore()
  const router = useRouter()

  useEffect(() => {
    const loadProduct = async () => {
      try {
        setLoading(true)
        const data = await productService.getProductById(params.id)
        setProduct(data)
      } catch (error) {
        console.error('Failed to load product', error)
      } finally {
        setLoading(false)
      }
    }

    loadProduct()
  }, [params.id])

  useEffect(() => {
    const loadRelated = async () => {
      if (!product?.category) return
      try {
        const all = await productService.getProducts()
        const sameCategory = all.filter(
          (item) => item.category === product.category && item.id !== product.id
        )
        const withImage = sameCategory.filter((item) => item.image)
        setRelated([...withImage, ...sameCategory.filter((item) => !item.image)].slice(0, 5))
      } catch (error) {
        console.error('Failed to load related products', error)
      }
    }
    loadRelated()
  }, [product])

  const handleAddToCart = () => {
    if (product) {
      addItem(product, quantity)
      router.push('/cart')
    }
  }

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    )
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center">
        <h2 className="text-2xl font-bold text-gray-900 mb-4">المنتج غير موجود</h2>
        <p className="text-gray-500 mb-8">عذراً، لم نتمكن من العثور على المنتج المطلوب.</p>
        <button
          onClick={() => router.push('/')}
          className="bg-primary text-white font-semibold px-8 py-3 rounded-xl hover:bg-primary/90"
        >
          العودة للرئيسية
        </button>
      </div>
    )
  }

  const price = product.price_box || 0
  // Three ways to buy: delivered like anything else, delivered after the
  // pharmacist approves the prescription the customer uploads, or collected at
  // the pharmacy because it is dispensed there and nowhere else.
  const tier = orderingTier(product)
  const counterOnly = tier === 'in_store'
  const needsPrescription = tier === 'prescription'
  const canOrder = !counterOnly
  const stockKnown = product.stock_known !== false
  const isOutOfStock = stockKnown && product.stock === 0

  return (
    <div className="max-w-5xl mx-auto px-4 py-12 pb-28 md:pb-12">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-12 lg:gap-16">
        {/* Product Image Panel */}
        <div className="relative bg-gray-50/80 rounded-3xl p-8 flex items-center justify-center border border-gray-100 shadow-[inset_0_2px_20px_rgba(0,0,0,0.02)] min-h-[400px]">
          {product.image ? (
            <Image
              src={product.image}
              alt={product.name}
              width={400}
              height={400}
              className="w-full max-w-sm object-contain drop-shadow-sm hover:scale-105 transition-transform duration-500 ease-out"
            />
          ) : (
            <div className="w-40 h-40 rounded-2xl bg-gray-100" />
          )}

          {isOutOfStock && (
            <div className="absolute top-6 right-6">
              <span className="bg-red-50 text-red-600 border border-red-100 text-xs font-bold px-3 py-1.5 rounded-full uppercase tracking-wider">
                نفذ من المخزون
              </span>
            </div>
          )}
        </div>

        {/* Product Details Panel */}
        <div className="flex flex-col justify-center">
          {product.category && (
            <span className="text-sm font-semibold text-primary/80 mb-3 block">
              {categoryLabel(product.category)}
            </span>
          )}
          <h1 className="text-3xl lg:text-4xl font-extrabold text-gray-900 mb-6 leading-tight">
            {product.name}
          </h1>

          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-8">
            <div className="flex items-end justify-between mb-4 pb-4 border-b border-gray-100">
              <span className="text-sm text-gray-500 font-medium">سعر العلبة</span>
              {counterOnly ? (
                <span className="text-lg font-bold text-gray-600">داخل الصيدلية</span>
              ) : (
                <span className="text-3xl font-extrabold text-gray-900">{formatPrice(price)}</span>
              )}
            </div>

            {!counterOnly && product.strips_per_box > 1 && (
              <div className="flex items-center justify-between mb-6 pb-6 border-b border-gray-100">
                <span className="text-sm text-gray-500 font-medium">سعر الشريط</span>
                <span className="text-lg font-bold text-gray-800">
                  {product.price_strip}{' '}
                  <span className="text-sm font-medium text-gray-500">
                    ج.م ({product.strips_per_box} شرائط في العلبة)
                  </span>
                </span>
              </div>
            )}

            <div className="flex items-center justify-between mb-6 pb-6 border-b border-gray-100">
              <span className="text-sm text-gray-500 font-medium">الحالة</span>
              <span className="text-sm font-semibold text-gray-800">
                {stockKnown && product.stock > 0
                  ? `متوفر (${product.stock} علبة)`
                  : isOutOfStock
                    ? 'غير متوفر'
                    : 'متوفر في الصيدلية'}
              </span>
            </div>

            {counterOnly && (
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                <p className="text-sm font-bold text-gray-900 mb-1">بوصفة طبية · يُصرف من داخل الصيدلية فقط</p>
                <p className="text-xs text-gray-600 leading-relaxed">
                  هذا الصنف بيتصرف من داخل الصيدلية بالوصفة، ومش متاح للطلب أونلاين. تعال
                  بالوصفة أو كلمنا عليه.
                </p>
              </div>
            )}

            {needsPrescription && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="text-sm font-bold text-amber-900 mb-1">يحتاج وصفة طبية</p>
                <p className="text-xs text-amber-800 leading-relaxed">
                  اطلبه أونلاين عادي، لكن ارفع صورة الوصفة مع الطلب. الصيدلي يراجعها قبل
                  التوصيل، ولو الوصفة مش واضحة أو مش سارية بنكلمك قبل ما نجهزه.
                </p>
              </div>
            )}

            {canOrder && (
              <>
                <div className="flex items-center gap-4 mb-6">
                  <label className="text-sm font-medium text-gray-700 w-16">الكمية:</label>
                  <div className="flex items-center bg-gray-50 border border-gray-200 rounded-xl max-w-[120px]">
                    <button
                      onClick={() => setQuantity(Math.max(1, quantity - 1))}
                      className="w-10 h-10 flex items-center justify-center text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-r-xl transition"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min="1"
                      value={quantity}
                      onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                      className="w-10 h-10 text-center bg-transparent border-0 focus:ring-0 text-gray-900 font-semibold p-0"
                    />
                    <button
                      onClick={() => setQuantity(quantity + 1)}
                      className="w-10 h-10 flex items-center justify-center text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-l-xl transition"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-6 border-t border-gray-100">
                  <div>
                    <span className="block text-sm text-gray-500 mb-1">الإجمالي</span>
                    <span className="text-2xl font-bold text-primary">
                      {formatPrice(price * quantity)}
                    </span>
                  </div>

                  <Button
                    onClick={handleAddToCart}
                    disabled={isOutOfStock}
                    className={`px-8 transition-all ${isOutOfStock ? 'opacity-50 cursor-not-allowed bg-gray-300' : 'hover:scale-105 active:scale-95 shadow-md hover:shadow-lg'}`}
                  >
                    {isOutOfStock ? 'نفذ من المخزون' : 'أضف للسلة'}
                  </Button>
                </div>
              </>
            )}
          </div>

          {/* Product Additional Details */}
          <div className="space-y-6 pt-4">
            {product.description && (
              <div>
                <h3 className="text-[15px] font-bold text-gray-900 mb-2">الوصف</h3>
                <p className="text-sm text-gray-600 leading-relaxed bg-gray-50/50 p-4 rounded-xl border border-gray-100">
                  {product.description}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {product.usage && (
                <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-50">
                  <h3 className="text-[13px] font-bold text-blue-900 mb-1 flex items-center gap-2">
                    الاستخدام
                  </h3>
                  <p className="text-xs text-blue-800 leading-relaxed">{product.usage}</p>
                </div>
              )}

              {product.dosage && (
                <div className="bg-green-50/50 p-4 rounded-xl border border-green-50">
                  <h3 className="text-[13px] font-bold text-green-900 mb-1 flex items-center gap-2">
                    الجرعة
                  </h3>
                  <p className="text-xs text-green-800 leading-relaxed">{product.dosage}</p>
                </div>
              )}

              {product.warnings && (
                <div className="bg-orange-50/50 p-4 rounded-xl border border-orange-50">
                  <h3 className="text-[13px] font-bold text-orange-900 mb-1 flex items-center gap-2">
                    تحذيرات
                  </h3>
                  <p className="text-xs text-orange-800 leading-relaxed">{product.warnings}</p>
                </div>
              )}

              {product.side_effects && (
                <div className="bg-red-50/50 p-4 rounded-xl border border-red-50">
                  <h3 className="text-[13px] font-bold text-red-900 mb-1 flex items-center gap-2">
                    أعراض جانبية
                  </h3>
                  <p className="text-xs text-red-800 leading-relaxed">{product.side_effects}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {canOrder && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-100 bg-white/95 backdrop-blur px-4 py-3 md:hidden">
          <div className="mx-auto flex max-w-md items-center gap-3">
            <div>
              <p className="text-[11px] text-gray-500">
                {quantity > 1 ? 'الإجمالي' : 'سعر القطعة'}
              </p>
              <p className="text-sm font-bold text-gray-900">{formatPrice(price * quantity)}</p>
            </div>
            <button
              onClick={handleAddToCart}
              className="flex-1 rounded-xl bg-primary py-3 text-sm font-bold text-white active:scale-[0.99]"
            >
              أضف للسلة
            </button>
          </div>
        </div>
      )}

      {related.length > 0 && (
        <section className="mt-16 pt-10 border-t border-gray-100">
          <h2 className="text-lg font-bold text-gray-900 mb-5">منتجات من نفس القسم</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {related.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                onAddToCart={(next) => {
                  addItem(next, 1)
                  router.push('/cart')
                }}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
