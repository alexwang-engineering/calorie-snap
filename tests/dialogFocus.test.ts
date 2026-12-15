import { describe, expect, it } from 'vitest'
import { radioKeyTarget } from '../src/ui/dialogFocus'

describe('radioKeyTarget', () => {
  it('moves forward and back with wrap-around', () => {
    expect(radioKeyTarget('ArrowRight', 0, 4)).toBe(1)
    expect(radioKeyTarget('ArrowDown', 3, 4)).toBe(0)
    expect(radioKeyTarget('ArrowLeft', 0, 4)).toBe(3)
    expect(radioKeyTarget('ArrowUp', 2, 4)).toBe(1)
  })
  it('jumps to the ends', () => {
    expect(radioKeyTarget('Home', 2, 4)).toBe(0)
    expect(radioKeyTarget('End', 0, 4)).toBe(3)
  })
  it('ignores other keys', () => {
    expect(radioKeyTarget('Tab', 1, 4)).toBeNull()
    expect(radioKeyTarget('Enter', 1, 4)).toBeNull()
  })
})
