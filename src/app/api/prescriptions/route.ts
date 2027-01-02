import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { authMiddleware, staffMiddleware } from '@/server/middlewares/auth'
import { clientKey, rateLimit, tooMany } from '@/server/lib/rateLimit'

export const dynamic = 'force-dynamic'

const BUCKET = 'prescriptions'

// What a file claims to be is a label the browser wrote. These are the first
// bytes of a real image, so a renamed .html or .exe cannot be stored as a
// prescription and served back later.
function sniffImage(bytes: Buffer): 'jpg' | 'png' | 'webp' | 'heic' | null {
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg'
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes.subarray(1, 4).toString('latin1') === 'PNG') {
    return 'png'
  }
  if (
    bytes.length > 12 &&
    bytes.subarray(0, 4).toString('latin1') === 'RIFF' &&
    bytes.subarray(8, 12).toString('latin1') === 'WEBP'
  ) {
    return 'webp'
  }
  const brand = bytes.length > 12 ? bytes.subarray(8, 12).toString('latin1') : ''
  if (
    bytes.length > 12 &&
    bytes.subarray(4, 8).toString('latin1') === 'ftyp' &&
    ['heic', 'heix', 'hevc', 'heim', 'mif1', 'msf1', 'avif'].indexOf(brand) !== -1
  ) {
    return 'heic'
  }
  return null
}

// A customer sends a photo of their prescription. The pharmacy sees it in the
// dashboard and prepares the order; nothing here is ordered automatically.
export async function POST(request: NextRequest) {
  // Ten photos an hour from one client is generous for a customer and useless
  // for a script filling the bucket.
  const perClient = rateLimit(clientKey(request, 'prescription-upload'), 10, 60 * 60 * 1000)
  if (!perClient.ok) return tooMany(perClient.retryAfter)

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

    // The declared type says image/*; the bytes have to say the same thing.
    const kind = sniffImage(bytes)
    if (!kind) {
      return NextResponse.json({ error: 'الملف ده مش صورة، ارفع صورة الوصفة' }, { status: 400 })
    }

    const contentType = kind === 'jpg' ? 'image/jpeg' : `image/${kind}`
    const path = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${kind}`

    const { error: uploadError } = await supabaseAdmin.storage
      .from(BUCKET)
      .upload(path, bytes, { contentType, upsert: false })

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
