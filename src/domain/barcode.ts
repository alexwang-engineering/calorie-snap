/** The digits of a barcode, without the spaces and dashes printed between them. */
export const cleanBarcode = (text: string) => text.normalize('NFKC').replace(/[\s-]/g, '')

/**
 * What is wrong with a typed retail barcode, or null. The last digit of a UPC-A
 * (12), EAN-13 or ITF-14 code is a check digit, so a mistyped digit shows at
 * once. Eight-digit codes may be UPC-E, which is checked differently: let them by.
 */
export function barcodeProblem(code: string): 'length' | 'digit' | null {
  if (!/^(\d{8}|\d{12,14})$/.test(code)) return 'length'
  if (code.length === 8) return null
  const sum = [...code].reverse().reduce((s, d, i) => s + Number(d) * (i % 2 ? 3 : 1), 0)
  return sum % 10 === 0 ? null : 'digit'
}

/** The same product may be written as UPC-A (12 digits) or EAN-13 (a leading 0). */
export const sameBarcode = (a: string, b: string) => a.replace(/^0+/, '') === b.replace(/^0+/, '')
