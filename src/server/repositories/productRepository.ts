import { supabaseAdmin } from '@/lib/supabase'
import { PUBLIC_PRICE_LIMIT } from '@/lib/publicCatalog'
import { Product, SaleMode } from '@/types'

const TABLE = 'products'

type ProductRow = Record<string, unknown>

function mapRow(row: ProductRow): Product {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    description: String(row.description ?? ''),
    usage: String(row.usage ?? ''),
    dosage: String(row.dosage ?? ''),
    side_effects: String(row.side_effects ?? ''),
    warnings: String(row.warnings ?? ''),
    category: String(row.category ?? 'Other'),
    price_box: Number(row.price_box ?? 0),
    price_strip: Number(row.price_strip ?? 0),
    strips_per_box: Number(row.strips_per_box ?? 1),
    stock: Number(row.stock ?? 0),
    // The catalog arrived with no stock at all, so a zero means "never counted".
    // The flag flips the first time the pharmacist counts the product, and from
    // then on the quantity is real and a counter sale moves it.
    stock_known: row.stock_tracked === true,
    stock_tracked: row.stock_tracked === true,
    min_stock: Number(row.min_stock ?? 5),
    cost_box: row.cost_box === null || row.cost_box === undefined ? null : Number(row.cost_box),
    image: String(row.image ?? ''),
    barcode: row.barcode ? String(row.barcode) : undefined,
    sale_mode: (row.sale_mode as SaleMode | null) ?? null,
    is_active: row.is_active !== false,
    created_at: String(row.created_at ?? new Date().toISOString()),
  }
}

export class ProductRepository {
  async findAll(limit?: number, includeHidden = false): Promise<Product[]> {
    // Supabase returns at most 1000 rows per request, so page through the table.
    const pageSize = Math.min(limit ?? 1000, 1000)
    const rows: ProductRow[] = []

    for (let from = 0; ; from += pageSize) {
      let query = supabaseAdmin
        .from(TABLE)
        .select('*')
        .order('created_at', { ascending: false })
        .order('id', { ascending: true })
      if (!includeHidden) {
        query = query.lt('price_box', PUBLIC_PRICE_LIMIT).eq('is_active', true)
      }
      const { data, error } = await query.range(from, from + pageSize - 1)

      if (error) {
        console.error('[ProductRepository] findAll failed:', error.message)
        break
      }
      rows.push(...(data ?? []))
      if (!data || data.length < pageSize) break
      if (limit && rows.length >= limit) break
    }

    return rows.slice(0, limit ?? rows.length).map(mapRow)
  }

  async findById(id: string): Promise<Product | null> {
    const { data, error } = await supabaseAdmin.from(TABLE).select('*').eq('id', id).maybeSingle()
    if (error) {
      console.error('[ProductRepository] findById failed:', error.message)
      return null
    }
    return data ? mapRow(data) : null
  }

  async findByCategory(category: string): Promise<Product[]> {
    const { data, error } = await supabaseAdmin
      .from(TABLE)
      .select('*')
      .ilike('category', category)
      .limit(1000)
    if (error) {
      console.error('[ProductRepository] findByCategory failed:', error.message)
      return []
    }
    return (data ?? []).map(mapRow)
  }

  // Arabic-speaking customers read an Arabic interface, so Arabic names come
  // first inside a category and Latin names follow.
  private static ARABIC_NAME = '^[\u0621-\u064A]'

  private categoryQuery(category: string, arabic: boolean) {
    const base = supabaseAdmin
      .from(TABLE)
      .select('*', { count: 'exact' })
      .ilike('category', category)
      .lt('price_box', PUBLIC_PRICE_LIMIT)
      .eq('is_active', true)
    const pattern = ProductRepository.ARABIC_NAME
    return arabic ? base.filter('name', 'imatch', pattern) : base.not('name', 'imatch', pattern)
  }

  private async countByScript(category: string, arabic: boolean): Promise<number> {
    const { count, error } = await this.categoryQuery(category, arabic).limit(0).order('id')
    if (error) {
      console.error('[ProductRepository] countByScript failed:', error.message)
      return 0
    }
    return count ?? 0
  }

  private async pageByScript(
    category: string,
    arabic: boolean,
    limit: number,
    offset: number
  ): Promise<ProductRow[]> {
    if (limit <= 0) return []
    const { data, error } = await this.categoryQuery(category, arabic)
      .order('name', { ascending: true })
      .order('id', { ascending: true })
      .range(offset, offset + limit - 1)
    if (error) {
      console.error('[ProductRepository] pageByScript failed:', error.message)
      return []
    }
    return data ?? []
  }

  async findByCategoryPaged(
    category: string,
    limit: number,
    offset: number
  ): Promise<{ products: Product[]; total: number }> {
    const arabicCount = await this.countByScript(category, true)
    const latinCount = await this.countByScript(category, false)
    const total = arabicCount + latinCount

    const rows: ProductRow[] = []
    if (offset < arabicCount) {
      const take = Math.min(limit, arabicCount - offset)
      rows.push(...(await this.pageByScript(category, true, take, offset)))
      const rest = limit - rows.length
      if (rest > 0) rows.push(...(await this.pageByScript(category, false, rest, 0)))
    } else {
      rows.push(...(await this.pageByScript(category, false, limit, offset - arabicCount)))
    }

    return { products: rows.map(mapRow), total }
  }

  async create(product: Omit<Product, 'id' | 'created_at'>): Promise<Product | null> {
    const { data, error } = await supabaseAdmin
      .from(TABLE)
      .insert({
        name: product.name,
        description: product.description ?? '',
        usage: product.usage ?? '',
        dosage: product.dosage ?? '',
        side_effects: product.side_effects ?? '',
        warnings: product.warnings ?? '',
        category: product.category || 'Other',
        price_box: product.price_box ?? 0,
        price_strip: product.price_strip ?? 0,
        strips_per_box: product.strips_per_box ?? 1,
        stock: product.stock ?? 0,
        min_stock: product.min_stock ?? 5,
        cost_box: product.cost_box ?? null,
        stock_tracked: product.stock_tracked ?? false,
        sale_mode: product.sale_mode || null,
        is_active: product.is_active ?? true,
        image: product.image ?? '',
      })
      .select()
      .single()

    if (error) {
      console.error('[ProductRepository] create failed:', error.message)
      return null
    }
    return data ? mapRow(data) : null
  }

  async update(id: string, updates: Partial<Product>): Promise<Product | null> {
    const payload: Record<string, unknown> = {}
    const fields: (keyof Product)[] = [
      'name',
      'description',
      'usage',
      'dosage',
      'side_effects',
      'warnings',
      'category',
      'price_box',
      'price_strip',
      'strips_per_box',
      'stock',
      'min_stock',
      'cost_box',
      'sale_mode',
      'is_active',
      'image',
    ]
    for (const field of fields) {
      if (updates[field] !== undefined) payload[field] = updates[field]
    }
    // An empty choice means "let the shop work it out", which is stored as null.
    if (payload.sale_mode === '') payload.sale_mode = null

    // Typing a quantity in the dashboard is the act of counting the product.
    if (updates.stock !== undefined) payload.stock_tracked = true
    if (updates.stock_tracked !== undefined) payload.stock_tracked = updates.stock_tracked

    const { data, error } = await supabaseAdmin
      .from(TABLE)
      .update(payload)
      .eq('id', id)
      .select()
      .maybeSingle()

    if (error) {
      console.error('[ProductRepository] update failed:', error.message)
      return null
    }
    return data ? mapRow(data) : null
  }

  async delete(id: string): Promise<boolean> {
    const { error } = await supabaseAdmin.from(TABLE).delete().eq('id', id)
    if (error) {
      console.error('[ProductRepository] delete failed:', error.message)
      return false
    }
    return true
  }

  async findLowStock(limit = 200): Promise<Product[]> {
    const { data, error } = await supabaseAdmin.rpc('low_stock_products', { p_limit: limit })
    if (error) {
      console.error('[ProductRepository] findLowStock failed:', error.message)
      return []
    }
    return ((data ?? []) as ProductRow[]).map(mapRow)
  }

  async countAll(): Promise<number> {
    const { count, error } = await supabaseAdmin
      .from(TABLE)
      .select('id', { count: 'exact', head: true })
    if (error) {
      console.error('[ProductRepository] countAll failed:', error.message)
      return 0
    }
    return count ?? 0
  }

  async findByBarcode(barcode: string): Promise<Product | null> {
    const { data, error } = await supabaseAdmin
      .from(TABLE)
      .select('*')
      .eq('barcode', barcode)
      .maybeSingle()
    if (error) {
      console.error('[ProductRepository] findByBarcode failed:', error.message)
      return null
    }
    return data ? mapRow(data) : null
  }

  // A barcode is written once. The update only lands on a product that has none,
  // so two counters cannot overwrite each other's work.
  async setBarcodeIfEmpty(productId: string, barcode: string): Promise<Product | null> {
    const { data, error } = await supabaseAdmin
      .from(TABLE)
      .update({ barcode })
      .eq('id', productId)
      .or('barcode.is.null,barcode.eq.')
      .select('*')
      .maybeSingle()
    if (error) {
      console.error('[ProductRepository] setBarcodeIfEmpty failed:', error.message)
      return null
    }
    return data ? mapRow(data) : null
  }

  async search(query: string, includeHidden = false): Promise<Product[]> {
    const term = query.trim()
    if (!term) return this.findAll(undefined, includeHidden)
    let request = supabaseAdmin
      .from(TABLE)
      .select('*')
      .or(
        `name.ilike.%${term}%,description.ilike.%${term}%,category.ilike.%${term}%,barcode.eq.${term}`
      )
    if (!includeHidden) {
      request = request.lt('price_box', PUBLIC_PRICE_LIMIT).eq('is_active', true)
    }
    const { data, error } = await request.limit(500)

    if (error) {
      console.error('[ProductRepository] search failed:', error.message)
      return []
    }
    return (data ?? []).map(mapRow)
  }
}

export const productRepository = new ProductRepository()
