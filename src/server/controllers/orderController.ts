import { NextRequest, NextResponse } from 'next/server'
import { OrderService } from '../services/orderService'
import { authMiddleware, roleMiddleware } from '../middlewares/auth'
import { invoiceNumbers } from '../services/invoiceNumberService'
import { supabaseAdmin } from '@/lib/supabase'
import { isOrderableOnline } from '@/lib/restrictedMedicines'
import { PUBLIC_PRICE_LIMIT } from '@/lib/publicCatalog'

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
    if (!orderData.phone || String(orderData.phone).replace(/\D/g, '').length !== 11) {
      return NextResponse.json({ error: 'رقم الهاتف غير صحيح' }, { status: 400 })
    }

    // A prescription-only medicine is dispensed at the pharmacy and can never be
    // ordered online, whatever the page in front of the customer allowed.
    const productIds = items.map((item: { product_id?: string }) => String(item.product_id ?? ''))
    const { data: orderedProducts } = await supabaseAdmin
      .from('products')
      .select('id,name,price_box')
      .in('id', productIds.filter(Boolean))

    const uniqueIds = new Set(productIds.filter(Boolean))
    if ((orderedProducts ?? []).length !== uniqueIds.size) {
      return NextResponse.json({ error: 'منتج غير موجود في الكتالوج' }, { status: 400 })
    }

    const blocked = (orderedProducts ?? []).filter((product) => !isOrderableOnline(product))

    // The shop does not ship the specialty drugs it keeps off its pages, so an
    // order that holds one is refused even when the page let it into a cart.
    const notShipped = (orderedProducts ?? []).filter(
      (product) => Number(product.price_box ?? 0) >= PUBLIC_PRICE_LIMIT
    )
    if (notShipped.length > 0) {
      return NextResponse.json(
        {
          error: `يُصرف من داخل الصيدلية: ${notShipped.map((p) => p.name).join('، ')}`,
          pharmacy_only: notShipped.map((p) => p.name),
        },
        { status: 400 }
      )
    }
    if (blocked.length > 0) {
      return NextResponse.json(
        {
          error: `يُصرف بوصفة طبية من الصيدلية: ${blocked.map((p) => p.name).join('، ')}`,
          prescription_only: blocked.map((p) => p.name),
        },
        { status: 400 }
      )
    }

    const newOrder = await orderService.createOrder({ ...orderData, user_id: userId }, items)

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
