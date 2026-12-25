import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export const dynamic = 'force-dynamic'

export async function GET() {
  const { data, error } = await supabaseAdmin
    .from('sales')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data ?? [])
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const kind = body.kind === 'return' ? 'return' : 'sale'
    const { data, error } = await supabaseAdmin
      .from('sales')
      .insert({
        total: Number(body.total) || 0,
        kind,
        items: Array.isArray(body.items) ? body.items : null,
        note: body.note ? String(body.note).slice(0, 200) : null,
      })
      .select()
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json(data, { status: 201 })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}
