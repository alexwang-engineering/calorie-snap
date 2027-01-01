/** Longest side sent to the AI server: enough to recognise food, small enough to send from a phone. */
const MAX_SIDE = 1568

const readBase64 = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve((reader.result as string).split(',')[1])
  reader.onerror = reject
  reader.readAsDataURL(blob)
})

/**
 * A photo ready to send: made smaller, and turned into JPEG, which also covers
 * iPhone HEIC photos the AI cannot read. The server takes 10 MB at most, less
 * than a 48-megapixel photo. A picture the browser cannot open goes as it is.
 */
export async function preparePhoto(file: Blob): Promise<{ imageBase64: string; mediaType: string }> {
  const picture = await createImageBitmap(file).catch(() => null)
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (picture && context) {
    const scale = Math.min(1, MAX_SIDE / Math.max(picture.width, picture.height))
    canvas.width = Math.round(picture.width * scale)
    canvas.height = Math.round(picture.height * scale)
    context.fillStyle = '#fff' // JPEG has no transparency
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(picture, 0, 0, canvas.width, canvas.height)
    picture.close()
    const small = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/jpeg', 0.85))
    if (small) return { imageBase64: await readBase64(small), mediaType: 'image/jpeg' }
  }
  return { imageBase64: await readBase64(file), mediaType: file.type || 'image/jpeg' }
}
