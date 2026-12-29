import { supabaseAdmin } from '@/lib/supabase'
import { Order, OrderItem } from '@/types'

const ORDERS = 'orders'
const ITEMS = 'order_items'

type Row = Record<string, unknown>

function mapOrder(row: Row): Order {
  return {
    id: String(row.id),
    user_id: row.user_id ? String(row.user_id) : undefined,
    status: (row.status as Order['status']) ?? 'pending',
    type: (row.type as Order['type']) ?? 'system',
    payment_method: (row.payment_method as Order['payment_method']) ?? undefined,
    address: row.address ? String(row.address) : undefined,
    phone: row.phone ? String(row.phone) : undefined,
    prescription_request_id: row.prescription_request_id
      ? String(row.prescription_request_id)
      : null,
    created_at: String(row.created_at ?? new Date().toISOString()),
  }
}

function mapItem(row: Row): OrderItem {
  return {
    id: String(row.id),
    order_id: String(row.order_id),
    product_id: String(row.product_id),
    quantity: Number(row.quantity ?? 0),
    type: (row.type as OrderItem['type']) ?? 'box',
  }
}

export class OrderRepository {
  // An order item stores only a product id. The customer and the pharmacist both
  // need to read what was actually bought, so the name and price travel with it.
  private async withProducts(items: OrderItem[]): Promise<OrderItem[]> {
    const ids = Array.from(new Set(items.map((item) => item.product_id).filter(Boolean)))
    if (ids.length === 0) return items

    const { data } = await supabaseAdmin
      .from('products')
      .select('id,name,price_box,price_strip,strips_per_box')
      .in('id', ids)

    const byId = new Map((data ?? []).map((row) => [String(row.id), row]))
    return items.map((item) => {
      const row = byId.get(String(item.product_id))
      return row
        ? {
            ...item,
            product: {
              id: String(row.id),
              name: String(row.name ?? ''),
              price_box: Number(row.price_box ?? 0),
              price_strip: Number(row.price_strip ?? 0),
              strips_per_box: Number(row.strips_per_box ?? 1),
            } as OrderItem['product'],
          }
        : item
    })
  }

  async create(order: Omit<Order, 'id' | 'created_at' | 'items'>): Promise<Order | null> {
    const { data, error } = await supabaseAdmin
      .from(ORDERS)
      .insert({
        user_id: order.user_id ?? null,
        status: order.status ?? 'pending',
        type: order.type ?? 'system',
        payment_method: order.payment_method ?? null,
        phone: order.phone ?? null,
        address: order.address ?? null,
        prescription_request_id: order.prescription_request_id ?? null,
      })
      .select()
      .single()

    if (error) {
      console.error('[OrderRepository] create failed:', error.message)
      return null
    }
    return data ? mapOrder(data) : null
  }

  async findById(id: string): Promise<Order | null> {
    const { data, error } = await supabaseAdmin.from(ORDERS).select('*').eq('id', id).maybeSingle()
    if (error || !data) return null
    const { data: items } = await supabaseAdmin.from(ITEMS).select('*').eq('order_id', id)
    return { ...mapOrder(data), items: await this.withProducts((items ?? []).map(mapItem)) }
  }

  async findByUserId(userId: string): Promise<Order[]> {
    const { data, error } = await supabaseAdmin
      .from(ORDERS)
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
    if (error || !data) return []

    const orders: Order[] = []
    for (const row of data) {
      const { data: items } = await supabaseAdmin.from(ITEMS).select('*').eq('order_id', row.id)
      orders.push({ ...mapOrder(row), items: await this.withProducts((items ?? []).map(mapItem)) })
    }
    return orders
  }

  async findAll(): Promise<Order[]> {
    const { data, error } = await supabaseAdmin
      .from(ORDERS)
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500)
    if (error || !data) return []

    const orders: Order[] = []
    for (const row of data) {
      const { data: items } = await supabaseAdmin.from(ITEMS).select('*').eq('order_id', row.id)
      orders.push({ ...mapOrder(row), items: await this.withProducts((items ?? []).map(mapItem)) })
    }
    return orders
  }

  async updateStatus(id: string, status: Order['status']): Promise<Order | null> {
    const { data, error } = await supabaseAdmin
      .from(ORDERS)
      .update({ status })
      .eq('id', id)
      .select()
      .maybeSingle()
    if (error || !data) return null
    return mapOrder(data)
  }

  async addItem(
    orderId: string,
    item: Omit<OrderItem, 'id' | 'order_id'>
  ): Promise<OrderItem | null> {
    const { data, error } = await supabaseAdmin
      .from(ITEMS)
      .insert({
        order_id: orderId,
        product_id: item.product_id,
        quantity: item.quantity,
        type: item.type ?? 'box',
      })
      .select()
      .single()
    if (error || !data) {
      console.error('[OrderRepository] addItem failed:', error?.message)
      return null
    }
    return mapItem(data)
  }
}
