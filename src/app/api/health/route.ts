import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export const dynamic = 'force-dynamic'

export async function GET() {
  const { count, error } = await supabaseAdmin
    .from('products')
    .select('id', { count: 'exact', head: true })

  if (error) {
    return NextResponse.json(
      { status: 'error', database: 'supabase', message: error.message },
      { status: 500 }
    )
  }

  return NextResponse.json({
    status: 'ok',
    database: 'supabase',
    totalProducts: count ?? 0,
  })
}
