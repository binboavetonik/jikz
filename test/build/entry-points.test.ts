/**
 * The entries of the package: that the places which spell them out
 * agree, and that a name is found in one of them only.
 */
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { beforeAll, describe, expect, it } from 'vitest'
import { outputOf, PACKAGES, sourceNames, SUBPATHS } from '../../scripts/aliases'
import { isoscelesTriangle, point, Polygon, regularPolygon, Triangle } from '../../src/index'
import * as shapes from '../../src/shapes'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const json = (file: string) => JSON.parse(readFileSync(join(ROOT, file), 'utf8'))

describe('every subpath is declared', () => {
  const pkg = json('package.json')
  const outputs = Object.entries({ '': 'src/index.ts', ...SUBPATHS }).map(([sub, file]) => [sub, outputOf(file)] as const)

  it.each(outputs)('"%s" in package.json exports, as an ES module', (sub, out) => {
    expect(pkg.exports[sub ? `./${sub}` : '.']).toEqual({ types: `./dist/${out}.d.ts`, default: `./dist/${out}.js` })
  })

  it('and no others', () => {
    expect(Object.keys(pkg.exports)).toHaveLength(outputs.length + 1) // and ./package.json
  })

  it('in typesVersions, for resolvers that do not read exports', () => {
    const expected = outputs.filter(([sub]) => sub).map(([sub, out]) => [sub, [`./dist/${out}.d.ts`]])
    expect(pkg.typesVersions['*']).toEqual(Object.fromEntries(expected))
    expect(pkg.main).toBe('./dist/index.js')
  })

  it('in tsconfig paths, by every name the source answers to here', () => {
    const expected = Object.entries(sourceNames()).map(([name, file]) => [name, [`./${file}`]])
    expect(json('tsconfig.json').compilerOptions.paths).toEqual(Object.fromEntries(expected))
  })
})

describe('packages of their own', () => {
  it.each(Object.entries(PACKAGES))('%s: its package.json, one ES module entry, jikz as a peer', (name, file) => {
    const own = json(`${file.replace(/\/src\/index\.ts$/, '')}/package.json`)
    expect(own.name).toBe(name)
    expect(own.type).toBe('module')
    expect(own.exports).toEqual({
      '.': { types: './dist/index.d.ts', default: './dist/index.js' },
      './package.json': './package.json',
    })
    expect(Object.keys(own.peerDependencies)).toEqual(['@ozan.e/jikz'])
    expect(own.dependencies).toBeUndefined()
    expect(own.engines).toEqual(json('package.json').engines)
  })

  it.each(Object.values(PACKAGES))('%s: its declarations are compiled against those of every jikz entry', (file) => {
    const dir = file.replace(/\/src\/index\.ts$/, '')
    const expected = Object.entries({ '': 'src/index.ts', ...SUBPATHS }).map(([sub, f]) => [
      sub ? `@ozan.e/jikz/${sub}` : '@ozan.e/jikz',
      [`../../dist/${outputOf(f)}.d.ts`],
    ])
    expect(json(`${dir}/tsconfig.build.json`).compilerOptions.paths).toEqual(Object.fromEntries(expected))
  })
})

describe('a name has one home', () => {
  const homes = new Map<string, string[]>()
  beforeAll(async () => {
    for (const [sub, file] of Object.entries({ root: 'src/index.ts', ...SUBPATHS })) {
      for (const name of Object.keys(await import(/* @vite-ignore */ join(ROOT, file)))) {
        homes.set(name, [...(homes.get(name) ?? []), sub])
      }
    }
  })

  it('but for two figures that are node shapes too', () => {
    const several = [...homes].filter(([, subs]) => subs.length > 1)
    expect(several).toEqual([
      ['regularPolygon', ['root', 'shapes']],
      ['isoscelesTriangle', ['root', 'shapes']],
    ])
  })

  it('the figures take a place and sizes, the shapes one bag of options', () => {
    const seven = regularPolygon(point(50, 60), 20, 7)
    expect(seven).toBeInstanceOf(Polygon)
    expect(seven.vertices).toHaveLength(7)
    expect(seven.center).toMatchObject({ x: expect.closeTo(50), y: expect.closeTo(60) })
    const figure = isoscelesTriangle(point(50, 100), 100, 60)
    expect(figure).toBeInstanceOf(Triangle)
    expect([figure.A.x, figure.C.y]).toEqual([0, 40])

    expect(shapes.regularPolygon({ sides: 7, width: 40 }).kind).toBe('regular polygon')
    expect(shapes.isoscelesTriangle({ width: 40, height: 40 }).kind).toBe('isosceles triangle')
  })

  it('every shape of the catalogue has its factory in /shapes', () => {
    for (const name of Object.keys(shapes.complexShapes)) {
      const factory = name === 'rectangle callout' ? 'callout' : name.replace(/ (\w)/g, (_, c: string) => c.toUpperCase())
      expect(shapes, name).toHaveProperty(factory)
    }
  })
})
