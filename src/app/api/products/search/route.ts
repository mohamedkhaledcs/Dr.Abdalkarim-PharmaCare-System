import { NextRequest, NextResponse } from 'next/server'
import { ProductService } from '@/server/services/productService'
import { authMiddleware } from '@/server/middlewares/auth'
import { isTeamRole } from '@/lib/publicCatalog'

const productService = new ProductService()

// This route uses dynamic search params
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const q = searchParams.get('q')

    if (!q || q.trim().length === 0) {
      console.log('[SearchAPI] No search query provided')
      return NextResponse.json({ error: 'Search query required' }, { status: 400 })
    }

    // The counter searches the whole catalog, including the drugs the shop keeps
    // off its public pages.
    const auth = await authMiddleware(request)
    const includeHidden = !(auth instanceof NextResponse) && isTeamRole(auth.role)

    console.log(`[SearchAPI] Searching for: ${q}`)
    const results = await productService.searchProducts(q, includeHidden)

    console.log(`[SearchAPI] Found ${results.length} results`)
    return NextResponse.json(results)
  } catch (error) {
    console.error('[SearchAPI] Error searching products:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
