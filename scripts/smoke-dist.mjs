#!/usr/bin/env node
/**
 * Smoke test for the BUILT package, runnable on any Node the library
 * supports (engines.node: ^20.19 or >=22.12) — unlike the vitest suite,
 * whose jsdom environment needs Node 22.22+ / 24.15+. CI runs this on
 * the oldest Node of each of the two lines after `npm run build`.
 *
 * Checks: the entries load by the package's own name, through its
 * exports, with `import` and with `require` (the package is ES modules
 * only; those Node lines `require()` them) and agree on their names,
 * render a picture with a named shape and an arrow tip (the
 * lazily-registered built-ins), escape text, share their registries,
 * ship sourcemaps, and have declarations that compile. The UMD file has
 * the same in one global.
 */
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)
const fail = (msg) => { console.error('smoke-dist: FAIL —', msg); process.exit(1) }

const pkg = require(resolve(ROOT, 'package.json'))
// By name, as a user writes it: '.' → '@ozan.e/jikz', './shapes' → '@ozan.e/jikz/shapes'.
const named = (sub) => pkg.name + sub.slice(1)
const load = {
  esm: (sub) => import(named(sub)),
  cjs: async (sub) => require(named(sub)),
}
const entries = Object.keys(pkg.exports).filter((sub) => sub !== './package.json')
for (const sub of entries) {
  const [a, b] = [await load.esm(sub), await load.cjs(sub)].map((m) => Object.keys(m).filter((k) => k !== 'default' && k !== '__esModule').sort())
  if (!a.length) fail(`${sub} exports nothing`)
  if (a.join() !== b.join()) fail(`${sub} has other names with import than with require`)
  if (!existsSync(resolve(ROOT, pkg.exports[sub].types))) fail(`missing ${pkg.exports[sub].types}`)
}

const umd = require(resolve(ROOT, pkg.unpkg))
const rootNames = Object.keys(await load.esm('.'))
const missing = rootNames.filter((k) => !(k in umd))
if (missing.length) fail(`UMD is missing exports: ${missing.slice(0, 5).join(', ')}…`)

const systems = {
  esm: { ...(await load.esm('.')), ...(await load.esm('./shapes')) },
  cjs: { ...(await load.cjs('.')), ...(await load.cjs('./shapes')) },
  umd: { ...umd, ...umd.shapes },
}
for (const [label, lib] of Object.entries(systems)) {
  const { picture, point, allShapes } = lib
  const pic = picture({ shapes: allShapes })
  const svg = pic
    .node('A', { at: point(40, 40), shape: 'star', width: 40, height: 40, text: '<A&B>' })
    .node('B', { at: point(140, 40), shape: 'rectangle', width: 40, height: 30 })
    .edge('A', 'B', { arrowEnd: 'stealth' })
    .toSVG({ width: 200, height: 80 })
  if (!svg.startsWith('<svg')) fail(`${label}: toSVG() did not return an <svg>`)
  if (!svg.includes('<path')) fail(`${label}: no shape path rendered`)
  if (!svg.includes('marker')) fail(`${label}: no arrow marker rendered`)
  if (svg.includes('<A&B>')) fail(`${label}: node text was not escaped`)
  if (!svg.includes('&lt;A&amp;B&gt;')) fail(`${label}: escaped text not found`)
}

// The entries are one library: what one of them registers the others
// know, and a figure is the same class wherever it comes from. With a
// root that is a bundle of its own (the UMD file, once) neither held.
for (const [label, get] of Object.entries(load)) {
  const root = await get('.')
  const { markPath, registerDecoration, hasDecoration } = await get('./decorations')
  root.registerArrowTip('smoke', { d: 'M 0 0 L 4 2 L 0 4 Z' })
  const svg = root.picture()
    .draw(markPath(root.line(root.point(0, 0), root.point(40, 0)), { mark: 'smoke' }))
    .toSVG({ width: 40, height: 10 })
  if (!svg.includes('<path')) fail(`${label}: a tip registered at the root is unknown to ./decorations`)
  registerDecoration('smoke', (path) => path)
  if (!hasDecoration('smoke')) fail(`${label}: a registered decoration is gone`)
  const { tree } = await get('./layout')
  if (!(tree().root('A').build().nodes[0] instanceof root.Node)) fail(`${label}: ./layout has a Node class of its own`)
}
const { thick } = await load.esm('./styles')
if (thick?.strokeWidth !== 2) fail('./styles is missing the presets')

// The declarations compile by themselves, with nothing `@internal` left
// hanging, and a program can be written against them.
const use = resolve(ROOT, 'dist/.smoke.ts')
const program = `
import { picture, point, defineShape, basicShapes, type BuiltNode, type ItemContainer, type LoopDirection, type ShapeSet } from './index'
import { allShapes } from './shapes'
import { circuit } from './ext/circuits/index'
import { spy } from './ext/spy/index'
const side: LoopDirection = 'left'
const r: BuiltNode = circuit.resistor({ rightOf: 'A', distance: 20, style: 'thick' })
function bay<S extends ShapeSet>(pic: ItemContainer<S>) { pic.node('R', r) }
const pic = picture({ shapes: allShapes }).node('A', { at: point(0, 0), shape: 'star', shapeOptions: { points: 7 } }).edge('A', 'A', { loop: side })
pic.scope({}, (s) => bay(s))
bay(pic)
spy(pic, { on: 'A', in: point(90, 0) })
defineShape('dot', basicShapes.circle)
// @ts-expect-error: not a shape of the set
pic.node('B', { shape: 'nothing' })
// @ts-expect-error: internal
pic.include([])
`
// SMOKE_TS: another compiler, as CI gives the oldest one we promise.
const { default: ts } = await import(process.env.SMOKE_TS ?? 'typescript')
const options = { strict: true, noEmit: true, skipLibCheck: false, target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, types: [] }
const host = ts.createCompilerHost(options)
const { readFile, fileExists } = host
host.readFile = (f) => (f === use ? program : readFile(f))
host.fileExists = (f) => f === use || fileExists(f)
const types = entries.map((sub) => resolve(ROOT, pkg.exports[sub].types))
const errors = ts.getPreEmitDiagnostics(ts.createProgram([use, ...types], options, host))
if (errors.length) fail(`the declarations do not compile:\n${ts.formatDiagnostics(errors.slice(0, 10), { getCanonicalFileName: (f) => f, getCurrentDirectory: () => ROOT, getNewLine: () => '\n' })}`)

for (const f of ['dist/index.js.map', 'dist/core/Point.js.map']) {
  if (!existsSync(resolve(ROOT, f))) fail(`missing ${f}`)
}

console.log(`smoke-dist: OK on Node ${process.version} — ${entries.length} entries, import, require and UMD draw the same, maps present, declarations compile with TypeScript ${ts.version}`)
