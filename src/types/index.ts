export interface User {
  id: string
  name: string
  email: string
  phone?: string
  password?: string
  role: 'admin' | 'super_admin' | 'developer' | 'cashier' | 'user'
  created_at: string
}

export type SaleMode = 'normal' | 'prescription' | 'schedule'

export interface Product {
  id: string
  name: string
  description?: string
  usage?: string
  dosage?: string
  side_effects?: string
  warnings?: string
  category: string
  price_box: number
  price_strip: number
  strips_per_box: number
  stock: number
  /** false when the source gives no real quantity, so the UI shows availability only */
  stock_known?: boolean
  /** true once the pharmacy has counted this product, so its quantity is real */
  stock_tracked?: boolean
  /** the level under which the product shows as needing a reorder */
  min_stock?: number
  /** what the pharmacy pays per box; empty means the margin is not known yet */
  cost_box?: number | null
  image?: string
  barcode?: string
  /**
   * How the pharmacy dispenses this item. Null means the shop works it out from
   * the category and the active ingredient, which is how the whole catalog was
   * classified before the dashboard could say it per product.
   */
  sale_mode?: SaleMode | null
  /** false when the pharmacy does not have the item at all: it leaves the shop */
  is_active?: boolean
  created_at: string
}

export interface Order {
  id: string
  user_id?: string
  status: 'pending' | 'confirmed' | 'delivered'
  type: 'whatsapp' | 'system'
  payment_method?: 'cod' | 'instapay' | 'card'
  address?: string
  phone?: string
  created_at: string
  invoice_number?: string
  /** the photo of the prescription the pharmacist reviews before this order ships */
  prescription_request_id?: string | null
  /** pending, approved or rejected, read from the prescription the order carries */
  prescription_status?: string | null
  items?: OrderItem[]
}

export interface OrderItem {
  id: string
  order_id: string
  product_id: string
  quantity: number
  type: 'box' | 'strip'
  product?: Product
}

export interface Sale {
  id: string
  total: number
  created_at: string
  invoice_number?: string
  kind?: 'sale' | 'return'
  items?: {
    id?: string
    name?: string
    quantity?: number
    type?: string
    unit_price?: number
    cost?: number
  }[]
  user_id?: string
  user_name?: string
}

export interface Return {
  id: string
  product_id: string
  amount: number
  created_at: string
}

export interface Notification {
  id: string
  user_id: string
  message: string
  read: boolean
  created_at: string
}
