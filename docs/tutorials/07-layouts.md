# Tutorial 7: Layouts

In which we declare *structure* and let jikz compute *positions* —
chains, matrices, trees, rings, and fit-boxes.

The layout builders return plain geometry (`{ nodes, edges }`). Hand
it to a picture with `pic.add(result)` — the named nodes register, so
edges by name, `'org.south'` anchors and `{ fit: true }` all work on
them — or render the pieces yourself with `SVGRenderer`, at either
[API level](../concepts/two-api-levels.md). Nothing is hidden, nothing
is painted behind your back.

They all go where `at` says, with the **top left corner** of the whole
layout there. `anchor` picks another point: `'center'`, or a node of the
layout (`'A'`, `'A.west'`).

## Chain — successive nodes, auto-wired

TikZ's chains library: start somewhere, then keep `going` in a
direction. Edges between successive nodes come for free:

```ts
import { point, picture } from '@ozan.e/jikz'
import { chain } from '@ozan.e/jikz/layout'
import { allShapes } from '@ozan.e/jikz/shapes'

const states = chain({ name: 'q', at: point(40, 50), sep: 46 })
  .node({ text: 'q0', shape: allShapes.circle, width: 40, height: 40 })
  .node({ text: 'q1', shape: allShapes.circle, width: 40, height: 40 })
  .going('below')
  .node({ text: 'q2', shape: allShapes.circle, width: 40, height: 40 })
  .going('right')
  .node({ text: 'q3', shape: allShapes.circle, width: 40, height: 40 })
  .build()

picture()
  .add(states, {
    edges: { style: { stroke: '#64748b' } },
    nodes: { style: { stroke: '#2563eb', fill: '#dbeafe' } },
  })
  .mount(container, { width: 340, height: 180 })
```

`add()` takes any layout or a flat list of nodes and edges;
`nodes`/`edges` options apply to everything it adds. Give a layout a
`name` and its nodes are called after it and their place: the chain
above answers to `pic.edge('q-1', 'q-4')` afterwards. Or name a node
yourself. Duplicate names throw, as with `pic.node()`.

## Matrix — rows of cells

TikZ's `\matrix of nodes`: column/row separation, automatic alignment,
gaps as `null`:

```ts
import { point } from '@ozan.e/jikz'
import { matrix } from '@ozan.e/jikz/layout'
import { SVGRenderer } from '@ozan.e/jikz/svg'

const { cells } = matrix({ name: 'm', at: point(50, 40), columnSep: 26, rowSep: 18 })
  .rows([
    ['a11', 'a12', 'a13'],
    ['a21', 'a22', 'a23'],
    ['a31', 'a32', 'a33'],
  ])
  .build()
```

In a picture the cells go by `m-1-1` to `m-3-3`: row, then column.

## Tree — declare hierarchy, get coordinates

```ts
import { point } from '@ozan.e/jikz'
import { tree } from '@ozan.e/jikz/layout'

const org = tree({ name: 'org', at: point(40, 35), grow: 'down' })
  .root('CEO')
    .child('CTO')
      .children(['Eng', 'QA'])
      .parent()
    .child('CFO')
  .build()
```

`grow: 'right'` gives horizontal trees — the
[probability-tree example](../../examples/probability-tree.ts) lays out
two coin flips this way and hangs branch probabilities on the edges.

The tree measures every node and treats the two spacing options as
**edge-to-edge gaps**: `levelSep` is the whitespace between a
node's far edge and its children's near edges along the growth axis;
`siblingSep` is the whitespace between sibling subtrees. So a
parent with a long label pushes its children further than a short one
— see the [horizontal-tree example](../../examples/layout-tree-horizontal.ts).
Override the level gap per node with `.sep(d)` (or `TreeNodeSpec.sep`)
for spacer/invisible roots. For clean tier columns, pass `align: 'rank'`
— every depth level then shares one column, with the gap measured
between the two levels' widest nodes.

Nodes are **named by their place**, as in TikZ: `org` is the root,
`org-1` its first child, `org-1-2` that one's second. So edges and
anchors work after `add()`:

```ts
picture()
  .add(org)
  .edge('org-1-2', 'org-2', { label: 'reports', bend: 40 })
```

Where the tree stands for something, name the nodes yourself:
`.child({ name: 'qa', text: 'QA' })`.

## Layered — DAGs

`tree` requires exactly one parent per node. When a node can have
several parents (a DAG), use `layered` — nodes and edges are declared
by name, and they line up in levels:

```ts
import { point } from '@ozan.e/jikz'
import { layered } from '@ozan.e/jikz/layout'
import { allShapes } from '@ozan.e/jikz/shapes'

const { nodes, edges } = layered({ at: point(20, 20), grow: 'down' })
  .node('config')
  .node('db')
  .node('cache')
  .node('api')
  .edge('config', 'db')
  .edge('config', 'cache')
  .edge('db', 'api')
  .edge('cache', 'api', { label: 'reads' })   // two parents
  .build()
```

`levelSep` / `siblingSep` are edge-to-edge gaps, exactly like `tree`'s.
Levels come from network simplex (Gansner et al. 1993), cycles are
handled by reversing back-edges (the rendered arrow keeps your original
direction), and edges over several levels bend through intermediate
points. Crossings are kept few (an edge's `weight` says how much it
matters), long edges straight, and parents over the middle of their
children. Two edges between the same nodes bend apart by themselves.

Group nodes with `.cluster('backend', ['db', 'cache'], { label: 'Backend' })`:
`add()` draws the box, and `pic.edge('web', 'backend')` stops at it. More
in the [reference](../reference/layout.md#clusters--clustername-members-options).

## Without a builder

**On a ring** — `polar(angle, radius)` in a loop (the
[K5 example](../../examples/complete-graph.ts) draws all 10 chords,
boundary-clipped for free):

```ts
['v1', 'v2', 'v3', 'v4', 'v5'].forEach((name, i) => {
  const at = point(160, 110).add(polar(-90 + i * 72, 90))
  pic.node(name, { at, shape: 'circle', text: name })
})
```

**`rectFit`** — TikZ's `\node[fit=(api)(cache)]`: the tight rectangle
around a subset of nodes' bounds, plus your padding:

```ts
const corners = ['api', 'cache'].flatMap((name) => {
  const [x0, y0, x1, y1] = pic.getNode(name)!.bounds
  return [point(x0, y0), point(x1, y1)]
})
const fit = rectFit(corners)!          // null only for an empty set
const pad = 8
pic.draw(rect(fit.x - pad, fit.y - pad, fit.width + 2 * pad, fit.height + 2 * pad),
  { style: { stroke: '#7c3aed', dash: 'dashed' } })
```

The [fit example](../../examples/fit-library.ts) draws a dashed
"backend" grouping around two services with exactly this.

## What to notice

- **Builders compute, you paint.** The returned nodes/edges are the
  same objects `SVGRenderer` and `picture` accept — no special
  "layout render mode".
- **Names survive layout.** Nodes are named by their place, so
  post-layout edges stay string-addressed.
- Layouts compose with everything else: edge routing, labels, styles,
  `fit: true` sizing.

## Where to go next

You've seen the whole vocabulary. From here:

- [TikZ → jikz mapping](../concepts/tikz-mapping.md) — the full
  idiom table, for translating something specific.
- The [cookbook gallery](../../examples/) — tested examples by
  domain: geometry, physics, graphs, chess, circuits.
- The reference pages, one a module, beginning with
  [picture](../reference/picture.md).
