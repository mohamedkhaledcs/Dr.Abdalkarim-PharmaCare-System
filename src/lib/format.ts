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
