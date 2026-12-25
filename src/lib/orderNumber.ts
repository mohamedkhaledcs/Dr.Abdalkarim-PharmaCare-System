/**
 * The invoice number printed on the slip and on the counter receipt.
 *
 * Shape: day month year, hour minute second, then the running count of invoices
 * for that day. 26122026-011642-07 is the seventh invoice of 26/12/2026, taken
 * at 01:16:42. The date and time make it read like a moment rather than a random
 * string, and the counter is what keeps two invoices from the same second apart.
 *
 * The time is the pharmacy's own clock, Africa/Cairo, never the server's: the
 * site runs on machines set to UTC.
 */

const TIME_ZONE = 'Africa/Cairo'

const partsFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

export interface InvoiceStamp {
  day: string
  month: string
  year: string
  hour: string
  minute: string
  second: string
}

/** The invoice's own clock reading, in the pharmacy's timezone. */
export function invoiceStamp(value: string | number | Date): InvoiceStamp {
  const date = value instanceof Date ? value : new Date(value)
  const parts = partsFormatter.formatToParts(date)
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '00'
  return {
    day: pick('day'),
    month: pick('month'),
    year: pick('year'),
    hour: pick('hour'),
    minute: pick('minute'),
    second: pick('second'),
  }
}

/** One key per pharmacy day, so invoices from different days never share a counter. */
export function invoiceDayKey(value: string | number | Date): string {
  const stamp = invoiceStamp(value)
  return `${stamp.year}-${stamp.month}-${stamp.day}`
}

/**
 * The pharmacy's midnight to midnight for the day the given moment falls in,
 * worked out as real instants so the database can be asked for exactly one day.
 */
export function invoiceDayBounds(value: string | number | Date): { start: Date; end: Date } {
  const stamp = invoiceStamp(value)
  const year = Number(stamp.year)
  const month = Number(stamp.month)
  const day = Number(stamp.day)
  return {
    start: cairoWallTimeToInstant(year, month, day, 0, 0, 0),
    end: cairoWallTimeToInstant(year, month, day + 1, 0, 0, 0),
  }
}

/** The invoice number itself. */
export function formatInvoiceNumber(createdAt: string | number | Date, counter: number): string {
  const stamp = invoiceStamp(createdAt)
  const count = Math.max(1, Math.floor(counter) || 1)
  return [
    `${stamp.day}${stamp.month}${stamp.year}`,
    `${stamp.hour}${stamp.minute}${stamp.second}`,
    String(count).padStart(2, '0'),
  ].join('-')
}

/** A number typed back in by hand: spaces and stray dashes are forgiven. */
export function parseInvoiceNumber(value: string): { at: Date; counter: number } | null {
  const clean = String(value).trim().toUpperCase()
  const match = clean.match(/^(\d{2})(\d{2})(\d{4})-(\d{2})(\d{2})(\d{2})-(\d{1,4})$/)
  if (!match) return null
  const [, day, month, year, hour, minute, second, counter] = match
  const numbers = [day, month, year, hour, minute, second].map(Number)
  if (numbers[1] < 1 || numbers[1] > 12 || numbers[0] < 1 || numbers[0] > 31) return null
  if (numbers[3] > 23 || numbers[4] > 59 || numbers[5] > 59) return null
  return {
    at: cairoWallTimeToInstant(
      numbers[2],
      numbers[1],
      numbers[0],
      numbers[3],
      numbers[4],
      numbers[5]
    ),
    counter: Number(counter),
  }
}

/**
 * The instant a given reading on the pharmacy's wall clock happened. The
 * timezone offset moves with daylight saving, so the offset is read back from
 * the formatter and applied until the reading agrees with itself.
 */
function cairoWallTimeToInstant(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number
): Date {
  const wall = Date.UTC(year, month - 1, day, hour, minute, second)
  let instant = wall
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const stamp = invoiceStamp(new Date(instant))
    const asUtc = Date.UTC(
      Number(stamp.year),
      Number(stamp.month) - 1,
      Number(stamp.day),
      Number(stamp.hour),
      Number(stamp.minute),
      Number(stamp.second)
    )
    const drift = wall - asUtc
    if (drift === 0) break
    instant += drift
  }
  return new Date(instant)
}
