# TikZ → jikz mapping

<!-- snippets assume: function myEngine(tex: string, display?: boolean): string -->

You already know the mental model — this page is the translation
table. Every jikz snippet below is real, tested code (mirrored from
`examples/`, which the test suite type-checks and snapshot-renders).

The one thing to decide first: **which frame the picture is written
in.** The default is SVG screen space — y grows *down*, angles run
*clockwise*, 0° = east, 270° = north. `picture({ frame: 'math', unit:
cm(1) })` is TikZ's frame instead: y up, counter-clockwise, `A.90` is
the top, one unit is a centimetre — and every coordinate in this table
then reads exactly as the TikZ column. See
[Coordinate system](./coordinate-system.md). Everything else maps
one-to-one.

## Coordinates & points (TikZ calc library)

| TikZ | jikz |
|---|---|
| `(2,3)` | `point(2, 3)` |
| `(60:2)` — polar | `polar(60, 2)` in a math-frame picture; `polar(-60, r)` in the screen frame |
| `++(1,0)` — relative | `rel(1, 0)` as any pen verb's point |
| `(A)!0.5!(B)` — partway modifier | `A.toward(B, 0.5)` |
| `(A)!2cm!(B)` — distance modifier | `A.towardByDistance(B, 20)` |
| `(A)!0.5!(B)` midpoint | `A.midpoint(B)` |
| `(A |- B)` — vertical through A, horizontal through B | `A.withYOf(B)` |
| `(A -| B)` — horizontal through A, vertical through B | `A.withXOf(B)` |
| `\coordinate (P) at (2,3);` | `pic.coordinate('P', point(2, 3))` |
| `(P)` — reference by name | `'P'` (string endpoints resolve by name) |
| `(A)+(1,0)` — relative offset | `A.add(point(1, 0))` |

Units are pixels. `cm(2)`, `pt(10)` and `length('3mm')` convert TikZ
lengths; `picture({ unit: cm(1) })` makes every coordinate a
centimetre while lengths given as options (`width`, `innerSep`, …)
stay px, as TikZ keeps `line width` absolute. Colours: `color('blue!30!black')`.

## Path verbs

| TikZ | jikz |
|---|---|
| `\draw (a) -- (b);` | `pic.draw(line(a, b))` |
| `\fill (c) circle (1);` | `pic.fill(circle(c, 1))` |
| `\filldraw[blue] (r);` | `pic.filldraw(rect(...), { style: { stroke: 'blue' } })` |
| `\path ...` (register without painting) | geometry objects are inert until a verb paints them |
| `\node {x} at (p);` | `pic.text(p, 'x')` |

## Fluent path statements — `pen()`

TikZ threads an implicit pen through one `\draw` statement;
`pic.pen()` is exactly that, chainable:

```tex
\draw (40,170) node[below left]{A} -- (300,170) node[below right]{B}
      node[midway,below]{c} -- (300,90) node[right]{C} -- cycle;
```

```ts
pic.pen({ style: { stroke: '#0f172a', strokeWidth: 1.6 } })
  .moveTo(40, 170)  .label('A', { at: 'south west' })
  .lineTo(300, 170) .label('B', { at: 'south east' })
                    .label('c', { pos: 0.5, at: 'south' })
  .lineTo(300, 90)  .label('C', { at: 'north east' })
  .close()
```

| TikZ inside a `\draw` statement | jikz pen method |
|---|---|
| `-- (b)` | `.lineTo(b)` |
| `.. controls (c1) and (c2) .. (b)` | `.curveTo(c1, c2, b)` |
| `(a) |- (b)` / `(a) -| (b)` | `.vhTo(b)` / `.hvTo(b)` |
| `-- cycle` | `.close()` |
| mid-path move (pen up) | `.moveTo(...)` between segments |
| `node[right]{x}` at the pen position | `.label('x', { at: 'east' })` |
| `node[midway, auto]{x}`, `node[midway, below]{x}`, `node[midway]{x}` on the last segment | `.label('x', { pos: 0.5 })`, `{ pos: 0.5, at: 'south' }`, `{ pos: 0.5, at: 'center' }` |
| `coordinate (P)` mid-statement | `.coordinate('P')` |
| restyle mid-statement `[red, thick]` | `.push({ style: { stroke: 'red' } })` — later segments compile to a new path |
| `arc (0:90:1)` / `arc[start angle=0, end angle=90, radius=1]` | `.arc({ start: 0, end: 90, radius: 1 })` |
| `rectangle (2,1)`, `circle (1)`, `ellipse (2 and 1)` | `.rectangle(2, 1)`, `.circle(1)`, `.ellipse(2, 1)` |
| `grid[step=0.5] (3,2)` | `.grid(3, 2, { step: 0.5 })` — lines on multiples of the step |
| `parabola bend (1,2) (2,0)`, `sin (1,1)`, `cos (2,0)` | `.parabola(p, { bend })`, `.sin(p)`, `.cos(p)` |
| `node[circle, draw] (n) {x}` on a path | `.node('n', { shape: 'circle', text: 'x' })` — a real node at the pen (or `pos`) |

Named endpoints work too: `pen.moveTo('P').vhTo('Q')` is
`\draw (P) |- (Q)`. If `P` and `Q` are nodes the line runs from border
to border, as in TikZ; `'P.center'` draws through.

## Nodes

| TikZ | jikz |
|---|---|
| `\node[circle, draw, fill=blue!10] (A) at (p) {A};` | `pic.node('A', { at: p, shape: 'circle', text: 'A', style: { fill: '#dbeafe' } })` — one option bag: geometry and paint together |
| `\node[right=of A] (B) {B};` | `pic.node('B', { rightOf: 'A', distance: 40, text: 'B' })` — also `leftOf`, `above`, `below`, `aboveLeft`, … |
| `minimum width=1cm` | `minWidth: 10` (px) |
| `inner sep=4pt` / `outer sep=2pt` | `innerSep: 4` / `outerSep: 4` |
| no size given → fits text | omit `width`/`height` — the node measures its text and grows until it fits inside the shape |
| `star, star points=7, star point ratio=2` | `shape: 'star', shapeOptions: { points: 7, pointRatio: 2 }` — [every shape's options](../reference/shapes.md) |
| `shape border rotate=90` | `shapeOptions: { borderRotate: -90 }`, clockwise being positive; jikz's triangle, dart and cylinder stand that way already |
| `\usetikzlibrary{shapes.geometric}` shapes | `picture({ shapes: allShapes })` — the set you hand a picture is its shape library; `basicShapes` is the core four |
| `rotate=45` | `rotate: 45` |
| `text width=3cm, align=left` | `textWidth: cm(3), align: 'left'` |
| `pin=east:x` | `pins: [{ text: 'x', at: 'east' }]` |
| `alias=B` | `alias: 'B'` |
| `at=(p), anchor=north` | `{ at: p, anchor: 'north' }` |

## Anchors

Named anchors (`north`, `south east`), aliases (`'ne'`), and numeric
angles work everywhere TikZ does — with the screen convention
(**270° = north**, not 90°):

| TikZ | jikz |
|---|---|
| `(A.north)` | `'A.north'` (string spec) or `pic.getNode('A').anchor('north')` |
| `(A.ne)` | `'A.ne'` |
| `(A.45)` | `'A.45'` (the frame's angle convention) |
| `(A)` — boundary point facing B | bare `'A'` as an edge endpoint — auto-resolves |

## Labels

| TikZ | jikz |
|---|---|
| `\node[label=north:$\alpha$] ...` | `labels: [{ text: '$\\alpha$', at: 'north' }]` |
| `label distance=8` | `labelDistance: 8` (node-wide default) |
| `label={[red]east:x}` | `labels: [{ text: 'x', at: 'east', style: { fill: 'red' } }]` — one `Label` type everywhere |
| `node[right]{x}` inside a `\draw` | `pic.draw(l, { label: { text: 'x', at: 'east' } })` |
| `node[midway, above]{x}` on an edge | `.edge('A', 'B', { label: { text: 'x', at: 'north' } })` — `labels: [...]` for several |
| `node[auto]{x}`, `node[auto, swap]{x}`, `"x"'` | `label: 'x'` — on the left of the way the edge travels — and `label: { text: 'x', swap: true }` |
| `node[pos=0.3]` | `pos: 0.3`: 30% of the *length*. TikZ's 0.3 is the curve's parameter, which is somewhere else on a lopsided curve; that is `pos: { t: 0.3 }`. On `-\|` TikZ's 0.5 is the corner, `pos: { t: 0.5 }` too |

Label placement is border-to-border (`distance` is a gap, outer sep
included), so font size never causes collisions. Beside a line the gap
is to the line, whichever way it runs; diagonally from a node it is to
the near corner of the text.

## Edges & routing

| TikZ | jikz |
|---|---|
| `\draw (A) -- (B);` | `pic.edge('A', 'B')` — clips at node boundaries |
| `\draw[->] (A) -- (B);` | `{ arrowEnd: '->' }` — also `'stealth'`, `'latex'`, `'to'`, `'<-'`, `'<->'`, `'bar'`, `'\|'` |
| `\draw[->] (0,0) -- (1,1);`, `\begin{scope}[->]` | `style: { arrowEnd: '->' }` on a path or a scope |
| `-{Stealth[length=3mm, open]}`, `->>` | `arrowEnd: { tip: 'stealth', length: length('3mm'), open: true }`, `arrowEnd: ['to', 'to']` |
| `node[midway, sloped]{x}` | `label: { text: 'x', sloped: true }` |
| custom `to path` | `route: orthogonalRouter()`, `busRouter({ y })`, or your own `(from, to) => Path` |
| `bend left=35` | `bend: 35` (positive = left of travel) |
| `out=45, in=135` | the same in a `frame: 'math'` picture; `out: 315, in: 225` in the screen frame (negate both) |
| `looseness=5`, `min distance=1cm` | `looseness: 5`, `minDistance: cm(1)` |
| `(C) edge[loop above] ()` | `.edge('C', 'C', { loop: 'above' })` — TikZ's angles, looseness 8 and 5mm least distance |
| `(C) edge[out=60, in=120, loop] ()` | `.edge('C', 'C', { out: 300, in: 240 })` in the screen frame |

## Styles

| TikZ | jikz |
|---|---|
| `[thick, red]` | `{ style: { strokeWidth: 2, stroke: 'red' } }` |
| `[thick, red]` as reusable data | `['thick', { stroke: 'red' }]` — names or the preset objects from `jikz/styles`, later entries win |
| `\tikzset{brand/.style={…}}` | `picture({ styles: { brand: {…} } })`, or `registerStyle('brand', …)` for every picture |
| `every node/.style={…}`, `every edge` | `picture({ every: { node: {…}, edge: {…}, path: {…}, text: {…} } })` — scopes take `every` too |
| `rounded corners=4pt` | `roundedCorners: 4` on any path |
| `\clip (0,0) circle (1);` | `style: { clip: circle(p, r) }`, or `clip` on a scope |
| `preaction={draw=yellow, line width=6pt}` | `preactions: [{ stroke: 'yellow', strokeWidth: pt(6) }]` — before the item; `postactions` after it, starting from its own colours and widths |
| `postaction={draw, dashed}` | `postactions: [{ stroke: 'inherit', dash: 'dashed' }]` — `'inherit'` is TikZ's bare `draw`/`fill` |
| `path picture={…}` | `pathPicture: (inside) => inside.draw(…)` |
| `use as bounding box` | `useAsBoundingBox: true` |
| `even odd rule` | `fillRule: 'evenodd'` |
| `shorten >=2pt` on a `\draw` | `pic.pen({ shortenEnd: pt(2) })` |
| `dashed` / `dotted` / `dashdotted` | `dash: 'dashed'` — full vocabulary incl. `densely dashed`, `loosely dotted`, … |
| `fill opacity=0.3` | `fillOpacity: 0.3` |
| `double` | `doubleLine: true` |
| `double=yellow, double distance=2pt` | `doubleLine: { innerColor: 'yellow', gap: 5 }` |
| unknown key → TeX error | a `JikzError` with `code: 'unknown-name'` naming what is known |
| `pattern=north east lines` | `fillPattern: fillPatterns['north east lines']` — all 12 TikZ tiles in `fillPatterns` |
| `shade` / gradients | `gradient: { type: 'linear', angle: 45, stops: [...] }` |
| `drop shadow` | `dropShadow: { blur: 4, offsetX: 3, offsetY: 3, color: '#000' }` |

## Decorations (`shapes.misc`, `decorations.pathmorphing`)

| TikZ | jikz |
|---|---|
| `decorate, decoration={snake, amplitude=2pt, segment length=8pt}` | `snakePath(guide, { amplitude: pt(2), segmentLength: pt(8) })` |
| `decoration=zigzag`, `saw`, `bumps`, `coil` | `zigzagPath(guide)`, `sawPath`, `bumpsPath`, `coilPath` |
| `decoration=random steps, rounded corners=2pt` | `randomStepsPath(guide, { seed })`, drawn with `roundedCorners: 2` |
| `decoration={brace, raise=5pt, mirror}` | `bracePath(line(a, b), { raise: pt(5), mirror: true })`; `bracketPath` is the square one |
| `pre length=5mm, post=moveto` | `preLength: mm(5), post: 'moveto'` |
| `\draw[smooth, tension=0.7] plot coordinates {…}` | `smoothPath(plotFromPoints([…]), { tension: 0.7 })` |

## Plotting

| TikZ | jikz |
|---|---|
| `\draw plot (\x, {sin(\x)});` | `plot((x) => ..., { domain, xScale, yScale, xOffset, yOffset })` |
| polar plot | `plotRose(petals, radius, center)` etc. |

Note: `plot()` maps y **without flipping** (screen coords) — negate
the function to match math convention. The Riemann-sum example shows
the idiom.

## Intersections (`intersections` library)

| TikZ | jikz |
|---|---|
| `\path [name intersections={of=a and b}]` | `intersect(a, b).points`, for any two shapes, paths or nodes |
| circle ∩ circle | `intersectCircleCircle(c1, c2).points` |
| line ∩ line | `intersectLineLine(l1, l2).points[0]` |

Results are plain `Point`s — draw them, label them, compute with them.

## Layouts (graph-drawing & positioning libraries)

| TikZ | jikz |
|---|---|
| chains library (`on chain, going below`) | `chain({ at, sep }).node(...).going('below').build()` |
| `\matrix of nodes` | `matrix({ name: 'm', at, columnSep, rowSep }).rows([...]).build()`, with `m-1-1`, …; `nodes={anchor=base}` is `nodeOptions: { anchor: 'base' }` |
| trees (`child { node {...} }`) | `pic.add(tree({ name: 't', at, grow: 'down' }).root('A').child('B').build())` — `t`, `t-1`, …; `levelSep` and `siblingSep` are gaps, where `level distance` is from centre to centre |
| `\node[fit=(a)(b)]` | `rectFit(corners)` — tight bbox + padding |
| nodes on a circle | `graph({ … }).circular()`, or a loop over `center.add(polar(angle, radius))` |

## Scopes & layers

| TikZ | jikz |
|---|---|
| `pgfonlayer{background}` | `renderer.defineLayers([...])` + `renderer.onLayer('background', () => ...)` |
| `\begin{tikzpicture}[scale=2, shift={(1,0)}]` | `picture({ scale: 2, transform: … })` — coordinates only, as TikZ |
| `transform canvas={scale=2}` | `picture({ canvas: Transform.scaling(2) })`, or on a scope |

## Math in labels (`$...$`)

Identical spelling: `'$\\alpha$'`, `'$x^2$'`, and math among text —
`'time $t$'`, `'CuSO$_4$'` — render through KaTeX. (`{ text: '\\alpha',
math: true }` is the same without the `$`s; a bare `'\\alpha'` is text.)
jikz does
not depend on it and `toSVG()` is synchronous, so it cannot import it for
you; hand it to the picture:

```ts
import katex from 'katex'
import { picture, katexAdapter } from '@ozan.e/jikz'

const pic = picture({ mathRenderer: katexAdapter(katex) })
```

`toSVG()` and `mount()` take a `mathRenderer` too, for a one-off
override, and `setDefaultMathRenderer()` sets one for pictures a
harness does not build itself. Without any of them, jikz falls back
to plain text and the diagram still works.

### Which renderer, and why it matters

| | output | renders in |
|---|---|---|
| `katexAdapter(katex)` | HTML, in a `foreignObject` | a live document only |
| `mathjaxAdapter(MathJax)` | SVG glyph paths, inlined | anywhere an SVG renders |

`mathjaxAdapter` takes MathJax as it comes — the browser bundle's
`MathJax` global with `tex-svg.js`, or `mathjax-full` wrapped as `{
tex2svg }` — unwraps the `<mjx-container>` it returns, and sizes the
formula from MathJax's own measurement. Configure MathJax with `svg: {
fontCache: 'none' }`, so each formula carries its glyphs instead of
referencing a page-level cache.

A `foreignObject` needs the page's CSS and web fonts, so KaTeX math
survives in the browser and **not** in a standalone `.svg` opened
through an `<img>` tag — there it loses its stylesheet, and the MathML
copy that CSS normally hides renders on top of the visual one. Use
KaTeX for live pages, where it is the lighter and faster choice, and
MathJax's SVG output for files you export. They coexist: the renderer
is per picture.

### Writing your own

`MathRenderer` is structural — a plain object, no registration, no
base class, and nothing jikz's own adapters get that you do not:

```ts
const mine: MathRenderer = {
  output: 'svg',                       // 'html' (default) or 'svg'
  renderToString: (tex, o) => myEngine(tex, o?.displayMode),
  measure: (tex, o) => undefined,      // optional; estimates are used
}
```

`output` says how the markup is carried into the SVG. There are two
values because SVG offers exactly two ways to hold foreign content,
and an `output` jikz does not recognise is treated as `'html'` rather
than throwing — so an adapter can ship ahead of a jikz release.

`measure` returns `{ width, height, depth? }` in px. `depth` is how far
the box reaches below the formula's baseline; give it, and a formula
among text sits on the text's baseline, as with `mathjaxAdapter`.
Without it the box is centred on the line.

One boundary worth knowing: `renderToString` is **synchronous**,
because `toSVG()` is. An async engine — a server, a WASM module with
async init — has to be pre-rendered into a lookup the adapter reads.

Two differences from TeX. A `$…$` among text has to look like math —
no space just inside either `$`, no digit right after the closing one —
so `'from $5 to $10'` is a price range, not a formula; `\$` is always a
literal dollar sign. And outside the `$`s a label is plain text:
`\textbf` and friends are not read. See [text &
math](../reference/text.md).

## Angles, automata, ER, turtle

| TikZ | jikz |
|---|---|
| `\pic [draw, fill, "$\alpha$"] {angle = A--O--B}` | `pic.filldraw(angle(A, O, B, { label: '$\\alpha$' }))` (`@ozan.e/jikz/angles`) |
| `\pic {right angle = A--O--B}` | `rightAngle(A, O, B)` |
| `\node[state, initial, accepting] (q) {q}` | `pic.node('q', automata.state({ text: 'q', accepting: true })); initialArrow(pic, 'q')` (`/automata`) |
| `\node[entity] {E}`, `[relationship]`, `[key attribute]` | `er.entity()`, `er.relationship()`, `er.keyAttribute()` (`/er`) |
| `\draw [turtle={forward, left, forward}]` | `pic.draw(turtle().forward(d).left().forward(d).path())` (`/turtle`) |
| `l-system={rule set={F -> F+F--F+F}, axiom=F, order=4, angle=60}` | `lsystem({ axiom: 'F', rules: { F: 'F+F--F+F' }, angle: 60 }, { iterations: 4, step }).path` |

## Spy, projection, mindmap, fadings, more decorations

| TikZ | jikz |
|---|---|
| `\spy [circle, size=2cm, magnification=3] on (p) in node at (q)` | `spy(pic, { on: p, in: q, size, magnification })` (`/spy`) |
| `\tdplotsetmaincoords{70}{110}` then `(x,y,z)` | `tdplot(70, 110, unit).point(x, y, z)` (`/projection`) |
| `\node[concept] {…} child { node {…} }` under `mindmap` | `mindmap(pic, { text, color, children }, { at, scale, name })` (`/mindmap`) |
| `path fading=west`, `scope fading=fade out` | `style: { fading: 'west' }`, `scope({ fading: 'fade out' })` |
| `decoration={footprints}` | `footprints(path, { stride, sep, angle })` |
| `decoration={shapes, shape=circle, shape sep=…}` | `shapesAlongPath(path, { shape, sep })` |

## Circuits (`circuitikz` / `circuits.ee`)

`circuitShapes` is the `\usetikzlibrary{circuits.ee}` analogue, and
`iecCircuitShapes` that of `circuits.ee.IEC`.
Symbols via typed builders (`circuit.resistor()`, `iecCircuit.resistor()`) or
string specs (`shape: 'resistor'`); ports resolve as `'R1.out'` or
typed `r1.out` Points; `wire()` chains endpoints. See
[ext/circuits](../reference/ext-circuits.md).

TikZ's `and gate, inputs=nnn` is `gates.and({ inputs: 3 })`, and
`inputs={inverted, normal}` is `inverted: [1]`. See
[ext/gates](../reference/ext-gates.md).

## What has no TikZ analogue

- **String output anywhere**: `pic.toSVG()` runs in Node, workers, SSR
  — no DOM, no canvas.
- **Auto-fit**: `pic.mount(el, { fit: true })` sizes the viewBox from
  content (TikZ always does this; in SVG you usually can't).
- **Programmatic composition**: examples like the chess DAG derive
  diagrams from data — the reason you wanted TikZ semantics *in
  JavaScript* in the first place.
