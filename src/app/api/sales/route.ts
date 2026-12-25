import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { staffMiddleware } from '@/server/middlewares/auth'
import { invoiceNumber, invoiceNumbers } from '@/server/services/invoiceNumberService'

export const dynamic = 'force-dynamic'

// The counter's takings are the pharmacy's own business, so both reading and
// writing them needs a team login.
export async function GET(request: NextRequest) {
  const auth = await staffMiddleware(request)
  if (auth instanceof NextResponse) return auth

  const { data, error } = await supabaseAdmin
    .from('sales')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const rows = (data ?? []) as { id: string; created_at: string }[]
  const numbers = await invoiceNumbers('sales', rows)
  return NextResponse.json(
    rows.map((row) => ({ ...row, invoice_number: numbers.get(String(row.id)) ?? '' }))
  )
}

export async function POST(request: NextRequest) {
  const auth = await staffMiddleware(request)
  if (auth instanceof NextResponse) return auth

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

    // The receipt prints the number the counter gave this sale, so the paper and
    // the record carry the same one.
    const number = await invoiceNumber('sales', {
      id: String(data.id),
      created_at: data.created_at,
    })
    return NextResponse.json({ ...data, invoice_number: number }, { status: 201 })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}
