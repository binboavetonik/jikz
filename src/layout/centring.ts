/**
 * Centring for layered layouts: a node over the children that are its
 * alone, or under its parents.
 *
 * Both ways of assigning coordinates keep edges short and straight, and
 * a parent is then as well placed above one of its two children as
 * between them. TikZ and Graphviz leave it there.
 */
import { gapBetween, type BKVertex } from './brandesKoepf'

interface Edge {
  from: Vertex
  to: Vertex
  weight: number
}

interface Vertex extends BKVertex {
  inEdges: Edge[]
  outEdges: Edge[]
}

/** Nodes pushed together: where the first one sits, less the room before it. */
interface Run {
  at: number
  count: number
  fixed: boolean
}

/**
 * Moves nodes sideways to the middle of their children, then of their
 * parents, taking what hangs from them along, as far as there is room
 * between the neighbours that have no reason to move. The order on each
 * rank and the gaps stay.
 */
export function centre(ranks: readonly Vertex[][], nodeSep: number): void {
  const overChildren = (v: Vertex) => middle(v.outEdges.map((e) => [e.to, e.weight, e.to.inEdges.length]))
  const upwards = [...ranks].reverse()
  for (const rank of upwards) settle(rank, nodeSep, overChildren)

  const was = new Map(ranks.flat().map((v) => [v, v.secondary]))
  for (const rank of ranks) {
    settle(rank, nodeSep, (v) => {
      const parents = middle(v.inEdges.map((e) => [e.from, e.weight, e.from.outEdges.length]))
      if (parents !== undefined || v.inEdges.length !== 1) return parents
      const parent = v.inEdges[0]!.from
      const moved = parent.secondary - was.get(parent)!
      return moved ? v.secondary + moved : undefined
    })
  }
  // What could not follow has its parent back.
  for (const rank of upwards) settle(rank, nodeSep, overChildren)
}

/**
 * Half-way between the outermost of a node's neighbours on one side, or
 * of its heaviest edges' where they differ. None when it shares one, or
 * when one is a long edge's: that stays straight.
 */
function middle(ends: [v: Vertex, weight: number, degree: number][]): number | undefined {
  if (ends.length === 0) return undefined
  if (ends.some(([v, , degree]) => degree > 1 || (ends.length > 1 && v.kind === 'dummy'))) return undefined
  const heaviest = Math.max(...ends.map(([, weight]) => weight))
  const xs = ends.filter(([, weight]) => weight === heaviest).map(([v]) => v.secondary)
  return (Math.min(...xs) + Math.max(...xs)) / 2
}

/** Puts each node of a rank as near as it can be to where it wants to go. */
function settle(rank: readonly Vertex[], nodeSep: number, goal: (v: Vertex) => number | undefined): void {
  // Less the room the nodes before it need, a place may not come before
  // the last one's. Runs that would are merged, at their mean.
  const room: number[] = []
  const runs: Run[] = []
  rank.forEach((v, i) => {
    const before = rank[i - 1]
    room.push(
      before ? room[i - 1]! + before.secondaryHalf + gapBetween(before, v, nodeSep) + v.secondaryHalf : 0
    )
    const to = v.border ? undefined : goal(v)
    let run: Run = { at: (to ?? v.secondary) - room[i]!, count: 1, fixed: to === undefined }
    for (let last = runs[runs.length - 1]; last && last.at > run.at; last = runs[runs.length - 1]) {
      runs.pop()
      const count = last.count + run.count
      const at = last.fixed ? last.at : run.fixed ? run.at : (last.at * last.count + run.at * run.count) / count
      run = { at, count, fixed: last.fixed || run.fixed }
    }
    runs.push(run)
  })
  let i = 0
  for (const { at, count } of runs) {
    for (let k = 0; k < count; k++, i++) rank[i]!.secondary = at + room[i]!
  }
}
