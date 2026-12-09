import fs from 'node:fs'
import path from 'node:path'
import { writeFile } from 'atomically'

export type LocalImage = { mime: string; bytes: Uint8Array }
const imageMime = /^image\/(png|jpeg|webp|gif|avif)$/i
const loading = new Map<string, Promise<LocalImage>>()

export async function localImage(file: string, fetchImage: () => Promise<LocalImage>, maxAge = Infinity): Promise<LocalImage> {
  const current = loading.get(file)
  if (current) return current
  const read = async () => {
    let cached: LocalImage | undefined
    try {
      const data = await fs.promises.readFile(file)
      const split = data.indexOf(10)
      const mime = data.toString('ascii', 0, split)
      if (split > 0 && split < 64 && imageMime.test(mime) && data.length > split + 1) {
        cached = { mime, bytes: data.subarray(split + 1) }
        if (maxAge === Infinity || Date.now() - (await fs.promises.stat(file)).mtimeMs < maxAge) return cached
      }
    } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error }
    let image: LocalImage
    try {
      image = await fetchImage()
      if (!imageMime.test(image.mime) || !image.bytes.length) throw Error('image_unavailable')
    } catch (error) { if (cached) return cached; throw error }
    await fs.promises.mkdir(path.dirname(file), { recursive: true, mode: 0o700 })
    await writeFile(file, Buffer.concat([Buffer.from(image.mime + '\n'), image.bytes]), { mode: 0o600 })
    return image
  }
  const promise = read().finally(() => loading.delete(file))
  loading.set(file, promise)
  return promise
}

export async function removeLocalImage(file: string) {
  await loading.get(file)?.catch(() => {})
  await fs.promises.rm(file, { force: true })
}
