#!/usr/bin/env node
/**
 * Smoke test for the BUILT @ozan.e/jikz-dataviz, next to the built jikz,
 * as a user installs them: both are packed, unpacked into the
 * node_modules of a scratch folder, and used from there. Runs on every
 * Node the packages support, after `npm run build`.
 *
 * Checks: the package loads with `import` and with `require`, draws a
 * chart into a jikz picture with the jikz the user has (one Picture
 * class, not a copy), and its declarations compile with those of jikz,
 * under `bundler` and `node16` resolution. SMOKE_TS: another compiler,
 * as for scripts/smoke-dist.mjs.
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const fail = (msg) => {
  console.error('smoke-dataviz: FAIL —', msg)
  process.exit(1)
}

const dir = mkdtempSync(join(tmpdir(), 'jikz-dataviz-smoke-'))
try {
  // npm pack, then unpack where npm install would put each package.
  for (const [from, name] of [[ROOT, '@ozan.e/jikz'], [join(ROOT, 'packages/dataviz'), '@ozan.e/jikz-dataviz']]) {
    const out = execFileSync('npm', ['pack', '--silent', '--pack-destination', dir], { cwd: from, encoding: 'utf8' })
    const tarball = join(dir, out.trim().split('\n').pop())
    const into = join(dir, 'node_modules', name)
    mkdirSync(into, { recursive: true })
    execFileSync('tar', ['-xzf', tarball, '-C', into, '--strip-components=1'])
  }
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'smoke', private: true, type: 'module' }))

  const from = (spec) => import(pathToFileURL(createRequire(join(dir, 'x.js')).resolve(spec)).href)
  const jikz = await from('@ozan.e/jikz')
  const dataviz = await from('@ozan.e/jikz-dataviz')
  const required = createRequire(join(dir, 'x.cjs'))('@ozan.e/jikz-dataviz')
  if (Object.keys(required).sort().join() !== Object.keys(dataviz).sort().join()) fail('other names with require than with import')

  const pic = jikz.picture()
  const frame = dataviz.chart(pic, {
    at: jikz.point(40, 200),
    width: 240,
    height: 160,
    series: [{ data: [[1, 4], [2, 9], [3, 15]], label: 'measured', marks: 'o' }],
    legend: true,
  })
  const svg = pic.toSVG({ fit: true })
  if (!svg.startsWith('<svg') || !svg.includes('data-series')) fail('a chart drew no series')
  const hit = frame.hitTest(jikz.point(frame.xScale.map(2), frame.yScale.map(9)))
  if (hit?.x !== 2 || hit.y !== 9) fail('the chart model does not find the point it drew')
  if (!(pic instanceof jikz.Picture)) fail('a second copy of jikz')

  // The declarations, with those of jikz, as a program of the user's.
  const { default: ts } = await import(process.env.SMOKE_TS ?? 'typescript')
  const program = `
import { picture, point, type Picture } from '@ozan.e/jikz'
import { chart, legend, type ChartFrame } from '@ozan.e/jikz-dataviz'
const pic: Picture = picture()
const frame: ChartFrame = chart(pic, { at: point(0, 0), width: 100, height: 80, series: [{ data: [[0, 1], [1, 2]] }] })
legend(pic, { chart: frame, at: point(0, 0), entries: [] })
// @ts-expect-error: not an option of chart()
chart(pic, { nothing: 1 })
`
  for (const [file, kind] of [['use.ts', 'Bundler'], ['use.mts', 'Node16']]) {
    writeFileSync(join(dir, file), program)
    const options = {
      strict: true,
      noEmit: true,
      skipLibCheck: false,
      target: ts.ScriptTarget.ES2020,
      module: ts.ModuleKind[kind === 'Bundler' ? 'ESNext' : 'Node16'],
      moduleResolution: ts.ModuleResolutionKind[kind],
      types: [],
    }
    const errors = ts.getPreEmitDiagnostics(ts.createProgram([join(dir, file)], options))
    if (errors.length) {
      const text = ts.formatDiagnostics(errors.slice(0, 10), { getCanonicalFileName: (f) => f, getCurrentDirectory: () => dir, getNewLine: () => '\n' })
      fail(`the declarations do not compile with ${kind} resolution:\n${text}`)
    }
  }
  const version = JSON.parse(readFileSync(join(ROOT, 'packages/dataviz/package.json'), 'utf8')).version
  console.log(`smoke-dataviz: OK on Node ${process.version} — ${version} with the packed jikz, import and require, one jikz, declarations compile with TypeScript ${ts.version}`)
} finally {
  rmSync(dir, { recursive: true, force: true })
}
