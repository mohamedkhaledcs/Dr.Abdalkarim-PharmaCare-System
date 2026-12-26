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
    const clientId = body.client_id ? String(body.client_id).slice(0, 64) : null

    // A till that lost its connection queues the sale and sends it again later,
    // possibly several times. The client id makes the send safe to repeat: the
    // database holds it unique, so a second attempt finds the first sale and
    // returns it instead of ringing the sale twice or moving the stock twice.
    if (clientId) {
      const { data: existing } = await supabaseAdmin
        .from('sales')
        .select('*')
        .eq('client_id', clientId)
        .maybeSingle()
      if (existing) {
        const number = await invoiceNumber('sales', {
          id: String(existing.id),
          created_at: String(existing.created_at),
        })
        return NextResponse.json({
          ...existing,
          invoice_number: number,
          duplicate: true,
          stock: [],
        })
      }
    }

    // An offline sale carries the time it actually happened, so the invoice
    // number and the day's takings stay true to the moment of the sale.
    const soldAt = body.sold_at ? new Date(String(body.sold_at)) : null
    const createdAt =
      soldAt && !Number.isNaN(soldAt.getTime()) && soldAt.getTime() <= Date.now()
        ? soldAt.toISOString()
        : new Date().toISOString()

    // Who rang it, and what each item cost the pharmacy at that moment, so the
    // margin stays true even if a price or a cost changes later.
    const { data: staff } = await supabaseAdmin
      .from('users')
      .select('name')
      .eq('id', auth.id)
      .maybeSingle()

    const lines = Array.isArray(body.items) ? body.items : []
    const ids = lines.map((line: { id?: string; product_id?: string }) =>
      String(line?.id ?? line?.product_id ?? '')
    )
    const { data: products } = ids.filter(Boolean).length
      ? await supabaseAdmin.from('products').select('id,cost_box').in('id', ids.filter(Boolean))
      : { data: [] as { id: string; cost_box: number | null }[] }
    const costOf = new Map((products ?? []).map((row) => [String(row.id), row.cost_box]))

    const items = lines.map((line: Record<string, unknown>) => {
      const id = String(line?.id ?? line?.product_id ?? '')
      const cost = costOf.get(id)
      return { ...line, cost: cost === null || cost === undefined ? null : Number(cost) }
    })

    const { data, error } = await supabaseAdmin
      .from('sales')
      .insert({
        total: Number(body.total) || 0,
        kind,
        items,
        note: body.note ? String(body.note).slice(0, 200) : null,
        user_id: auth.id ?? null,
        user_name: staff?.name ?? null,
        client_id: clientId,
        created_at: createdAt,
      })
      .select()
      .single()

    if (error) {
      // The unique index caught a second send of the same sale at the same moment.
      if (clientId && /duplicate key|unique/i.test(error.message)) {
        const { data: existing } = await supabaseAdmin
          .from('sales')
          .select('*')
          .eq('client_id', clientId)
          .maybeSingle()
        if (existing) {
          const number = await invoiceNumber('sales', {
            id: String(existing.id),
            created_at: String(existing.created_at),
          })
          return NextResponse.json({
            ...existing,
            invoice_number: number,
            duplicate: true,
            stock: [],
          })
        }
      }
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // A sale takes stock off the shelf and a return puts it back. The move happens
    // in one atomic step per product, so two tills selling at once cannot lose a
    // count. Products the pharmacy has never counted are left alone.
    const movement = kind === 'return' ? 1 : -1
    const adjusted: { id: string; stock: number }[] = []
    for (const line of lines) {
      const productId = String(line?.id ?? line?.product_id ?? '')
      const quantity = Number(line?.quantity ?? 0)
      if (!productId || !Number.isFinite(quantity) || quantity <= 0) continue
      const perBox = Math.max(1, Number(line?.strips_per_box ?? 1))
      const delta = line?.type === 'strip' ? (quantity / perBox) * movement : quantity * movement
      const { data: stock, error: adjustError } = await supabaseAdmin.rpc('adjust_product_stock', {
        p_id: productId,
        p_delta: delta,
      })
      if (adjustError) {
        console.error('[Sales] stock not adjusted for', productId, adjustError.message)
        continue
      }
      if (stock !== null && stock !== undefined)
        adjusted.push({ id: productId, stock: Number(stock) })
    }

    // The receipt prints the number the counter gave this sale, so the paper and
    // the record carry the same one.
    const number = await invoiceNumber('sales', {
      id: String(data.id),
      created_at: data.created_at,
    })
    return NextResponse.json({ ...data, invoice_number: number, stock: adjusted }, { status: 201 })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}
