import { NextRequest, NextResponse } from 'next/server'
import { AuthService } from '../services/authService'

const authService = new AuthService()

export async function authMiddleware(request: NextRequest) {
  const token = request.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const payload = await authService.verifyToken(token)
  if (!payload) {
    return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
  }

  return payload
}

export function roleMiddleware(requiredRole: string) {
  return async (request: NextRequest) => {
    const payload = await authMiddleware(request)
    if (payload instanceof NextResponse) return payload

    const privileged = payload.role === 'super_admin' || payload.role === 'developer'
    if (payload.role !== requiredRole && payload.role !== 'admin' && !privileged) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    return payload
  }
}

// Account management (creating, promoting, deleting staff) belongs to the two
// full-access roles only: the platform owner and the developer.
export async function fullAccessMiddleware(request: NextRequest) {
  const payload = await authMiddleware(request)
  if (payload instanceof NextResponse) return payload

  if (payload.role !== 'super_admin' && payload.role !== 'developer') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  return payload
}

// Any signed-in member of the pharmacy team: the two full-access roles, admins
// and cashiers. Used for counter work such as linking a barcode to a product.
export async function staffMiddleware(request: NextRequest) {
  const payload = await authMiddleware(request)
  if (payload instanceof NextResponse) return payload

  const role = payload.role
  if (role !== 'super_admin' && role !== 'developer' && role !== 'admin' && role !== 'cashier') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  return payload
}
