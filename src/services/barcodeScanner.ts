/**
 * A barcode detector for the camera scanner.
 *
 * Chrome on Android (and some desktop builds) has a native `BarcodeDetector`.
 * Safari on iPhone and Firefox do not, so there we load a ZXing WebAssembly
 * build of the same API. It is loaded only when someone opens the camera, and
 * the `.wasm` file is served from this app rather than from a CDN.
 */

export const RETAIL_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e']

export interface Detector {
  detect: (source: HTMLVideoElement | HTMLImageElement | ImageBitmap) => Promise<Array<{ rawValue: string }>>
}

type NativeCtor = NonNullable<Window['BarcodeDetector']> & {
  getSupportedFormats?: () => Promise<string[]>
}

/** True when the native detector exists and can read EAN-13 (food packs). */
export async function nativeCanReadRetail(native: NativeCtor | undefined): Promise<boolean> {
  if (!native) return false
  if (!native.getSupportedFormats) return true
  try {
    const formats = await native.getSupportedFormats()
    return formats.includes('ean_13')
  } catch {
    return false
  }
}

let fallback: Promise<Detector> | null = null

async function loadFallback(): Promise<Detector> {
  const [{ BarcodeDetector, prepareZXingModule }, { default: wasmUrl }] = await Promise.all([
    import('barcode-detector/ponyfill'),
    import('zxing-wasm/reader/zxing_reader.wasm?url'),
  ])
  await prepareZXingModule({
    overrides: {
      locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path),
    },
    fireImmediately: true,
  })
  return new BarcodeDetector({ formats: RETAIL_FORMATS as never })
}

export async function createDetector(native: NativeCtor | undefined = window.BarcodeDetector): Promise<Detector> {
  if (native && (await nativeCanReadRetail(native))) return new native({ formats: RETAIL_FORMATS })
  fallback ??= loadFallback().catch(err => { fallback = null; throw err })
  return fallback
}
