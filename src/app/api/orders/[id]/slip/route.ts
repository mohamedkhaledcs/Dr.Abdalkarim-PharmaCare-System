import { NextRequest, NextResponse } from 'next/server'
import { OrderService } from '@/server/services/orderService'
import { findOrderIdByInvoiceNumber, invoiceNumber } from '@/server/services/invoiceNumberService'
import { supabaseAdmin } from '@/lib/supabase'

const orderService = new OrderService()

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Public by design: the order id is an unguessable uuid, and the printed slip
// carries a QR that reopens this order for the customer without a login. The
// number printed on the slip opens the same page, for when it is read out loud.
export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const key = decodeURIComponent(params.id)
    const orderId = UUID.test(key) ? key : await findOrderIdByInvoiceNumber(key)
    const order = orderId ? await orderService.getOrderById(orderId) : null
    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 })
    }

    const productIds = (order.items ?? []).map((item) => item.product_id)
    const { data: products } = productIds.length
      ? await supabaseAdmin
          .from('products')
          .select('id,name,price_box,price_strip')
          .in('id', productIds)
      : { data: [] as { id: string; name: string; price_box: number; price_strip: number }[] }

    const byId = new Map((products ?? []).map((product) => [String(product.id), product]))

    const items = (order.items ?? []).map((item) => {
      const product = byId.get(item.product_id)
      const unitPrice =
        item.type === 'strip' ? Number(product?.price_strip ?? 0) : Number(product?.price_box ?? 0)
      return {
        product_name: product?.name ?? 'منتج',
        quantity: item.quantity,
        type: item.type,
        unit_price: unitPrice,
        total: unitPrice * item.quantity,
      }
    })

    return NextResponse.json({
      id: order.id,
      invoice_number: await invoiceNumber('orders', order),
      created_at: order.created_at,
      status: order.status,
      payment_method: order.payment_method,
      phone: order.phone,
      address: order.address,
      items,
      total_amount: items.reduce((sum, item) => sum + item.total, 0),
    })
  } catch (error) {
    console.error('[OrderSlip] error', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
