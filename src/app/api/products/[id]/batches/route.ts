import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { staffMiddleware } from '@/server/middlewares/auth'

export const dynamic = 'force-dynamic'

// Every batch a product arrived in, with its own expiry. The pharmacy adds one
// when a delivery comes in, and the batch quantity moves the product's stock.
export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await staffMiddleware(request)
  if (auth instanceof NextResponse) return auth

  const { data, error } = await supabaseAdmin
    .from('product_batches')
    .select('*')
    .eq('product_id', params.id)
    .order('expiry_date', { ascending: true, nullsFirst: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data ?? [])
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await staffMiddleware(request)
  if (auth instanceof NextResponse) return auth

  try {
    const body = await request.json()
    const quantity = Number(body.quantity)
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return NextResponse.json({ error: 'الكمية غير صحيحة' }, { status: 400 })
    }
    const expiry = body.expiry_date ? String(body.expiry_date).slice(0, 10) : null

    const { data, error } = await supabaseAdmin
      .from('product_batches')
      .insert({
        product_id: params.id,
        batch_no: body.batch_no ? String(body.batch_no).slice(0, 60) : null,
        expiry_date: expiry,
        quantity,
      })
      .select()
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    // A delivery puts stock on the shelf, and counting starts with the first batch.
    await supabaseAdmin.from('products').update({ stock_tracked: true }).eq('id', params.id)
    const { data: stock } = await supabaseAdmin.rpc('adjust_product_stock', {
      p_id: params.id,
      p_delta: quantity,
    })

    return NextResponse.json({ ...data, stock: stock ?? null }, { status: 201 })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await staffMiddleware(request)
  if (auth instanceof NextResponse) return auth

  const batchId = new URL(request.url).searchParams.get('batchId')
  if (!batchId) return NextResponse.json({ error: 'batchId is required' }, { status: 400 })

  const { data: batch } = await supabaseAdmin
    .from('product_batches')
    .select('id,quantity')
    .eq('id', batchId)
    .eq('product_id', params.id)
    .maybeSingle()

  if (!batch) return NextResponse.json({ error: 'الدفعة غير موجودة' }, { status: 404 })

  const { error } = await supabaseAdmin.from('product_batches').delete().eq('id', batchId)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const { data: stock } = await supabaseAdmin.rpc('adjust_product_stock', {
    p_id: params.id,
    p_delta: -Number(batch.quantity ?? 0),
  })

  return NextResponse.json({ deleted: true, stock: stock ?? null })
}
