// Body measurements are stored in cm and kg. These turn them into feet, inches, stone and pounds and back.

const CM_PER_INCH = 2.54
const KG_PER_POUND = 0.45359237
const tenth = (n: number) => Math.round(n * 10) / 10

export function cmToFeet(cm: number): { ft: number; inch: number } {
  const total = Math.round(cm / CM_PER_INCH)
  return { ft: Math.floor(total / 12), inch: total % 12 }
}
export const feetToCm = (ft: number, inch: number) => tenth((ft * 12 + inch) * CM_PER_INCH)

export function kgToStone(kg: number): { st: number; lb: number } {
  const total = Math.round(kg / KG_PER_POUND)
  return { st: Math.floor(total / 14), lb: total % 14 }
}
export const stoneToKg = (st: number, lb: number) => tenth((st * 14 + lb) * KG_PER_POUND)
