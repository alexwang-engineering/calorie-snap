/**
 * A number as people type it: "12.5", "12,5" (decimal comma), "1,250"
 * (thousands) or full-width digits from a Chinese keyboard. Blank gives
 * undefined; anything that isn't a number gives NaN.
 */
export function parseAmount(text: string): number | undefined {
  const s = text.normalize('NFKC').trim()
  if (s === '') return undefined
  if (/^[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/.test(s)) return Number(s.replace(/,/g, ''))
  return /^-?(\d+([.,]\d*)?|[.,]\d+)$/.test(s) ? Number(s.replace(',', '.')) : NaN
}
