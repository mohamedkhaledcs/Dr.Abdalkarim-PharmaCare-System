import { NextRequest, NextResponse } from 'next/server'
import { OrderService } from '../services/orderService'
import { authMiddleware, roleMiddleware } from '../middlewares/auth'
import { invoiceNumbers } from '../services/invoiceNumberService'
import { supabaseAdmin } from '@/lib/supabase'
import { orderingTier } from '@/lib/orderingTiers'

const orderService = new OrderService()

export async function createOrder(request: NextRequest) {
  // A customer can order without an account: the order is then stored with no
  // user, and the name, phone and address they typed are what the pharmacist uses.
  const auth = await authMiddleware(request)
  const userId = auth instanceof NextResponse ? null : auth.id

  try {
    console.log('[OrderController] POST /api/orders - Creating new order')
    const body = await request.json()
    console.log('[OrderController] Order data:', body)

    const orderData = {
      ...(body.order || { type: 'system' }),
      payment_method: body.payment_method ?? body.order?.payment_method,
      phone: body.phone ?? body.order?.phone,
      address: body.address ?? body.order?.address,
    }
    const items = Array.isArray(body.items) ? body.items : []

    if (items.length === 0) {
      return NextResponse.json({ error: 'الطلب فارغ' }, { status: 400 })
    }

    // The page in front of the customer is not trusted with the order itself.
    // Each line has to be a real product, in whole units, at a count a pharmacy
    // could actually hand over, and two lines for the same product are added
    // together instead of stacked. A negative or fractional quantity here would
    // otherwise reach the order, the printed slip and the takings.
    const PAYMENT_METHODS = ['cod', 'instapay', 'card'] as const
    type PaymentMethod = (typeof PAYMENT_METHODS)[number]
    const MAX_PER_LINE = 99

    const paymentMethod: PaymentMethod = PAYMENT_METHODS.some(
      (method) => method === orderData.payment_method
    )
      ? (orderData.payment_method as PaymentMethod)
      : 'cod'

    const merged = new Map<
      string,
      { product_id: string; quantity: number; type: 'box' | 'strip' }
    >()

    for (const raw of items as Record<string, unknown>[]) {
      const productId = String(raw?.product_id ?? '').trim()
      const quantity = Number(raw?.quantity)
      const type = raw?.type === 'strip' ? 'strip' : 'box'

      if (!productId) {
        return NextResponse.json({ error: 'منتج غير معروف في الطلب' }, { status: 400 })
      }
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_PER_LINE) {
        return NextResponse.json(
          { error: `الكمية لازم تكون رقم صحيح من 1 لـ ${MAX_PER_LINE}` },
          { status: 400 }
        )
      }

      const key = `${productId}|${type}`
      const line = merged.get(key)
      if (line) line.quantity = Math.min(MAX_PER_LINE, line.quantity + quantity)
      else merged.set(key, { product_id: productId, quantity, type })
    }

    const cleanedItems = Array.from(merged.values())
    if (!orderData.phone || String(orderData.phone).replace(/\D/g, '').length !== 11) {
      return NextResponse.json({ error: 'رقم الهاتف غير صحيح' }, { status: 400 })
    }

    // Every item is sold one of three ways, and the server decides which, not the
    // page in front of the customer.
    const productIds = cleanedItems.map((item) => item.product_id)
    const { data: orderedProducts } = await supabaseAdmin
      .from('products')
      .select('id,name,description,category,price_box,sale_mode,is_active')
      .in('id', productIds.filter(Boolean))

    const uniqueIds = new Set(productIds.filter(Boolean))
    if ((orderedProducts ?? []).length !== uniqueIds.size) {
      return NextResponse.json({ error: 'منتج غير موجود في الكتالوج' }, { status: 400 })
    }

    // An item the pharmacy has taken off its shelves cannot be ordered, whatever
    // the page in front of the customer still shows.
    const unavailable = (orderedProducts ?? []).filter((product) => product.is_active === false)
    if (unavailable.length > 0) {
      return NextResponse.json(
        {
          error: `غير متوفر حالياً: ${unavailable.map((p) => p.name).join('، ')}`,
          unavailable: unavailable.map((p) => p.name),
        },
        { status: 400 }
      )
    }

    // Nothing that is dispensed at the counter can leave through an online order.
    const inStore = (orderedProducts ?? []).filter(
      (product) => orderingTier(product) === 'in_store'
    )
    if (inStore.length > 0) {
      return NextResponse.json(
        {
          error: `يُصرف من داخل الصيدلية: ${inStore.map((p) => p.name).join('، ')}`,
          in_store_only: inStore.map((p) => p.name),
        },
        { status: 400 }
      )
    }

    // The rest of the prescription medicines can be ordered, but only with a photo
    // of the prescription that the pharmacist approves before it is delivered.
    const withPrescription = (orderedProducts ?? []).filter(
      (product) => orderingTier(product) === 'prescription'
    )
    let prescriptionRequestId: string | null = null

    if (withPrescription.length > 0) {
      const names = withPrescription.map((p) => p.name).join('، ')
      const requested = String(body.prescription_request_id ?? '').trim()

      if (!requested) {
        return NextResponse.json(
          {
            error: `الطلب فيه أصناف تحتاج وصفة، ارفع صورة الوصفة مع الطلب: ${names}`,
            prescription_required: withPrescription.map((p) => p.name),
          },
          { status: 400 }
        )
      }

      const { data: prescription } = await supabaseAdmin
        .from('prescription_requests')
        .select('id,phone,status')
        .eq('id', requested)
        .maybeSingle()

      if (!prescription) {
        return NextResponse.json(
          { error: 'صورة الوصفة غير موجودة، ارفعها مرة أخرى' },
          { status: 400 }
        )
      }

      if (String(prescription.status ?? '') === 'rejected') {
        return NextResponse.json(
          { error: 'الوصفة المرفوعة مرفوضة، ارفع صورة واضحة لوصفة سارية' },
          { status: 400 }
        )
      }

      const orderPhone = String(orderData.phone).replace(/\D/g, '')
      if (String(prescription.phone ?? '').replace(/\D/g, '') !== orderPhone) {
        return NextResponse.json(
          { error: 'رقم الهاتف في الوصفة مختلف عن رقم الطلب، ارفع الوصفة بنفس الرقم' },
          { status: 400 }
        )
      }

      prescriptionRequestId = String(prescription.id)
    }

    const newOrder = await orderService.createOrder(
      {
        ...orderData,
        payment_method: paymentMethod,
        user_id: userId,
        prescription_request_id: prescriptionRequestId,
      },
      cleanedItems
    )

    if (!newOrder) {
      console.error('[OrderController] Failed to create order')
      return NextResponse.json({ error: 'Failed to create order' }, { status: 400 })
    }

    console.log('[OrderController] Order created successfully:', newOrder.id)
    return NextResponse.json(newOrder, { status: 201 })
  } catch (error) {
    console.error('[OrderController] Error creating order:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function getOrder(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await authMiddleware(request)
  if (auth instanceof NextResponse) return auth

  try {
    console.log('[OrderController] GET /api/orders/:id - Getting order:', params.id)
    const order = await orderService.getOrderById(params.id)

    if (!order || order.user_id !== auth.id) {
      console.warn('[OrderController] Order not found or unauthorized:', params.id)
      return NextResponse.json({ error: 'Order not found' }, { status: 404 })
    }

    return NextResponse.json(order)
  } catch (error) {
    console.error('[OrderController] Error getting order:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function getUserOrders(request: NextRequest) {
  const auth = await authMiddleware(request)
  if (auth instanceof NextResponse) return auth

  try {
    const isAdmin =
      auth.role === 'admin' || auth.role === 'super_admin' || auth.role === 'developer'
    console.log(
      '[OrderController] GET /api/orders -',
      isAdmin ? 'Getting ALL orders for admin' : 'Getting user orders: ' + auth.id
    )
    const orders = isAdmin
      ? await orderService.getAllOrders()
      : await orderService.getOrdersByUserId(auth.id)
    const numbers = await invoiceNumbers('orders', orders)
    return NextResponse.json(
      orders.map((order) => ({
        ...order,
        invoice_number: numbers.get(String(order.id)) ?? '',
      }))
    )
  } catch (error) {
    console.error('[OrderController] Error getting user orders:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function updateOrderStatus(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await roleMiddleware('admin')(request)
  if (auth instanceof NextResponse) return auth

  try {
    console.log('[OrderController] PUT /api/orders/:id - Updating order status:', params.id)
    const { status } = await request.json()

    // The dashboard offers three states; anything else is a typo or a probe.
    if (['pending', 'confirmed', 'delivered'].indexOf(String(status)) === -1) {
      return NextResponse.json({ error: 'حالة الطلب غير معروفة' }, { status: 400 })
    }

    const order = await orderService.updateOrderStatus(params.id, status)
    if (!order) {
      console.warn('[OrderController] Order not found for update:', params.id)
      return NextResponse.json({ error: 'Order not found' }, { status: 404 })
    }

    console.log('[OrderController] Order status updated:', params.id, 'status:', status)
    return NextResponse.json(order)
  } catch (error) {
    console.error('[OrderController] Error updating order status:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
