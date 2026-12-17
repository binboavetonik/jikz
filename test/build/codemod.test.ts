/**
 * scripts/codemod-0.11.mjs, run as a user runs it: from a folder with the
 * types of 0.10 installed, here as many of them as the cases need.
 */
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const ROOT = resolve(__dirname, '../..')
const TYPES = `
export declare class Point { x: number; y: number; horAt(p: Point): Point }
export declare function point(x: number, y: number): Point
export declare class Path { arcTo(rx: number, ry: number, rotation: number, largeArc: boolean, sweep: boolean, end: Point): Path }
export declare function path(p: Point): Path
export declare function line(a: Point, b: Point): Path
export declare function bracePath(a: Point, b: Point, amplitude?: number, side?: 'left' | 'right'): Path
export declare function snakePath(p: Path): Path
export declare class Circle { readonly type: 'circle'; pointAt(angle: number): Point; containsPoint(p: Point): boolean; containsPointInside(p: Point): boolean }
export declare function circle(c: Point, r: number): Circle
export declare class Line { pointAt(t: number): Point }
export declare function segment(a: Point, b: Point): Line
export declare function arc(c: Point, r: number, from: number, to: number, clockwise?: boolean): Path
export declare function arcFromRadius(a: Point, b: Point, r: number, largeArc?: boolean, clockwise?: boolean): Path
export interface Label { text: string; offset?: number }
export interface EdgeOptions { out?: number; in?: number; bendAngle?: number; label?: string | Label }
export interface PictureTextOptions { textAnchor?: 'start' | 'middle' | 'end'; dominantBaseline?: 'auto' | 'hanging'; rotate?: number }
export interface PictureOptions { scale?: number; frame?: 'math'; unit?: number }
export interface GradientSpec { type: 'linear' }
export declare const gradient: GradientSpec
export declare class Picture {
  edge(a: string, b: string, o?: EdgeOptions): this
  text(p: Point, text: string, o?: PictureTextOptions): this
}
export declare function picture(o?: PictureOptions): Picture
export declare function defineColor(name: string, value: string): void
`
let dir = ''
const run = (code: string): { code: string; log: string } => {
  writeFileSync(join(dir, 'a.ts'), code)
  const log = execFileSync('node', [join(ROOT, 'scripts/codemod-0.11.mjs'), 'a.ts'], { cwd: dir, encoding: 'utf8' })
  return { code: readFileSync(join(dir, 'a.ts'), 'utf8'), log }
}
/** The rewritten form of statements, without the imports. */
const body = (names: string, code: string) =>
  run(`import { ${names} } from '@ozan.e/jikz'\n//--\n${code}`).code.split('//--\n')[1]

beforeAll(() => {
  dir = realpathSync(mkdtempSync(join(tmpdir(), 'jikz-codemod-')))
  const pkg = join(dir, 'node_modules/@ozan.e/jikz')
  mkdirSync(pkg, { recursive: true })
  symlinkSync(join(ROOT, 'node_modules/typescript'), join(dir, 'node_modules/typescript'))
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}')
  writeFileSync(
    join(pkg, 'package.json'),
    '{"name":"@ozan.e/jikz","version":"0.10.2","types":"index.d.ts","main":"index.js","exports":{".":{"types":"./index.d.ts"},"./dataviz":{"types":"./dataviz.d.ts"}}}'
  )
  writeFileSync(join(pkg, 'index.d.ts'), TYPES)
  writeFileSync(join(pkg, 'dataviz.d.ts'), 'export declare function chart(pic: unknown, options: object): void\n')
})
afterAll(() => rmSync(dir, { recursive: true, force: true }))

describe('codemod-0.11', () => {
  test('imports go to their new homes, and what is not jikz stays as it is', () => {
    const { code } = run(`// first\nimport fs from 'fs'\nimport { picture, snakePath as wave, defineColor } from '@ozan.e/jikz'\n\npicture(); wave; fs; defineColor('a', 'red') // last\n`)
    expect(code).toBe(
      `// first\nimport fs from 'fs'\nimport { picture, registerColor } from '@ozan.e/jikz'\nimport { snakePath as wave } from '@ozan.e/jikz/decorations'\n\npicture(); wave; fs; registerColor('a', 'red') // last\n`
    )
  })

  test('charts come from a package of their own', () => {
    const { code, log } = run(`import { picture } from '@ozan.e/jikz'\nimport { chart } from '@ozan.e/jikz/dataviz'\n\nchart(picture(), {})\n`)
    expect(code).toBe(`import { picture } from '@ozan.e/jikz'\nimport { chart } from '@ozan.e/jikz-dataviz'\n\nchart(picture(), {})\n`)
    expect(log).toContain('npm i @ozan.e/jikz-dataviz')
  })

  test('a member is renamed by the type it is read from', () => {
    expect(body('circle, segment, point, gradient', 'const c = circle(point(0, 0), 5), s = segment(point(0, 0), point(1, 1)), t = { pointAt: (n: number) => n }\nc.pointAt(30); s.pointAt(0.5); t.pointAt(1)\nc.containsPoint(point(5, 0)) && c.containsPointInside(point(0, 0))\nc.type; gradient.type\n')).toBe(
      'const c = circle(point(0, 0), 5), s = segment(point(0, 0), point(1, 1)), t = { pointAt: (n: number) => n }\nc.pointAtAngle(30); s.pointAt(0.5); t.pointAt(1)\nc.passesThrough(point(5, 0)) && c.contains(point(0, 0))\nc.kind; gradient.type\n'
    )
  })

  test('edges: `in` is turned, whatever it is written as; `bend` and formulas', () => {
    expect(body('picture', "const a = 10\npicture().edge('A', 'B', { out: 30, in: 225, label: '\\\\alpha' }).edge('A', 'B', { in: a + 5, bendAngle: -20 })\nconst mine = { in: 45 }\n")).toBe(
      "const a = 10\npicture().edge('A', 'B', { out: 30, in: 45, label: '$\\\\alpha$' }).edge('A', 'B', { in: (a + 5) + 180, bend: -20 })\nconst mine = { in: 45 }\n"
    )
  })

  test('text anchors: both properties into one, in place', () => {
    expect(body('picture, point', "const pic = picture()\npic.text(point(0, 0), 'x', { textAnchor: 'start', dominantBaseline: 'auto', rotate: 3 })\npic.text(point(0, 0), 'x', { rotate: 3, textAnchor: 'middle' })\npic.text(point(0, 0), 'x', {\n  dominantBaseline: 'hanging',\n  rotate: 3,\n})\n")).toBe(
      "const pic = picture()\npic.text(point(0, 0), 'x', { anchor: 'base west', rotate: 3 })\npic.text(point(0, 0), 'x', { rotate: 3 })\npic.text(point(0, 0), 'x', {\n  anchor: 'north',\n  rotate: 3,\n})\n"
    )
  })

  test('arguments by position become options, where the old flags are known for what they did', () => {
    expect(body('path, point, arcFromRadius, bracePath, line', 'const p = point(0, 0), big = true\npath(p).arcTo(6, 3, 0, false, true, p)\npath(p).arcTo(6, 6, 0, big, false, p)\narcFromRadius(p, p, 5)\narcFromRadius(p, p, 5, true, big)\nbracePath(p, p, 20)\nbracePath(p, p, 20, "right")\n')).toBe(
      'const p = point(0, 0), big = true\npath(p).arcTo(p, { xRadius: 6, yRadius: 3 })\npath(p).arcTo(p, { radius: 6, largeArc: big, clockwise: false })\narcFromRadius(p, p, 5, { largeArc: true })\narcFromRadius(p, p, 5, { clockwise: !big })\nbracePath(line(p, p), { amplitude: 20, mirror: true })\nbracePath(line(p, p), { amplitude: 20 })\n'
    )
  })

  test('arc: the old sweep as angles, or a note where they are not known', () => {
    const { code, log } = run("import { arc, point } from '@ozan.e/jikz'\nconst p = point(0, 0), to = 60\narc(p, 5, 0, 90)\narc(p, 5, 300, 60)\narc(p, 5, 0, 270, true)\narc(p, 5, 90, 0, true)\narc(p, 5, 300, to)\narc(p, 5, 0, to, true)\n")
    expect(code.split('\n').slice(2, 8)).toEqual(['arc(p, 5, 0, 90)', 'arc(p, 5, 300, 420)', 'arc(p, 5, 0, -90)', 'arc(p, 5, 90, 0)', 'arc(p, 5, 300, to)', 'arc(p, 5, 0, to, true)'])
    expect(log).toMatch(/look {2}a\.ts:7,8 {2}arc\(\)/)
  })

  test('pictures: what `scale` and a math frame did is said', () => {
    const { code } = run("import { picture } from '@ozan.e/jikz'\npicture({ scale: 2 })\npicture({ frame: 'math' })\npicture({ frame: 'math', unit: 10 })\n")
    expect(code).toBe("import { picture, Transform } from '@ozan.e/jikz'\npicture({ canvas: Transform.scaling(2) })\npicture({ frame: 'math', unit: 1 })\npicture({ frame: 'math', unit: 10 })\n")
  })

  test('a file that needs nothing is left alone, and a second run is refused', () => {
    const code = "import { picture } from '@ozan.e/jikz'\npicture()\n"
    expect(run(code)).toEqual({ code, log: expect.stringContaining('0 files changed') })
    expect(() => run("import { snakePath } from '@ozan.e/jikz/decorations'\nimport { picture } from '@ozan.e/jikz'\n")).toThrow(/has been run here already/)
  })
})
