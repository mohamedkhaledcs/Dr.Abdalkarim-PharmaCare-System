import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { authMiddleware, staffMiddleware } from '@/server/middlewares/auth'

export const dynamic = 'force-dynamic'

const BUCKET = 'prescriptions'

// A customer sends a photo of their prescription. The pharmacy sees it in the
// dashboard and prepares the order; nothing here is ordered automatically.
export async function POST(request: NextRequest) {
  const auth = await authMiddleware(request)
  const userId = auth instanceof NextResponse ? null : auth.id

  try {
    const form = await request.formData()
    const file = form.get('image')
    const phone = String(form.get('phone') ?? '').replace(/\D/g, '')
    const name = String(form.get('name') ?? '').slice(0, 80)
    const note = String(form.get('note') ?? '').slice(0, 300)

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'أرفق صورة الوصفة' }, { status: 400 })
    }
    if (phone.length !== 11 || !phone.startsWith('01')) {
      return NextResponse.json({ error: 'رقم الهاتف غير صحيح' }, { status: 400 })
    }
    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: 'حجم الصورة أكبر من 5 ميجابايت' }, { status: 400 })
    }
    if (!/^image\/(jpe?g|png|webp|heic)$/i.test(file.type)) {
      return NextResponse.json({ error: 'صيغة الصورة غير مدعومة' }, { status: 400 })
    }

    const bytes = Buffer.from(await file.arrayBuffer())
    const ext = (file.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')
    const path = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${ext}`

    const { error: uploadError } = await supabaseAdmin.storage
      .from(BUCKET)
      .upload(path, bytes, { contentType: file.type, upsert: false })

    if (uploadError) {
      console.error('[Prescriptions] upload failed:', uploadError.message)
      return NextResponse.json({ error: 'تعذر رفع الصورة' }, { status: 500 })
    }

    const { data, error } = await supabaseAdmin
      .from('prescription_requests')
      .insert({ user_id: userId, name: name || null, phone, note: note || null, image_path: path })
      .select('id, created_at')
      .single()

    if (error) {
      console.error('[Prescriptions] insert failed:', error.message)
      return NextResponse.json({ error: 'تعذر حفظ الطلب' }, { status: 500 })
    }

    return NextResponse.json(
      { ok: true, id: data.id, created_at: data.created_at },
      { status: 201 }
    )
  } catch (error) {
    console.error('[Prescriptions] error', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// The pharmacy reads them, each with a short-lived link to the photo.
export async function GET(request: NextRequest) {
  const auth = await staffMiddleware(request)
  if (auth instanceof NextResponse) return auth

  const { data, error } = await supabaseAdmin
    .from('prescription_requests')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const rows = await Promise.all(
    (data ?? []).map(async (row) => {
      const { data: signed } = await supabaseAdmin.storage
        .from(BUCKET)
        .createSignedUrl(String(row.image_path), 3600)
      // A prescription sent from the cart belongs to an order that is waiting on it.
      const { data: order } = await supabaseAdmin
        .from('orders')
        .select('id,status,created_at')
        .eq('prescription_request_id', row.id)
        .maybeSingle()
      return {
        ...row,
        image_url: signed?.signedUrl ?? null,
        order_id: order?.id ?? null,
        order_status: order?.status ?? null,
        order_created_at: order?.created_at ?? null,
      }
    })
  )

  return NextResponse.json(rows)
}
