/**
 * Small programs built against the live source, to see how much of the
 * library each one pulls in. test/build/bundle-size.test.ts compares
 * their sizes with the ones recorded in test/build/bundle-sizes.json;
 * `npm run size` shows them and `npm run size:update` records them.
 *
 * The sizes are not promised to anyone. They are here so that growth
 * is seen, in the commit that causes it.
 */
import { build } from 'esbuild'
import { gzipSync } from 'node:zlib'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

export const RECORD = resolve(ROOT, 'test/build/bundle-sizes.json')

/** A change larger than this share of the recorded size has to be recorded. */
export const TOLERANCE = 0.02

/** What each program imports: file under src/ → the names, or `*` for everything. */
export const BUNDLES: Record<string, Record<string, string>> = {
  point: { 'index.ts': 'point' },
  geometry: { 'index.ts': 'point, circle, intersectLineCircle' },
  picture: { 'index.ts': 'picture, point' },
  'picture with allShapes': { 'index.ts': 'picture', 'shapes.ts': 'allShapes' },
  decoration: { 'index.ts': 'line', 'decorations.ts': 'snakePath' },
  'everything in jikz': { 'index.ts': '*' },
}

export interface Size {
  minified: number
  gzip: number
}

export async function bundle(imports: Record<string, string>): Promise<{ code: string } & Size> {
  const entries = Object.entries(imports)
  const lines = entries.map(([file, names], i) =>
    names === '*' ? `import * as m${i} from './src/${file}'` : `import { ${names} } from './src/${file}'`
  )
  const used = entries.map(([, names], i) => (names === '*' ? `m${i}` : names))
  const result = await build({
    stdin: { contents: `${lines.join('\n')}\nconsole.log(${used.join(', ')})\n`, resolveDir: ROOT, loader: 'ts' },
    bundle: true,
    minify: true,
    format: 'esm',
    write: false,
    logLevel: 'silent',
  })
  const code = result.outputFiles[0]!.text
  const bytes = Buffer.from(code)
  return { code, minified: bytes.length, gzip: gzipSync(bytes, { level: 9 }).length }
}

export async function measureAll(): Promise<Record<string, Size>> {
  const sizes: Record<string, Size> = {}
  for (const [name, imports] of Object.entries(BUNDLES)) {
    const { minified, gzip } = await bundle(imports)
    sizes[name] = { minified, gzip }
  }
  return sizes
}

/** The relative change from `was` to `now`. */
export function change(was: number, now: number): number {
  return was === 0 ? Infinity : (now - was) / was
}
