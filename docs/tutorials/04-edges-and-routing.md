# Tutorial 4: Edges & routing

In which we connect named nodes and never compute a boundary point
again — then bend, steer, and loop the connections.

## The magic sentence

```ts
const pic = picture({ shapes: basicShapes })
pic.node('A', { at: point(70, 75),  shape: 'circle',    width: 60,  height: 60, text: 'A' })
pic.node('B', { at: point(330, 75), shape: 'rectangle', width: 120, height: 60, text: 'B' })

pic.edge('A', 'B', { arrowEnd: 'stealth', label: 'connects' })
```

A **bare node name** as an endpoint resolves to the boundary point
facing the other endpoint — TikZ's `\draw (A) -- (B)` behavior. No
padding math, no intersection code; resize or move a node and the edge
re-clips.

## Pinning an anchor

Swap the bare name for a string spec when you want a specific port:

```ts
pic.edge('B.east', 'D.north', { arrowEnd: 'stealth', label: 'ok' })
```

`'A.north'`, `'A.ne'`, `'A.270'` — the anchor spec system from
Tutorial 3 applies verbatim.

## Curving: bend, out/in, loops

```ts
pic.edge('A', 'B', { bendAngle: 35, label: 'bend left' })  // TikZ bend left=35
pic.edge('B', 'C', { out: 315, in: 225 })                  // leaves up-right, comes in from up-left
pic.edge('C', 'C', { loop: 'above' })                      // TikZ to[loop above]
pic.edge('D', 'D')                                         // self-edge → loop above
```

- `bendAngle` — positive bends **left of travel** (screen-independent,
  so it means the same as in TikZ).
- `out`/`in` — absolute angles in
  [screen convention](../concepts/coordinate-system.md) (270 = north).
- `looseness` — multiplies the control-point distance; TikZ's
  `looseness=` key.
- `loop` — `'above' | 'below' | 'left' | 'right'`, TikZ's
  `to[loop above]`. Sets `out`/`in` and a larger `looseness`; an
  explicit `out`, `in` or `looseness` still wins.

### Self-edges

An edge whose endpoints are the same node loops instead of collapsing to
a zero-length path: `edge('A', 'A')` is a loop above, and `loop` picks a
different side. Both ends land on the node's boundary in the out and in
directions, so the loop hangs off that side and scales with the node —
you do not have to hand-tune `looseness` per node size.

`loopEdge(node, 'above')` is the standalone-object form of the same thing.

In a `layered()` graph a self-edge is held out of the layout — a loop
carries no ranking or ordering information — and re-attached as a loop at
render time, on the side that does not run into the neighbouring ranks.

## Arrow tips

```ts
{ arrowEnd: 'stealth' }   // also: 'latex', 'to', 'bar', 'circle', …
{ arrowEnd: '->' }        // TikZ spellings work: ->, <-, <->, '|'
{ arrowStart: 'stealth', arrowEnd: 'stealth' }  // double-headed
```

Arrowheads take the edge's stroke color and grow with its width. To put
one on every edge, or on a path, say it in a style:

```ts
picture({ every: { edge: { arrowEnd: 'stealth' } } })
pic.draw(arc(point(50, 50), 30, 0, 90), { style: { arrowEnd: '->' } })
```

Sizes, outlines, several tips in a row and tips of your own:
[Arrow tips](../reference/render.md#arrow-tips). Full gallery:
[`examples/arrow-tips.ts`](../../examples/arrow-tips.ts).

## Labels on edges

```ts
pic.edge('input', 'transform', { arrowEnd: 'stealth', label: 'map' })
// placement control:
pic.edge('H', 'HH', { label: { text: '1/2', pos: 0.62 }, })   // TikZ node[pos=0.62]
```

A label is the same `Label` type nodes and draw verbs use: `pos`
rides the path by arc length (0.5 = midway, TikZ `node[midway]`),
`offset` pushes perpendicular (left of travel; negative flips, TikZ
`swap`), `style` sets its font and colour. `labels: [...]` puts
several on one edge. `$...$` math works here too:
`{ label: '$\\Rightarrow$' }`.

## A real diagram

The [TCP state machine](../../examples/tcp-states.ts) combines
everything on this page — five nodes, bent transition edges with
labels, and a self-loop:

```ts
pic.edge('CLOSED', 'SYN', { arrowEnd: 'stealth', label: 'send SYN', bendAngle: 15 })
pic.edge('EST', 'EST',    { out: 240, in: 300, looseness: 5, label: 'data' })
```

## What to notice

- **Endpoints accept three kinds**: node names/anchor specs, raw
  `Point`s, and Anchorable geometry (e.g. a `circle()` — the merge
  edges in the [chess DAG example](../../examples/chess-transposition-dag.ts)
  connect circles directly).
- **Edges are statements too.** Paint order = call order; style with
  the same `{ style }` options as `draw`.
- If you're computing where a line should touch a shape, stop — name
  the shape and let the edge resolve it.

Next: [Paths & pen statements](./05-paths-and-pen.md) — when the path
*is* the point.
