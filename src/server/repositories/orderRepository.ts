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
    return { ...mapOrder(data), items: (items ?? []).map(mapItem) }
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
      orders.push({ ...mapOrder(row), items: (items ?? []).map(mapItem) })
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
      orders.push({ ...mapOrder(row), items: (items ?? []).map(mapItem) })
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
