import { readFileSync } from 'node:fs'
import path from 'node:path'

/** Width and height of a PNG in `public`, read from the file itself. */
export function pngSize(publicPath: string) {
  const file = readFileSync(path.join(process.cwd(), 'public', publicPath))
  return { width: file.readUInt32BE(16), height: file.readUInt32BE(20) }
}
