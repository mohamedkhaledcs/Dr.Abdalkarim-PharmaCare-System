import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { staffMiddleware } from '@/server/middlewares/auth'

export const dynamic = 'force-dynamic'

// What is about to expire, soonest first.
export async function GET(request: NextRequest) {
  const auth = await staffMiddleware(request)
  if (auth instanceof NextResponse) return auth

  const days = Math.min(
    Math.max(Number(new URL(request.url).searchParams.get('days')) || 90, 1),
    730
  )
  const { data, error } = await supabaseAdmin.rpc('expiring_batches', {
    p_days: days,
    p_limit: 200,
  })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data ?? [])
}
