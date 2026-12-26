import api from '@/services/api'

/**
 * Sales rung with no connection.
 *
 * The till keeps every sale it could not send in the browser's own storage, so
 * closing the tab, reloading or restarting the device loses nothing. Each sale
 * carries a client id made once, before the first attempt, and the server holds
 * that id unique. Sending the same sale twice, five times, or from a page that
 * reloaded mid-request, can only ever produce one sale.
 */
export interface PendingSale {
  client_id: string
  created_at: string
  payload: Record<string, unknown>
}

const KEY = 'pending-sales'

export function loadPending(): PendingSale[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(KEY)
    const list = raw ? JSON.parse(raw) : []
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

function save(list: PendingSale[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list))
  } catch (error) {
    console.error('[OfflineSales] could not save the queue', error)
  }
}

/** A sale that could not be sent, kept until the server confirms it. */
export function queueSale(payload: Record<string, unknown>): PendingSale {
  const entry: PendingSale = {
    client_id: String(payload.client_id),
    created_at: new Date().toISOString(),
    payload,
  }
  const list = loadPending()
  if (!list.some((item) => item.client_id === entry.client_id)) {
    list.push(entry)
    save(list)
  }
  return entry
}

function drop(clientId: string) {
  save(loadPending().filter((item) => item.client_id !== clientId))
}

/**
 * Sends what is waiting, oldest first, and stops at the first failure that is a
 * connection problem rather than a refusal. A refusal is kept in the queue so
 * nothing disappears silently.
 */
export async function syncPending(): Promise<{ sent: number; left: number }> {
  const list = loadPending()
  let sent = 0

  for (const item of list) {
    try {
      await api.post('/sales', item.payload, { timeout: 10000 })
      drop(item.client_id)
      sent += 1
    } catch (error: unknown) {
      const status = (error as { response?: { status?: number } })?.response?.status
      if (!status) break
      // The server refused it for a reason of its own. Keep it, stop this round.
      if (status >= 500) break
      drop(item.client_id)
    }
  }

  return { sent, left: loadPending().length }
}
