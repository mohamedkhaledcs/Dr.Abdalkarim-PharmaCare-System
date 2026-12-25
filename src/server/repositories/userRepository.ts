import { supabaseAdmin } from '@/lib/supabase'
import { User } from '@/types'

const TABLE = 'users'

type UserRow = Record<string, unknown>

function mapRow(row: UserRow): User {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    email: String(row.email ?? ''),
    phone: row.phone ? String(row.phone) : undefined,
    role: (row.role as User['role']) ?? 'user',
    created_at: String(row.created_at ?? new Date().toISOString()),
  }
}

export class UserRepository {
  async findAll(): Promise<User[]> {
    const { data, error } = await supabaseAdmin
      .from(TABLE)
      .select('id, name, email, phone, role, created_at')
      .order('created_at', { ascending: false })
      .limit(1000)
    if (error) {
      console.error('[UserRepository] findAll failed:', error.message)
      return []
    }
    return (data ?? []).map(mapRow)
  }

  async findByEmail(email: string): Promise<(User & { password: string }) | null> {
    const { data, error } = await supabaseAdmin
      .from(TABLE)
      .select('*')
      .ilike('email', email)
      .maybeSingle()
    if (error) {
      console.error('[UserRepository] findByEmail failed:', error.message)
      return null
    }
    if (!data) return null
    return { ...mapRow(data), password: String(data.password ?? '') }
  }

  async findById(id: string): Promise<User | null> {
    const { data, error } = await supabaseAdmin.from(TABLE).select('*').eq('id', id).maybeSingle()
    if (error) {
      console.error('[UserRepository] findById failed:', error.message)
      return null
    }
    return data ? mapRow(data) : null
  }

  async create(
    user: Omit<User, 'id' | 'created_at'> & { password: string }
  ): Promise<(User & { password: string }) | null> {
    const { data, error } = await supabaseAdmin
      .from(TABLE)
      .insert({
        name: user.name,
        email: user.email.toLowerCase(),
        phone: user.phone ?? null,
        password: user.password,
        role: user.role ?? 'user',
      })
      .select()
      .single()

    if (error) {
      console.error('[UserRepository] create failed:', error.message)
      return null
    }
    return data ? { ...mapRow(data), password: String(data.password ?? '') } : null
  }

  async update(id: string, updates: Partial<User> & { password?: string }): Promise<User | null> {
    const payload: Record<string, unknown> = {}
    for (const field of ['name', 'email', 'phone', 'role', 'password'] as const) {
      if (updates[field] !== undefined) payload[field] = updates[field]
    }

    const { data, error } = await supabaseAdmin
      .from(TABLE)
      .update(payload)
      .eq('id', id)
      .select()
      .maybeSingle()

    if (error) {
      console.error('[UserRepository] update failed:', error.message)
      return null
    }
    return data ? mapRow(data) : null
  }

  async delete(id: string): Promise<boolean> {
    const { error } = await supabaseAdmin.from(TABLE).delete().eq('id', id)
    if (error) {
      console.error('[UserRepository] delete failed:', error.message)
      return false
    }
    return true
  }

  async findByRole(
    role: 'admin' | 'super_admin' | 'developer' | 'cashier' | 'user'
  ): Promise<User[]> {
    const { data, error } = await supabaseAdmin.from(TABLE).select('*').eq('role', role)
    if (error) return []
    return (data ?? []).map(mapRow)
  }
}
