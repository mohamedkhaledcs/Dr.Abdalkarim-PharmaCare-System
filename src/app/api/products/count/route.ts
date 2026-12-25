import { countProducts } from '@/server/controllers/productController'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  return countProducts(request as any)
}
