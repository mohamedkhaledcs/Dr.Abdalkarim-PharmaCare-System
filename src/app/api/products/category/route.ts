import { getCategoryProducts } from '@/server/controllers/productController'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  return getCategoryProducts(request as any)
}
