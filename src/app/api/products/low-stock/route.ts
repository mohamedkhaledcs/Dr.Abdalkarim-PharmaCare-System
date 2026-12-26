import { NextRequest } from 'next/server'
import { getLowStock } from '@/server/controllers/productController'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  return getLowStock(request)
}
