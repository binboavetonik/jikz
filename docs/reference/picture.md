# Reference: picture

<!-- snippets assume: const axis: Line; const a: Circle; const b: Rectangle; const c: Path; const element: HTMLElement; const clientX: number; const clientY: number -->

`picture()` — the declarative registry that is jikz's main API.
Collects statements, resolves names, compiles to SVG. Full API:
<a href="../api/index.html" target="_blank">generated reference</a> (`npm run docs:api`).

Conceptual intro: [Two API levels](../concepts/two-api-levels.md).

<a id="scopes"></a>

## Scopes — `pic.scope(options, build)`

TikZ's `\begin{scope}[…] … \end{scope}`. The callback receives the
scope; everything drawn on it is grouped, transformed and styled
together. `scope` returns the *container*, so the chain continues after
it closes.

```ts
picture()
  .scope({ style: { stroke: '#2563eb' }, transform: Transform.translation(120, 0) }, (s) => {
    s.node('R1', { at: point(0, 0), text: 'R' })
     .node('C1', { at: point(60, 0), text: 'C' })
     .edge('R1', 'C1')
  })
  .draw(axis)                 // outside the scope, unstyled
```

A scope accepts every verb a picture does — `node`, `edge`, `draw`,
`fill`, `filldraw`, `path`, `text`, `coordinate`, `pen`, and `scope`
itself.

| option | effect |
|---|---|
| `style` | cascades onto nodes, edges and bare shapes inside — see below for `stroke` and `fill` |
| `every` | `{ node, edge, path, text }`: defaults for one kind of item |
| `transform` / `scale` | moves, turns and scales the coordinates inside — TikZ `shift`, `rotate`, `scale` |
| `canvas` | transforms the finished drawing of the scope — TikZ `transform canvas` |
| `opacity` | composites the scope as one unit |
| `clip` | clips everything in the scope, to a region in the scope's coordinates |
| `className` / `id` | attributes on the group element |

### Style cascade

Weakest to strongest: the verb's baseline → the picture's `every` →
each scope from the outside in, its `style` and then its `every` → the
item's own style. Overriding is per key, so an item that sets only
`stroke` keeps the scope's `strokeWidth`.

The nearer level wins: a scope's `style` beats an `every` further out.
(In TikZ an `every path` beats every scope option, wherever either is
set.)

- **A scope gives colours; the item decides what is painted.** A
  scope's `fill` colours what `fill()` and `filldraw()` paint, and
  leaves `draw()`, nodes and edges unfilled, as
  `\begin{scope}[fill=red]` does. The verb, an `every` for the item's
  kind, or its own style turns painting on.

  ```ts
  pic.scope({ style: { stroke: '#2563eb', fill: '#dbeafe' } }, (s) => {
    s.draw(a)                                  // blue outline, no fill
     .filldraw(b)                              // blue outline, light fill
     .draw(c, { style: { fill: 'inherit' } })  // the same, TikZ's \draw[fill]
  })
  pic.scope({ every: { node: { fill: '#dbeafe' } } }, (s) => s.node('A', { at: point(0, 0), text: 'A' }))   // fills every node
  ```

- **Text is not restyled.** A scope setting `fill` for its shapes would
  otherwise recolor every label inside it. Style text per call.

### Coordinates

`transform` and `scale` work on coordinates, as in TikZ: positions and
shapes follow, while stroke widths, arrow tips, text and nodes keep
their size, and text and nodes stay upright. Everything written inside
is in the scope's own coordinates — points, radii, `out`/`in` angles,
pen verbs, clips, `resolve()` — and scopes nest.

```ts
pic.scope({ transform: Transform.translation(120, 0).rotate(30).scale(2) }, (s) => {
  s.draw(circle(point(0, 0), 10))              // radius 20, same stroke width
   .node('A', { at: point(30, 0), text: 'A' }) // moved; upright, same size
})
```

`canvas` transforms the drawing instead of the coordinates: the scope is
wrapped in a transform group, so strokes, tips, text and nodes turn and
scale too. `picture({ transform, scale, canvas })` takes the same three
for the whole drawing. Use `canvas` for a thumbnail, or around an object
that paints itself and does not know how to map itself.

Node names stay **global to the picture**, as in TikZ, and resolve into
whichever container asks for them. So an edge declared at picture level
can join two nodes declared in different scopes, and `pic.resolve('A')`
returns picture-space coordinates whatever scope `A` was declared in.
`{ fit: true }` folds scope transforms into the content bounds.

### Alternate backends

The scope *style* cascade needs no renderer support — styles are folded
into each item's options before dispatch, so a four-method
`PictureRenderer` keeps working and simply sees a flat stream. A scope's
visual group properties (canvas, clip, opacity, class, id) do need
grouping: implement the optional `beginGroup`/`endGroup`, or the render
throws rather than silently dropping them.

## Construction

<!-- not type-checked: a signature -->
```ts
picture(options?: {
  shapes?: ShapeSet       // the names node({ shape }) may use — see below
  styles?: Record<string, StyleSpec>   // per-picture \tikzset: names for `style`
  every?: { node?, edge?, path?: StyleSpec; text?: TextStyle }   // every node / every edge / …
  arrowTips?: Record<string, ArrowTipDefinition>   // tips local to this picture
  frame?: 'screen' | 'math'   // the frame statements are written in (default screen)
  unit?: number               // px per coordinate unit — default 1, or cm(1) with frame: 'math'
  mathRenderer?: MathRenderer   // katexAdapter(katex) / mathjaxAdapter(MathJax)
  transform?: Transform   // moves the coordinates, like a scope's
  scale?: number          // uniform scale of the coordinates
  canvas?: Transform      // transforms the finished drawing, strokes and text included
})
```

`shapes` is the picture's shape library: `basicShapes` (rectangle,
circle, ellipse, diamond), `complexShapes` (the other 29), `allShapes`
(both), an extension set such as `circuitShapes`, your own
`defineShape(...)` kinds, or any spread of those. The picture is typed by
it — `Picture<typeof allShapes>` — so a name outside the set is a
compile error and `shapeOptions` is checked against the named shape. A
bare `picture()` is `Picture<{}>` and resolves no names; hand it kinds
directly (`shape: allShapes.star`). Nested `scope`s inherit the root
picture's set. A helper that takes any picture is generic in the set:
`function stamp<S extends ShapeSet>(pic: Picture<S>)`.

## Verbs

| method | TikZ | paints |
|---|---|---|
| `pic.draw(g, opts?)` | `\draw` | stroke |
| `pic.fill(g, opts?)` | `\fill` | fill |
| `pic.filldraw(g, opts?)` | `\filldraw` | both |
| `pic.path(g, opts?)` | `\path` | registers without painting |

All accept `{ style, label }` — `label: { text, at, distance, options }`
is TikZ's `node[right]{x}` inside the statement.

## Registry

| method | purpose |
|---|---|
| `pic.node(name, options)` | register + paint a node — geometry, `style`/`textStyle`, `labels`, and `rightOf: 'A'` placement in one bag |
| `pic.edge(from, to, options)` | boundary-aware edge by name/anchor/point; `label`/`labels`, `style` in the same bag |
| `pic.coordinate(name, at)` | name a raw point (TikZ `\coordinate`) |
| `pic.resolve(name)` | where a node, anchor or coordinate is, in the picture's frame |
| `pic.point(x, y)`, `pic.point(name)`, `pic.length(v)` | a frame coordinate / name / length as screen px |
| `pic.add(layout, { nodes?, edges?, clusters? })` | take a [layout](layout.md) (or a list of nodes/edges) whole; named nodes and clusters register |
| `pic.getNode(name)` | look up (returns `Node \| undefined`) |
| `pic.pen(options?)` | start a fluent path statement |
| `pic.text(p, text, { at, distance, style })` | bare text with directional placement; `style` is a `TextStyle` |

Endpoint strings: `'A'` (auto-boundary), `'A.north'`, `'A.ne'`,
`'A.270'`, or a named coordinate.

## Output

```ts
pic.toSVG({ width: 400, height: 300 })   // or { fit: true, padding: 8 }
pic.mount(element, { fit: true })        // browser: live DOM tree
```

Both are lazy: statements compile at output time, in registration
order. See [ViewBox, sizing & fit](../concepts/viewbox-and-fit.md).

Both take `title` and `desc` for screen readers, and `idPrefix` for
several drawings on one page: see
[Node, SSR & browser](../concepts/node-ssr-browser.md#for-those-who-cannot-see-it).

### Pan & zoom

`mount` accepts `panZoom` for first-class interaction — wheel zooms to
the cursor, pointer-drag pans, two-pointer pinch zooms, double-click
resets. Hand it `attachPanZoom` itself: importing the controller is the
opt-in, so a drawing that never pans doesn't carry it.

```ts
import { attachPanZoom } from '@ozan.e/jikz/panzoom'

const ctl = pic.mount(element, {
  fit: true,
  panZoom: { attach: attachPanZoom, minScale: 0.15, maxScale: 4 },
  // or, with default options: panZoom: attachPanZoom
})

ctl.transform          // { tx, ty, scale }
ctl.setTransform({ tx: 20 })
ctl.resetToFit()       // back to the fitted view
ctl.wasDrag()          // true after a pan — guard your click handlers
ctl.screenToUser(clientX, clientY)  // client px → scene coordinates
ctl.destroy()          // detach listeners (call on unmount)
```

With `panZoom` the root svg fills its container (`width`/`height: 100%`)
and the browser letterboxes the viewBox, so the fitted view needs no
pixel math — and a temporarily hidden (0×0) container needs no refit.
All interaction state lives in one `<g class="jikz-viewport">` wrapping
the scene; the controller mutates only its `transform` attribute, so
panning never re-renders the picture. `onTransform(t)` in the options
fires after every change — stash it and reapply with `setTransform`
to preserve the view across remounts.

## Examples

Nearly every card in [examples/](../../examples/) — start with
[flow](../../examples/flow.ts) and
[named-graph](../../examples/named-graph.ts).
