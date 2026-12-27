/**
 * The pictures that stand for jikz elsewhere, the first two tiled from
 * the cookbook's thumbnails (`npm run docs:cookbook` writes those):
 *
 *   - docs/public/gallery.png: the top of the README, on GitHub and npm;
 *   - docs/public/og.png: the link preview, 1200 × 630;
 *   - docs/public/quick-start.png: what the README's quick start draws.
 *
 * PNG on an opaque ground, because link previews take no SVG and the
 * drawings' dark strokes would vanish on a dark page.
 *
 * Run: npm run docs:social
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Resvg } from '@resvg/resvg-js'
import { picture, point, basicShapes } from '../src/index'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const IMG_DIR = join(ROOT, 'docs/cookbook/img')
const OUT_DIR = join(ROOT, 'docs/public')

const SHOWN = ['projection-cube', 'neural-network', 'tcp-states', 'circuit-opamp', 'riemann', 'mindmap']

const COLS = 3
const GAP = 16
const PAD = 14

const FONT = { loadSystemFonts: true, defaultFontFamily: 'Helvetica', sansSerifFamily: 'Helvetica' }

/**
 * One drawing as a PNG. Rastered on its own rather than nested as SVG:
 * ids of two drawings cannot meet, and resvg gives an SVG inside an
 * `<image>` no fonts, so its labels would be missing.
 */
function drawing(id: string): string {
  const svg = readFileSync(join(IMG_DIR, `${id}.svg`), 'utf8')
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1000 }, font: FONT }).render().asPng().toString('base64')
}

/** The drawings as white cards in a grid. */
function cards(x: number, y: number, width: number, height: number): string {
  const rows = Math.ceil(SHOWN.length / COLS)
  const w = (width - GAP * (COLS - 1)) / COLS
  const h = (height - GAP * (rows - 1)) / rows
  return SHOWN.map((id, i) => {
    const cx = x + (i % COLS) * (w + GAP)
    const cy = y + Math.floor(i / COLS) * (h + GAP)
    return (
      `<rect x="${cx}" y="${cy}" width="${w}" height="${h}" rx="12" fill="#fff" stroke="#e2e8f0"/>` +
      `<image x="${cx + PAD}" y="${cy + PAD}" width="${w - 2 * PAD}" height="${h - 2 * PAD}" href="data:image/png;base64,${drawing(id)}"/>`
    )
  }).join('')
}

function write(name: string, width: number, height: number, scale: number, body: string): void {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `<rect width="${width}" height="${height}" fill="#f1f5f9"/>${body}</svg>`
  const png = new Resvg(svg, {
    fitTo: { mode: 'width', value: width * scale },
    font: FONT,
  }).render().asPng()
  writeFileSync(join(OUT_DIR, name), png)
  console.log(`docs/public/${name}: ${Math.round(png.length / 1024)} KB`)
}

write('gallery.png', 1200, 600, 2, cards(20, 20, 1160, 560))
write(
  'og.png', 1200, 630, 1,
  `<text x="32" y="76" font-family="Helvetica" font-size="60" font-weight="700" fill="#0f172a">jikz</text>` +
    `<text x="32" y="116" font-family="Helvetica" font-size="26" fill="#475569">Precise diagrams in TypeScript. TikZ’s model, SVG output.</text>` +
    cards(24, 144, 1152, 462),
)

// The README's quick start, word for word: change them together.
const svg = picture({
  shapes: basicShapes,
  every: { node: { fill: '#dbeafe', stroke: '#2563eb' } },
})
  .node('idle', { at: point(60, 60), shape: 'circle', text: 'idle' })
  .node('busy', { rightOf: 'idle', distance: 110, shape: 'circle', text: 'busy' })
  .edge('idle', 'busy', { bend: 25, arrowEnd: 'stealth', label: 'start' })
  .edge('busy', 'idle', { bend: 25, arrowEnd: 'stealth', label: 'done' })
  .toSVG({ fit: true, padding: 12 })

const png = new Resvg(svg, { fitTo: { mode: 'zoom', value: 2 }, background: '#fff', font: FONT }).render().asPng()
writeFileSync(join(OUT_DIR, 'quick-start.png'), png)
console.log(`docs/public/quick-start.png: ${Math.round(png.length / 1024)} KB`)
