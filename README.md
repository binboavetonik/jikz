# jikz

<!-- snippets assume: function myTransform(path: Path, options: unknown): Path -->

[![CI](https://github.com/binboavetonik/jikz/actions/workflows/ci.yml/badge.svg)](https://github.com/binboavetonik/jikz/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/%40ozan.e%2Fjikz)](https://www.npmjs.com/package/@ozan.e/jikz)

A TikZ-inspired coordinate and drawing library for JavaScript/TypeScript.
Programmatic, precise SVG graphics — nodes, edges, anchors, conics,
patterns, decorations — with a fluent API modeled on TikZ's mental
model, not on a scene graph.

- **Zero runtime dependencies.** Rendering is string-first through jikz's
  own `SVGBuilder`; for formulas you hand it KaTeX or MathJax.
  Tree-shakeable: your bundle carries what you import, and a picture
  only the shape sets you hand it.
- **Runs anywhere.** `toSVG()` works in Node, workers, and SSR with no
  DOM; `mount()` attaches a live tree in the browser.
- **Write it in TikZ's frame.** `picture({ frame: 'math' })`
  takes y-up, counter-clockwise coordinates in centimetres, and the pen
  speaks TikZ's path operations — `arc`, `rectangle`, `circle`, `grid`,
  `rel(dx, dy)` — so a `\draw` ports line for line.
- **TikZ semantics.** Named nodes with boundary-aware edges, compass
  anchors, `\path`/`\draw`/`\fill`/`\filldraw` verbs, one option list
  per statement, `every node`/`every edge` defaults, `right=of A`
  placement, inner/outer sep, bend/out/in edge routing, fill patterns,
  snake/zigzag decorations. The
  [support matrix](https://binboavetonik.github.io/jikz/concepts/tikz-support)
  says, area by area, what carries over and what does not.

## Install

```sh
npm install @ozan.e/jikz
# optional, for LaTeX math labels:
npm install katex
```

It is ES modules only, for Node 20.19+ or 22.12+, which `require()` them
too, and for any bundler.

Every name is imported from one place:

| Import | What is in it |
|---|---|
| `@ozan.e/jikz` | `picture`, points, figures, nodes, edges, paths, styles and text: what a drawing needs, and `basicShapes` |
| `/shapes` | `allShapes`, TikZ's other 29 node shapes, and a factory for each |
| `/layout` | `chain`, `matrix`, `tree`, `layered`, `graph` |
| `/decorations` | `snakePath`, `bracePath`, `markPath`, `textAlongPath` and the rest |
| `/styles` | the style presets as objects: `thick`, `dashed`, `red` |
| `/panzoom` | `attachPanZoom`, for the browser |
| `/svg` | `SVGRenderer` and `SVGBuilder`, the level below `picture` |
| `/circuits`, `/gates`, `/petri`, `/angles`, `/automata`, `/er`, `/turtle`, `/spy`, `/projection`, `/mindmap` | the extensions |

Charts are a package of their own, at 0.x:
`npm install @ozan.e/jikz-dataviz`, then `import { chart } from
'@ozan.e/jikz-dataviz'` ([reference](https://binboavetonik.github.io/jikz/reference/ext-dataviz)).

With a `<script>` tag instead (`dist/jikz.umd.cjs`, which unpkg and
jsDelivr serve by default) it is the global `Jikz`: `Jikz.picture`, and
`Jikz.shapes`, `Jikz.layout`, `Jikz.decorations`, `Jikz.panzoom` and
`Jikz.svg` for those subpaths. The extensions are not in it.

## Documentation

**https://binboavetonik.github.io/jikz/** — the site opens on the
**gallery**: every example rendered live, each with its source one click
away. The documentation lives in the sidebar next to it:

- **[TikZ → jikz mapping](https://binboavetonik.github.io/jikz/concepts/tikz-mapping)** —
  if you know TikZ, start here: the idiom-by-idiom translation table.
- **[TikZ support matrix](https://binboavetonik.github.io/jikz/concepts/tikz-support)** —
  what is supported, what is partial, what is not, and why.
- **[Coordinate system](https://binboavetonik.github.io/jikz/concepts/coordinate-system)** —
  SVG screen space, clockwise angles, and porting rules.
- **[Two API levels](https://binboavetonik.github.io/jikz/concepts/two-api-levels)** —
  `picture()` vs `SVGRenderer`.
- **[ViewBox, sizing & fit](https://binboavetonik.github.io/jikz/concepts/viewbox-and-fit)**
  and **[Node, SSR & browser](https://binboavetonik.github.io/jikz/concepts/node-ssr-browser)**.
- **[Examples](https://binboavetonik.github.io/jikz/)** — every card is a
  real module in
  [`examples/`](https://github.com/binboavetonik/jikz/tree/master/examples),
  type-checked and snapshot-tested.

(Links are absolute because npm resolves relative README links against
the package homepage.)

## Quick start

```ts
import { picture, point, basicShapes } from '@ozan.e/jikz'

const svg = picture({ shapes: basicShapes })
  .node('A', { at: point(60, 60),  shape: 'circle',    width: 60, height: 60, text: 'A' })
  .node('B', { at: point(220, 60), shape: 'rectangle', width: 90, height: 50, text: 'B' })
  .edge('A', 'B', { arrowEnd: 'stealth', label: 'hello' })
  .toSVG({ width: 280, height: 120 })   // string — works in Node

// In a browser, mount into a container instead:
//   .mount(document.getElementById('out'), { width: 280, height: 120 })
// …and hand it attachPanZoom, from '@ozan.e/jikz/panzoom', for wheel-zoom + drag-pan:
//   .mount(el, { fit: true, panZoom: attachPanZoom })
```

Shape names come from the set the picture was given: `basicShapes` is
the four core shapes (rectangle, circle, ellipse, diamond), `allShapes`,
from `@ozan.e/jikz/shapes`, the whole catalogue, and any `{ ...allShapes, ...circuitShapes, house }`
mix is a set too. A bare `picture()` resolves no names — hand it a kind
directly instead (`shape: allShapes.star`), which also skips the set.

Edges between bare node names auto-resolve to the **boundary point**
facing the other endpoint (like `\draw (A) -- (B)` in TikZ) and, like
TikZ, carry no arrow tip unless asked (`arrowEnd: 'stealth'` or
`'->'`). Pin a specific anchor with a string spec:
`.edge('A.north', 'B.south')` — aliases and angles work too (`'A.ne'`,
`'A.270'`).

Every call takes **one option bag**, as a TikZ statement takes one
option list: geometry (`at`, `shape`, `text`), paint (`style`,
`textStyle`), placement (`rightOf: 'A'`) and labels sit side by side.
Defaults by kind are `every`, and a scope can add its own:

```ts
picture({
  shapes: basicShapes,
  every: { node: { fill: '#f8fafc' }, edge: { strokeWidth: 1.5 }, text: { fontSize: 12 } },
  styles: { hot: { stroke: '#dc2626' } },            // \tikzset, per picture
})
  .node('A', { at: point(60, 60), shape: 'circle', text: 'A' })
  .node('B', { rightOf: 'A', distance: 60, shape: 'rectangle', text: 'B' })   // right=of A
  .edge('A', 'B', { arrowEnd: '->', style: 'hot', label: { text: 'x', pos: 0.3 } })
```

Bare geometry uses TikZ's path verbs:

```ts
import { picture, circle, rect, point } from '@ozan.e/jikz'

picture()
  .filldraw(circle(point(60, 60), 40), { style: { stroke: '#2563eb', fill: '#dbeafe' } })
  .draw(rect(130, 20, 80, 80))
  .toSVG({ width: 240, height: 120 })
```

## Fluent path statements — `pen()`

TikZ threads an implicit pen through
`\draw (a) -- (b) node[right]{x} -- cycle`; `pic.pen()` is exactly
that as a chainable statement:

```ts
const pic = picture()

pic.pen({ style: { stroke: '#0f172a', strokeWidth: 1.6 } })
  .moveTo(40, 170)  .label('A', { at: 'south west' })
  .lineTo(300, 170) .label('B', { at: 'south east' })
                    .label('c', { pos: 0.5, swap: true })  // rides the segment
  .lineTo(300, 90)  .label('C', { at: 'north east' })
  .close()
```

- **Verbs**: `moveTo`/`lineTo`/`to` (`--`), `hvTo`/`vhTo` (`-|`,`|-`),
  `curveTo`/`smoothCurveTo`/`quadraticTo` (`.. controls ..`),
  `through`, `arc`/`arcTo`, `close()` (`-- cycle`).
  `to()` doubles as TikZ's `to` operation: `to('B', { out: 30, in: 150 })`
  or `to('B', { bend: 'left' })` draw a single Bézier whose control
  points derive from the angles — `to('B')` with no keys stays `--`.
- **What it drew**: `.toPath()`, to decorate, offset or clip to.
- **Labels**: `.label(text, { at, distance })` hangs on the current
  pen position; `{ pos }` rides the operation just drawn, that far
  along it (TikZ `node[midway, auto]`) — including curves and both legs
  of a corner — on the left of the way it goes, or on the right with
  `swap`. The pen never moves for a label.
- **Named coordinates**: `.coordinate('A')` names the pen position
  (TikZ `coordinate (A)`); every endpoint argument also takes a name
  string — `pen.moveTo('A').lineTo('B')`, from border to border if
  they are nodes. `pic.coordinate('O', p)`
  does the same outside a pen, and names resolve in `edge('A', 'B')`
  and `pic.resolve('A')` too.
- **Mid-statement restyling**: `.push(options)` starts a new styled
  run from the pen position — options inherit and override, `mode` can
  switch — so one statement can mix dashed and solid legs.

## Two API levels

- **`Picture` (primary)** — a declarative scope: named nodes, edges by
  name, path verbs, bare text; compiles via `toSVG()`/`mount()`.
  Start here.
- **`SVGRenderer` (escape hatch, from `@ozan.e/jikz/svg`)** — imperative `renderNode` /
  `renderEdge` / `renderCircle` / … for when you need explicit control
  of layering, groups, or incremental drawing. Both share the same
  style system and builder substrate.

## Conventions (read this once)

Or skip them: `picture({ frame: 'math' })` writes the
picture in TikZ's frame (y up, counter-clockwise, `A.90` = top, one
unit = 1 cm) and maps it to screen space at insertion. The rules below
describe the default screen frame, and what every geometry object holds.

- **Coordinates are SVG screen space**: units are pixels, **y grows
  downward**, origin at the top-left.
- **Angles follow the screen convention**: 0° = east, increasing
  **clockwise** (matching `Math.atan2(dy, dx)` and SVG `rotate()`).
  So 90° = south (down) and **270° = north (up)**.
- **Compass anchor names always mean what you see**: `north` is the
  visual top of a shape, `north east` the visual top-right corner —
  same as TikZ's page output.
- **Numeric anchors follow the frame**: in the screen frame `A.90` is
  the bottom (90° = south) and `A.270` the top; in a `frame: 'math'`
  picture `A.90` is the top, as in TikZ. Named anchors mean the same
  in both.
- Edge `out`/`in`/`bend` use the same angle convention. Positive
  bend is to the **left** of travel (`bend left`); labels sit on the
  left by default (TikZ `auto=left`), clear of the line; `swap: true`
  puts them on the right.

## What's in the box

| Area | Contents |
|---|---|
| `core` | Immutable `Point` with TikZ operators (`toward` = `(A)!t!(B)`, `withYOf`/`withXOf` = `\|-`/`-\|`), affine `Transform` |
| `geometry` | Line, Circle, Arc, Rectangle, Polygon, Triangle, Ellipse, Parabola, Hyperbola, function plotting (Cartesian/parametric/polar) with scatter plot marks (`circle`, `square`, `triangle`, `diamond`, `pentagon`, `plus`, `cross`, `asterisk`, `oplus`, `otimes` — open or `*Filled`), pairwise intersections |
| `node` | `Node` (any shape + text + inner/outer sep + TikZ-style `labels` = `label=<angle>:<text>`), `Edge` (auto boundary anchors, bend/out/in/looseness, loops, orthogonal and custom routes, labels, arrow tips), **33 shape kinds** via `allShapes`, TikZ-style positioning (`rightOf: 'A'`, …) |
| `picture` | Named-node registry, named coordinates (`pic.coordinate('A', p)`), string anchor resolution (`'A.north'`), fluent path statements (`pic.pen()` — TikZ `\draw (a) -- (b) node[right]{x} -- cycle` as a chain, with `pos` labels, named endpoints, mid-statement restyling via `push`), `path`/`draw`/`fill`/`filldraw`/`shade` verbs with TikZ-style shape labels (`draw(l, { label: { text, at: 'east' } })` = `node[right]` inside a `\draw`), bare `text` with directional placement (`pic.text(p, 'h', { at: 'south east' })` = `\node[below right] at (p) {h}`), `toSVG`/`mount` with fixed or auto-fit viewBox (`{ fit: true }` sizes from content, TikZ-style) |
| `path` | Chainable path builder, TikZ's decorations (snake, zigzag, saw, coil, bumps, random steps, brace) round any path or shape, operations (offset, smooth, round, join), SVG path import (`pathFromSVG` parses any `d` string — absolute/relative, `H`/`V`/`S`/`T`, arcs — into a drawable/decoratable/measurable `Path`) |
| `render` | `SVGRenderer` + `SVGBuilder` (string/DOM), 12 TikZ fill patterns, linear/radial gradients, named shadings (`axis`/`radial`/`ball` + TikZ `left color`/`ball color`/… keys), drop shadows, clip paths, double lines, layers, 10 arrow tip kinds — `stealth`, `latex`, `to`, `bar`, `||`, `circle`, `o`, `square`, `diamond`, `roundCap` — plus TikZ spellings `->`/`<-`/`<->`/`*` (color follows the edge stroke). Every geometry type is renderable — uncommon shapes fall back to their path outline |
| `layout` | `chain`, `matrix`, `tree`, `layered` (Sugiyama DAG) and `graph` (force-directed Fruchterman–Reingold + circular) auto-layout builders; `pic.add(result)` puts a result in a picture, clusters included, with its names registered |
| `text` | `measureText` — deterministic per-character font metrics, identical in Node, workers and the browser (so SSR output doesn't reflow on hydration); powers auto-sized nodes (`node({ text })` with no width/height). Opt into the browser's own canvas measurement with `setTextMeasurementBackend('canvas')`. |

## Styling

One `style` key, four ways to fill it — all typed, all mixable:

```ts
const segment = line(point(0, 0), point(120, 40))

// 1. Inline object (the canonical form)
pic.draw(segment, { style: { stroke: '#2563eb', strokeWidth: 2 } })

// 2. TikZ's option list — names and objects, merged left-to-right
//    (later wins):
pic.draw(segment, { style: ['thick', 'dashed', { stroke: '#2563eb' }] })

// 3. The same presets as frozen objects, for autocomplete and imports:
import { thick, dashed, red } from '@ozan.e/jikz/styles'
pic.draw(segment, { style: [thick, dashed, red] })

// 4. TikZ string syntax, for data-driven code
pic.draw(segment, { style: parseStyleString('thick, dashed, red') })
```

An unknown name throws a `JikzError` (`code: 'unknown-name'`) that
lists what is known — a typo never renders as a silently-default line.

**Named styles** — TikZ's `\tikzset`. Per picture, where two
libraries can never disagree about a name:

```ts
picture({ styles: { brand: { stroke: '#2563eb', strokeWidth: 2 }, soft: ['brand', 'dashed'] } })
  .draw(segment, { style: 'soft' })
```

or globally, for every picture in the process:

```ts
import { registerStyle } from '@ozan.e/jikz'
const brand = registerStyle('brand', { stroke: '#2563eb', strokeWidth: 2 })
pic.draw(segment, { style: [brand, 'dashed'] })
```

**Kind-scoped defaults** — `every node`, `every edge`, `every path`,
`every label`:

```ts
picture({ every: { node: { fill: '#f8fafc' }, edge: 'thick', text: { fontSize: 12 } } })
pic.scope({ every: { edge: { stroke: '#dc2626' } } }, (s) => s.edge('A', 'B'))
```

Precedence, weakest first: path-mode baseline → `every.<kind>` →
scope `style` → the item's own `style`. Text has one vocabulary
everywhere — a node's `textStyle`, a label's `style`, `pic.text`'s
`style` and `every.text` are all a `TextStyle`
(`fill`, `fontSize`, `fontFamily`, `fontWeight`).

Named fields use literal-union types: `dash: 'dashed'`,
`lineCap: 'round'` — typos are compile errors. Fill patterns are values:
`fillPattern: fillPatterns['north east lines']`, or a spec that tunes
one, `{ pattern: fillPatterns.grid, color: '#2563eb', scale: 1.5 }`.
`roundedCorners: 4` rounds any path (TikZ `rounded corners`), and
`clip: circle(p, r)` clips to any shape. `DASH_PATTERN_NAMES` and
`PRESET_OBJECTS` (from `/styles`) export the catalogs for introspection.

## LaTeX math labels

Inject KaTeX and any text containing `$...$` renders as math inside a
`<foreignObject>`:

```ts
import katex from 'katex'
import { katexAdapter } from '@ozan.e/jikz'
import { SVGRenderer } from '@ozan.e/jikz/svg'

const renderer = new SVGRenderer(undefined, undefined, {
  mathRenderer: katexAdapter(katex),
})
```

```ts
picture({ shapes: basicShapes, mathRenderer: katexAdapter(katex) })
  .node('E', { at: point(100, 60), shape: 'circle', text: '$e^{i\\pi}+1=0$' })
```

jikz never reads a global `katex`, from a `<script>` tag or
`globalThis`: inject the renderer, per picture or with
`setDefaultMathRenderer`. Without one, math text is drawn as its TeX
in italics.

## Extending jikz

Shapes are values, and arrow tips, fill patterns and decorations are
registries — add your own without touching library source:

```ts
import {
  AnchoredPolygon,
  defineShape,
  definePattern,
  registerArrowTip,
  picture,
  point,
  type ShapeOptions,
} from '@ozan.e/jikz'
import { registerDecoration } from '@ozan.e/jikz/decorations'

// 1. Custom shape: declare the corners, get anchors/bounds/contains/SVG for free
class House extends AnchoredPolygon {
  readonly kind = 'house'
  get vertices() {
    const { x, y } = this.center
    const hw = this.width / 2, hh = this.height / 2
    return [
      point(x - hw, y + hh),
      point(x - hw, y),
      point(x, y - hh),   // roof apex
      point(x + hw, y),
      point(x + hw, y + hh),
    ]
  }
}

// A shape kind: the factory, and how large it has to be for a box of
// text to fit. No registration and no module augmentation — the name
// lives in whatever set you build.
const house = defineShape('house', (o: ShapeOptions) => new House(o), {
  fit: ({ width, height }) => ({ width: 2 * width, height: 2 * height }),
})

picture({ shapes: { house } })
  .node('H', { shape: 'house', at: point(80, 60), text: 'home' })
// …or skip names entirely: .node('H', { shape: house, at: … })

// 2. Custom arrow tip: artwork of any size, pointing right along y = 0
registerArrowTip('spike', { d: 'M 0 -3 L 10 0 L 0 3 Z' })

// 3. Custom fill pattern (SVG tile fragment) — a value, like a shape
const wavy = definePattern('wavy', {
  width: 12, height: 6, defaultLineWidth: 1,
  createContent: (color, lw) =>
    `<path d="M0 3 Q3 0 6 3 T12 3" fill="none" stroke="${color}" stroke-width="${lw}"/>`,
})
pic.filldraw(rect(0, 0, 60, 40), { style: { fillPattern: wavy } })

// 4. Custom path decoration
registerDecoration('heartbeat', (path, options) => myTransform(path, options))
```

Registered names for arrow tips and decorations are accepted everywhere
built-ins are — `edge(a, b, { arrowEnd })`, `decoratePath` — and unknown
names throw errors listing the known ones. A picture can also carry
its own tips, resolved before the global table:
`picture({ arrowTips: { spike: { … } } })`.

Shapes and fill patterns are values instead: hand the ones you use to
the picture or the style, and a drawing that never fills with a pattern
does not carry the twelve tiles.

Shapes work the other way round: a picture is given a **shape set**
(`picture({ shapes: allShapes })`, or just the sets you use), and the
names in it are what `node({ shape: … })` accepts. Because the set is
an ordinary object, TypeScript reads both halves off it — the names
autocomplete, misspellings are compile errors, and
`shapeOptions` is typed per name (`{ shape: 'star', shapeOptions:
{ points: 8 } }` checks against the star factory). Nothing is global,
so two extensions can never disagree about what a name means, and a
picture carries only the shapes you hand it. Passing the kind itself —
`node({ shape: allShapes.star })` — skips names altogether.

A picture is typed by its set, so a helper that takes one names the set
it expects — `function bay(pic: Picture<typeof allShapes>)` — or takes
its own parameter, `function bay<S extends ShapeSet>(pic: Picture<S>)`,
to accept any. A bare `Picture` means `Picture<{}>`: no names, which is
what `picture()` with no shapes gives you.

To compile pictures to a non-SVG backend, implement the 4-method
`PictureRenderer` interface and call `picture().renderWith(yourRenderer)`.

## Circuit diagrams (ext/circuits)

Electrical symbols — jikz's analogue of `\usetikzlibrary{circuits.ee}` —
live in the `ext/circuits` package and are opt-in:

```ts
import { picture, point } from '@ozan.e/jikz'
import { circuitShapes, wire, junctionDot, circuit } from '@ozan.e/jikz/circuits'

// circuitShapes is jikz's \usetikzlibrary{circuits.ee}
const pic = picture({ shapes: circuitShapes })
  .node('V1', circuit.voltageSource({ at: point(60, 120), rotate: -90 })) // + on top
  .node('R1', circuit.resistor({ at: point(140, 60) }))
  .node('C1', circuit.capacitor({ at: point(220, 120), rotate: 90 }))

wire(pic, ['V1.out', point(60, 60), 'R1.in'])
wire(pic, ['R1.out', point(220, 60), 'C1.in'])
pic.fill(junctionDot(point(220, 60)))
pic.toSVG({ width: 320, height: 210 })
```

Symbols: `resistor`, `capacitor` (+polarized), `inductor`,
`diode` (+Zener/LED), `switch` (open/closed), `voltage source`,
`current source`, `ground`, `op amp` — as ANSI/IEEE draws them, and
under the same names as IEC 60617 does, in `iecCircuitShapes` and
`iecCircuit`. All have intrinsic sizes, ports
at their lead tips (`'in'`/`'out'`; op-amp: `'-'`, `'+'`, `'out'`), and
rotate with `node({ rotate })`. Place a symbol by its terminal with
`node({ at, anchor: 'in' })`; annotate with `labels` (symbols never
stretch to fit text).

### Two ways to reference symbols

**Typed builders and ports** are the recommended, code-first route —
autocomplete for every option and variant, compile errors for typos:

```ts
// circuit.* builders return ordinary NodeOptions (typed variants)
pic.node('R1', circuit.resistor({ at: point(40, 60), rotate: 90 }))
pic.node('D1', circuit.diode({ at: point(120, 60), variant: 'led' }))

// symbol instances expose typed port Points — no strings at all
const r1 = resistor({ center: point(40, 120) })
const u1 = opAmp({ center: point(200, 120) })
pic.node('U1', { shape: u1 })
pic.edge(r1.out, u1.minus, { arrowEnd: 'none' })
```

Both produce the same objects and mix freely (`circuit.resistor(...)`
is just `NodeOptions` under the hood). Use strings when specs come
from data, builders when they come from code.

One caveat on the typed accessors: they read the instance you built, and
`node({ shape: r1, rotate: 90 })` rotates a *copy*. So `r1.out` keeps
reporting its pre-rotation point while `pic.resolve('R1.out')` gives the
rotated one — on a rotated node, go through the picture (or a
`"R1.out"` edge endpoint, which resolves the same way).

**Strings** remain the TikZ-familiar, data-driven route:
`node({ shape: 'resistor' })` still works — the circuits extension
set gives the picture its shape names, so they autocomplete and are
compile-checked too — but `"name.port"` endpoint specs resolve through
`Picture` at runtime, where a typo'd port throws `AnchorError` (with
the known names in the message).

## Logic gates (ext/gates)

Digital logic — jikz's analogue of TikZ's `shapes.gates.logic` — ships
as the opt-in `ext/gates` package, as another shape set:

```ts
import { picture, point } from '@ozan.e/jikz'
import { gateShapes, gates } from '@ozan.e/jikz/gates'

// gateShapes is jikz's \usetikzlibrary{shapes.gates.logic.US}
const pic = picture({ shapes: gateShapes })
  .node('X', gates.xor({ at: point(90, 70) }))   // Sum
  .node('C', gates.and({ at: point(90, 150) }))  // Carry
  .coordinate('a', point(20, 50))
  .coordinate('b', point(20, 90))
  .edge('a', 'X.in1', { arrowEnd: 'none' })
  .edge('b', 'X.in2', { arrowEnd: 'none' })
  .edge('a', 'C.in1', { arrowEnd: 'none' })
  .edge('b', 'C.in2', { arrowEnd: 'none' })
pic.toSVG({ width: 230, height: 190 })
```

Gates: `and`, `nand`, `or`, `nor`, `xor`, `xnor`, `not`, `buffer` —
in their distinctive ANSI shapes; `iecGateShapes` and `iecGates` have
the rectangular ones of IEC 60617, with their sign. `inputs: 3` gives a
gate three inputs, `inverted: [1]` a bubble at the first. The ports are
`in1`, `in2`, … and `out`; those of `not`/`buffer` are `in` and `out`.
Negated gates draw a bubble; rotate with `node({ rotate })`.

Shape instances expose typed port accessors for the code-first route,
and the arity is in the type: `gate()` and the per-kind factories hand
back an `NaryGate` (`in1`/`in2`/`out`) or a `UnaryGate` (`in`/`out`),
so `andGate().in` is a compile error rather than an `AnchorError` at
render time — and when one is wrong at runtime, the error names the
ports that shape does answer to. The rotation caveat above applies here
too: a rotated gate's ports come from the picture, not the instance.

## Gallery

The site's landing page renders every example through the library
itself — the code behind each card's `</>` toggle is exactly what
produced the preview. Every example is a real module in `examples/`:
type-checked by `tsc` and snapshot-tested by `vitest`, so the gallery
can never drift from the library's API.

```sh
npm run dev    # the docs site, gallery first, against the live src/
```

## Develop

```sh
npm install
npm test          # vitest, incl. SVG-output + example-gallery snapshot suites
npm run lint      # eslint (correctness rules; style is by convention, see CONTRIBUTING.md)
npm run build     # tsc typecheck (src + examples) + vite library build → dist/
npm run dev       # docs site with the live gallery (vitepress dev)
```

`scripts/audit-probes*.ts` are manual numerical sanity checks (known
values for intersections, arcs, path operations); run one with
`npx vite-node scripts/audit-probes.ts` and read the PASS/FAIL lines.

Layout: `src/{core,geometry,node,picture,path,render,layout,text,utils}`,
with complex node shapes in `src/geometry/complex/`. The example gallery
lives in `examples/` (one self-contained module per card, registered in
`examples/manifest.ts`). Tests in `test/` mirror `src/`.

## Status

0.11 settles names and drawings for 1.0, and
[Upgrading to 0.11](https://binboavetonik.github.io/jikz/upgrading) says
how to follow. The public surface is recorded in
`api-report/jikz.api.md` and diffed in CI. From 1.0 the
package follows semver, drawings included:
[What you can count on](https://binboavetonik.github.io/jikz/concepts/stability).

## License

MIT
