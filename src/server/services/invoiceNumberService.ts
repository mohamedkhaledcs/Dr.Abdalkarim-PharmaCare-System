import { supabaseAdmin } from '@/lib/supabase'
import {
  formatInvoiceNumber,
  invoiceDayBounds,
  invoiceDayKey,
  parseInvoiceNumber,
} from '@/lib/orderNumber'

export type InvoiceTable = 'orders' | 'sales'

export interface InvoiceRow {
  id: string
  created_at: string
}

// A list page only ever shows a handful of days. Anything older than this is
// left without a number rather than turned into a query per order.
const MAX_DAYS_PER_CALL = 10

function otherTable(table: InvoiceTable): InvoiceTable {
  return table === 'orders' ? 'sales' : 'orders'
}

/**
 * Works out the invoice number for rows that already exist.
 *
 * Nothing extra is stored for this: the moment of the invoice gives the date and
 * time half of the number, and its position among that day's invoices gives the
 * counter. Asking the database for one day at a time keeps the work small and
 * keeps the numbers exact.
 */
export async function invoiceNumbers(
  table: InvoiceTable,
  rows: InvoiceRow[]
): Promise<Map<string, string>> {
  const numbers = new Map<string, string>()
  if (rows.length === 0) return numbers

  const byDay = new Map<string, InvoiceRow[]>()
  for (const row of rows) {
    if (!row.created_at) continue
    const key = invoiceDayKey(row.created_at)
    const group = byDay.get(key)
    if (group) group.push(row)
    else byDay.set(key, [row])
  }

  const days = Array.from(byDay.keys()).sort().reverse().slice(0, MAX_DAYS_PER_CALL)

  for (const day of days) {
    const group = byDay.get(day) ?? []
    const bounds = invoiceDayBounds(group[0].created_at)

    // One counter for the pharmacy, not one per table: an order slip and a
    // counter receipt are both invoices, so they draw from the same daily count.
    const dayRows: InvoiceRow[] = []
    for (const source of [table, otherTable(table)]) {
      const { data, error } = await supabaseAdmin
        .from(source)
        .select('id,created_at')
        .gte('created_at', bounds.start.toISOString())
        .lt('created_at', bounds.end.toISOString())

      if (error) {
        console.error(`[InvoiceNumber] could not read ${source} for ${day}:`, error.message)
        continue
      }
      dayRows.push(...((data ?? []) as InvoiceRow[]))
    }

    dayRows.sort((a, b) => {
      const left = new Date(a.created_at).getTime()
      const right = new Date(b.created_at).getTime()
      if (left !== right) return left - right
      return String(a.id) < String(b.id) ? -1 : 1
    })

    const counterOf = new Map<string, number>()
    dayRows.forEach((row, index) => counterOf.set(String(row.id), index + 1))

    for (const row of group) {
      const counter = counterOf.get(String(row.id))
      if (!counter) continue
      numbers.set(String(row.id), formatInvoiceNumber(row.created_at, counter))
    }
  }

  return numbers
}

/** The number for one row, or an empty string when it cannot be worked out. */
export async function invoiceNumber(table: InvoiceTable, row: InvoiceRow): Promise<string> {
  const numbers = await invoiceNumbers(table, [row])
  return numbers.get(String(row.id)) ?? ''
}

/**
 * The order a printed number belongs to, so a number read off the paper opens the
 * same slip the QR does.
 */
export async function findOrderIdByInvoiceNumber(value: string): Promise<string | null> {
  const parsed = parseInvoiceNumber(value)
  if (!parsed) return null

  const bounds = invoiceDayBounds(parsed.at)
  const { data, error } = await supabaseAdmin
    .from('orders')
    .select('id,created_at')
    .gte('created_at', bounds.start.toISOString())
    .lt('created_at', bounds.end.toISOString())

  if (error) {
    console.error('[InvoiceNumber] could not read orders for a lookup:', error.message)
    return null
  }

  const wanted = formatInvoiceNumber(parsed.at, parsed.counter)
  const numbers = await invoiceNumbers('orders', (data ?? []) as InvoiceRow[])
  let found: string | null = null
  numbers.forEach((number, id) => {
    if (!found && number === wanted) found = id
  })
  return found
}
