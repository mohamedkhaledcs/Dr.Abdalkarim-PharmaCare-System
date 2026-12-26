/**
 * The line between what the shop shows and what only the counter sells.
 *
 * The catalog was imported whole, including hospital-only drugs: oncology
 * biologics, gene therapy, thousand-pound injectables. A customer browsing a
 * pharmacy site should see medicines they can actually buy, not a hospital store
 * room, so anything at or above this price stays out of the public lists and
 * search. It is not hidden from the team: the dashboard still lists it and the
 * cashier can still sell it and print it.
 */
export const PUBLIC_PRICE_LIMIT = 10000

export function isPublicProduct(
  product: { price_box?: number | null } | null | undefined
): boolean {
  return Number(product?.price_box ?? 0) < PUBLIC_PRICE_LIMIT
}

/** Roles that work at the counter or in the back office, and so see everything. */
export function isTeamRole(role?: string | null): boolean {
  return role === 'super_admin' || role === 'developer' || role === 'admin' || role === 'cashier'
}
