import { NextRequest, NextResponse } from 'next/server'
import { ProductService } from '../services/productService'
import { authMiddleware, roleMiddleware, staffMiddleware } from '../middlewares/auth'
import { isTeamRole } from '@/lib/publicCatalog'

const productService = new ProductService()

export async function getProducts(request: NextRequest) {
  try {
    const limitParam = new URL(request.url).searchParams.get('limit')
    const limit = limitParam ? Math.min(Math.max(Number(limitParam) || 0, 1), 5000) : undefined
    // The shop sees only what it sells; the team sees the whole catalog.
    const auth = await authMiddleware(request)
    const includeHidden = !(auth instanceof NextResponse) && isTeamRole(auth.role)
    const products = await productService.getAllProducts(limit, includeHidden)

    if (!products || products.length === 0) {
      console.warn('[ProductController] No products found in database')
    }

    return NextResponse.json(products)
  } catch (error) {
    console.error('[ProductController] Error fetching products:', error)
    return NextResponse.json(
      { error: 'Internal server error', details: String(error) },
      { status: 500 }
    )
  }
}

export async function getCategoryProducts(request: NextRequest) {
  try {
    const params = new URL(request.url).searchParams
    const name = (params.get('name') ?? '').trim()
    if (!name) {
      return NextResponse.json({ products: [], total: 0 })
    }
    const limit = Math.min(Math.max(Number(params.get('limit')) || 24, 1), 48)
    const offset = Math.max(Number(params.get('offset')) || 0, 0)
    const { products, total } = await productService.getProductsByCategoryPaged(name, limit, offset)
    return NextResponse.json({ products, total })
  } catch (error) {
    console.error('[ProductController] Error fetching category products:', error)
    return NextResponse.json(
      { error: 'Internal server error', details: String(error) },
      { status: 500 }
    )
  }
}

// Links a scanned barcode to a product. The catalog arrived without any barcode
// data, so the code is learned the first time a product is scanned at the counter
// and every later scan finds it instantly.
export async function countProducts(_request: NextRequest) {
  try {
    const total = await productService.countProducts()
    return NextResponse.json({ total })
  } catch (error) {
    console.error('[ProductController] Error counting products:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// What the pharmacy is about to run out of: tracked products at or under the
// level it set for them.
export async function getLowStock(request: NextRequest) {
  const auth = await staffMiddleware(request)
  if (auth instanceof NextResponse) return auth

  try {
    const products = await productService.getLowStockProducts(200)
    return NextResponse.json(products)
  } catch (error) {
    console.error('[ProductController] Error fetching low stock:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function setBarcode(request: NextRequest) {
  const auth = await staffMiddleware(request)
  if (auth instanceof NextResponse) return auth

  try {
    const body = await request.json()
    const productId = String(body.productId ?? '')
    const barcode = String(body.barcode ?? '').trim()

    if (!productId) {
      return NextResponse.json({ error: 'productId is required' }, { status: 400 })
    }
    if (!/^[0-9]{6,14}$/.test(barcode)) {
      return NextResponse.json({ error: 'invalid_barcode' }, { status: 400 })
    }

    const taken = await productService.findByBarcode(barcode)
    if (taken) {
      return NextResponse.json(
        { error: 'duplicate', product: { id: taken.id, name: taken.name } },
        { status: 409 }
      )
    }

    const product = await productService.setBarcode(productId, barcode)
    if (!product) {
      return NextResponse.json({ error: 'already_has_barcode' }, { status: 409 })
    }

    return NextResponse.json(product)
  } catch (error) {
    console.error('[ProductController] Error setting barcode:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function getProduct(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    console.log(`[ProductController] GET /api/products/${params.id}`)
    const product = await productService.getProductById(params.id)
    if (!product) {
      console.warn(`[ProductController] Product not found: ${params.id}`)
      return NextResponse.json({ error: 'Product not found' }, { status: 404 })
    }
    return NextResponse.json(product)
  } catch (error) {
    console.error(`[ProductController] Error fetching product ${params.id}:`, error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function createProduct(request: NextRequest) {
  const auth = await roleMiddleware('admin')(request)
  if (auth instanceof NextResponse) return auth

  try {
    console.log('[ProductController] POST /api/products - Creating new product')
    const body = await request.json()
    console.log('[ProductController] Request body:', body)

    const product = await productService.createProduct(body)
    if (!product) {
      console.error('[ProductController] Failed to create product')
      return NextResponse.json({ error: 'Failed to create product' }, { status: 400 })
    }
    return NextResponse.json(product, { status: 201 })
  } catch (error) {
    console.error('[ProductController] Error creating product:', error)
    return NextResponse.json(
      { error: 'Internal server error', details: String(error) },
      { status: 500 }
    )
  }
}

export async function updateProduct(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await roleMiddleware('admin')(request)
  if (auth instanceof NextResponse) return auth

  try {
    console.log(`[ProductController] PUT /api/products/${params.id} - Updating product`)
    const body = await request.json()
    const product = await productService.updateProduct(params.id, body)
    if (!product) {
      console.warn(`[ProductController] Product not found for update: ${params.id}`)
      return NextResponse.json({ error: 'Product not found' }, { status: 404 })
    }
    return NextResponse.json(product)
  } catch (error) {
    console.error(`[ProductController] Error updating product ${params.id}:`, error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function deleteProduct(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await roleMiddleware('admin')(request)
  if (auth instanceof NextResponse) return auth

  try {
    console.log(`[ProductController] DELETE /api/products/${params.id} - Deleting product`)
    const success = await productService.deleteProduct(params.id)
    if (!success) {
      console.warn(`[ProductController] Product not found for deletion: ${params.id}`)
      return NextResponse.json({ error: 'Product not found' }, { status: 404 })
    }
    return NextResponse.json({ message: 'Product deleted successfully' })
  } catch (error) {
    console.error(`[ProductController] Error deleting product ${params.id}:`, error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
