import { describe, expect, it, vi } from 'vitest'
import { createDetector, nativeCanReadRetail, RETAIL_FORMATS } from '../src/services/barcodeScanner'

function nativeCtor(formats?: string[] | Error) {
  const made: unknown[] = []
  const Ctor = vi.fn(function (this: { opts: unknown; detect: () => Promise<[]> }, opts: unknown) {
    this.opts = opts; this.detect = async () => []; made.push(opts)
  }) as unknown as NonNullable<Window['BarcodeDetector']> & { getSupportedFormats?: () => Promise<string[]> }
  if (formats !== undefined) Ctor.getSupportedFormats = async () => { if (formats instanceof Error) throw formats; return formats }
  return { Ctor, made }
}

describe('barcode scanner', () => {
  it('uses the native detector when it reads EAN-13', async () => {
    const { Ctor, made } = nativeCtor(['qr_code', 'ean_13'])
    expect(await nativeCanReadRetail(Ctor)).toBe(true)
    await createDetector(Ctor)
    expect(made).toEqual([{ formats: RETAIL_FORMATS }])
  })

  it('trusts a native detector that cannot list its formats', async () => {
    expect(await nativeCanReadRetail(nativeCtor().Ctor)).toBe(true)
  })

  it('does not use a native detector without retail formats', async () => {
    expect(await nativeCanReadRetail(nativeCtor(['qr_code']).Ctor)).toBe(false)
    expect(await nativeCanReadRetail(nativeCtor(new Error('no')).Ctor)).toBe(false)
    expect(await nativeCanReadRetail(undefined)).toBe(false)
  })
})

describe('ZXing WebAssembly file', () => {
  it('comes from the same zxing-wasm version that barcode-detector runs', async () => {
    // The app serves zxing-wasm's .wasm itself (src/services/barcodeScanner.ts).
    // If Dependabot moves one package without the other, the JavaScript and the
    // .wasm would not match, so keep them in step.
    const { readFileSync } = await import('node:fs')
    const wanted = JSON.parse(readFileSync('node_modules/barcode-detector/package.json', 'utf8')).dependencies['zxing-wasm']
    const installed = JSON.parse(readFileSync('node_modules/zxing-wasm/package.json', 'utf8')).version
    const declared = JSON.parse(readFileSync('package.json', 'utf8')).dependencies['zxing-wasm']
    expect(installed).toBe(wanted)
    expect(declared).toBe(wanted)
  })
})
