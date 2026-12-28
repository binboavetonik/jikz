# Reference: layout

<!-- snippets assume: const g: LayeredResult -->

The builders are in `jikz/layout`. Structure in, coordinates out. Every builder's `build()` returns a
layout: `{ nodes, edges, bounds, getNode(), toRenderables(), … }`. Give
it to a picture whole, with `pic.add(layout)`, or draw its parts
yourself with `SVGRenderer`. Full API: <a href="../api/index.html" target="_blank">generated reference</a> (`npm run
docs:api`).

## What they all share

```ts
const org = tree({ name: 'org', at: point(40, 30) })
  .root('CEO')
  .children(['CTO', 'CFO'])
  .build()

picture()
  .add(org, { nodes: { style: green }, edges: { style: gray } })
  .edge('org-1', 'org-2', { bend: 40 })
```

| Option | |
|---|---|
| `at` | where the layout goes (default (0, 0)) |
| `anchor` | the point of the layout that sits there (default `'north west'`) |
| `nodeOptions`, `edgeOptions` | for every node and edge; a node's or edge's own win |
| `grow` | `'down'`, `'up'`, `'right'` or `'left'`; `'below'` and `'above'` are the same as `'down'` and `'up'`. Not for `matrix` and `graph` |

**`at` is the top left corner** of the box round the whole layout, in
every builder. `anchor` chooses another point: one of the box
(`'center'`, `'south'`, …), a node (`'A'` is its centre) or a point of a
node (`'A.west'`). A tree also knows `'root'`, whatever the root is
called, and a circular graph `'ring'`, the middle of its ring.

Once added to a picture, `at` is a coordinate of that picture, like any
other: in `frame: 'math'` a layout at `point(2, 1)` goes where a node at
`point(2, 1)` goes. Sizes and gaps stay px, and "down" is down the page.
A scope's `transform` moves the nodes and keeps their size.

**Names** come from the place a node has, as in TikZ, when the layout
has a `name`:

| | |
|---|---|
| `tree({ name: 'org' })` | `org` is the root, `org-1` its first child, `org-1-2` that one's second |
| `matrix({ name: 'm' })` | `m-1-1`, `m-1-2`, …: row, column, from 1 |
| `chain({ name: 'c' })` | `c-1`, `c-2`, … |

A node's own `name` wins, and in a tree its children are called after
it. Text is never a name, so two nodes may say the same. A node that has
a name and no text shows its name.

**Gaps** are whitespace, from border to border, and nodes are measured
by their text. TikZ's `level distance` and `sibling distance` are from
centre to centre, which is why these have other names: `levelSep` and
`siblingSep` (`rowSep` and `columnSep` for a matrix, `sep` for a chain).

`shape` is a kind (`allShapes.circle`), never a name, because a builder
has no shape set to look names up in.

### `pic.add(layout, options?)`

Draws the clusters, then the edges, then the nodes on top, and makes
every name known to the picture. `options` are render options for each
kind: `{ nodes, edges, clusters }`. It also takes a flat list of nodes
and edges, which it draws in the order given, in px.

## chain

```ts
chain({ name: 'q', at: point(40, 50), sep: 46 })
  .node({ text: 'q0', shape: allShapes.circle, width: 40, height: 40 })
  .node({ text: 'q1', shape: allShapes.circle, width: 40, height: 40 })
  .going('below')          // redirect the chain
  .node({ text: 'q2', shape: allShapes.circle, width: 40, height: 40 })
  .build()
```

TikZ's chains library: each node stands next to the one before, and is
joined to it. `grow` is the first direction (default `'right'`);
`.going()` changes it, also to a diagonal such as `'below right'`.
`.sep(n)` changes the gap, `.withEdge({...})` the next edge,
`.skipEdge()` leaves it out, `.branch('q-1', 'above')` goes on from an
earlier node.

`chainFrom(node)` starts at a node that is already there, and stays
there: `pic.add(chainFrom(pic.getNode('A')!).node('B').build())`.
Demo: [`examples/layout-chain.ts`](../../examples/layout-chain.ts).

## matrix

```ts
matrix({ name: 'm', at: point(50, 40), columnSep: 26, rowSep: 18 })
  .rows([
    ['a11', 'a12', 'a13'],
    ['a21', null, 'a23'],   // null = empty cell
  ])
  .build()   // → also cells, cell(), row(), column(), counted from 0
```

TikZ's `\matrix of nodes`. A column is as wide as its widest node, a row
as high as its highest.

Cells line up on their centres. `nodeOptions: { anchor }` chooses
another point, as TikZ's `nodes={anchor=…}`: `'base'` sets the text of a
row on one line where cells have different numbers of lines, and `'west'`
makes columns flush left. Demo:
[`examples/layout-matrix.ts`](../../examples/layout-matrix.ts).

## tree

```ts
tree({ name: 'org', at: point(220, 35), anchor: 'root', grow: 'down' })
  .root('CEO')
    .child('CTO')
      .children(['Eng', 'QA'])
      .parent()
    .child('CFO')
  .build()   // → also root, level(), children(), parent(), collapsed
```

`child()` goes on from the child, `children([...])` and `parent()` do
not go down. `treeFromSpec({ content, children }, options)` takes the
same as an object.

- `levelSep` (default 50) — whitespace between a node's far edge and its
  children's near edges along the growth axis.
- `siblingSep` (default 30) — least whitespace between neighbouring
  subtrees, across it.

Sibling subtrees are packed by **contour**, not by bounding box: two
subtrees are pushed apart only where they would come too close, so a
leaf can tuck in beside a sibling whose subtree is wide only further
down. A parent sits midway between its outermost children.

`align: 'rank'` (default `'parent'`) lines every level up: the gap is
`levelSep` between the two levels' largest nodes, so org charts read as
clean tiers. Per-node `sep` only applies in the default `'parent'` mode.

Override the level gap per node with `.sep(d)` (builder) or
`TreeNodeSpec.sep` (spec):

```ts
tree({ grow: 'right' })
  .root({ width: 0, height: 0, minWidth: 0, minHeight: 0 })
    .sep(16)                 // invisible spacer root hugging its children
    .child('1.e4')
    .build()
```

### Truncation: `collapsed` and `maxDepth`

Large trees are shown in windows. jikz owns the layout semantics —
"this node is a leaf with N withheld descendants" — while expansion
state, re-rooting and marker visuals stay in your app:

```ts
const { nodes, edges, collapsed } = treeFromSpec(
  {
    content: 'root',
    children: [
      // laid out as a leaf; the +2› marker is your text
      { content: { name: 'branch', text: 'branch  +2›' }, collapsed: 14 },
    ],
  },
  { grow: 'right' }
)
// collapsed → [{ node, hidden: 14 }] — render markers / route clicks
// against it, then rebuild re-rooted when one is clicked.
```

`tree({ maxDepth: N })` caps the layout at N levels (root = 0) with no
markers — pure display truncation. Demos:
[`examples/large-tree-collapse.ts`](../../examples/large-tree-collapse.ts).

Demos: [`examples/layout-tree.ts`](../../examples/layout-tree.ts),
[`layout-tree-horizontal.ts`](../../examples/layout-tree-horizontal.ts),
[probability-tree](../../examples/probability-tree.ts).

## layered

```ts
layered({ at: point(40, 40), grow: 'down', levelSep: 40, siblingSep: 24 })
  .node('config')
  .node('db')
  .node('cache')
  .node('api')
  .edge('config', 'db')
  .edge('config', 'cache')
  .edge('db', 'api')
  .edge('cache', 'api', { label: 'reads' })   // api has two parents
  .build()   // → also clusters, level(), incoming(), outgoing()
```

Sugiyama-style DAG layout. Nodes are declared by name and edges by name
pair; a node may have any number of parents.

`edge()` takes everything an edge of a picture does, on top of the
layout's `edgeOptions`, and two things for the layout: `minLength`, the
least number of levels it spans, and `weight`, how much it matters that
it is short, straight and clear of crossings.

Edges that would cover each other are drawn apart: those between the
same two nodes, in either direction, bend to different sides, and a
second loop on one node goes round the first. An edge that says itself
how it goes (`bend`, `out`, `in`, `route`, …) is left alone.

The steps:

1. **Cycle removal** — DFS back-edges are reversed for layout; the
   original direction is restored at render.
2. **Levels** — network simplex (Gansner et al. 1993) with TikZ's
   top/bottom balance pass.
3. **Dummy nodes** — edges spanning several levels are split into dummy
   chains, which become their bend points.
4. **Fewer crossings** — weighted-median + transpose sweeps (TikZ's
   GansnerKNV1993), the last level included, with a weighted bilayer
   cross count (Barth et al.).
5. **Coordinates** — selectable via `coordinates`, see below.
6. **Centring** — a node goes over the middle of the children that are
   its alone, and one that brings several together under the middle of
   those parents, as far as its neighbours leave room. Long edges stay
   straight.

### `coordinates` — cross-axis placement

Step 5 decides where nodes sit *within* a level. Levels and the order on
them are identical either way; only the spacing differs.

| | `'gansner'` (default) | `'brandes-koepf'` |
|---|---|---|
| Method | network simplex on an auxiliary graph (edge nodes weighted 8/2/1 by dummy-ness) + left/right balance | four extreme alignments (upper/lower × left/right), median-averaged |
| Source | Gansner et al. 1993 §5, as in TikZ's `NodePositioningGansnerKNV1993` | Brandes & Köpf 2002, compaction as in dagre |
| Result | the shortest edges across the axis, so the narrower drawing | long edges straight too; about a third wider at 60 nodes |
| Cost | superlinear — the auxiliary graph has \|V\|+\|E\| vertices and the simplex does full work per pivot | linear in V+E |

```ts
layered({ grow: 'down', coordinates: 'brandes-koepf' })
```

Measured on a chain-like DAG (n nodes, ~2n edges) on a laptop:

| nodes | `'gansner'` | `'brandes-koepf'` |
|---:|---:|---:|
| 200 | 130 ms | 7 ms |
| 500 | 830 ms | 14 ms |
| 1,000 | 3,700 ms | 28 ms |
| 2,000 | — | 61 ms |
| 4,000 | — | 144 ms |

Keep the default for hand-authored diagrams. Switch to
`'brandes-koepf'` for generated graphs past a couple of hundred nodes.

<a id="clusters"></a>

### Clusters — `.cluster(name, members, options?)`

Group nodes into a subgraph box, Graphviz's `subgraph cluster_x`:

```ts
layered({ grow: 'down', clusterPadding: 14 })
  .node('auth').node('rate').node('route').node('log')
  .edge('auth', 'rate').edge('rate', 'route')
  .cluster('policy', ['auth', 'rate'])                  // nested…
  .cluster('gateway', ['policy', 'route'], { label: 'Gateway' })
  .build()   // → result.clusters, result.getCluster('gateway')
```

`pic.add()` draws the boxes for you: under everything else, the outermost
at the bottom, each `label` in its top left corner. Style them with
`clusters`, and use their names like a node's:

```ts
pic
  .add(g, { clusters: { style: { fill: '#f1f5f9', dash: 'dashed' }, textStyle: { fill: '#64748b' } } })
  .edge('log', 'gateway')     // stops at the box
```

**Clusters nest**: a member may be a node *or* another cluster, which
must already be declared. Each entity belongs to at most one cluster, so
the nesting is a tree.

Each cluster comes back with `bounds`, a ready-made `rect`, its `label`,
its `depth`, its `parent`, its `children`, and `nodes` — every node
inside it, nested clusters included. If you draw them yourself, do so
**before** the nodes and edges, and **outermost first**
(`sort((a, b) => a.depth - b.depth)`).

The box is a layout constraint, not a post-hoc bounding box (`rectFit`
already does that). Members are kept contiguous at **every level of
nesting**, and left/right border vertices are inserted on **every** level
a cluster spans — including levels it has no member on — so a foreign edge
passing the cluster is pushed clear of the box instead of routed through
it. `clusterPadding` (default 12) is the gap between a box and its
contents, overridable per cluster; a parent always encloses its children
even when a child asks for more padding than its parent.

Because it constrains the layout, adding a cluster can move nodes: the
border chains give the coordinate pass structure it did not have before.
The boxes count as part of the layout, so they are inside its `bounds`.

#### Edges to a cluster

An edge endpoint may name a cluster instead of a node, and the drawn edge
stops at the box:

<!-- not type-checked: a part of a layered() chain -->
```ts
.cluster('svc', ['a', 'b'])
.edge('client', 'svc')     // arrives on the box border
.edge('svc', 'db')         // leaves from it
.edge('svc', 'cache')      // cluster to cluster works too
```

Choosing levels still needs a real vertex, so the layout runs against a
representative member — the cluster's **entry** (a member with no edge
from inside) for an edge coming in, its **exit** for one going out — and
only the drawn geometry uses the box. `Rectangle` is `Anchorable`, so the
usual boundary resolution does the clipping.

Rejected as ill-defined: a cluster to itself, a cluster to a node inside
it, and one nested cluster to another.

#### `grow` — a cluster with its own direction

<!-- not type-checked: a part of a layered() chain -->
```ts
.cluster('stage', ['a', 'b', 'c'], { grow: 'right' })   // inside a 'down' layout
```

A cluster given its own `grow` can't be an ordering constraint — two
growth directions have no common assignment of levels. It is instead laid out as
a graph in its own right, collapsed to a single box in its parent, and
the parent laid out around it. Consequences worth knowing:

- Levels, order and coordinates inside the cluster are decided by its
  own layout, so `weight` and `minLength` on an edge that *crosses* the
  boundary do not reach the inside.
- Edges crossing the boundary attach to the nodes they name — the parent
  routes them as far as the box, then they run to the real node.
- `levelCount` / `level()` describe the outer graph, so the cluster
  counts as one level and all of its nodes are reported on it.

It composes with ordinary clusters in both directions: an
independently-grown cluster may sit inside a plain one, contain one, or
nest inside another independently-grown cluster.

Not supported: overlapping clusters — a node or cluster in two parents
throws.

Demos: [`examples/layout-layered.ts`](../../examples/layout-layered.ts),
[`examples/dependency-graph.ts`](../../examples/dependency-graph.ts),
[`examples/class-hierarchy.ts`](../../examples/class-hierarchy.ts).

## graph

```ts
graph({ at: point(20, 20) })
  .node('a').node('b').node('c')
  .edge('a', 'b').edge('b', 'c').edge('c', 'a')
  .force({ seed: 5 })          // or .circular()
  .build()
```

For graphs with no hierarchy. `force()` is a spring embedder
(Fruchterman–Reingold), the same for the same `seed`; `circular()` puts
the nodes on a ring, by default one large enough for them. Edges that
would cover each other are drawn apart, as in `layered`.

`graph()` is experimental, and any minor version may change its options
and what it draws: `force()` works in a fixed area (`width`, `height`),
has no pull toward the middle and gives every node the same radius, so
give it room. `circular()` comes with it, through the same builder. Demo:
[`examples/force-graph.ts`](../../examples/force-graph.ts).

## Placement helpers

- `center.add(polar(angle, radius))` in a loop puts nodes on a ring
  ([K5 example](../../examples/complete-graph.ts)).
- `rectFit(points)` — tight bbox around a subset (TikZ `fit`;
  [fit example](../../examples/fit-library.ts)).
- `rightOf: 'A'`, `below: 'A'` and their kin place one node by another
  ([positioning](./node.md#positioning)).
