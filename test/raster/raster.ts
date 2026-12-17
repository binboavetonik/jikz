/**
 * Pictures as pixels: resvg renders a picture's SVG with fonts from the
 * repository only (KaTeX's), so that the same SVG gives the same pixels
 * on every machine; and a reference PNG is compared pixel by pixel.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inflateSync } from 'node:zlib'
import { Resvg } from '@resvg/resvg-js'

const katex = dirname(createRequire(import.meta.url).resolve('katex/package.json'))
const FONTS = ['KaTeX_SansSerif-Regular.ttf', 'KaTeX_Main-Regular.ttf', 'KaTeX_Main-Italic.ttf'].map((f) =>
  join(katex, 'dist', 'fonts', f)
)
export const IMAGES = join(dirname(fileURLToPath(import.meta.url)), 'images')

/** An RGBA image, row by row. */
export interface Image {
  width: number
  height: number
  pixels: Uint8Array
}

/** Render `svg` at `scale` px per px, on white. */
export function raster(svg: string, scale = 3): Image & { png: Buffer } {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'zoom', value: scale },
    background: 'white',
    font: {
      loadSystemFonts: false,
      fontFiles: FONTS,
      defaultFontFamily: 'KaTeX_SansSerif',
      sansSerifFamily: 'KaTeX_SansSerif',
      serifFamily: 'KaTeX_Main',
    },
  })
  const img = resvg.render()
  return { width: img.width, height: img.height, pixels: new Uint8Array(img.pixels), png: img.asPng() }
}

/** How dark a pixel is, 0 (white) to 255 (black). */
export function ink(img: Image, x: number, y: number): number {
  const [px, py] = [Math.round(x), Math.round(y)]
  if (px < 0 || py < 0 || px >= img.width || py >= img.height) return 0
  const i = (py * img.width + px) * 4
  return 255 - (img.pixels[i]! + img.pixels[i + 1]! + img.pixels[i + 2]!) / 3
}

/** Decode a PNG as resvg writes one: 8-bit RGBA, not interlaced. */
export function decodePng(buf: Buffer): Image {
  let at = 8
  let width = 0
  let height = 0
  const data: Buffer[] = []
  while (at < buf.length) {
    const length = buf.readUInt32BE(at)
    const type = buf.toString('latin1', at + 4, at + 8)
    const body = buf.subarray(at + 8, at + 8 + length)
    if (type === 'IHDR') {
      width = body.readUInt32BE(0)
      height = body.readUInt32BE(4)
      if (body[8] !== 8 || body[9] !== 6 || body[12] !== 0) throw new Error('decodePng: only 8-bit RGBA, not interlaced')
    } else if (type === 'IDAT') data.push(body)
    at += 12 + length
  }
  const raw = inflateSync(Buffer.concat(data))
  const stride = width * 4
  const pixels = new Uint8Array(height * stride)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]!
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1))
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? pixels[y * stride + x - 4]! : 0
      const b = y > 0 ? pixels[(y - 1) * stride + x]! : 0
      const c = x >= 4 && y > 0 ? pixels[(y - 1) * stride + x - 4]! : 0
      const p = a + b - c
      const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)]
      const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      const add = [0, a, b, (a + b) >> 1, paeth][filter]!
      pixels[y * stride + x] = (line[x]! + add) & 0xff
    }
  }
  return { width, height, pixels }
}

/** Pixels whose colour differs by more than `threshold` in some channel. */
export function differing(a: Image, b: Image, threshold = 32): number {
  if (a.width !== b.width || a.height !== b.height) return Infinity
  let n = 0
  for (let i = 0; i < a.pixels.length; i += 4) {
    for (let k = 0; k < 3; k++) {
      if (Math.abs(a.pixels[i + k]! - b.pixels[i + k]!) > threshold) {
        n++
        break
      }
    }
  }
  return n
}

/**
 * Compare a rendering with its reference image, `images/<name>.png`. With
 * no reference, or with `RASTER_UPDATE=1`, the rendering becomes it. On
 * a difference the rendering is left as `<name>.actual.png` to look at.
 */
export function matchReference(name: string, actual: ReturnType<typeof raster>): { differing: number; of: number; message: string } {
  mkdirSync(IMAGES, { recursive: true })
  const file = join(IMAGES, `${name}.png`)
  const of = actual.width * actual.height
  if (!existsSync(file) || process.env.RASTER_UPDATE === '1') {
    writeFileSync(file, actual.png)
    return { differing: 0, of, message: `wrote ${file}` }
  }
  const reference = decodePng(readFileSync(file))
  const n = differing(actual, reference)
  if (n > 0) writeFileSync(join(IMAGES, `${name}.actual.png`), actual.png)
  const size = `${actual.width}×${actual.height}, reference ${reference.width}×${reference.height}`
  return { differing: n, of, message: `${name}: ${n} of ${of} pixels differ (${size}); see ${name}.actual.png, and if it is right, RASTER_UPDATE=1` }
}
