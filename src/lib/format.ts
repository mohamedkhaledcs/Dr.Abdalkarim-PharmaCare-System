const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩'

export function normalizeDigits(value: string): string {
  return value.replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
}

/**
 * One price format for the whole app: western digits, a non breaking space and the
 * currency marked as right to left, so the unit never flips next to a number.
 */
export function formatPrice(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '-'
  const raw = normalizeDigits(String(value)).replace(/[^\d.]/g, '')
  const amount = Number(raw)
  if (!Number.isFinite(amount)) return '-'
  const text = Number.isInteger(amount) ? String(amount) : amount.toFixed(2)
  return `${text}\u00A0\u200Fج.م`
}

/**
 * One date format for the whole app: western digits, day/month/year and a
 * 12-hour clock with ص or م. ar-EG on its own prints Arabic-Indic digits.
 */
export function formatDateTime(value: string | number | Date | null | undefined): string {
  if (!value) return ''
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const year = date.getFullYear()
  const hours = date.getHours()
  const minutes = String(date.getMinutes()).padStart(2, '0')
  const period = hours < 12 ? 'ص' : 'م'
  const hour12 = hours % 12 === 0 ? 12 : hours % 12
  return `${day}/${month}/${year}، ${hour12}:${minutes} ${period}`
}

export function formatDate(value: string | number | Date | null | undefined): string {
  if (!value) return ''
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  return `${day}/${month}/${date.getFullYear()}`
}

/** Arabic counting for small numbers of items. */
export function itemCountLabel(count: number): string {
  if (count === 1) return 'منتج واحد'
  if (count === 2) return 'منتجان'
  if (count >= 3 && count <= 10) return `${count} منتجات`
  return `${count} منتجاً`
}

/** The time half of formatDateTime, on its own line where space is tight. */
export function formatTime(value: string | number | Date | null | undefined): string {
  if (!value) return ''
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const hours = date.getHours()
  const minutes = String(date.getMinutes()).padStart(2, '0')
  const period = hours < 12 ? 'ص' : 'م'
  const hour12 = hours % 12 === 0 ? 12 : hours % 12
  return `${hour12}:${minutes} ${period}`
}
