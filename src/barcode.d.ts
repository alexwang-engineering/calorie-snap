// The Shape Detection API is not in TypeScript's DOM types yet.
type BarcodeDetectorConstructor = new (options?: { formats?: string[] }) => {
  detect: (source: HTMLImageElement | HTMLVideoElement | ImageBitmap) => Promise<Array<{ rawValue: string }>>
}

interface Window {
  BarcodeDetector?: BarcodeDetectorConstructor
}
