import type { EdgeOptions } from '../node/Edge'

/** How far edges between the same two nodes turn from each other, degrees; less when there are many. */
const STEP = 40
const WIDEST = 120

/** How much looser each further loop on one side of a node is. */
const LOOSER = 0.6

/** TikZ's looseness for a loop. */
const LOOP = 8

/** Options that already say how an edge runs. */
const ROUTED = ['bendAngle', 'out', 'in', 'route', 'routing', 'bendPoints'] as const

/**
 * Options that keep edges off each other where several join the same two
 * nodes, either way round: they bend, two of them each to its own left,
 * as TikZ users write `bend left` by hand. Loops on one side of a node
 * go round each other. An edge that says how it runs is left alone.
 */
export function fan(
  edges: readonly { from: unknown; to: unknown; options: EdgeOptions }[]
): EdgeOptions[] {
  const out = edges.map((e) => e.options)
  const groups = new Map<unknown, Map<unknown, number[]>>()
  edges.forEach(({ from, to, options }, i) => {
    const loop = from === to
    if (ROUTED.some((key) => options[key] !== undefined) || (loop && options.looseness !== undefined)) return
    // Both ways round share a group, loops one for each side.
    const [a, b] = loop ? [from, options.loop ?? 'above'] : groups.get(to)?.has(from) ? [to, from] : [from, to]
    if (!groups.has(a)) groups.set(a, new Map())
    const group = groups.get(a)!
    group.set(b, [...(group.get(b) ?? []), i])
  })
  for (const [a, group] of groups) {
    for (const members of group.values()) {
      const n = members.length
      if (n === 1) continue
      const step = Math.min(STEP, WIDEST / (n - 1))
      members.forEach((i, k) => {
        const { from, to, options } = edges[i]!
        if (from === to) {
          out[i] = { ...options, looseness: LOOP * (1 + k * LOOSER) }
          return
        }
        const bend = ((n - 1) / 2 - k) * step
        if (bend) out[i] = { ...options, bendAngle: from === a ? bend : -bend }
      })
    }
  }
  return out
}
