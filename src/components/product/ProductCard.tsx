import Image from 'next/image'
import { Product } from '@/types'
import Button from '@/components/ui/Button'
import { HighlightText } from '@/components/ui/HighlightText'
import { categoryLabel } from '@/lib/categoryLabels'
import { formatPrice } from '@/lib/format'
import { orderingTier } from '@/lib/orderingTiers'

interface ProductCardProps {
  product: Product
  searchQuery?: string
  onAddToCart?: (product: Product) => void
}

export default function ProductCard({ product, searchQuery, onAddToCart }: ProductCardProps) {
  const tier = orderingTier(product)
  const orderable = tier !== 'in_store'
  // A schedule item is shown so the customer knows the pharmacy has it, but it
  // is not an offer: no price, no cart, and the prescription is checked at the counter.
  const counterOnly = tier === 'in_store'
  const available = product.is_active !== false
  const stockKnown = product.stock_known !== false
  const isOutOfStock = stockKnown && product.stock === 0
  const isLimited = stockKnown && product.stock > 0 && product.stock <= 10
  const discount = false // Add calculation here if needed later

  return (
    <div className="group flex flex-col justify-between bg-white rounded-2xl p-4 shadow-[0_2px_8px_rgba(0,0,0,0.04)] border border-gray-100 hover:shadow-[0_12px_24px_rgba(0,0,0,0.06)] hover:-translate-y-1 transition-all duration-300">
      {/* Image Section */}
      <div className="relative w-full aspect-square bg-gray-50/50 rounded-xl overflow-hidden mb-5 flex items-center justify-center">
        {product.image ? (
          <Image
            src={product.image}
            alt={product.name}
            fill
            className="object-contain p-6 group-hover:scale-[1.05] transition-transform duration-500 ease-out"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          />
        ) : (
          <div className="absolute inset-0 bg-gray-50" />
        )}

        {/* Status Badges */}
        <div className="absolute top-3 left-3 flex flex-col gap-2">
          {isOutOfStock && (
            <span className="bg-red-50 text-red-600 border border-red-100 text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider">
              نفذ
            </span>
          )}
          {isLimited && (
            <span className="bg-orange-50 text-orange-600 border border-orange-100 text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider">
              محدود
            </span>
          )}
        </div>

        {tier === 'prescription' && (
          <span className="absolute top-3 right-3 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-800">
            بوصفة طبية
          </span>
        )}
        {tier === 'in_store' && (
          <span className="absolute top-3 right-3 rounded-full border border-gray-200 bg-white/95 px-2.5 py-1 text-[10px] font-bold text-gray-700">
            بوصفة طبية · من الصيدلية
          </span>
        )}
        {!available && tier !== 'in_store' && (
          <span className="absolute top-3 right-3 rounded-full border border-gray-200 bg-white/95 px-2.5 py-1 text-[10px] font-bold text-gray-500">
            غير متاح
          </span>
        )}
      </div>

      {/* Content Section */}
      <div className="flex flex-col flex-grow">
        <h3 className="font-semibold text-gray-900 text-[15px] mb-1.5 line-clamp-2 leading-snug group-hover:text-primary transition-colors">
          <HighlightText text={product.name} highlight={searchQuery} />
        </h3>

        <div className="flex items-center gap-2 mb-3">
          {product.category && (
            <span className="text-[11px] font-medium text-gray-500 bg-gray-100/80 px-2 py-0.5 rounded-md">
              {categoryLabel(product.category)}
            </span>
          )}
          {product.dosage && (
            <span className="text-[11px] font-medium text-gray-400">{product.dosage}</span>
          )}
        </div>

        <div className="mt-auto space-y-4 pt-4 border-t border-gray-50">
          <div className="flex flex-col gap-1">
            <div className="flex items-end justify-between">
              {counterOnly ? (
                <p className="text-[13px] font-bold text-gray-600 leading-tight">
                  السعر داخل الصيدلية
                </p>
              ) : (
                <p className="text-xl font-bold tracking-tight text-gray-900 leading-none">
                  {formatPrice(product.price_box || 0)}
                </p>
              )}
            </div>

            {!counterOnly && product.strips_per_box > 1 && (
              <p className="text-[11px] text-gray-500 mt-1">
                سعر الشريط:{' '}
                <span className="font-medium text-gray-800">
                  {formatPrice(product.price_strip)}
                </span>
                <span className="text-gray-400"> ({product.strips_per_box} شرائط في العلبة)</span>
              </p>
            )}

            {stockKnown && product.stock > 0 ? (
              <p className="text-[11px] text-gray-400 mt-1">
                المخزون المتوفر:{' '}
                <span className="font-medium text-gray-700">{product.stock} علبة</span>
              </p>
            ) : (
              !isOutOfStock && (
                <p className="text-[11px] text-gray-500 mt-1">
                  متوفر <span className="text-gray-400">(الكمية في الصيدلية)</span>
                </p>
              )
            )}
          </div>

          {tier === 'in_store' && (
            <p className="w-full rounded-xl border border-gray-100 bg-gray-50 py-2.5 text-center text-[12px] font-semibold text-gray-600">
              يُصرف من الصيدلية بوصفة طبية
            </p>
          )}
          {tier === 'prescription' && (
            <p className="w-full rounded-xl border border-amber-100 bg-amber-50/70 py-2 text-center text-[11px] font-semibold leading-relaxed text-amber-900">
              يحتاج وصفة · ارفع صورتها مع الطلب
            </p>
          )}

          {onAddToCart && orderable && (
            <Button
              onClick={() => onAddToCart(product)}
              disabled={isOutOfStock}
              className={`w-full py-2.5 rounded-xl text-[13px] font-semibold transition-all shadow-sm ${
                isOutOfStock
                  ? 'bg-gray-100 text-gray-400 shadow-none cursor-not-allowed hidden'
                  : 'bg-black text-white hover:bg-gray-800 hover:shadow-md'
              }`}
            >
              أضف للسلة
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
