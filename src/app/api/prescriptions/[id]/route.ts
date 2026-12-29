import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { staffMiddleware } from '@/server/middlewares/auth'

export const dynamic = 'force-dynamic'

const STATUSES = ['pending', 'approved', 'rejected'] as const

// The pharmacist reads the photo and decides. An order that carries a
// prescription is not delivered before this says approved.
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await staffMiddleware(request)
  if (auth instanceof NextResponse) return auth

  try {
    const body = await request.json().catch(() => ({}))
    const status = String(body.status ?? '')
    if (!STATUSES.includes(status as (typeof STATUSES)[number])) {
      return NextResponse.json({ error: 'حالة غير معروفة' }, { status: 400 })
    }

    const { data, error } = await supabaseAdmin
      .from('prescription_requests')
      .update({ status })
      .eq('id', params.id)
      .select('id,status,phone')
      .maybeSingle()

    if (error) {
      console.error('[Prescriptions] status update failed:', error.message)
      return NextResponse.json({ error: 'تعذر تحديث حالة الوصفة' }, { status: 500 })
    }
    if (!data) {
      return NextResponse.json({ error: 'الوصفة غير موجودة' }, { status: 404 })
    }

    return NextResponse.json({ ok: true, id: data.id, status: data.status })
  } catch (error) {
    console.error('[Prescriptions] PATCH error', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
