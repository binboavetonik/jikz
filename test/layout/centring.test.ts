/** Parents over their children, long edges straight, nothing on anything. */
import { describe, it, expect } from 'vitest'
import { layered } from '../../src/layout'
import type { LayeredResult } from '../../src/layout'

const MODES = ['gansner', 'brandes-koepf'] as const
const SIZE = { width: 40, height: 20, text: '' }

function random(seed: number): () => number {
  let a = seed
  return () => {
    a = (a * 16807) % 2147483647
    return a / 2147483647
  }
}

function build(n: number, edges: [number, number][], coordinates: (typeof MODES)[number], width = (_: number) => 40): LayeredResult {
  const b = layered({ coordinates, siblingSep: 20 })
  for (let i = 0; i < n; i++) b.node(`n${i}`, { ...SIZE, width: width(i) })
  for (const [p, q] of edges) b.edge(`n${p}`, `n${q}`)
  return b.build()
}

describe.each(MODES)('%s', (mode) => {
  it('centres every parent of a tree over its children', () => {
    const edges: [number, number][] = []
    for (let i = 1; i < 31; i++) edges.push([(i - 1) >> 1, i])
    const r = build(31, edges, mode)
    for (let i = 0; i < 15; i++) {
      const [a, b] = [r.getNode(`n${2 * i + 1}`)!, r.getNode(`n${2 * i + 2}`)!]
      expect(r.getNode(`n${i}`)!.center.x).toBeCloseTo((a.center.x + b.center.x) / 2, 4)
    }
  })

  it('centres the end of a fan-in too', () => {
    const r = build(5, [[0, 1], [0, 2], [0, 3], [1, 4], [2, 4], [3, 4]], mode)
    expect(r.getNode('n0')!.center.x).toBeCloseTo(r.getNode('n2')!.center.x, 4)
    expect(r.getNode('n4')!.center.x).toBeCloseTo(r.getNode('n2')!.center.x, 4)
  })

  it('keeps neighbours a gap apart, also beside nodes joined to nothing', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const rnd = random(seed)
      const n = 24
      const edges: [number, number][] = []
      for (let i = 0; i < 26; i++) {
        const p = Math.floor(rnd() * n)
        const q = Math.floor(rnd() * n)
        if (p < q) edges.push([p, q])
      }
      const r = build(n, edges, mode, (i) => 20 + ((i * 37) % 90))
      for (let l = 0; l < r.levelCount; l++) {
        const level = r.level(l)
        for (let i = 1; i < level.length; i++) {
          const gap = level[i]!.bounds[0] - level[i - 1]!.bounds[2]
          expect(gap, `seed ${seed}, level ${l}`).toBeGreaterThanOrEqual(20 - 1e-4)
        }
      }
    }
  })
})

describe('order', () => {
  it('untangles the last level as well', () => {
    // a, b over d, c: crossed as declared, and only the last level can move.
    const r = layered()
      .node('a', SIZE).node('b', SIZE).node('c', SIZE).node('d', SIZE)
      .edge('a', 'd').edge('b', 'c').edge('a', 'd').edge('b', 'c')
      .build()
    const x = (n: string) => r.getNode(n)!.center.x
    expect(Math.sign(x('a') - x('b'))).toBe(Math.sign(x('d') - x('c')))
  })
})
