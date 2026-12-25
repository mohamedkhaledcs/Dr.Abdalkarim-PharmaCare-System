import { setBarcode } from '@/server/controllers/productController'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  return setBarcode(request as any)
}
