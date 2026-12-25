// Two full-access roles: the platform owner (stored as super_admin) and the
// developer. They are equal in permission and differ only in name. Admins and
// cashiers cannot create or promote accounts.
export const FULL_ACCESS_ROLES = ['super_admin', 'developer'] as const

export function isFullAccess(role?: string | null): boolean {
  return role === 'super_admin' || role === 'developer'
}

export function isStaff(role?: string | null): boolean {
  return isFullAccess(role) || role === 'admin'
}

export const roleLabels: Record<string, string> = {
  super_admin: 'مالك المنصة',
  developer: 'مطور',
  admin: 'مدير',
  cashier: 'كاشير',
  user: 'عميل',
}

export function roleLabel(role?: string | null): string {
  return (role && roleLabels[role]) || 'عميل'
}
